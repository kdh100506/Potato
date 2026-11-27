// PIN 해시 · 토큰 · 코드 생성
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/** PIN은 그대로 저장하지 않고 salt를 붙여 해시로 저장한다. */
export function hashPin(pin: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(pin, salt, 32).toString('hex')}`
}

export function verifyPin(pin: string, stored: string | null) {
  if (!stored) return false
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const a = scryptSync(pin, salt, 32)
  const b = Buffer.from(hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function newToken() {
  return randomBytes(24).toString('hex')
}

/** 헷갈리는 글자(0/O, 1/I)를 뺀 6자리 파트너 코드 */
export function newPartnerCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(randomBytes(6), (b) => chars[b % chars.length]).join('')
}
