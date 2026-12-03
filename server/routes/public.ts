// 사용자 API: 포토존 목록 · 예약 현황 (누구나) / 예약 · 내 예약 · 내 QR (로그인 필요)
import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import { db } from '../db.ts'
import { newDigits } from '../auth.ts'
import { HttpError, send, readJson, text, int } from '../http.ts'
import type { Ctx } from '../http.ts'
import { requireUser } from '../session.ts'
import {
  sql, getZone, getTicket, openTickets, zoneSummary, ticketView, afterChange, sseClients, startOfToday,
} from '../queue.ts'
import type { ZoneRow, TicketRow } from '../queue.ts'
import { placeFacilities } from '../facilities.ts'
import { closedMessage, operationOf } from '../operation.ts'

function requirePublicZone(id: string) {
  const zone = getZone(id)
  if (!zone || zone.active !== 1 || zone.place_active !== 1) throw new HttpError(404, '포토존을 찾을 수 없어요.')
  return zone
}

/** 로그인한 계정의 예약만 */
function requireMyTicket(req: IncomingMessage, id: string): TicketRow {
  const user = requireUser(req)
  const t = getTicket(id)
  if (!t || t.user_id !== user.id) throw new HttpError(404, '내 예약을 찾을 수 없어요.')
  return t
}

const q = {
  updateTicket: db.prepare('UPDATE tickets SET name = ?, party_size = ? WHERE id = ?'),
  deleteTicket: db.prepare('DELETE FROM tickets WHERE id = ?'),
}

/** QR에 담기는 문자열: potato:<예약 id>.<인증 코드> */
export function qrPayload(t: TicketRow) {
  return `potato:${t.id}.${t.checkin_code}`
}

export async function publicRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  let m: RegExpMatchArray | null

  if (method === 'GET' && path === '/api/events') {
    // 중간 프록시(Cloudflare 터널 등)가 모아 두지 않고 바로 흘려보내게
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Content-Encoding': 'identity',
    })
    res.flushHeaders()
    res.write('retry: 2000\n\n')
    sseClients.add(res)
    req.on('close', () => sseClients.delete(res))
    return true
  }

  if (method === 'GET' && path === '/api/zones') {
    const now = Date.now()
    send(res, 200, (sql.publicZones.all() as ZoneRow[]).map((z) => zoneSummary(z, now)))
    return true
  }

  // 포토존 상세 + 현재 예약 현황 (이름은 숨기고 번호·상태만)
  if (method === 'GET' && (m = path.match(/^\/api\/zones\/([\w-]+)$/))) {
    const zone = requirePublicZone(m[1])
    const queue = openTickets(zone.id).map((t) => ({ number: t.number, status: t.status, partySize: t.party_size }))
    send(res, 200, { ...zoneSummary(zone), queue, facilities: placeFacilities(zone.place_id) })
    return true
  }

  // 예약(원격 줄서기) — 로그인 필요
  if (method === 'POST' && (m = path.match(/^\/api\/zones\/([\w-]+)\/tickets$/))) {
    const user = requireUser(req)
    const zone = requirePublicZone(m[1])
    if (zone.accepting !== 1) throw new HttpError(409, '이 포토존은 지금 예약을 받지 않아요.')
    const op = operationOf(zone)
    if (op.status !== 'open') throw new HttpError(409, closedMessage(op))
    const body = await readJson(req)
    const name = text(body, 'name', '이름', 1, 20)
    const partySize = int(body, 'partySize', '인원', 1, 10, 1)
    if (sql.userOpenTicket.get(zone.id, user.id)) {
      throw new HttpError(409, '이 포토존에 이미 대기 중인 예약이 있어요. 한 포토존에는 하나만 예약할 수 있어요.')
    }
    const id = randomUUID()
    const { n } = sql.nextNumber.get(zone.id, startOfToday()) as { n: number }
    sql.insertTicket.run(id, zone.id, n, name, partySize, user.id, newDigits(6), Date.now())
    afterChange(zone.id)
    send(res, 201, ticketView(getTicket(id)!))
    return true
  }

  // 내 예약 목록
  if (method === 'GET' && path === '/api/me/tickets') {
    const user = requireUser(req)
    const now = Date.now()
    send(res, 200, (sql.userTickets.all(user.id) as TicketRow[]).map((t) => ticketView(t, now)))
    return true
  }

  if (method === 'GET' && (m = path.match(/^\/api\/tickets\/([\w-]+)$/))) {
    send(res, 200, ticketView(requireMyTicket(req, m[1])))
    return true
  }

  // 내 QR (예약한 계정만 받을 수 있음)
  if (method === 'GET' && (m = path.match(/^\/api\/tickets\/([\w-]+)\/qr$/))) {
    let t = requireMyTicket(req, m[1])
    if (!t.checkin_code) {
      sql.setCheckinCode.run(newDigits(6), t.id)
      t = getTicket(t.id)!
    }
    send(res, 200, { qr: qrPayload(t), code: t.checkin_code })
    return true
  }

  // 예약 정보 수정 (대기·호출 중일 때만): 예약자 이름 · 인원
  if (method === 'PATCH' && (m = path.match(/^\/api\/tickets\/([\w-]+)$/))) {
    const t = requireMyTicket(req, m[1])
    if (t.status !== 'waiting' && t.status !== 'called') throw new HttpError(409, '대기 중인 예약만 수정할 수 있어요.')
    const body = await readJson(req)
    q.updateTicket.run(
      body.name === undefined ? t.name : text(body, 'name', '이름', 1, 20),
      int(body, 'partySize', '인원', 1, 10, t.party_size),
      t.id,
    )
    afterChange(t.zone_id)
    send(res, 200, ticketView(getTicket(t.id)!))
    return true
  }

  // 지난 예약 기록 삭제 (끝난 예약만)
  if (method === 'DELETE' && (m = path.match(/^\/api\/tickets\/([\w-]+)$/))) {
    const t = requireMyTicket(req, m[1])
    if (t.status === 'waiting' || t.status === 'called' || t.status === 'shooting') {
      throw new HttpError(409, '진행 중인 예약은 지울 수 없어요. 먼저 예약을 취소해 주세요.')
    }
    q.deleteTicket.run(t.id)
    send(res, 200, { ok: true })
    return true
  }

  // 사용자 동작: 취소 / 촬영 완료  (도착 인증은 현장에서 QR로)
  if (method === 'POST' && (m = path.match(/^\/api\/tickets\/([\w-]+)\/(cancel|finish)$/))) {
    const t = requireMyTicket(req, m[1])
    const now = Date.now()
    if (m[2] === 'cancel') {
      if (t.status !== 'waiting' && t.status !== 'called') throw new HttpError(409, '지금은 취소할 수 없어요.')
      sql.end.run('cancelled', now, t.id)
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
