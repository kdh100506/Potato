// 서버 API가 주고받는 데이터 타입

export type TicketStatus = 'waiting' | 'called' | 'shooting' | 'done' | 'cancelled' | 'noshow'
export type Congestion = 'low' | 'mid' | 'high' | 'full'
export type ApplicationStatus = 'pending' | 'approved' | 'rejected'

export type Zone = {
  id: string
  placeId: string
  placeName: string
  /** 평균 별점 (후기가 없으면 null) */
  rating: number | null
  reviewCount: number
  name: string
  region: string
  /** 관광지 종류 (utils/categories.ts) */
  category: string
  /** 관광지 위치 (주소로 정한 곳) */
  placeLocation: LatLng | null
  address: string
  description: string
  /** Google Material Symbols 아이콘 이름 */
  icon: string
  /** 관광지가 정한 안내 태그 (예: 주차 가능) */
  tags: string[]
  /** 목록 사진 주소 (없으면 null) */
  photo: string | null
  /** 상세 화면 배너 사진 (없으면 목록 사진을 써요) */
  banner: string | null
  /** 지도 위치 (등록 안 했으면 null) */
  location: LatLng | null
  maxShootSec: number
  callGraceSec: number
  accepting: boolean
  /** 셀프 인증 태블릿이 연결돼 있는지 */
  kioskConnected?: boolean
  active: boolean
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

// ───── 계정 ─────

export type User = {
  id: string
  username: string
  name: string
  /** master = 서비스 관리자 */
  role: 'user' | 'master'
  /** 관광지에 소속돼 있으면 그 관광지 */
  placeId: string | null
  placeName: string | null
  placeActive: boolean | null
  /** 관광지 안 역할: admin(관광지 관리자) | staff(관광지 직원) */
  placeRole: PlaceRole | null
}

export type PlaceRole = 'admin' | 'staff'

export type AuthResult = { token: string; user: User }

// ───── 관광지 관리자 ─────

/** 제휴 요청서 */
export type ApplicationForm = {
  placeName: string
  region: string
  /** 관광지 종류 (utils/categories.ts) */
  category: string
  /** 관광지 위치 (주소로 정한 지도 위치) */
  location: LatLng | null
  address: string
  message: string
  contactName: string
  contactPhone: string
  contactEmail: string
}

/** 요청한 계정이 보는 제휴 요청 (확인 중이면 수정 가능) */
export type Application = {
  id: string
  placeName: string
  region: string
  /** 관광지 종류 (utils/categories.ts) */
  category: string
  /** 관광지 위치 (주소로 정한 지도 위치) */
  location: LatLng | null
  address: string
  message: string
  contactName: string
  contactPhone: string
  contactEmail: string
  status: ApplicationStatus
  rejectReason: string | null
  /** 수락되어 만들어진 관광지 */
  placeId: string | null
  createdAt: number
  reviewedAt: number | null
}

export type PlaceInfo = {
  id: string
  name: string
  region: string
  /** 관광지 종류 (utils/categories.ts) */
  category: string
  /** 관광지 위치 (주소로 정한 지도 위치) */
  location: LatLng | null
  address: string
  contactName: string
  contactPhone: string
  contactEmail: string
}

/** 관광지 정보 수정 입력 */
export type PlaceInfoForm = Omit<PlaceInfo, 'id'>

export type PlaceHome = {
  place: PlaceInfo
  zones: (Zone & { today: TodayStats })[]
  /** 내 역할 */
  role: PlaceRole
  /** 나가기 비밀번호를 정했는지 */
  hasExitPin: boolean
}

export type LatLng = { lat: number; lng: number }

export type ZoneForm = {
  location: LatLng | null
  name: string
  address: string
  description: string
  icon: string
  tags: string[]
  maxShootSec: number
  callGraceSec: number
}

export type PlaceZoneDetail = {
  zone: Zone
  queue: Ticket[]
  stats: TodayStats
}

export type ZoneSettings = {
  location: LatLng | null
  name: string
  address: string
  icon: string
  tags: string[]
  description: string
  maxShootSec: number
  callGraceSec: number
  accepting: boolean
  active: boolean
}

export type VerifyResult = {
  result: 'ok' | 'not_yet' | 'already' | 'expired' | 'wrong_zone' | 'invalid'
  message: string
  ticket?: Ticket
  code?: string
}

// ───── 후기 ─────

export type Review = {
  id: string
  rating: number
  content: string
  /** 가운데를 가린 이름 (예: 김*테) */
  authorName: string
  createdAt: number
  updatedAt: number | null
  mine: boolean
  /** 내가 신고해서 처리 중인 후기 */
  reportedByMe: boolean
}

export type ReviewList = {
  average: number | null
  count: number
  /** 별점별 개수 { 5: 3, 4: 1 } */
  stars: Partial<Record<number, number>>
  /** 촬영을 마쳤고 아직 후기를 안 썼으면 true */
  canWrite: boolean
  hasVisited: boolean
  items: Review[]
}

// ───── 서비스 관리자 ─────

export type AccountSummary = { id: string; username: string; name: string; placeRole: PlaceRole }

export type MasterApplication = ApplicationForm & {
  id: string
  /** 요청한 계정 */
  applicant: { username: string; name: string } | null
  status: ApplicationStatus
  rejectReason: string | null
  placeId: string | null
  createdAt: number
  reviewedAt: number | null
}

export type MasterPlace = {
  id: string
  name: string
  region: string
  /** 관광지 종류 (utils/categories.ts) */
  category: string
  /** 관광지 위치 (주소로 정한 지도 위치) */
  location: LatLng | null
  address: string
  contactName: string
  contactPhone: string
  contactEmail: string
  active: boolean
  createdAt: number
  /** 관광지 관리자 권한이 있는 계정들 */
  admins: AccountSummary[]
  zones: Zone[]
}

export type PlaceForm = {
  name: string
  region: string
  /** 관광지 종류 (utils/categories.ts) */
  category: string
  /** 관광지 위치 (주소로 정한 지도 위치) */
  location: LatLng | null
  address: string
  contactName: string
  contactPhone: string
  contactEmail: string
  /** 관광지 관리자 권한을 줄 계정 아이디 (비워도 됨) */
  adminUsername: string
}

/** 문의 · 신고 */
export type InquiryKind = 'inquiry' | 'report'
export type InquiryStatus = 'open' | 'answered' | 'resolved'
export type Inquiry = {
  id: string
  kind: InquiryKind
  /** zone: 포토존 · review: 후기 · service: 포테이토 서비스 */
  target: 'zone' | 'review' | 'service'
  zoneId: string
  zoneName: string
  placeName: string
  reviewId: string | null
  /** 신고할 때의 후기 내용 */
  reviewText: string | null
  /** 신고한 후기가 아직 있는지 */
  reviewExists: boolean
  /** 신고한 후기를 쓴 사람 (신고한 사람에게는 가린 이름, 관리 화면에는 아이디까지) */
  reviewAuthor: { name: string; username: string | null } | null
  /** 신고 사유 key (utils/reports.ts) */
  reason: string | null
  content: string
  status: InquiryStatus
  answer: string | null
  answeredBy: string | null
  answeredAt: number | null
  /** 답변한 쪽 (place: 관광지 · master: 포테이토 운영팀) · 기관 이름 · 답변한 사람 */
  answerer: { role: 'place' | 'master'; org: string; name: string | null } | null
  createdAt: number
  /** 관광지 · 서비스 관리자 화면에서만 */
  author: { name: string; username: string | null } | null
}
