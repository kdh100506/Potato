// 비밀번호 해시 · 토큰 · 코드 생성
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto'

/** 비밀번호는 그대로 저장하지 않고 salt를 붙여 해시로 저장한다. */
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`
}

export function verifyPassword(password: string, stored: string | null) {
  if (!stored) return false
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const a = scryptSync(password, salt, 32)
  const b = Buffer.from(hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function newToken() {
  return randomBytes(24).toString('hex')
}

/** 숫자 6자리 (QR 인증 코드) */
export function newDigits(length = 6) {
  return Array.from(randomBytes(length), (b) => String(b % 10)).join('')
}

/** 헷갈리는 글자(0/O, 1/I)를 뺀 6자리 파트너 코드 */
export function newPartnerCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(randomBytes(6), (b) => chars[b % chars.length]).join('')
}

/** 기관 코드 (관광지 직원 가입용) — 헷갈리는 글자(0 O 1 I) 없이 8자 */
export function newInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(randomBytes(8), (b) => chars[b % chars.length]).join('')
}
/** 입력한 기관 코드 정리 (하이픈·공백 빼고 대문자) */
export const normalizeInviteCode = (v: unknown) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')
