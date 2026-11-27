// 관광지 파트너용 API: 제휴 신청 · 로그인 · 내 포토존 현장 관리
import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import { db } from '../db.ts'
import { hashPin, verifyPin, newToken } from '../auth.ts'
import { HttpError, send, readJson, text, int } from '../http.ts'
import type { Ctx } from '../http.ts'
import {
  sql, getZone, getTicket, openTickets, isActive, zoneSummary, ticketView, todayStats, afterChange,
} from '../queue.ts'
import type { ZoneRow } from '../queue.ts'

export const REGIONS = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주']

export type ApplicationRow = {
  id: string
  place_name: string
  zone_name: string
  region: string
  address: string
  description: string
  emoji: string
  max_shoot_sec: number
  call_grace_sec: number
  contact_name: string
  contact_phone: string
  contact_email: string
  pin_hash: string
  status: 'pending' | 'approved' | 'rejected'
  reject_reason: string | null
  zone_id: string | null
  created_at: number
  reviewed_at: number | null
}

const q = {
  insertApplication: db.prepare(`
    INSERT INTO partner_applications
      (id, place_name, zone_name, region, address, description, emoji, max_shoot_sec, call_grace_sec,
       contact_name, contact_phone, contact_email, pin_hash, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`),
  application: db.prepare('SELECT * FROM partner_applications WHERE id = ?'),
  zoneByCode: db.prepare('SELECT * FROM zones WHERE partner_code = ?'),
  insertSession: db.prepare('INSERT INTO partner_sessions (token, zone_id, created_at) VALUES (?, ?, ?)'),
  session: db.prepare('SELECT zone_id FROM partner_sessions WHERE token = ? AND created_at > ?'),
  deleteSession: db.prepare('DELETE FROM partner_sessions WHERE token = ?'),
  updateSettings: db.prepare(
    'UPDATE zones SET description = ?, max_shoot_sec = ?, call_grace_sec = ?, accepting = ? WHERE id = ?',
  ),
}

const SESSION_MS = 1000 * 60 * 60 * 12 // 로그인 유지 12시간

/** 신청자가 볼 수 있는 신청 상태 (연락처·PIN은 빼고) */
export function applicationStatus(a: ApplicationRow) {
  const zone = a.zone_id ? getZone(a.zone_id) : undefined
  return {
    id: a.id,
    placeName: a.place_name,
    zoneName: a.zone_name,
    region: a.region,
    status: a.status,
    rejectReason: a.reject_reason,
    partnerCode: a.status === 'approved' ? (zone?.partner_code ?? null) : null,
    createdAt: a.created_at,
    reviewedAt: a.reviewed_at,
  }
}

function bearer(req: IncomingMessage) {
  const h = req.headers.authorization ?? ''
  return h.startsWith('Bearer ') ? h.slice(7) : ''
}

function requirePartnerZone(req: IncomingMessage): ZoneRow {
  const row = q.session.get(bearer(req), Date.now() - SESSION_MS) as { zone_id: string } | undefined
  if (!row) throw new HttpError(401, '로그인이 필요해요.')
  const zone = getZone(row.zone_id)
  if (!zone) throw new HttpError(401, '로그인이 필요해요.')
  if (zone.active !== 1) throw new HttpError(403, '운영자가 이 포토존의 서비스를 중지했어요. 포테이토에 문의해 주세요.')
  return zone
}

export async function partnerRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  let m: RegExpMatchArray | null

  // ── 제휴 신청 ──
  if (method === 'POST' && path === '/api/partner/applications') {
    const b = await readJson(req)
    const region = String(b.region ?? '')
    if (!REGIONS.includes(region)) throw new HttpError(400, '지역을 선택해 주세요.')
    const phone = text(b, 'contactPhone', '연락처', 9, 15)
    if (!/^[0-9-]+$/.test(phone)) throw new HttpError(400, '연락처는 숫자와 - 만 입력해 주세요.')
    const email = text(b, 'contactEmail', '이메일', 0, 80)
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, '이메일 형식이 올바르지 않아요.')
    const pin = String(b.pin ?? '')
    if (!/^\d{4,8}$/.test(pin)) throw new HttpError(400, 'PIN은 숫자 4~8자리로 정해 주세요.')

    const id = randomUUID()
    q.insertApplication.run(
      id,
      text(b, 'placeName', '관광지(기관) 이름', 1, 40),
      text(b, 'zoneName', '포토존 이름', 1, 40),
      region,
      text(b, 'address', '주소', 1, 100),
      text(b, 'description', '소개', 0, 100),
      text(b, 'emoji', '아이콘', 0, 8) || '📸',
      int(b, 'maxShootSec', '최대 촬영 시간(초)', 30, 600, 120),
      int(b, 'callGraceSec', '도착 대기 시간(초)', 60, 1800, 300),
      text(b, 'contactName', '담당자 이름', 1, 20),
      phone,
      email,
      hashPin(pin),
      Date.now(),
    )
    send(res, 201, applicationStatus(q.application.get(id) as ApplicationRow))
    return true
  }

  if (method === 'GET' && (m = path.match(/^\/api\/partner\/applications\/([\w-]+)$/))) {
    const a = q.application.get(m[1]) as ApplicationRow | undefined
    if (!a) throw new HttpError(404, '신청서를 찾을 수 없어요.')
    send(res, 200, applicationStatus(a))
    return true
  }

  // ── 로그인 / 로그아웃 ──
  if (method === 'POST' && path === '/api/partner/login') {
    const b = await readJson(req)
    const code = String(b.code ?? '').trim().toUpperCase()
    const zone = q.zoneByCode.get(code) as ZoneRow | undefined
    if (!zone || !verifyPin(String(b.pin ?? ''), zone.partner_pin)) {
      throw new HttpError(401, '파트너 코드 또는 PIN이 올바르지 않아요.')
    }
    if (zone.active !== 1) throw new HttpError(403, '운영자가 이 포토존의 서비스를 중지했어요. 포테이토에 문의해 주세요.')
    const token = newToken()
    q.insertSession.run(token, zone.id, Date.now())
    send(res, 200, { token, zone: zoneSummary(zone) })
    return true
  }

  if (method === 'POST' && path === '/api/partner/logout') {
    q.deleteSession.run(bearer(req))
    send(res, 200, { ok: true })
    return true
  }

  // ── 내 포토존 현장 관리 ──
  if (method === 'GET' && path === '/api/partner/zone') {
    const zone = requirePartnerZone(req)
    send(res, 200, {
      zone: zoneSummary(zone),
      partnerCode: zone.partner_code,
      queue: openTickets(zone.id).map((t) => ticketView(t)),
      stats: todayStats(zone.id),
    })
    return true
  }

  if (method === 'PATCH' && path === '/api/partner/zone') {
    const zone = requirePartnerZone(req)
    const b = await readJson(req)
    q.updateSettings.run(
      b.description === undefined ? zone.description : text(b, 'description', '소개', 0, 100),
      int(b, 'maxShootSec', '최대 촬영 시간(초)', 30, 600, zone.max_shoot_sec),
      int(b, 'callGraceSec', '도착 대기 시간(초)', 60, 1800, zone.call_grace_sec),
      b.accepting === undefined ? zone.accepting : b.accepting ? 1 : 0,
      zone.id,
    )
    afterChange(zone.id)
    send(res, 200, zoneSummary(getZone(zone.id)!))
    return true
  }

  if (method === 'POST' && path === '/api/partner/call-next') {
    const zone = requirePartnerZone(req)
    const active = openTickets(zone.id).find(isActive)
    if (active) sql.end.run(active.status === 'shooting' ? 'done' : 'noshow', Date.now(), active.id)
    afterChange(zone.id)
    send(res, 200, { ok: true })
    return true
  }

  if (method === 'POST' && (m = path.match(/^\/api\/partner\/tickets\/([\w-]+)\/(checkin|finish|noshow)$/))) {
    const zone = requirePartnerZone(req)
    const t = getTicket(m[1])
    if (!t || t.zone_id !== zone.id) throw new HttpError(404, '내 포토존의 예약이 아니에요.')
    const now = Date.now()
    if (m[2] === 'checkin') {
      if (t.status !== 'called') throw new HttpError(409, '호출된 팀만 촬영을 시작할 수 있어요.')
      sql.startShoot.run(now, t.id)
    } else if (m[2] === 'finish') {
      if (t.status !== 'shooting') throw new HttpError(409, '촬영 중인 팀만 종료할 수 있어요.')
      sql.end.run('done', now, t.id)
    } else {
      if (t.status !== 'waiting' && t.status !== 'called') throw new HttpError(409, '대기/호출 중인 팀만 제외할 수 있어요.')
      sql.end.run('noshow', now, t.id)
    }
    afterChange(zone.id)
    send(res, 200, { ok: true })
    return true
  }

  return false
}
