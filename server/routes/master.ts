// 포테이토 서비스 운영자용 API: 제휴 신청 심사 · 제휴 포토존 관리
import type { IncomingMessage } from 'node:http'
import { db } from '../db.ts'
import { newPartnerCode } from '../auth.ts'
import { HttpError, send, readJson, text } from '../http.ts'
import type { Ctx } from '../http.ts'
import { sql, getZone, zoneSummary, todayStats, broadcast } from '../queue.ts'
import type { ZoneRow } from '../queue.ts'
import type { ApplicationRow } from './partner.ts'

export const MASTER_PIN = process.env.MASTER_PIN ?? 'admin1234'

const q = {
  applications: db.prepare('SELECT * FROM partner_applications ORDER BY created_at DESC'),
  application: db.prepare('SELECT * FROM partner_applications WHERE id = ?'),
  codeExists: db.prepare('SELECT 1 FROM zones WHERE partner_code = ?'),
  insertZone: db.prepare(`
    INSERT INTO zones (id, name, region, address, description, emoji, max_shoot_sec, call_grace_sec,
                       partner_code, partner_pin, place_name, active, accepting)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`),
  approve: db.prepare("UPDATE partner_applications SET status = 'approved', zone_id = ?, reviewed_at = ? WHERE id = ?"),
  reject: db.prepare("UPDATE partner_applications SET status = 'rejected', reject_reason = ?, reviewed_at = ? WHERE id = ?"),
  setActive: db.prepare('UPDATE zones SET active = ? WHERE id = ?'),
  closeSessions: db.prepare('DELETE FROM partner_sessions WHERE zone_id = ?'),
}

function requireMaster(req: IncomingMessage) {
  if (req.headers['x-master-pin'] !== MASTER_PIN) throw new HttpError(401, '운영자 PIN이 올바르지 않아요.')
}

function requirePending(id: string) {
  const a = q.application.get(id) as ApplicationRow | undefined
  if (!a) throw new HttpError(404, '신청서를 찾을 수 없어요.')
  if (a.status !== 'pending') throw new HttpError(409, '이미 심사가 끝난 신청이에요.')
  return a
}

function uniquePartnerCode() {
  for (;;) {
    const code = newPartnerCode()
    if (!q.codeExists.get(code)) return code
  }
}

export async function masterRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  if (!path.startsWith('/api/master/')) return false
  requireMaster(req)
  let m: RegExpMatchArray | null

  if (method === 'GET' && path === '/api/master/applications') {
    const list = (q.applications.all() as ApplicationRow[]).map((a) => ({
      id: a.id,
      placeName: a.place_name,
      zoneName: a.zone_name,
      region: a.region,
      address: a.address,
      description: a.description,
      emoji: a.emoji,
      maxShootSec: a.max_shoot_sec,
      callGraceSec: a.call_grace_sec,
      contactName: a.contact_name,
      contactPhone: a.contact_phone,
      contactEmail: a.contact_email,
      status: a.status,
      rejectReason: a.reject_reason,
      zoneId: a.zone_id,
      createdAt: a.created_at,
      reviewedAt: a.reviewed_at,
    }))
    send(res, 200, list)
    return true
  }

  // 승인 → 포토존 생성 + 파트너 코드 발급 (PIN은 신청할 때 정한 것)
  if (method === 'POST' && (m = path.match(/^\/api\/master\/applications\/([\w-]+)\/approve$/))) {
    const a = requirePending(m[1])
    const zoneId = `z${Date.now().toString(36)}`
    const code = uniquePartnerCode()
    const now = Date.now()
    q.insertZone.run(
      zoneId, a.zone_name, a.region, a.address, a.description, a.emoji,
      a.max_shoot_sec, a.call_grace_sec, code, a.pin_hash, a.place_name,
    )
    q.approve.run(zoneId, now, a.id)
    broadcast()
    send(res, 200, { ok: true, zoneId, partnerCode: code })
    return true
  }

  if (method === 'POST' && (m = path.match(/^\/api\/master\/applications\/([\w-]+)\/reject$/))) {
    const a = requirePending(m[1])
    const body = await readJson(req)
    q.reject.run(text(body, 'reason', '반려 사유', 1, 200), Date.now(), a.id)
    send(res, 200, { ok: true })
    return true
  }

  if (method === 'GET' && path === '/api/master/zones') {
    const now = Date.now()
    const list = (sql.allZones.all() as ZoneRow[]).map((z) => ({
      ...zoneSummary(z, now),
      partnerCode: z.partner_code,
      active: z.active === 1,
      today: todayStats(z.id),
    }))
    send(res, 200, list)
    return true
  }

  // 제휴 포토존 노출 중지 / 재개
  if (method === 'POST' && (m = path.match(/^\/api\/master\/zones\/([\w-]+)\/(suspend|activate)$/))) {
    const zone = getZone(m[1])
    if (!zone) throw new HttpError(404, '포토존을 찾을 수 없어요.')
    q.setActive.run(m[2] === 'activate' ? 1 : 0, zone.id)
    if (m[2] === 'suspend') q.closeSessions.run(zone.id)
    broadcast()
    send(res, 200, { ok: true })
    return true
  }

  throw new HttpError(404, '없는 API예요.')
}
