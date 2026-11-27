// 대기열 규칙 · 데이터 조회 · 실시간 알림
import type { ServerResponse } from 'node:http'
import { db } from './db.ts'

export const MOVE_SEC = 60 // 호출받고 포토존까지 와서 준비하는 평균 시간(초)

export type TicketStatus = 'waiting' | 'called' | 'shooting' | 'done' | 'cancelled' | 'noshow'

export type ZoneRow = {
  id: string
  name: string
  region: string
  address: string
  description: string
  emoji: string
  max_shoot_sec: number
  call_grace_sec: number
  partner_code: string
  partner_pin: string
  place_name: string
  active: number
  accepting: number
}

export type TicketRow = {
  id: string
  zone_id: string
  number: number
  name: string
  party_size: number
  device_id: string
  status: TicketStatus
  created_at: number
  called_at: number | null
  shoot_started_at: number | null
  finished_at: number | null
}

export const sql = {
  allZones: db.prepare('SELECT * FROM zones ORDER BY region, name'),
  activeZones: db.prepare('SELECT * FROM zones WHERE active = 1 ORDER BY region, name'),
  zone: db.prepare('SELECT * FROM zones WHERE id = ?'),
  ticket: db.prepare('SELECT * FROM tickets WHERE id = ?'),
  openTickets: db.prepare(
    "SELECT * FROM tickets WHERE zone_id = ? AND status IN ('waiting', 'called', 'shooting') ORDER BY number",
  ),
  deviceOpenTicket: db.prepare(
    "SELECT id FROM tickets WHERE zone_id = ? AND device_id = ? AND status IN ('waiting', 'called', 'shooting')",
  ),
  nextNumber: db.prepare('SELECT COALESCE(MAX(number), 0) + 1 AS n FROM tickets WHERE zone_id = ? AND created_at >= ?'),
  insertTicket: db.prepare(
    "INSERT INTO tickets (id, zone_id, number, name, party_size, device_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'waiting', ?)",
  ),
  call: db.prepare("UPDATE tickets SET status = 'called', called_at = ? WHERE id = ?"),
  startShoot: db.prepare("UPDATE tickets SET status = 'shooting', shoot_started_at = ? WHERE id = ?"),
  end: db.prepare('UPDATE tickets SET status = ?, finished_at = ? WHERE id = ?'),
  avgShoot: db.prepare(`
    SELECT AVG(finished_at - shoot_started_at) AS avg FROM (
      SELECT finished_at, shoot_started_at FROM tickets
      WHERE zone_id = ? AND status = 'done' AND shoot_started_at IS NOT NULL
      ORDER BY finished_at DESC LIMIT 20
    )`),
  todayStats: db.prepare('SELECT status, COUNT(*) AS n FROM tickets WHERE zone_id = ? AND created_at >= ? GROUP BY status'),
}

export const getZone = (id: string) => sql.zone.get(id) as ZoneRow | undefined
export const getTicket = (id: string) => sql.ticket.get(id) as TicketRow | undefined
export const openTickets = (zoneId: string) => sql.openTickets.all(zoneId) as TicketRow[]
export const isActive = (t: TicketRow) => t.status === 'called' || t.status === 'shooting'

export function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

// 포토존마다 한 번에 한 팀만 촬영한다.
// 1) 촬영 중인 팀이 최대 촬영 시간을 넘기면 자동 종료 (알박기 방지)
// 2) 호출된 팀이 정해진 시간 안에 도착(체크인)하지 않으면 노쇼 처리
// 3) 비어 있으면 대기 1번을 호출
export function advanceZone(zone: ZoneRow, now = Date.now()): boolean {
  let changed = false
  for (const t of openTickets(zone.id)) {
    if (t.status === 'shooting' && now - (t.shoot_started_at ?? now) >= zone.max_shoot_sec * 1000) {
      sql.end.run('done', now, t.id)
      changed = true
    } else if (t.status === 'called' && now - (t.called_at ?? now) >= zone.call_grace_sec * 1000) {
      sql.end.run('noshow', now, t.id)
      changed = true
    }
  }
  const open = openTickets(zone.id)
  if (!open.some(isActive)) {
    const next = open.find((t) => t.status === 'waiting')
    if (next) {
      sql.call.run(now, next.id)
      changed = true
    }
  }
  return changed
}

export function avgShootSec(zone: ZoneRow) {
  const row = sql.avgShoot.get(zone.id) as { avg: number | null }
  if (row.avg === null) return Math.round(zone.max_shoot_sec * 0.6)
  return Math.max(15, Math.round(row.avg / 1000)) // 너무 짧은 기록 때문에 0초가 되지 않도록
}

/** 지금 촬영/호출 중인 팀이 자리를 비우기까지 남은 예상 시간(초) */
function activeRemainingSec(zone: ZoneRow, active: TicketRow | undefined, now: number) {
  if (!active) return 0
  if (active.status === 'shooting') {
    const elapsed = (now - (active.shoot_started_at ?? now)) / 1000
    return Math.max(0, Math.min(zone.max_shoot_sec, avgShootSec(zone)) - elapsed)
  }
  return MOVE_SEC / 2 + avgShootSec(zone)
}

function congestionOf(waitingCount: number) {
  if (waitingCount <= 2) return 'low'
  if (waitingCount <= 7) return 'mid'
  return 'high'
}

export function zoneSummary(zone: ZoneRow, now = Date.now()) {
  const open = openTickets(zone.id)
  const waiting = open.filter((t) => t.status === 'waiting')
  const active = open.find(isActive)
  const cycleSec = avgShootSec(zone) + MOVE_SEC
  return {
    id: zone.id,
    name: zone.name,
    placeName: zone.place_name,
    region: zone.region,
    address: zone.address,
    description: zone.description,
    emoji: zone.emoji,
    maxShootSec: zone.max_shoot_sec,
    callGraceSec: zone.call_grace_sec,
    accepting: zone.accepting === 1,
    avgShootSec: avgShootSec(zone),
    waitingCount: waiting.length,
    nowServing: active ? { number: active.number, status: active.status } : null,
    estWaitSec: Math.round(waiting.length * cycleSec + activeRemainingSec(zone, active, now)),
    congestion: congestionOf(waiting.length),
  }
}

export function ticketView(t: TicketRow, now = Date.now()) {
  const zone = getZone(t.zone_id)!
  const open = openTickets(zone.id)
  const active = open.find(isActive)
  const waitingAhead = open.filter((o) => o.status === 'waiting' && o.number < t.number).length
  const cycleSec = avgShootSec(zone) + MOVE_SEC
  const isWaiting = t.status === 'waiting'
  let deadline: number | null = null
  if (t.status === 'called') deadline = (t.called_at ?? now) + zone.call_grace_sec * 1000
  if (t.status === 'shooting') deadline = (t.shoot_started_at ?? now) + zone.max_shoot_sec * 1000
  return {
    id: t.id,
    number: t.number,
    name: t.name,
    partySize: t.party_size,
    status: t.status,
    createdAt: t.created_at,
    calledAt: t.called_at,
    shootStartedAt: t.shoot_started_at,
    finishedAt: t.finished_at,
    deadline,
    peopleAhead: isWaiting ? waitingAhead + (active ? 1 : 0) : 0,
    estWaitSec: isWaiting ? Math.round(waitingAhead * cycleSec + activeRemainingSec(zone, active, now)) : 0,
    zone: zoneSummary(zone, now),
  }
}

export function todayStats(zoneId: string) {
  return Object.fromEntries(
    (sql.todayStats.all(zoneId, startOfToday()) as { status: string; n: number }[]).map((r) => [r.status, r.n]),
  )
}

// ───────── 실시간 알림 (SSE) ─────────
export const sseClients = new Set<ServerResponse>()

export function broadcast() {
  const msg = `event: update\ndata: ${Date.now()}\n\n`
  for (const res of sseClients) res.write(msg)
}

/** 데이터를 바꾼 뒤: 대기열을 한 번 진행시키고 모든 화면에 알림 */
export function afterChange(zoneId: string) {
  const zone = getZone(zoneId)
  if (zone) advanceZone(zone)
  broadcast()
}
