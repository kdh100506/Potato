// 회원가입 · 로그인 API
import { randomUUID } from 'node:crypto'
import { db } from '../db.ts'
import { hashPassword, normalizeInviteCode, verifyPassword } from '../auth.ts'
import { HttpError, send, readJson, text } from '../http.ts'
import { broadcast } from '../queue.ts'
import type { Ctx, Body } from '../http.ts'
import { bearer, createSession, deleteOtherSessions, deleteSession, getUser, requireUser, userView } from '../session.ts'
import type { UserRow } from '../session.ts'

const q = {
  byUsername: db.prepare('SELECT * FROM users WHERE username = ?'),
  insert: db.prepare(
    "INSERT INTO users (id, username, password_hash, name, role, place_id, created_at) VALUES (?, ?, ?, ?, 'user', NULL, ?)",
  ),
  placeByInvite: db.prepare('SELECT id, name, active FROM places WHERE invite_code = ?'),
  setStaff: db.prepare("UPDATE users SET place_id = ?, place_role = 'staff' WHERE id = ?"),
  setPassword: db.prepare('UPDATE users SET password_hash = ? WHERE id = ?'),
  setName: db.prepare('UPDATE users SET name = ? WHERE id = ?'),
  // 회원 탈퇴: 진행 중 예약은 취소, 기록은 남기되 계정과의 연결은 끊음
  cancelOpenTickets: db.prepare(
    "UPDATE tickets SET status = 'cancelled', finished_at = ? WHERE user_id = ? AND status IN ('waiting', 'called', 'shooting')",
  ),
  detachTickets: db.prepare("UPDATE tickets SET user_id = NULL, name = '탈퇴한 회원' WHERE user_id = ?"),
  deletePendingApplications: db.prepare("DELETE FROM place_applications WHERE user_id = ? AND status = 'pending'"),
  detachApplications: db.prepare('UPDATE place_applications SET user_id = NULL WHERE user_id = ?'),
  detachReviews: db.prepare('UPDATE reviews SET user_id = NULL WHERE user_id = ?'), // 후기는 "탈퇴한 회원"으로 남김
  deleteSessions: db.prepare('DELETE FROM user_sessions WHERE user_id = ?'),
  deleteUser: db.prepare('DELETE FROM users WHERE id = ?'),
}

export const USERNAME_RULE = /^[a-z0-9_]{4,20}$/

function username(body: Body) {
  const v = String(body.username ?? '').trim().toLowerCase()
  if (!USERNAME_RULE.test(v)) throw new HttpError(400, '아이디는 영문 소문자·숫자·_ 4~20자로 정해 주세요.')
  return v
}

function password(body: Body, key = 'password') {
  const v = String(body[key] ?? '')
  if (v.length < 8 || v.length > 64) throw new HttpError(400, '비밀번호는 8~64자로 정해 주세요.')
  if (!/[a-zA-Z]/.test(v) || !/\d/.test(v)) throw new HttpError(400, '비밀번호에 영문과 숫자를 함께 넣어 주세요.')
  return v
}

export async function authRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  if (!path.startsWith('/api/auth/')) return false

  if (method === 'GET' && path === '/api/auth/me') {
    const user = getUser(req)
    send(res, 200, { user: user ? userView(user) : null })
    return true
  }

  if (method === 'GET' && path === '/api/auth/username') {
    const v = (new URL(req.url ?? '', 'http://x').searchParams.get('username') ?? '').trim().toLowerCase()
    send(res, 200, { valid: USERNAME_RULE.test(v), available: USERNAME_RULE.test(v) && !q.byUsername.get(v) })
    return true
  }

  // 기관 코드 확인 (가입 화면에서 어느 관광지인지 미리 보여주기)
  if (method === 'GET' && path === '/api/auth/invite') {
    const code = normalizeInviteCode(new URL(req.url ?? '', 'http://x').searchParams.get('code'))
    const p = code ? (q.placeByInvite.get(code) as { name: string; active: number } | undefined) : undefined
    if (!p || p.active !== 1) throw new HttpError(404, '기관 코드가 맞지 않아요. 관광지 관리자에게 다시 확인해 주세요.')
    send(res, 200, { placeName: p.name })
    return true
  }

  if (method === 'POST' && path === '/api/auth/signup') {
    const b = await readJson(req)
    const id = randomUUID()
    const name = text(b, 'name', '이름', 1, 20)
    const u = username(b)
    const pw = password(b)
    if (q.byUsername.get(u)) throw new HttpError(409, '이미 쓰고 있는 아이디예요.')
    // 기관 코드를 넣었으면 그 관광지 직원으로 가입
    const code = normalizeInviteCode(b.inviteCode)
    const place = code ? (q.placeByInvite.get(code) as { id: string; active: number } | undefined) : undefined
    if (code && (!place || place.active !== 1)) throw new HttpError(400, '기관 코드가 맞지 않아요. 관광지 관리자에게 다시 확인해 주세요.')
    q.insert.run(id, u, hashPassword(pw), name, Date.now())
    if (place) q.setStaff.run(place.id, id)
    const user = q.byUsername.get(u) as UserRow
    send(res, 201, { token: createSession(id), user: userView(user) })
    return true
  }

  if (method === 'POST' && path === '/api/auth/login') {
    const b = await readJson(req)
    const user = q.byUsername.get(String(b.username ?? '').trim().toLowerCase()) as UserRow | undefined
    if (!user || !verifyPassword(String(b.password ?? ''), user.password_hash)) {
      throw new HttpError(401, '아이디 또는 비밀번호가 맞지 않아요.')
    }
    // 기관(관광지 관리자 · 직원) 로그인: 관광지에 소속된 계정만
    if (b.kind === 'place' && !user.place_id) {
      throw new HttpError(403, '관광지 관리자·직원 계정이 아니에요. 일반 회원이라면 일반 로그인을 써 주세요.')
    }
    send(res, 200, { token: createSession(user.id), user: userView(user) })
    return true
  }

  if (method === 'POST' && path === '/api/auth/logout') {
    deleteSession(bearer(req))
    send(res, 200, { ok: true })
    return true
  }

  // 여기부터 로그인 필요
  const user = requireUser(req)

  if (method === 'POST' && path === '/api/auth/password') {
    const b = await readJson(req)
    if (!verifyPassword(String(b.currentPassword ?? ''), user.password_hash)) throw new HttpError(400, '현재 비밀번호가 맞지 않아요.')
    q.setPassword.run(hashPassword(password(b, 'newPassword')), user.id)
    deleteOtherSessions(user.id, bearer(req)) // 다른 기기 로그인은 끊기
    send(res, 200, { ok: true })
    return true
  }

  // 회원 탈퇴 (비밀번호 확인)
  if (method === 'DELETE' && path === '/api/auth/me') {
    const b = await readJson(req)
    if (!verifyPassword(String(b.password ?? ''), user.password_hash)) throw new HttpError(400, '비밀번호가 맞지 않아요.')
    if (user.role === 'master') throw new HttpError(409, '서비스 관리자 계정은 탈퇴할 수 없어요.')
    db.exec('BEGIN')
    try {
      q.cancelOpenTickets.run(Date.now(), user.id)
      q.detachTickets.run(user.id)
      q.deletePendingApplications.run(user.id)
      q.detachApplications.run(user.id)
      q.detachReviews.run(user.id)
      q.deleteSessions.run(user.id)
      q.deleteUser.run(user.id)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
    broadcast()
    send(res, 200, { ok: true })
    return true
  }

  if (method === 'PATCH' && path === '/api/auth/me') {
    const b = await readJson(req)
    q.setName.run(text(b, 'name', '이름', 1, 20), user.id)
    send(res, 200, { user: userView(getUser(req)!) })
    return true
  }

  throw new HttpError(404, '없는 API예요.')
}
