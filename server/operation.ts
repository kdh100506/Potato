// 운영 상태: 운영 시간 · 정기 휴무(자동) + 휴무 · 점검 중(직접) — 포토존 · 시설 공통
//  - 직접 고른 휴무 · 점검 중은 해제할 때까지 운영 시간과 상관없이 그 상태
//  - 정기 휴무 요일이면 그날은 휴무
//  - 운영 시간이 비어 있으면 항상 운영 / 닫는 시간이 여는 시간보다 이르면 다음 날까지 (예: 18:00~02:00)
import { HttpError } from './http.ts'
import type { Body } from './http.ts'

export type OpStatus = 'open' | 'closed' | 'holiday' | 'maintenance'

/** maintenance 칸: 0 자동 · 1 점검 중 · 2 휴무 / closed_days: 정기 휴무 요일 '0,6' (0=일요일) */
export type OpRow = { open_time: string | null; close_time: string | null; maintenance: number; maintenance_note: string | null; closed_days?: string | null }

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

/** 지금 한국 시각: 요일(0=일) · 자정부터 분 */
function nowKst(now: number) {
  const d = new Date(now + 9 * 3600_000)
  return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() }
}

export function isWithinHours(open: string, close: string, now = Date.now()) {
  const n = nowKst(now).min
  const o = minutes(open)
  const c = minutes(close)
  if (o === c) return true // 같은 시각이면 24시간
  return o < c ? n >= o && n < c : n >= o || n < c
}

const parseDays = (s: string | null | undefined) =>
  (s ?? '')
    .split(',')
    .filter((x) => x !== '')
    .map(Number)
    .filter((n) => n >= 0 && n <= 6)

export function operationOf(row: OpRow, now = Date.now()) {
  const hours = row.open_time && row.close_time ? { open: row.open_time, close: row.close_time } : null
  const closedDays = parseDays(row.closed_days)
  const status: OpStatus =
    row.maintenance === 1
      ? 'maintenance'
      : row.maintenance === 2 || closedDays.includes(nowKst(now).day)
        ? 'holiday'
        : hours && !isWithinHours(hours.open, hours.close, now)
          ? 'closed'
          : 'open'
  /** 직접 고른 상태 (자동이면 null) */
  const manual = row.maintenance === 1 ? 'maintenance' : row.maintenance === 2 ? 'holiday' : null
  return { status, manual, hours, closedDays, maintenanceNote: manual ? row.maintenance_note || null : null }
}

/** 요청 본문 → 저장할 값 (안 보낸 항목은 지금 값 그대로) */
export function readOperation(b: Body, cur: OpRow): Required<OpRow> {
  let open = cur.open_time
  let close = cur.close_time
  if (b.hours !== undefined) {
    if (b.hours === null) {
      open = null
      close = null
    } else {
      const h = b.hours as { open?: unknown; close?: unknown }
      if (!TIME.test(String(h.open)) || !TIME.test(String(h.close))) throw new HttpError(400, '운영 시간은 00:00 형식으로 골라 주세요.')
      open = String(h.open)
      close = String(h.close)
    }
  }
  let days = cur.closed_days ?? null
  if (b.closedDays !== undefined) {
    if (!Array.isArray(b.closedDays)) throw new HttpError(400, '정기 휴무 요일이 올바르지 않아요.')
    const list = [...new Set(b.closedDays.map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6).sort()
    if (list.length === 7) throw new HttpError(400, '모든 요일을 휴무로 정할 수는 없어요. 대신 상태를 휴무로 바꿔 주세요.')
    days = list.length ? list.join(',') : null
  }
  let mode = cur.maintenance
  let note = cur.maintenance_note
  // manual: 'auto' | 'maintenance' | 'holiday' (예전 maintenance: true/false 도 받아요)
  const manual = b.manual !== undefined ? String(b.manual) : b.maintenance !== undefined ? (b.maintenance ? 'maintenance' : 'auto') : undefined
  if (manual !== undefined) {
    if (!['auto', 'maintenance', 'holiday'].includes(manual)) throw new HttpError(400, '상태가 올바르지 않아요.')
    mode = manual === 'maintenance' ? 1 : manual === 'holiday' ? 2 : 0
    note = mode ? String(b.maintenanceNote ?? '').trim().slice(0, 60) || null : null
  }
  return { open_time: open, close_time: close, maintenance: mode, maintenance_note: note, closed_days: days }
}

const DAY = ['일', '월', '화', '수', '목', '금', '토']

/** 운영 중이 아닐 때 사용자에게 보여줄 문구 */
export function closedMessage(op: ReturnType<typeof operationOf>) {
  const note = op.maintenanceNote ? ` (${op.maintenanceNote})` : ''
  if (op.status === 'maintenance') return `지금은 점검 중이에요.${note}`
  if (op.status === 'holiday') return op.manual ? `지금은 휴무예요.${note}` : `오늘은 정기 휴무일이에요. (매주 ${op.closedDays.map((d) => DAY[d]).join('·')}요일)`
  if (op.status === 'closed') return `지금은 운영 시간이 아니에요. 운영 시간: ${op.hours!.open}~${op.hours!.close}`
  return ''
}
