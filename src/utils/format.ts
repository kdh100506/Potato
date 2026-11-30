// 화면 표시용 포맷 함수와 라벨
import type { ApplicationStatus, Congestion, TicketStatus } from '../types/index.ts'

export function fmtWait(sec: number) {
  if (sec < 60) return '곧'
  const min = Math.round(sec / 60)
  if (min < 60) return `약 ${min}분`
  return `약 ${Math.floor(min / 60)}시간 ${min % 60}분`
}

export function fmtClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function fmtMin(sec: number) {
  return sec % 60 === 0 ? `${sec / 60}분` : `${Math.floor(sec / 60)}분 ${sec % 60}초`
}

export function fmtDate(ms: number) {
  const d = new Date(ms)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const congestionLabel: Record<Congestion, string> = { low: '여유', mid: '보통', high: '혼잡', full: '포화' }
export const congestionTone = { low: 'green', mid: 'blue', high: 'orange', full: 'red' } as const

export const applicationTone = { pending: 'orange', approved: 'green', rejected: 'red' } as const

/** 번호 상자 색: 대기 · 호출 · 촬영 · 끝 */
export const numBoxClass = (s: TicketStatus) =>
  s === 'called' ? 'called' : s === 'shooting' ? 'shooting' : s === 'waiting' ? '' : 'ended'

export const statusLabel: Record<TicketStatus, string> = {
  waiting: '대기 중',
  called: '호출됨',
  shooting: '촬영 중',
  done: '촬영 완료',
  cancelled: '취소됨',
  noshow: '미도착',
}

export const applicationStatusLabel: Record<ApplicationStatus, string> = {
  pending: '심사 중',
  approved: '승인',
  rejected: '반려',
}

export const isOpenStatus = (s: TicketStatus) => s === 'waiting' || s === 'called' || s === 'shooting'

/** 포토존 운영 규칙 선택지 (초) */
export const SHOOT_OPTIONS = [60, 90, 120, 180, 300]
export const GRACE_OPTIONS = [180, 300, 600, 900]

/** 지역 선택지 (서버 server/routes/place.ts 의 REGIONS 와 같게 유지) */
export const REGIONS = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주']

/** 기관 코드를 보기 좋게 4자리씩 (7JFN-NYJB) */
export const formatInvite = (code: string) => code.replace(/(.{4})(?=.)/g, '$1-')

/** 지난 시간: 방금 전 · 5분 전 · 3시간 전 · 2일 전 (일주일이 넘으면 날짜) */
export function fmtAgo(ms: number, now = Date.now()) {
  const sec = Math.max(0, Math.floor((now - ms) / 1000))
  if (sec < 60) return '방금 전'
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`
  if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`
  if (sec < 86400 * 7) return `${Math.floor(sec / 86400)}일 전`
  return fmtDate(ms)
}
