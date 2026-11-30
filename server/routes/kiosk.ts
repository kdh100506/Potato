// 셀프 인증 태블릿 (키오스크)
//  포토존에 둔 태블릿에서 사용자가 직접 QR을 비추거나 6자리 코드를 눌러 촬영을 시작해요.
//  태블릿은 관광지 관리자·직원이 연결할 때 받은 토큰(X-Kiosk-Token)으로만 이 API를 써요.
//  — 관리자 계정으로 로그인해 두지 않아서, 태블릿에서 관리 화면에 들어갈 수 없어요.
import type { IncomingMessage } from 'node:http'
import { db } from '../db.ts'
import { sha256 } from '../auth.ts'
import { HttpError, send, readJson } from '../http.ts'
import type { Ctx } from '../http.ts'
import { sql, getZone, openTickets, isActive, zoneSummary, ticketView, afterChange } from '../queue.ts'
import type { ZoneRow } from '../queue.ts'
import { checkExitPin, hasExitPin, verifyTicket } from './place.ts'

const q = {
  zoneByKiosk: db.prepare('SELECT id FROM zones WHERE kiosk_token_hash = ?'),
}

// 코드 마구 누르기 막기: 태블릿마다 1분에 틀린 시도 10번까지
const failures = new Map<string, number[]>()
function checkRate(key: string) {
  const now = Date.now()
  const list = (failures.get(key) ?? []).filter((t) => now - t < 60_000)
  failures.set(key, list)
  if (list.length >= 10) throw new HttpError(429, '잘못 입력한 횟수가 많아요. 1분 뒤에 다시 시도해 주세요.')
}
function addFailure(key: string) {
  failures.set(key, [...(failures.get(key) ?? []), Date.now()])
}

function requireKiosk(req: IncomingMessage): { zone: ZoneRow; key: string } {
  const token = String(req.headers['x-kiosk-token'] ?? '')
  const key = token ? sha256(token) : ''
  const row = key ? (q.zoneByKiosk.get(key) as { id: string } | undefined) : undefined
  const zone = row ? getZone(row.id) : undefined
  if (!zone) throw new HttpError(401, '연결이 끊긴 태블릿이에요. 관광지 관리 화면에서 다시 연결해 주세요.')
  return { zone, key }
}

/** 태블릿 화면에 보여줄 것: 포토존 · 지금 촬영/호출 중인 팀 · 다음 번호들 */
function kioskState(zone: ZoneRow) {
  const now = Date.now()
  const open = openTickets(zone.id)
  const active = open.find(isActive)
  const activeView = active ? ticketView(active, now) : null
  return {
    zone: zoneSummary(zone, now),
    active: activeView
      ? { number: activeView.number, status: activeView.status, partySize: activeView.partySize, deadline: activeView.deadline }
      : null,
    next: open.filter((t) => t.status === 'waiting').slice(0, 5).map((t) => t.number),
  }
}

export async function kioskRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  if (!path.startsWith('/api/kiosk')) return false

  if (method === 'GET' && path === '/api/kiosk') {
    const { zone } = requireKiosk(req)
    send(res, 200, kioskState(zone))
    return true
  }

  // 사용자가 직접 인증 → 지금 차례면 바로 촬영 시작
  if (method === 'POST' && path === '/api/kiosk/checkin') {
    const { zone, key } = requireKiosk(req)
    checkRate(key)
    const v = verifyTicket(zone, await readJson(req))
    if (v.result === 'ok' && v.ticket) {
      const t = sql.ticket.get(v.ticket.id) as { id: string; status: string } | undefined
      if (t?.status === 'called') sql.startShoot.run(Date.now(), t.id)
      afterChange(zone.id)
      const after = ticketView(sql.ticket.get(v.ticket.id) as Parameters<typeof ticketView>[0])
      send(res, 200, { result: 'started', message: '인증됐어요! 촬영을 시작하세요.', number: after.number, deadline: after.deadline })
      return true
    }
    if (v.result === 'invalid') addFailure(key)
    // 다른 사람 예약 정보는 번호까지만 보여줘요
    send(res, 200, { result: v.result, message: v.message, number: v.ticket?.number ?? null })
    return true
  }

  // 태블릿 연결 끊기: 관광지 나가기 비밀번호가 맞아야 해요 (고객이 마음대로 끄지 못하게)
  if (method === 'POST' && path === '/api/kiosk/unlock') {
    const { zone } = requireKiosk(req)
    const pin = (await readJson(req)).pin
    // 비밀번호 없이는 못 나가요 (없으면 관리 화면에서 연결을 끊어야 해요)
    if (!hasExitPin(zone.place_id) || !/^\d{6}$/.test(String(pin ?? ''))) {
      send(res, 200, { ok: false })
      return true
    }
    send(res, 200, { ok: checkExitPin(zone.place_id, pin) })
    return true
  }

  // 촬영 끝 (태블릿의 "촬영 끝" 버튼)
  if (method === 'POST' && path === '/api/kiosk/finish') {
    const { zone } = requireKiosk(req)
    const active = openTickets(zone.id).find((t) => t.status === 'shooting')
    if (!active) throw new HttpError(409, '지금 촬영 중인 팀이 없어요.')
    sql.end.run('done', Date.now(), active.id)
    afterChange(zone.id)
    send(res, 200, { ok: true })
    return true
  }

  throw new HttpError(404, '없는 API예요.')
}
