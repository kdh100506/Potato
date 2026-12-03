// 포테이토 서버 API 요청
//  authApi = 회원가입·로그인 / api = 사용자 / placeApi = 관광지 관리자 / masterApi = 서비스 관리자
// 로그인했으면 모든 요청에 "Authorization: Bearer <토큰>" 을 붙여요.
import type {
  AccountSummary, Application, Facility, FacilityForm, OperationForm, Inquiry, InquiryKind, ApplicationForm, AuthResult, MasterApplication, MasterPlace, PlaceForm, PlaceHome,
  PlaceInfo, PlaceInfoForm, PlaceZoneDetail, Review, ReviewList, Ticket, User, VerifyResult, Zone, ZoneDetail, ZoneForm,
  ZoneSettings,
} from '../types/index.ts'

import { getToken } from './storage.ts'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, opts: { method?: string; json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (opts.json !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data.error ?? `요청 실패 (${res.status})`)
  return data as T
}

const post = <T>(path: string, json: unknown = {}) => request<T>(path, { method: 'POST', json })
const patch = <T>(path: string, json: unknown) => request<T>(path, { method: 'PATCH', json })
const del = <T = { ok: true }>(path: string, json?: unknown) => request<T>(path, { method: 'DELETE', json })

/** 회원가입 · 로그인 */
export const authApi = {
  me: () => request<{ user: User | null }>('/auth/me'),
  /** inviteCode(기관 코드)를 넣으면 그 관광지 직원으로 가입 */
  signup: (username: string, password: string, name: string, inviteCode?: string) =>
    post<AuthResult>('/auth/signup', { username, password, name, inviteCode }),
  checkInvite: (code: string) => request<{ placeName: string }>(`/auth/invite?code=${encodeURIComponent(code)}`),
  login: (username: string, password: string) => post<AuthResult>('/auth/login', { username, password }),
  logout: () => post('/auth/logout'),
  checkUsername: (username: string) =>
    request<{ valid: boolean; available: boolean }>(`/auth/username?username=${encodeURIComponent(username)}`),
  changePassword: (currentPassword: string, newPassword: string) => post('/auth/password', { currentPassword, newPassword }),
  updateName: (name: string) => patch<{ user: User }>('/auth/me', { name }),
  /** 회원 탈퇴 */
  deleteAccount: (password: string) => del('/auth/me', { password }),
}

/** 사용자 */
export const api = {
  zones: () => request<Zone[]>('/zones'),
  zone: (id: string) => request<ZoneDetail>(`/zones/${id}`),
  ticket: (id: string) => request<Ticket>(`/tickets/${id}`),
  join: (zoneId: string, name: string, partySize: number) => post<Ticket>(`/zones/${zoneId}/tickets`, { name, partySize }),
  qr: (ticketId: string) => request<{ qr: string; code: string }>(`/tickets/${ticketId}/qr`),
  act: (ticketId: string, action: 'cancel' | 'finish') => post<Ticket>(`/tickets/${ticketId}/${action}`),
  updateTicket: (ticketId: string, data: { name: string; partySize: number }) => patch<Ticket>(`/tickets/${ticketId}`, data),
  /** 끝난 예약 기록 지우기 */
  deleteTicket: (ticketId: string) => del(`/tickets/${ticketId}`),
  reviews: (zoneId: string) => request<ReviewList>(`/zones/${zoneId}/reviews`),
  writeReview: (zoneId: string, rating: number, content: string) => post<Review>(`/zones/${zoneId}/reviews`, { rating, content }),
  updateReview: (reviewId: string, rating: number, content: string) => patch<Review>(`/reviews/${reviewId}`, { rating, content }),
  deleteReview: (reviewId: string) => del(`/reviews/${reviewId}`),
  /** 포토존 문의 · 신고 */
  sendInquiry: (zoneId: string, kind: InquiryKind, content: string, reason?: string) => post<Inquiry>(`/zones/${zoneId}/inquiries`, { kind, content, reason }),
  /** 후기 신고 */
  reportReview: (reviewId: string, reason: string, content: string) => post<Inquiry>(`/reviews/${reviewId}/report`, { reason, content }),
  /** 포테이토 서비스에 문의 */
  askService: (reason: string, content: string) => post<Inquiry>('/inquiries', { reason, content }),
  /** 내가 보낸 문의 · 신고 */
  myInquiries: () => request<Inquiry[]>('/me/inquiries'),
  updateInquiry: (id: string, reason: string, content: string) => patch<Inquiry>(`/me/inquiries/${id}`, { reason, content }),
  deleteInquiry: (id: string) => del(`/me/inquiries/${id}`),
  /** 내 예약 (로그인 안 했으면 빈 목록) */
  myTickets: () => (getToken() ? request<Ticket[]>('/me/tickets') : Promise.resolve([] as Ticket[])),
}

/** 관광지 관리자 */
export const placeApi = {
  apply: (form: ApplicationForm) => post<Application>('/place/applications', form),
  myApplications: () => request<Application[]>('/place/applications'),
  application: (id: string) => request<Application>(`/place/applications/${id}`),
  updateApplication: (id: string, form: ApplicationForm) => patch<Application>(`/place/applications/${id}`, form),
  cancelApplication: (id: string) => del(`/place/applications/${id}`),
  updatePlace: (info: PlaceInfoForm) => patch<{ place: PlaceInfo }>('/place/me', info),
  /** 관광지 계정 (관리자 · 직원) — 관광지 관리자만 */
  members: () => request<AccountSummary[]>('/place/members'),
  /** 나가기 비밀번호 (숫자 6자리) — 정하기 · 없애기 · 확인 (없으면 항상 ok) */
  setExitPin: (pin: string) => request<{ ok: true }>('/place/exit-pin', { method: 'PUT', json: { pin } }),
  clearExitPin: () => del('/place/exit-pin'),
  checkExitPin: (pin: string) => post<{ ok: boolean }>('/place/exit-pin/check', { pin }),
  /** 셀프 인증 태블릿 연결 (토큰을 받아 태블릿에 저장) · 해제 */
  connectKiosk: (zoneId: string) => post<{ token: string }>(`/place/zones/${zoneId}/kiosk`, {}),
  disconnectKiosk: (zoneId: string) => del(`/place/zones/${zoneId}/kiosk`),
  /** 기관 코드 (없으면 처음 발급) · 다시 발급 */
  invite: () => request<{ code: string }>('/place/invite'),
  resetInvite: () => post<{ code: string }>('/place/invite', {}),
  addStaff: (username: string) => post<AccountSummary>('/place/members', { username }),
  removeStaff: (userId: string) => del(`/place/members/${userId}`),
  deleteZone: (id: string) => del(`/place/zones/${id}`),
  addFacility: (f: FacilityForm) => post<Facility>('/place/facilities', f),
  updateFacility: (id: string, f: FacilityForm) => patch<Facility>(`/place/facilities/${id}`, f),
  deleteFacility: (id: string) => del(`/place/facilities/${id}`),
  /** 운영 시간 · 점검 중 (포토존 · 시설) */
  setOperation: (target: 'zones' | 'facilities', id: string, f: OperationForm) => patch(`/place/${target}/${id}/operation`, f),
  /** 대표 사진 올리기 (이미지 파일 그대로 보냄) */
  uploadPhoto: async (zoneId: string, image: Blob) => {
    const res = await fetch(`/api/place/zones/${zoneId}/photo`, {
      method: 'PUT',
      headers: { 'Content-Type': image.type || 'application/octet-stream', Authorization: `Bearer ${getToken()}` },
      body: image,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError(res.status, data.error ?? '사진을 올리지 못했어요.')
    return data as Zone
  },
  deletePhoto: (zoneId: string) => del<Zone>(`/place/zones/${zoneId}/photo`),
  /** 상세 화면 배너 사진 */
  uploadBanner: async (zoneId: string, image: Blob) => {
    const res = await fetch(`/api/place/zones/${zoneId}/banner`, {
      method: 'PUT',
      headers: { 'Content-Type': image.type || 'application/octet-stream', Authorization: `Bearer ${getToken()}` },
      body: image,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError(res.status, data.error ?? '사진을 올리지 못했어요.')
    return data as Zone
  },
  deleteBanner: (zoneId: string) => del<Zone>(`/place/zones/${zoneId}/banner`),
  me: () => request<PlaceHome>('/place/me'),
  createZone: (form: ZoneForm) => post<Zone>('/place/zones', form),
  zone: (id: string) => request<PlaceZoneDetail>(`/place/zones/${id}`),
  updateZone: (id: string, settings: Partial<ZoneSettings>) =>
    request<Zone>(`/place/zones/${id}`, { method: 'PATCH', json: settings }),
  verify: (zoneId: string, input: { qr?: string; code?: string }) => post<VerifyResult>(`/place/zones/${zoneId}/verify`, input),
  callNext: (zoneId: string) => post(`/place/zones/${zoneId}/call-next`),
  checkin: (ticketId: string, code: string) => post(`/place/tickets/${ticketId}/checkin`, { code }),
  act: (ticketId: string, action: 'finish' | 'noshow') => post(`/place/tickets/${ticketId}/${action}`),
  /** 우리 포토존에 온 문의 · 신고 · 답변 */
  inquiries: () => request<Inquiry[]>('/place/inquiries'),
  answer: (id: string, answer: string) => post<Inquiry>(`/place/inquiries/${id}/answer`, { answer }),
}

/** 서비스 관리자 */
export const masterApi = {
  applications: () => request<MasterApplication[]>('/master/applications'),
  approve: (id: string) => post<{ placeId: string; admin: AccountSummary | null }>(`/master/applications/${id}/approve`),
  reject: (id: string, reason: string) => post(`/master/applications/${id}/reject`, { reason }),
  places: () => request<MasterPlace[]>('/master/places'),
  createPlace: (form: PlaceForm) => post<{ placeId: string; admin: AccountSummary | null }>('/master/places', form),
  addAdmin: (placeId: string, username: string) => post<{ admin: AccountSummary }>(`/master/places/${placeId}/admins`, { username }),
  removeAdmin: (placeId: string, userId: string) => post(`/master/places/${placeId}/admins/${userId}/remove`),
  setActive: (placeId: string, active: boolean) => post(`/master/places/${placeId}/${active ? 'activate' : 'suspend'}`),
  updatePlace: (placeId: string, info: PlaceInfoForm) => patch(`/master/places/${placeId}`, info),
  deletePlace: (placeId: string) => del(`/master/places/${placeId}`),
  /** 처리한 제휴 요청 기록 지우기 */
  deleteApplication: (id: string) => del(`/master/applications/${id}`),
  /** 모든 문의 · 신고 보기 · 신고 처리 완료 (후기 신고는 후기 삭제도) */
  inquiries: () => request<Inquiry[]>('/master/inquiries'),
  /** 포테이토 문의에 답변 */
  answer: (id: string, answer: string) => post<Inquiry>(`/master/inquiries/${id}/answer`, { answer }),
  resolveReport: (id: string, answer: string, deleteReview = false) => post<Inquiry>(`/master/reports/${id}/resolve`, { answer, deleteReview }),
}

// ───── 셀프 인증 태블릿 (관리자 로그인 없이, 연결 토큰으로만) ─────
const KIOSK_KEY = 'potato.kioskToken'
export const kioskToken = {
  get: () => {
    try {
      return localStorage.getItem(KIOSK_KEY)
    } catch {
      return null
    }
  },
  set: (t: string | null) => {
    try {
      if (t) localStorage.setItem(KIOSK_KEY, t)
      else localStorage.removeItem(KIOSK_KEY)
    } catch {
      /* 저장 못 하면 연결이 유지되지 않을 뿐 */
    }
  },
}

async function kioskRequest<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/kiosk${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Kiosk-Token': kioskToken.get() ?? '' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? '요청에 실패했어요.')
  return data as T
}

export type KioskState = {
  zone: Zone
  active: { number: number; status: 'called' | 'shooting'; partySize: number; deadline: number | null } | null
  next: number[]
}
export type KioskResult = {
  result: 'started' | 'not_yet' | 'already' | 'expired' | 'wrong_zone' | 'invalid'
  message: string
  number: number | null
  deadline?: number | null
}

export const kioskApi = {
  state: () => kioskRequest<KioskState>(''),
  checkin: (input: { qr?: string; code?: string }) => kioskRequest<KioskResult>('/checkin', input),
  finish: () => kioskRequest<{ ok: true }>('/finish', {}),
  unlock: (pin: string) => kioskRequest<{ ok: boolean }>('/unlock', { pin }),
}
