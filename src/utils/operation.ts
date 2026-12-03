import type { OpStatus } from '../types/index.ts'
import type { Tone } from '../components/ui/Display.tsx'

export const opLabel: Record<OpStatus, string> = { open: '운영 중', closed: '운영 종료', holiday: '휴무', maintenance: '점검 중' }
export const opTone: Record<OpStatus, Tone> = { open: 'green', closed: 'grey', holiday: 'blue', maintenance: 'orange' }
export const opIcon: Record<OpStatus, string> = { open: 'schedule', closed: 'schedule', holiday: 'event_busy', maintenance: 'construction' }

export const DAY_LABEL = ['일', '월', '화', '수', '목', '금', '토']

export const fmtHours = (h: { open: string; close: string } | null) => (h ? (h.open === h.close ? '24시간' : `${h.open}~${h.close}`) : '항상 운영')

/** 정기 휴무: "매주 월·화 휴무" (없으면 '') */
export const fmtClosedDays = (days: number[]) => (days.length ? `매주 ${days.map((d) => DAY_LABEL[d]).join('·')} 휴무` : '')

type Op = { status: OpStatus; manual: 'holiday' | 'maintenance' | null; hours: { open: string; close: string } | null; closedDays: number[]; maintenanceNote: string | null }

/** 사용자에게: 지금 이용할 수 없는 이유 한 줄 */
export function opMessage(o: Op) {
  if (o.status === 'maintenance') return o.maintenanceNote ? `점검 중이에요 · ${o.maintenanceNote}` : '지금은 점검 중이에요'
  if (o.status === 'holiday') return o.manual ? (o.maintenanceNote ? `휴무예요 · ${o.maintenanceNote}` : '지금은 휴무예요') : `오늘은 정기 휴무일이에요 · ${fmtClosedDays(o.closedDays)}`
  if (o.status === 'closed') return `지금은 운영 시간이 아니에요 · ${fmtHours(o.hours)}`
  return ''
}

/** 운영 시간 + 정기 휴무 한 줄 요약 */
export const fmtSchedule = (o: Pick<Op, 'hours' | 'closedDays'>) => [o.hours ? `${fmtHours(o.hours)} 운영` : '항상 운영', fmtClosedDays(o.closedDays)].filter(Boolean).join(' · ')
