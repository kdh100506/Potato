// 관광지 관리자 API (로그인 필요)
//  - 제휴 요청 보내기 · 결과 확인 (아무 계정이나)
//  - 포토존 등록 · 현재 상태 · 예약 목록 · 현장 운영 (관광지 관리자 권한이 있는 계정)
//  - 사용자 QR 스캔으로 예약 본인 확인
import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import { db } from '../db.ts'
import { HttpError, send, readJson, text, int } from '../http.ts'
import type { Ctx, Body } from '../http.ts'
import { requireUser } from '../session.ts'
import { removeImage, saveImage } from '../uploads.ts'
import { hashPassword, newInviteCode, newToken, sha256, verifyPassword } from '../auth.ts'
import type { UserRow } from '../session.ts'
import {
  sql, getZone, getTicket, openTickets, isActive, zoneSummary, ticketView, todayStats, afterChange, broadcast,
} from '../queue.ts'
import type { ZoneRow, TicketRow } from '../queue.ts'
import { fq, facilityView, placeFacilities, readFacility } from '../facilities.ts'
import { readOperation } from '../operation.ts'
import type { FacilityRow } from '../facilities.ts'

export const REGIONS = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주']

/** 관광지 종류 (화면의 src/utils/categories.ts 와 같은 목록) */
export const CATEGORIES = ['nature', 'sea', 'heritage', 'culture', 'city', 'park', 'village', 'theme', 'etc']

export type PlaceRow = {
  id: string
  name: string
  region: string
  category: string
  lat: number | null
  lng: number | null
  address: string
  contact_name: string
  contact_phone: string
  contact_email: string
  partner_code: string
  active: number
  created_at: number
}

export type ApplicationRow = {
  id: string
  user_id: string | null
  place_name: string
  region: string
  category: string
  lat: number | null
  lng: number | null
  address: string
  message: string
  contact_name: string
  contact_phone: string
  contact_email: string
  status: 'pending' | 'approved' | 'rejected'
  reject_reason: string | null
  place_id: string | null
  created_at: number
  reviewed_at: number | null
}

const q = {
  insertApplication: db.prepare(`
    INSERT INTO place_applications
      (id, user_id, place_name, region, address, message, contact_name, contact_phone, contact_email, pin_hash, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'pending', ?)`),
  application: db.prepare('SELECT * FROM place_applications WHERE id = ?'),
  myApplications: db.prepare('SELECT * FROM place_applications WHERE user_id = ? ORDER BY created_at DESC'),
  myPending: db.prepare("SELECT 1 FROM place_applications WHERE user_id = ? AND status = 'pending'"),
  place: db.prepare('SELECT * FROM places WHERE id = ?'),
  insertZone: db.prepare(`
    INSERT INTO zones (id, place_id, name, region, address, description, emoji, tags, max_shoot_sec, call_grace_sec, active, accepting, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`),
  updateZone: db.prepare(
    'UPDATE zones SET name = ?, address = ?, emoji = ?, tags = ?, description = ?, max_shoot_sec = ?, call_grace_sec = ?, accepting = ?, active = ? WHERE id = ?',
  ),
  deleteZoneTickets: db.prepare('DELETE FROM tickets WHERE zone_id = ?'),
  deleteZone: db.prepare('DELETE FROM zones WHERE id = ?'),
  setPhoto: db.prepare('UPDATE zones SET photo_url = ? WHERE id = ?'),
  setBanner: db.prepare('UPDATE zones SET banner_url = ? WHERE id = ?'),
  setLocation: db.prepare('UPDATE zones SET lat = ?, lng = ? WHERE id = ?'),
  setZoneOperation: db.prepare('UPDATE zones SET open_time = ?, close_time = ?, maintenance = ?, maintenance_note = ?, closed_days = ? WHERE id = ?'),
  deleteZoneReviews: db.prepare('DELETE FROM reviews WHERE zone_id = ?'),
  deleteZoneInquiries: db.prepare('DELETE FROM inquiries WHERE zone_id = ?'),
  updateApplication: db.prepare(
    'UPDATE place_applications SET place_name = ?, region = ?, address = ?, message = ?, contact_name = ?, contact_phone = ?, contact_email = ? WHERE id = ?',
  ),
  setApplicationCategory: db.prepare('UPDATE place_applications SET category = ? WHERE id = ?'),
  setPlaceCategory: db.prepare('UPDATE places SET category = ? WHERE id = ?'),
  setPlaceLocation: db.prepare('UPDATE places SET lat = ?, lng = ? WHERE id = ?'),
  setApplicationLocation: db.prepare('UPDATE place_applications SET lat = ?, lng = ? WHERE id = ?'),
  deleteApplication: db.prepare('DELETE FROM place_applications WHERE id = ?'),
  updatePlace: db.prepare(
    'UPDATE places SET name = ?, region = ?, address = ?, contact_name = ?, contact_phone = ?, contact_email = ? WHERE id = ?',
  ),
  userByUsername: db.prepare('SELECT * FROM users WHERE username = ?'),
  user: db.prepare('SELECT * FROM users WHERE id = ?'),
  members: db.prepare("SELECT * FROM users WHERE place_id = ? ORDER BY CASE place_role WHEN 'admin' THEN 0 ELSE 1 END, created_at"),
  setMember: db.prepare('UPDATE users SET place_id = ?, place_role = ? WHERE id = ?'),
  setInvite: db.prepare('UPDATE places SET invite_code = ? WHERE id = ?'),
  setKiosk: db.prepare('UPDATE zones SET kiosk_token_hash = ? WHERE id = ?'),
  setExitPin: db.prepare('UPDATE places SET exit_pin_hash = ? WHERE id = ?'),
  kioskConnectedInPlace: db.prepare('SELECT 1 FROM zones WHERE place_id = ? AND kiosk_token_hash IS NOT NULL LIMIT 1'),
  exitPin: db.prepare('SELECT exit_pin_hash FROM places WHERE id = ?'),
  ticketByCode: db.prepare(
    "SELECT * FROM tickets WHERE zone_id = ? AND checkin_code = ? AND status IN ('waiting', 'called', 'shooting')",
  ),
}

export function validateContact(b: Body) {
  const phone = text(b, 'contactPhone', '연락처', 9, 15)
  if (!/^[0-9-]+$/.test(phone)) throw new HttpError(400, '연락처는 숫자와 - 만 입력해 주세요.')
  const email = text(b, 'contactEmail', '이메일', 0, 80)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, '이메일 형식이 올바르지 않아요.')
  return { name: text(b, 'contactName', '담당자 이름', 1, 20), phone, email }
}

export function validateRegion(b: Body) {
  const region = String(b.region ?? '')
  if (!REGIONS.includes(region)) throw new HttpError(400, '주소를 검색해서 골라 주세요. 주소로 지역이 정해져요.')
  return region
}

export function validateCategory(b: Body) {
  const category = String(b.category ?? '')
  if (!CATEGORIES.includes(category)) throw new HttpError(400, '관광지 종류를 골라 주세요.')
  return category
}

/** 요청한 계정이 보는 제휴 요청 상태 */
function applicationStatus(a: ApplicationRow) {
  return {
    id: a.id,
    placeName: a.place_name,
    region: a.region,
    category: a.category,
    location: a.lat !== null && a.lng !== null ? { lat: a.lat, lng: a.lng } : null,
    address: a.address,
    message: a.message,
    contactName: a.contact_name,
    contactPhone: a.contact_phone,
    contactEmail: a.contact_email,
    status: a.status,
    rejectReason: a.reject_reason,
    placeId: a.place_id,
    createdAt: a.created_at,
    reviewedAt: a.reviewed_at,
  }
}

function placeInfo(p: PlaceRow) {
  return {
    id: p.id,
    name: p.name,
    region: p.region,
    category: p.category,
    location: p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null,
    address: p.address,
    contactName: p.contact_name,
    contactPhone: p.contact_phone,
    contactEmail: p.contact_email,
  }
}

/** 관광지 정보 입력 검사 (관광지 관리자 · 서비스 관리자 공통) */
export function validatePlaceInfo(b: Body) {
  const contact = validateContact(b)
  return {
    name: text(b, 'name', '관광지(기관) 이름', 1, 40),
    region: validateRegion(b),
    category: validateCategory(b),
    location: b.location === undefined || b.location === null ? ([null, null] as [null, null]) : readLocation(b),
    address: text(b, 'address', '주소', 1, 100),
    contactName: contact.name,
    contactPhone: contact.phone,
    contactEmail: contact.email,
  }
}

/** 진행 중(대기·호출·촬영) 예약이 있으면 지울 수 없음 */
export function assertNoOpenTickets(zoneIds: string[]) {
  const n = zoneIds.reduce((sum, id) => sum + openTickets(id).length, 0)
  if (n > 0) throw new HttpError(409, `진행 중인 예약이 ${n}건 있어서 지울 수 없어요. 예약을 먼저 받지 않도록 하고, 남은 예약이 끝난 뒤 지워 주세요.`)
}

const ICON_RULE = /^[a-z0-9_]{1,40}$/

/** 지도 위치: { lat, lng } 또는 null(위치 지우기). 대한민국 근처만 받음 */
export function readLocation(b: Body): [number | null, number | null] {
  const loc = b.location as { lat?: unknown; lng?: unknown } | null | undefined
  if (loc === null) return [null, null]
  const lat = Number(loc?.lat)
  const lng = Number(loc?.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 32 || lat > 39.5 || lng < 123.5 || lng > 132.5) {
    throw new HttpError(400, '지도 위치가 올바르지 않아요. 대한민국 안에서 골라 주세요.')
  }
  return [Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6]
}

/** 안내 태그: 최대 6개, 각 1~12자, 중복 없이 */
function readTags(b: Body): string[] {
  if (!Array.isArray(b.tags)) throw new HttpError(400, '안내 태그 형식이 올바르지 않아요.')
  const tags = [...new Set(b.tags.map((t) => String(t).trim()).filter(Boolean))]
  if (tags.length > 6) throw new HttpError(400, '안내 태그는 6개까지 달 수 있어요.')
  if (tags.some((t) => t.length > 12)) throw new HttpError(400, '안내 태그는 12자 이내로 적어 주세요.')
  return tags
}

/** 관광지에 소속시킬 수 있는 계정인지 (관리자 · 직원 공통) */
export function grantablePlaceUser(username: string): UserRow {
  const u = q.userByUsername.get(username.trim().toLowerCase()) as UserRow | undefined
  if (!u) throw new HttpError(404, `'${username.trim()}' 아이디의 계정이 없어요. 먼저 회원가입해야 해요.`)
  if (u.role === 'master') throw new HttpError(409, '서비스 관리자 계정은 관광지에 소속될 수 없어요.')
  if (u.place_id) {
    const p = q.place.get(u.place_id) as PlaceRow | undefined
    throw new HttpError(409, `이미 '${p?.name ?? '다른 관광지'}'에 소속된 계정이에요.`)
  }
  return u
}

// 나가기 비밀번호 확인 (틀린 횟수 제한: 관광지마다 1분에 5번)
const exitFailures = new Map<string, number[]>()
/** 나가기 비밀번호를 정했는지 */
export const hasExitPin = (placeId: string) => !!(q.exitPin.get(placeId) as { exit_pin_hash: string | null } | undefined)?.exit_pin_hash

export function checkExitPin(placeId: string, pin: unknown): boolean {
  const row = q.exitPin.get(placeId) as { exit_pin_hash: string | null } | undefined
  if (!row?.exit_pin_hash) return true // 설정 안 했으면 그냥 나갈 수 있어요
  if (pin === undefined || pin === '') return false // 비밀번호가 있는지만 물어볼 때 (틀린 횟수로 안 셈)
  const now = Date.now()
  const list = (exitFailures.get(placeId) ?? []).filter((t) => now - t < 60_000)
  if (list.length >= 5) throw new HttpError(429, '여러 번 틀렸어요. 1분 뒤에 다시 시도해 주세요.')
  const ok = /^\d{6}$/.test(String(pin ?? '')) && verifyPassword(String(pin), row.exit_pin_hash)
  if (!ok) exitFailures.set(placeId, [...list, now])
  return ok
}

export const memberView = (u: UserRow) => ({ id: u.id, username: u.username, name: u.name, placeRole: u.place_role })

/** 관광지 관리자만 (직원은 안 됨) */
function requirePlaceAdmin(user: UserRow) {
  if (user.place_role !== 'admin') throw new HttpError(403, '관광지 관리자만 할 수 있어요. 관리자에게 요청해 주세요.')
}

/** 관광지 관리자 또는 직원 계정 + 그 관광지 */
export function requirePlace(req: IncomingMessage): { user: UserRow; place: PlaceRow } {
  const user = requireUser(req)
  const place = user.place_id ? (q.place.get(user.place_id) as PlaceRow | undefined) : undefined
  if (!place) throw new HttpError(403, '관광지 관리 권한이 없는 계정이에요. 제휴를 요청하거나 관광지 관리자에게 직원 추가를 요청해 주세요.')
  if (place.active !== 1) throw new HttpError(403, '서비스 관리자가 이 관광지의 제휴를 중지했어요. 포테이토에 문의해 주세요.')
  return { user, place }
}

function requireMyZone(place: PlaceRow, zoneId: string): ZoneRow {
  const zone = getZone(zoneId)
  if (!zone || zone.place_id !== place.id) throw new HttpError(404, '우리 관광지의 포토존이 아니에요.')
  return zone
}

function requireMyTicket(place: PlaceRow, ticketId: string): TicketRow {
  const t = getTicket(ticketId)
  if (!t) throw new HttpError(404, '예약을 찾을 수 없어요.')
  requireMyZone(place, t.zone_id)
  return t
}

/** QR 스캔 결과 판정: 이 포토존에서, 지금 차례인 예약인가? */
export function verifyTicket(zone: ZoneRow, body: Body) {
  const raw = String(body.qr ?? body.code ?? '').trim()
  let t: TicketRow | undefined
  const qr = raw.match(/^potato:([\w-]+)\.(\d{6})$/)
  if (qr) {
    t = getTicket(qr[1])
    if (t && t.checkin_code !== qr[2]) t = undefined
  } else if (/^\d{6}$/.test(raw)) {
    t = q.ticketByCode.get(zone.id, raw) as TicketRow | undefined
  }
  if (!t) return { result: 'invalid', message: '포테이토 예약 QR이 아니거나 인증 코드가 맞지 않아요.' }

  const view = ticketView(t)
  if (t.zone_id !== zone.id) {
    return { result: 'wrong_zone', message: `다른 포토존(${view.zone.name})의 예약이에요.`, ticket: view }
  }
  switch (t.status) {
    case 'called':
      return { result: 'ok', message: '예약한 분이 맞아요. 지금 차례예요.', ticket: view, code: t.checkin_code }
    case 'waiting':
      return { result: 'not_yet', message: `아직 차례가 아니에요. 앞에 ${view.peopleAhead}팀이 있어요.`, ticket: view }
    case 'shooting':
      return { result: 'already', message: '이미 인증하고 촬영 중인 예약이에요.', ticket: view }
    default:
      return { result: 'expired', message: '이미 끝났거나 취소된 예약이에요.', ticket: view }
  }
}

export async function placeRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  if (!path.startsWith('/api/place/')) return false
  let m: RegExpMatchArray | null

  // ── 제휴 요청 (로그인한 계정 누구나) ──
  if (method === 'POST' && path === '/api/place/applications') {
    const user = requireUser(req)
    if (user.place_id) throw new HttpError(409, '이미 관광지 관리자 권한이 있는 계정이에요.')
    if (q.myPending.get(user.id)) throw new HttpError(409, '확인 중인 제휴 요청이 이미 있어요. 결과가 나오면 다시 요청해 주세요.')
    const b = await readJson(req)
    const contact = validateContact(b)
    const category = validateCategory(b)
    const id = randomUUID()
    q.insertApplication.run(
      id,
      user.id,
      text(b, 'placeName', '관광지(기관) 이름', 1, 40),
      validateRegion(b),
      text(b, 'address', '주소', 1, 100),
      text(b, 'message', '소개', 0, 300),
      contact.name,
      contact.phone,
      contact.email,
      Date.now(),
    )
    q.setApplicationCategory.run(category, id)
    if (b.location) q.setApplicationLocation.run(...readLocation(b), id)
    send(res, 201, applicationStatus(q.application.get(id) as ApplicationRow))
    return true
  }

  if (method === 'GET' && path === '/api/place/applications') {
    const user = requireUser(req)
    send(res, 200, (q.myApplications.all(user.id) as ApplicationRow[]).map(applicationStatus))
    return true
  }

  if ((m = path.match(/^\/api\/place\/applications\/([\w-]+)$/))) {
    const user = requireUser(req)
    const a = q.application.get(m[1]) as ApplicationRow | undefined
    if (!a || a.user_id !== user.id) throw new HttpError(404, '제휴 요청을 찾을 수 없어요.')

    if (method === 'GET') {
      send(res, 200, applicationStatus(a))
      return true
    }
    if (a.status !== 'pending') throw new HttpError(409, '이미 처리된 요청은 바꿀 수 없어요.')

    // 확인 중인 요청 수정
    if (method === 'PATCH') {
      const b = await readJson(req)
      const contact = validateContact(b)
      const category = validateCategory(b)
      q.updateApplication.run(
        text(b, 'placeName', '관광지(기관) 이름', 1, 40),
        validateRegion(b),
        text(b, 'address', '주소', 1, 100),
        text(b, 'message', '소개', 0, 300),
        contact.name,
        contact.phone,
        contact.email,
        a.id,
      )
      q.setApplicationCategory.run(category, a.id)
      q.setApplicationLocation.run(...(b.location ? readLocation(b) : [null, null]), a.id)
      send(res, 200, applicationStatus(q.application.get(a.id) as ApplicationRow))
      return true
    }
    // 확인 중인 요청 취소(삭제)
    if (method === 'DELETE') {
      q.deleteApplication.run(a.id)
      send(res, 200, { ok: true })
      return true
    }
  }

  // ── 여기부터 관광지 관리자 권한 필요 ──
  const { user, place } = requirePlace(req)

  // 내 관광지 + 포토존별 현재 상태
  if (method === 'GET' && path === '/api/place/me') {
    const now = Date.now()
    const zones = (sql.placeZones.all(place.id) as ZoneRow[]).map((z) => ({ ...zoneSummary(z, now), today: todayStats(z.id) }))
    const hasExitPin = !!(q.exitPin.get(place.id) as { exit_pin_hash: string | null }).exit_pin_hash
    send(res, 200, { place: placeInfo(place), zones, facilities: placeFacilities(place.id), role: user.place_role, hasExitPin })
    return true
  }

  // ── 직원 관리 (관광지 관리자만) ──
  // 나가기 비밀번호 정하기 · 없애기 (관리자만) / 확인 (직원도)
  if (path === '/api/place/exit-pin') {
    if (method === 'PUT') {
      requirePlaceAdmin(user)
      const pin = String((await readJson(req)).pin ?? '')
      if (!/^\d{6}$/.test(pin)) throw new HttpError(400, '나가기 비밀번호는 숫자 6자리로 정해 주세요.')
      q.setExitPin.run(hashPassword(pin), place.id)
      send(res, 200, { ok: true })
      return true
    }
    if (method === 'DELETE') {
      requirePlaceAdmin(user)
      // 태블릿은 이 비밀번호로만 끌 수 있어서, 연결된 태블릿이 있으면 못 없애요
      if (q.kioskConnectedInPlace.get(place.id)) throw new HttpError(409, '셀프 인증 태블릿이 연결돼 있어 나가기 비밀번호를 없앨 수 없어요. 태블릿 연결을 먼저 끊어 주세요.')
      q.setExitPin.run(null, place.id)
      send(res, 200, { ok: true })
      return true
    }
  }
  if (method === 'POST' && path === '/api/place/exit-pin/check') {
    send(res, 200, { ok: checkExitPin(place.id, (await readJson(req)).pin) })
    return true
  }

  // 기관 코드 보기 (없으면 처음 발급) · 다시 발급 (예전 코드는 못 써요)
  if ((method === 'GET' || method === 'POST') && path === '/api/place/invite') {
    requirePlaceAdmin(user)
    let code = (q.place.get(place.id) as PlaceRow & { invite_code: string | null }).invite_code
    if (!code || method === 'POST') {
      code = newInviteCode()
      q.setInvite.run(code, place.id)
    }
    send(res, 200, { code })
    return true
  }

  if (method === 'GET' && path === '/api/place/members') {
    requirePlaceAdmin(user)
    send(res, 200, (q.members.all(place.id) as UserRow[]).map(memberView))
    return true
  }
  if (method === 'POST' && path === '/api/place/members') {
    requirePlaceAdmin(user)
    const u = grantablePlaceUser(String((await readJson(req)).username ?? ''))
    q.setMember.run(place.id, 'staff', u.id)
    send(res, 201, memberView(q.user.get(u.id) as UserRow))
    return true
  }
  if (method === 'DELETE' && (m = path.match(/^\/api\/place\/members\/([\w-]+)$/))) {
    requirePlaceAdmin(user)
    const u = q.user.get(m[1]) as UserRow | undefined
    if (!u || u.place_id !== place.id) throw new HttpError(404, '우리 관광지 직원이 아니에요.')
    if (u.place_role !== 'staff') throw new HttpError(403, '관광지 관리자 권한은 서비스 관리자만 회수할 수 있어요.')
    q.setMember.run(null, 'admin', u.id)
    send(res, 200, { ok: true })
    return true
  }

  // 우리 관광지 정보 수정
  if (method === 'PATCH' && path === '/api/place/me') {
    requirePlaceAdmin(user)
    const p = validatePlaceInfo(await readJson(req))
    q.updatePlace.run(p.name, p.region, p.address, p.contactName, p.contactPhone, p.contactEmail, place.id)
    q.setPlaceCategory.run(p.category, place.id)
    q.setPlaceLocation.run(...p.location, place.id)
    broadcast()
    send(res, 200, { place: placeInfo(q.place.get(place.id) as PlaceRow) })
    return true
  }

  // ── 시설 (편의시설 · 관리시설) — 관리자 · 직원 모두 ──
  if (method === 'POST' && path === '/api/place/facilities') {
    const b = await readJson(req)
    const f = readFacility(b)
    const [lat, lng] = readLocation(b)
    const id = `f${Date.now().toString(36)}`
    fq.insert.run(id, place.id, f.kind, f.name, f.description, lat, lng, Date.now())
    broadcast()
    send(res, 201, facilityView(fq.get.get(id) as FacilityRow))
    return true
  }
  // 운영 시간 · 점검 중 (포토존 · 시설)
  if (method === 'PATCH' && (m = path.match(/^\/api\/place\/(zones|facilities)\/([\w-]+)\/operation$/))) {
    const b = await readJson(req)
    if (m[1] === 'zones') {
      const zone = requireMyZone(place, m[2])
      const o = readOperation(b, zone)
      q.setZoneOperation.run(o.open_time, o.close_time, o.maintenance, o.maintenance_note, o.closed_days, zone.id)
      afterChange(zone.id)
      send(res, 200, zoneSummary(getZone(zone.id)!))
    } else {
      const row = fq.get.get(m[2]) as FacilityRow | undefined
      if (!row || row.place_id !== place.id) throw new HttpError(404, '우리 관광지의 시설이 아니에요.')
      const o = readOperation(b, row)
      fq.setOperation.run(o.open_time, o.close_time, o.maintenance, o.maintenance_note, o.closed_days, row.id)
      broadcast()
      send(res, 200, facilityView(fq.get.get(row.id) as FacilityRow))
    }
    return true
  }
  if ((method === 'PATCH' || method === 'DELETE') && (m = path.match(/^\/api\/place\/facilities\/([\w-]+)$/))) {
    const row = fq.get.get(m[1]) as FacilityRow | undefined
    if (!row || row.place_id !== place.id) throw new HttpError(404, '우리 관광지의 시설이 아니에요.')
    if (method === 'DELETE') {
      fq.delete.run(row.id)
      broadcast()
      send(res, 200, { ok: true })
      return true
    }
    const b = await readJson(req)
    const f = readFacility(b)
    const [lat, lng] = readLocation(b)
    fq.update.run(f.kind, f.name, f.description, lat, lng, row.id)
    broadcast()
    send(res, 200, facilityView(fq.get.get(row.id) as FacilityRow))
    return true
  }

  // 포토존 등록
  if (method === 'POST' && path === '/api/place/zones') {
    const b = await readJson(req)
    const id = `z${Date.now().toString(36)}`
    q.insertZone.run(
      id,
      place.id,
      text(b, 'name', '포토존 이름', 1, 40),
      place.region,
      text(b, 'address', '위치', 0, 100) || place.address,
      text(b, 'description', '소개', 0, 100),
      /^[a-z0-9_]{1,40}$/.test(String(b.icon ?? '')) ? String(b.icon) : 'photo_camera',
      JSON.stringify(b.tags === undefined ? [] : readTags(b)),
      int(b, 'maxShootSec', '최대 촬영 시간(초)', 30, 600, 120),
      int(b, 'callGraceSec', '도착 대기 시간(초)', 60, 1800, 300),
      Date.now(),
    )
    if (b.location !== undefined && b.location !== null) q.setLocation.run(...readLocation(b), id)
    broadcast()
    send(res, 201, zoneSummary(getZone(id)!))
    return true
  }

  // 포토존 하나: 상태 + 예약 목록
  if (method === 'GET' && (m = path.match(/^\/api\/place\/zones\/([\w-]+)$/))) {
    const zone = requireMyZone(place, m[1])
    send(res, 200, {
      zone: zoneSummary(zone),
      queue: openTickets(zone.id).map((t) => ticketView(t)),
      stats: todayStats(zone.id),
    })
    return true
  }

  // 포토존 설정 (촬영 시간 · 도착 대기 · 소개 · 예약 접수 · 공개 여부)
  if (method === 'PATCH' && (m = path.match(/^\/api\/place\/zones\/([\w-]+)$/))) {
    const zone = requireMyZone(place, m[1])
    const b = await readJson(req)
    if (b.icon !== undefined && !ICON_RULE.test(String(b.icon))) throw new HttpError(400, '아이콘 이름이 올바르지 않아요.')
    q.updateZone.run(
      b.name === undefined ? zone.name : text(b, 'name', '포토존 이름', 1, 40),
      b.address === undefined ? zone.address : text(b, 'address', '위치', 0, 100) || place.address,
      b.icon === undefined ? zone.emoji : String(b.icon),
      b.tags === undefined ? zone.tags : JSON.stringify(readTags(b)),
      b.description === undefined ? zone.description : text(b, 'description', '소개', 0, 100),
      int(b, 'maxShootSec', '최대 촬영 시간(초)', 30, 600, zone.max_shoot_sec),
      int(b, 'callGraceSec', '도착 대기 시간(초)', 60, 1800, zone.call_grace_sec),
      b.accepting === undefined ? zone.accepting : b.accepting ? 1 : 0,
      b.active === undefined ? zone.active : b.active ? 1 : 0,
      zone.id,
    )
    if (b.location !== undefined) q.setLocation.run(...readLocation(b), zone.id)
    afterChange(zone.id)
    send(res, 200, zoneSummary(getZone(zone.id)!))
    return true
  }

  // 포토존 삭제 (진행 중 예약이 없을 때만, 지난 예약 기록도 함께 삭제)
  if (method === 'DELETE' && (m = path.match(/^\/api\/place\/zones\/([\w-]+)$/))) {
    const zone = requireMyZone(place, m[1])
    assertNoOpenTickets([zone.id])
    q.deleteZoneTickets.run(zone.id)
    q.deleteZoneReviews.run(zone.id)
    q.deleteZoneInquiries.run(zone.id)
    q.deleteZone.run(zone.id)
    await removeImage(zone.photo_url)
    await removeImage(zone.banner_url)
    broadcast()
    send(res, 200, { ok: true })
    return true
  }

  // 포토존 대표 사진 올리기 (본문 = 이미지 그대로) / 지우기
  if ((method === 'PUT' || method === 'DELETE') && (m = path.match(/^\/api\/place\/zones\/([\w-]+)\/photo$/))) {
    const zone = requireMyZone(place, m[1])
    const url = method === 'PUT' ? await saveImage(req, zone.id) : null
    q.setPhoto.run(url, zone.id)
    await removeImage(zone.photo_url)
    broadcast()
    send(res, 200, zoneSummary(getZone(zone.id)!))
    return true
  }

  // 상세 배너 사진 올리기 / 지우기 (없으면 상세 화면에도 목록 사진을 써요)
  if ((method === 'PUT' || method === 'DELETE') && (m = path.match(/^\/api\/place\/zones\/([\w-]+)\/banner$/))) {
    const zone = requireMyZone(place, m[1])
    const url = method === 'PUT' ? await saveImage(req, `${zone.id}-banner`) : null
    q.setBanner.run(url, zone.id)
    await removeImage(zone.banner_url)
    broadcast()
    send(res, 200, zoneSummary(getZone(zone.id)!))
    return true
  }

  // QR 스캔 → 본인 확인 (상태는 바꾸지 않음)
  // 셀프 인증 태블릿 연결 (새 연결을 만들면 예전 태블릿은 끊겨요) · 연결 해제
  if ((m = path.match(/^\/api\/place\/zones\/([\w-]+)\/kiosk$/))) {
    const zone = requireMyZone(place, m[1])
    if (method === 'POST') {
      // 손님이 태블릿을 마음대로 끄지 못하게, 나가기 비밀번호가 있어야 연결할 수 있어요
      if (!(q.exitPin.get(place.id) as { exit_pin_hash: string | null } | undefined)?.exit_pin_hash) {
        throw new HttpError(409, '나가기 비밀번호를 먼저 정해 주세요. 관광지 관리 홈 › 나가기 비밀번호에서 정할 수 있어요.')
      }
      const token = newToken()
      q.setKiosk.run(sha256(token), zone.id)
      send(res, 200, { token })
      return true
    }
    if (method === 'DELETE') {
      q.setKiosk.run(null, zone.id)
      send(res, 200, { ok: true })
      return true
    }
  }

  if (method === 'POST' && (m = path.match(/^\/api\/place\/zones\/([\w-]+)\/verify$/))) {
    const zone = requireMyZone(place, m[1])
    send(res, 200, verifyTicket(zone, await readJson(req)))
    return true
  }

  if (method === 'POST' && (m = path.match(/^\/api\/place\/zones\/([\w-]+)\/call-next$/))) {
    const zone = requireMyZone(place, m[1])
    const active = openTickets(zone.id).find(isActive)
    if (active) sql.end.run(active.status === 'shooting' ? 'done' : 'noshow', Date.now(), active.id)
    afterChange(zone.id)
    send(res, 200, { ok: true })
    return true
  }

  // 촬영 시작은 QR 인증 코드가 맞아야만 가능
  if (method === 'POST' && (m = path.match(/^\/api\/place\/tickets\/([\w-]+)\/(checkin|finish|noshow)$/))) {
    const t = requireMyTicket(place, m[1])
    const b = await readJson(req)
    const now = Date.now()
    if (m[2] === 'checkin') {
      if (t.status !== 'called') throw new HttpError(409, '지금 차례인 예약만 촬영을 시작할 수 있어요.')
      if (!t.checkin_code || String(b.code ?? '') !== t.checkin_code) throw new HttpError(403, 'QR 인증이 필요해요.')
      sql.startShoot.run(now, t.id)
    } else if (m[2] === 'finish') {
      if (t.status !== 'shooting') throw new HttpError(409, '촬영 중인 팀만 종료할 수 있어요.')
      sql.end.run('done', now, t.id)
    } else {
      if (t.status !== 'waiting' && t.status !== 'called') throw new HttpError(409, '대기/호출 중인 팀만 제외할 수 있어요.')
      sql.end.run('noshow', now, t.id)
    }
    afterChange(t.zone_id)
    send(res, 200, { ok: true })
    return true
  }

  throw new HttpError(404, '없는 API예요.')
}
