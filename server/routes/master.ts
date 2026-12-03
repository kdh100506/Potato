// 서비스 관리자 API (role = master 계정만)
//  - 관광지 제휴 요청 수락 / 거절 (수락하면 요청한 계정에 관광지 관리자 권한)
//  - 새 관광지 직접 등록 + 계정에 관광지 관리자 권한 부여
//  - 관리자 권한 추가 · 회수, 제휴 중지/재개
import { db } from '../db.ts'
import { newPartnerCode } from '../auth.ts'
import { HttpError, send, readJson, text } from '../http.ts'
import type { Ctx } from '../http.ts'
import { requireMaster } from '../session.ts'
import type { UserRow } from '../session.ts'
import { sql, zoneSummary, broadcast } from '../queue.ts'
import { removeImage } from '../uploads.ts'
import type { ZoneRow } from '../queue.ts'
import { assertNoOpenTickets, validateContact, validatePlaceInfo, validateRegion, validateCategory, readLocation, grantablePlaceUser, memberView } from './place.ts'
import type { ApplicationRow, PlaceRow } from './place.ts'
import { fq } from '../facilities.ts'

const q = {
  applications: db.prepare(`
    SELECT a.*, u.username AS applicant_username, u.name AS applicant_name
    FROM place_applications a LEFT JOIN users u ON u.id = a.user_id
    ORDER BY a.created_at DESC`),
  application: db.prepare('SELECT * FROM place_applications WHERE id = ?'),
  places: db.prepare('SELECT * FROM places ORDER BY created_at DESC, name'),
  place: db.prepare('SELECT * FROM places WHERE id = ?'),
  admins: db.prepare("SELECT * FROM users WHERE place_id = ? ORDER BY CASE place_role WHEN 'admin' THEN 0 ELSE 1 END, username"),
  user: db.prepare('SELECT * FROM users WHERE id = ?'),
  userByUsername: db.prepare('SELECT * FROM users WHERE username = ?'),
  codeExists: db.prepare('SELECT 1 FROM places WHERE partner_code = ?'),
  setCategory: db.prepare('UPDATE places SET category = ? WHERE id = ?'),
  setLocation: db.prepare('UPDATE places SET lat = ?, lng = ? WHERE id = ?'),
  insertPlace: db.prepare(`
    INSERT INTO places (id, name, region, address, contact_name, contact_phone, contact_email, partner_code, pin_hash, active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', 1, ?)`),
  approve: db.prepare("UPDATE place_applications SET status = 'approved', place_id = ?, reviewed_at = ? WHERE id = ?"),
  reject: db.prepare("UPDATE place_applications SET status = 'rejected', reject_reason = ?, reviewed_at = ? WHERE id = ?"),
  setActive: db.prepare('UPDATE places SET active = ? WHERE id = ?'),
  setUserPlace: db.prepare("UPDATE users SET place_id = ?, place_role = 'admin' WHERE id = ?"),
  updatePlace: db.prepare(
    'UPDATE places SET name = ?, region = ?, address = ?, contact_name = ?, contact_phone = ?, contact_email = ? WHERE id = ?',
  ),
  placeZoneIds: db.prepare('SELECT id FROM zones WHERE place_id = ?'),
  deleteTicketsOfPlace: db.prepare('DELETE FROM tickets WHERE zone_id IN (SELECT id FROM zones WHERE place_id = ?)'),
  deleteReviewsOfPlace: db.prepare('DELETE FROM reviews WHERE zone_id IN (SELECT id FROM zones WHERE place_id = ?)'),
  deleteInquiriesOfPlace: db.prepare('DELETE FROM inquiries WHERE place_id = ?'),
  deleteZonesOfPlace: db.prepare('DELETE FROM zones WHERE place_id = ?'),
  removeAdminsOfPlace: db.prepare('UPDATE users SET place_id = NULL WHERE place_id = ?'),
  detachApplicationsOfPlace: db.prepare('UPDATE place_applications SET place_id = NULL WHERE place_id = ?'),
  deletePlace: db.prepare('DELETE FROM places WHERE id = ?'),
  deleteApplication: db.prepare('DELETE FROM place_applications WHERE id = ?'),
}

function requirePending(id: string) {
  const a = q.application.get(id) as ApplicationRow | undefined
  if (!a) throw new HttpError(404, '제휴 요청을 찾을 수 없어요.')
  if (a.status !== 'pending') throw new HttpError(409, '이미 처리된 제휴 요청이에요.')
  return a
}

function requirePlaceRow(id: string) {
  const p = q.place.get(id) as PlaceRow | undefined
  if (!p) throw new HttpError(404, '관광지를 찾을 수 없어요.')
  return p
}

const grantableUser = grantablePlaceUser

function uniquePartnerCode() {
  for (;;) {
    const code = newPartnerCode()
    if (!q.codeExists.get(code)) return code
  }
}

type NewPlace = { name: string; region: string; category: string; location: [number | null, number | null]; address: string; contactName: string; contactPhone: string; contactEmail: string }

function createPlace(p: NewPlace) {
  const id = `p${Date.now().toString(36)}`
  q.insertPlace.run(id, p.name, p.region, p.address, p.contactName, p.contactPhone, p.contactEmail, uniquePartnerCode(), Date.now())
  q.setCategory.run(p.category, id)
  q.setLocation.run(...p.location, id)
  return id
}

const adminView = (u: UserRow) => memberView({ ...u, place_role: 'admin' })

export async function masterRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  if (!path.startsWith('/api/master/')) return false
  requireMaster(req)
  let m: RegExpMatchArray | null

  // ── 제휴 요청 ──
  if (method === 'GET' && path === '/api/master/applications') {
    type Row = ApplicationRow & { applicant_username: string | null; applicant_name: string | null }
    send(
      res,
      200,
      (q.applications.all() as Row[]).map((a) => ({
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
        applicant: a.applicant_username ? { username: a.applicant_username, name: a.applicant_name } : null,
        status: a.status,
        rejectReason: a.reject_reason,
        placeId: a.place_id,
        createdAt: a.created_at,
        reviewedAt: a.reviewed_at,
      })),
    )
    return true
  }

  // 수락 → 관광지 생성 + 요청한 계정에 관광지 관리자 권한
  if (method === 'POST' && (m = path.match(/^\/api\/master\/applications\/([\w-]+)\/approve$/))) {
    const a = requirePending(m[1])
    const applicant = a.user_id ? (q.user.get(a.user_id) as UserRow | undefined) : undefined
    if (applicant?.place_id) throw new HttpError(409, '요청한 계정이 이미 다른 관광지의 관리자예요.')
    const placeId = createPlace({
      name: a.place_name, region: a.region, category: a.category, location: [a.lat, a.lng], address: a.address,
      contactName: a.contact_name, contactPhone: a.contact_phone, contactEmail: a.contact_email,
    })
    if (applicant) q.setUserPlace.run(placeId, applicant.id)
    q.approve.run(placeId, Date.now(), a.id)
    send(res, 200, { ok: true, placeId, admin: applicant ? adminView(applicant) : null })
    return true
  }

  if (method === 'POST' && (m = path.match(/^\/api\/master\/applications\/([\w-]+)\/reject$/))) {
    const a = requirePending(m[1])
    const b = await readJson(req)
    q.reject.run(text(b, 'reason', '거절 사유', 1, 200), Date.now(), a.id)
    send(res, 200, { ok: true })
    return true
  }

  // ── 관광지 ──
  if (method === 'GET' && path === '/api/master/places') {
    const now = Date.now()
    const zones = (sql.allZones.all() as ZoneRow[]).map((z) => zoneSummary(z, now))
    send(
      res,
      200,
      (q.places.all() as PlaceRow[]).map((p) => ({
        id: p.id,
        name: p.name,
        region: p.region,
        category: p.category,
        location: p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null,
        address: p.address,
        contactName: p.contact_name,
        contactPhone: p.contact_phone,
        contactEmail: p.contact_email,
        active: p.active === 1,
        createdAt: p.created_at,
        admins: (q.admins.all(p.id) as UserRow[]).map(memberView),
        zones: zones.filter((z) => z.placeId === p.id),
      })),
    )
    return true
  }

  // 새 관광지 직접 등록 (+ 관리자 계정 지정)
  if (method === 'POST' && path === '/api/master/places') {
    const b = await readJson(req)
    const contact = validateContact(b)
    const name = text(b, 'name', '관광지(기관) 이름', 1, 40)
    const region = validateRegion(b)
    const category = validateCategory(b)
    const location: [number | null, number | null] = b.location ? readLocation(b) : [null, null]
    const address = text(b, 'address', '주소', 1, 100)
    const adminUsername = String(b.adminUsername ?? '').trim()
    const admin = adminUsername ? grantableUser(adminUsername) : undefined // 만들기 전에 먼저 확인
    const placeId = createPlace({ name, region, category, location, address, contactName: contact.name, contactPhone: contact.phone, contactEmail: contact.email })
    if (admin) q.setUserPlace.run(placeId, admin.id)
    broadcast()
    send(res, 201, { placeId, admin: admin ? adminView(admin) : null })
    return true
  }

  // 관광지 정보 수정
  if (method === 'PATCH' && (m = path.match(/^\/api\/master\/places\/([\w-]+)$/))) {
    const p = requirePlaceRow(m[1])
    const v = validatePlaceInfo(await readJson(req))
    q.updatePlace.run(v.name, v.region, v.address, v.contactName, v.contactPhone, v.contactEmail, p.id)
    q.setCategory.run(v.category, p.id)
    q.setLocation.run(...v.location, p.id)
    broadcast()
    send(res, 200, { ok: true })
    return true
  }

  // 관광지 삭제 (포토존 · 지난 예약 기록 함께 삭제, 관리자 권한 회수)
  if (method === 'DELETE' && (m = path.match(/^\/api\/master\/places\/([\w-]+)$/))) {
    const p = requirePlaceRow(m[1])
    assertNoOpenTickets((q.placeZoneIds.all(p.id) as { id: string }[]).map((z) => z.id))
    const photos = (sql.placeZones.all(p.id) as ZoneRow[]).flatMap((z) => [z.photo_url, z.banner_url])
    db.exec('BEGIN')
    try {
      q.deleteTicketsOfPlace.run(p.id)
      q.deleteReviewsOfPlace.run(p.id)
      q.deleteInquiriesOfPlace.run(p.id)
      q.deleteZonesOfPlace.run(p.id)
      fq.deleteOfPlace.run(p.id)
      q.removeAdminsOfPlace.run(p.id)
      q.detachApplicationsOfPlace.run(p.id)
      q.deletePlace.run(p.id)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
    await Promise.all(photos.map(removeImage))
    broadcast()
    send(res, 200, { ok: true })
    return true
  }

  // 처리한 제휴 요청 기록 삭제
  if (method === 'DELETE' && (m = path.match(/^\/api\/master\/applications\/([\w-]+)$/))) {
    const a = q.application.get(m[1]) as ApplicationRow | undefined
    if (!a) throw new HttpError(404, '제휴 요청을 찾을 수 없어요.')
    if (a.status === 'pending') throw new HttpError(409, '확인 중인 요청은 먼저 수락하거나 거절해 주세요.')
    q.deleteApplication.run(a.id)
    send(res, 200, { ok: true })
    return true
  }

  // 관광지 관리자 권한 주기 (아이디로)
  if (method === 'POST' && (m = path.match(/^\/api\/master\/places\/([\w-]+)\/admins$/))) {
    const p = requirePlaceRow(m[1])
    const b = await readJson(req)
    const u = grantableUser(String(b.username ?? ''))
    q.setUserPlace.run(p.id, u.id)
    send(res, 200, { admin: adminView(u) })
    return true
  }

  // 관광지 관리자 권한 회수
  if (method === 'POST' && (m = path.match(/^\/api\/master\/places\/([\w-]+)\/admins\/([\w-]+)\/remove$/))) {
    const p = requirePlaceRow(m[1])
    const u = q.user.get(m[2]) as UserRow | undefined
    if (!u || u.place_id !== p.id) throw new HttpError(404, '이 관광지에 소속된 계정이 아니에요.')
    q.setUserPlace.run(null, u.id)
    send(res, 200, { ok: true })
    return true
  }

  // 제휴 중지 / 재개 (중지하면 그 관광지의 포토존이 사용자에게 안 보이고 관리자도 못 씀)
  if (method === 'POST' && (m = path.match(/^\/api\/master\/places\/([\w-]+)\/(suspend|activate)$/))) {
    const p = requirePlaceRow(m[1])
    q.setActive.run(m[2] === 'activate' ? 1 : 0, p.id)
    broadcast()
    send(res, 200, { ok: true })
    return true
  }

  throw new HttpError(404, '없는 API예요.')
}
