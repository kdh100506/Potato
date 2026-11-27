// 관광객(일반 사용자)용 API
import { randomUUID } from 'node:crypto'
import { HttpError, send, readJson, text, int } from '../http.ts'
import type { Ctx, Body } from '../http.ts'
import {
  sql, getZone, getTicket, openTickets, zoneSummary, ticketView, afterChange, sseClients, startOfToday,
} from '../queue.ts'
import type { ZoneRow, TicketRow } from '../queue.ts'

function requireActiveZone(id: string) {
  const zone = getZone(id)
  if (!zone || zone.active !== 1) throw new HttpError(404, '포토존을 찾을 수 없어요.')
  return zone
}

function requireOwner(t: TicketRow, body: Body) {
  if (body.deviceId !== t.device_id) throw new HttpError(403, '이 기기에서 만든 예약이 아니에요.')
}

export async function publicRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  let m: RegExpMatchArray | null

  if (method === 'GET' && path === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
    res.write('retry: 2000\n\n')
    sseClients.add(res)
    req.on('close', () => sseClients.delete(res))
    return true
  }

  if (method === 'GET' && path === '/api/zones') {
    const now = Date.now()
    send(res, 200, (sql.activeZones.all() as ZoneRow[]).map((z) => zoneSummary(z, now)))
    return true
  }

  if (method === 'GET' && (m = path.match(/^\/api\/zones\/([\w-]+)$/))) {
    const zone = requireActiveZone(m[1])
    const queue = openTickets(zone.id).map((t) => ({ number: t.number, status: t.status, partySize: t.party_size }))
    send(res, 200, { ...zoneSummary(zone), queue })
    return true
  }

  // 줄서기(원격 대기 등록)
  if (method === 'POST' && (m = path.match(/^\/api\/zones\/([\w-]+)\/tickets$/))) {
    const zone = requireActiveZone(m[1])
    if (zone.accepting !== 1) throw new HttpError(409, '이 포토존은 지금 줄서기를 받지 않아요.')
    const body = await readJson(req)
    const name = text(body, 'name', '이름', 1, 20)
    const partySize = int(body, 'partySize', '인원', 1, 10, 1)
    const deviceId = String(body.deviceId ?? '')
    if (deviceId.length < 8) throw new HttpError(400, '기기 정보가 없어요. 새로고침 후 다시 시도해 주세요.')
    if (sql.deviceOpenTicket.get(zone.id, deviceId)) {
      throw new HttpError(409, '이 포토존에 이미 대기 중인 예약이 있어요. 한 포토존에는 하나만 예약할 수 있어요.')
    }
    const id = randomUUID()
    const { n } = sql.nextNumber.get(zone.id, startOfToday()) as { n: number }
    sql.insertTicket.run(id, zone.id, n, name, partySize, deviceId, Date.now())
    afterChange(zone.id)
    send(res, 201, ticketView(getTicket(id)!))
    return true
  }

  if (method === 'GET' && (m = path.match(/^\/api\/tickets\/([\w-]+)$/))) {
    const t = getTicket(m[1])
    if (!t) throw new HttpError(404, '예약을 찾을 수 없어요.')
    send(res, 200, ticketView(t))
    return true
  }

  // 사용자 동작: 취소 / 도착(촬영 시작) / 촬영 완료
  if (method === 'POST' && (m = path.match(/^\/api\/tickets\/([\w-]+)\/(cancel|checkin|finish)$/))) {
    const t = getTicket(m[1])
    if (!t) throw new HttpError(404, '예약을 찾을 수 없어요.')
    const body = await readJson(req)
    requireOwner(t, body)
    const now = Date.now()
    if (m[2] === 'cancel') {
      if (t.status !== 'waiting' && t.status !== 'called') throw new HttpError(409, '지금은 취소할 수 없어요.')
      sql.end.run('cancelled', now, t.id)
    } else if (m[2] === 'checkin') {
      if (t.status !== 'called') throw new HttpError(409, '아직 내 차례가 아니에요.')
      sql.startShoot.run(now, t.id)
    } else {
      if (t.status !== 'shooting') throw new HttpError(409, '촬영 중일 때만 완료할 수 있어요.')
      sql.end.run('done', now, t.id)
    }
    afterChange(t.zone_id)
    send(res, 200, ticketView(getTicket(t.id)!))
    return true
  }

  return false
}
