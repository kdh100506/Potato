// 브라우저 저장소 (로그인 대신 기기 단위로 기억)

function get(store: () => Storage, key: string) {
  try {
    return store().getItem(key)
  } catch {
    return null
  }
}

function set(store: () => Storage, key: string, value: string | null) {
  try {
    if (value) store().setItem(key, value)
    else store().removeItem(key)
  } catch {
    /* 저장 불가 환경은 무시 */
  }
}

const local = () => localStorage
const session = () => sessionStorage

function getList(key: string): string[] {
  try {
    const parsed = JSON.parse(get(local, key) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

function prepend(key: string, id: string) {
  set(local, key, JSON.stringify([id, ...getList(key).filter((x) => x !== id)].slice(0, 30)))
}

// ───── 관광객 ─────
export function getDeviceId() {
  let id = get(local, 'potato.deviceId')
  if (!id) {
    id = crypto.randomUUID()
    set(local, 'potato.deviceId', id)
  }
  return id
}

export const getMyTicketIds = () => getList('potato.tickets')
export const rememberTicket = (id: string) => prepend('potato.tickets', id)

// ───── 관광지 파트너 ─────
export const getMyApplicationIds = () => getList('potato.applications')
export const rememberApplication = (id: string) => prepend('potato.applications', id)

export const getPartnerToken = () => get(local, 'potato.partnerToken') ?? ''
export const setPartnerToken = (token: string) => set(local, 'potato.partnerToken', token)

// ───── 서비스 운영자 ─────
export const getMasterPin = () => get(session, 'potato.masterPin') ?? ''
export const setMasterPin = (pin: string) => set(session, 'potato.masterPin', pin)
