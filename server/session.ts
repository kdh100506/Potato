// 로그인 세션: 요청의 "Authorization: Bearer <토큰>" 으로 계정을 찾는다.
import type { IncomingMessage } from 'node:http'
import { db } from './db.ts'
import { newToken } from './auth.ts'
import { HttpError } from './http.ts'

export type Role = 'user' | 'master'
export type PlaceRole = 'admin' | 'staff'

export type UserRow = {
  id: string
  username: string
  password_hash: string
  name: string
  role: Role
  place_id: string | null
  /** 관광지 안에서의 역할 (place_id 가 있을 때만 의미) */
  place_role: PlaceRole
  created_at: number
}

const SESSION_MS = 1000 * 60 * 60 * 24 * 30 // 로그인 유지 30일

const q = {
  userBySession: db.prepare(
    'SELECT u.* FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.created_at > ?',
  ),
  insertSession: db.prepare('INSERT INTO user_sessions (token, user_id, created_at) VALUES (?, ?, ?)'),
  deleteSession: db.prepare('DELETE FROM user_sessions WHERE token = ?'),
  deleteOtherSessions: db.prepare('DELETE FROM user_sessions WHERE user_id = ? AND token != ?'),
  placeName: db.prepare('SELECT name, active FROM places WHERE id = ?'),
}

export function bearer(req: IncomingMessage) {
  const h = req.headers.authorization ?? ''
  return h.startsWith('Bearer ') ? h.slice(7) : ''
}

export function getUser(req: IncomingMessage): UserRow | undefined {
  const token = bearer(req)
  if (!token) return undefined
  return q.userBySession.get(token, Date.now() - SESSION_MS) as UserRow | undefined
}

export function requireUser(req: IncomingMessage): UserRow {
  const user = getUser(req)
  if (!user) throw new HttpError(401, '로그인이 필요해요.')
  return user
}

export function requireMaster(req: IncomingMessage): UserRow {
  const user = requireUser(req)
  if (user.role !== 'master') throw new HttpError(403, '서비스 관리자만 쓸 수 있어요.')
  return user
}

export function createSession(userId: string) {
  const token = newToken()
  q.insertSession.run(token, userId, Date.now())
  return token
}

export function deleteSession(token: string) {
  q.deleteSession.run(token)
}

export function deleteOtherSessions(userId: string, keepToken: string) {
  q.deleteOtherSessions.run(userId, keepToken)
}

/** 화면에 보내는 계정 정보 (비밀번호 해시는 빼고) */
export function userView(u: UserRow) {
  const place = u.place_id ? (q.placeName.get(u.place_id) as { name: string; active: number } | undefined) : undefined
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role,
    placeId: place ? u.place_id : null,
    placeName: place?.name ?? null,
    placeActive: place ? place.active === 1 : null,
    placeRole: place ? u.place_role : null,
  }
}
