// 서버 API가 주고받는 데이터 타입

export type TicketStatus = 'waiting' | 'called' | 'shooting' | 'done' | 'cancelled' | 'noshow'
export type Congestion = 'low' | 'mid' | 'high'
export type ApplicationStatus = 'pending' | 'approved' | 'rejected'

export type Zone = {
  id: string
  name: string
  placeName: string
  region: string
  address: string
  description: string
  emoji: string
  maxShootSec: number
  callGraceSec: number
  accepting: boolean
  avgShootSec: number
  waitingCount: number
  nowServing: { number: number; status: TicketStatus } | null
  estWaitSec: number
  congestion: Congestion
}

export type ZoneDetail = Zone & {
  queue: { number: number; status: TicketStatus; partySize: number }[]
}

export type Ticket = {
  id: string
  number: number
  name: string
  partySize: number
  status: TicketStatus
  createdAt: number
  calledAt: number | null
  shootStartedAt: number | null
  finishedAt: number | null
  deadline: number | null
  peopleAhead: number
  estWaitSec: number
  zone: Zone
}

export type TodayStats = Partial<Record<TicketStatus, number>>

// ───── 관광지 파트너 ─────

/** 제휴 신청서 작성 내용 */
export type ApplicationForm = {
  placeName: string
  zoneName: string
  region: string
  address: string
  description: string
  emoji: string
  maxShootSec: number
  callGraceSec: number
  contactName: string
  contactPhone: string
  contactEmail: string
  pin: string
}

/** 신청자가 보는 신청 상태 */
export type Application = {
  id: string
  placeName: string
  zoneName: string
  region: string
  status: ApplicationStatus
  rejectReason: string | null
  partnerCode: string | null
  createdAt: number
  reviewedAt: number | null
}

/** 파트너가 보는 내 포토존 */
export type PartnerZone = {
  zone: Zone
  partnerCode: string
  queue: Ticket[]
  stats: TodayStats
}

export type ZoneSettings = {
  description: string
  maxShootSec: number
  callGraceSec: number
  accepting: boolean
}

// ───── 서비스 운영자 ─────

export type MasterApplication = Omit<ApplicationForm, 'pin'> & {
  id: string
  status: ApplicationStatus
  rejectReason: string | null
  zoneId: string | null
  createdAt: number
  reviewedAt: number | null
}

export type MasterZone = Zone & {
  partnerCode: string
  active: boolean
  today: TodayStats
}
