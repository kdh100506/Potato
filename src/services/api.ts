// 포테이토 서버 API 요청
import type {
  Application, ApplicationForm, MasterApplication, MasterZone, PartnerZone, Ticket, Zone, ZoneDetail, ZoneSettings,
} from '../types/index.ts'
import { getDeviceId, getMasterPin, getMyApplicationIds, getMyTicketIds, getPartnerToken } from './storage.ts'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Options = { method?: string; json?: unknown; auth?: 'partner' | 'master'; masterPin?: string }

async function request<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (opts.json !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.auth === 'partner') headers.Authorization = `Bearer ${getPartnerToken()}`
  if (opts.auth === 'master') headers['x-master-pin'] = opts.masterPin ?? getMasterPin()
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data.error ?? `요청 실패 (${res.status})`)
  return data as T
}

const post = <T>(path: string, json: unknown = {}, auth?: Options['auth']) => request<T>(path, { method: 'POST', json, auth })

/** 관광객 */
export const api = {
  zones: () => request<Zone[]>('/zones'),
  zone: (id: string) => request<ZoneDetail>(`/zones/${id}`),
  ticket: (id: string) => request<Ticket>(`/tickets/${id}`),
  join: (zoneId: string, name: string, partySize: number) =>
    post<Ticket>(`/zones/${zoneId}/tickets`, { name, partySize, deviceId: getDeviceId() }),
  act: (ticketId: string, action: 'cancel' | 'checkin' | 'finish') =>
    post<Ticket>(`/tickets/${ticketId}/${action}`, { deviceId: getDeviceId() }),
  myTickets: async () => {
    const results = await Promise.all(getMyTicketIds().map((id) => api.ticket(id).catch(() => null)))
    return results.filter((t): t is Ticket => t !== null)
  },
}

/** 관광지 파트너 */
export const partnerApi = {
  apply: (form: ApplicationForm) => post<Application>('/partner/applications', form),
  application: (id: string) => request<Application>(`/partner/applications/${id}`),
  myApplications: async () => {
    const results = await Promise.all(getMyApplicationIds().map((id) => partnerApi.application(id).catch(() => null)))
    return results.filter((a): a is Application => a !== null)
  },
  login: (code: string, pin: string) => post<{ token: string; zone: Zone }>('/partner/login', { code, pin }),
  logout: () => post('/partner/logout', {}, 'partner'),
  zone: () => request<PartnerZone>('/partner/zone', { auth: 'partner' }),
  updateSettings: (settings: Partial<ZoneSettings>) =>
    request<Zone>('/partner/zone', { method: 'PATCH', json: settings, auth: 'partner' }),
  callNext: () => post('/partner/call-next', {}, 'partner'),
  act: (ticketId: string, action: 'checkin' | 'finish' | 'noshow') =>
    post(`/partner/tickets/${ticketId}/${action}`, {}, 'partner'),
}

/** 서비스 운영자 */
export const masterApi = {
  check: (pin: string) => request<MasterApplication[]>('/master/applications', { auth: 'master', masterPin: pin }),
  applications: () => request<MasterApplication[]>('/master/applications', { auth: 'master' }),
  approve: (id: string) => post<{ partnerCode: string }>(`/master/applications/${id}/approve`, {}, 'master'),
  reject: (id: string, reason: string) => post(`/master/applications/${id}/reject`, { reason }, 'master'),
  zones: () => request<MasterZone[]>('/master/zones', { auth: 'master' }),
  setActive: (zoneId: string, active: boolean) =>
    post(`/master/zones/${zoneId}/${active ? 'activate' : 'suspend'}`, {}, 'master'),
}
