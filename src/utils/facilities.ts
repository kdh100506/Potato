// 관광지 시설 종류 (서버 server/facilities.ts 와 같은 목록)
export type FacilityGroup = 'amenity' | 'manage'
export type FacilityKind = { key: string; label: string; icon: string; group: FacilityGroup }

export const FACILITY_GROUP_LABEL: Record<FacilityGroup, string> = { amenity: '편의시설', manage: '관리시설' }
/** 지도 핀 색: 편의시설은 청록, 관리시설은 남색 */
export const FACILITY_GROUP_COLOR: Record<FacilityGroup, string> = { amenity: '#0f9d8a', manage: '#4a5bd4' }

export const FACILITY_KINDS: FacilityKind[] = [
  { key: 'toilet', label: '화장실', icon: 'wc', group: 'amenity' },
  { key: 'parking', label: '주차장', icon: 'local_parking', group: 'amenity' },
  { key: 'store', label: '매점·편의점', icon: 'storefront', group: 'amenity' },
  { key: 'food', label: '식당·카페', icon: 'restaurant', group: 'amenity' },
  { key: 'rest', label: '쉼터·휴게소', icon: 'weekend', group: 'amenity' },
  { key: 'info', label: '안내소', icon: 'info', group: 'amenity' },
  { key: 'nursing', label: '수유실', icon: 'baby_changing_station', group: 'amenity' },
  { key: 'atm', label: 'ATM', icon: 'local_atm', group: 'amenity' },
  { key: 'office', label: '관리사무소', icon: 'business', group: 'manage' },
  { key: 'medical', label: '의무실', icon: 'medical_services', group: 'manage' },
  { key: 'lost', label: '분실물센터', icon: 'inventory_2', group: 'manage' },
  { key: 'ticket', label: '매표소', icon: 'confirmation_number', group: 'manage' },
  { key: 'security', label: '경비실', icon: 'local_police', group: 'manage' },
  { key: 'etc', label: '기타 시설', icon: 'place', group: 'manage' },
]

export function facilityKind(key: string): FacilityKind {
  return FACILITY_KINDS.find((k) => k.key === key) ?? FACILITY_KINDS[FACILITY_KINDS.length - 1]
}

export const facilityColor = (key: string) => FACILITY_GROUP_COLOR[facilityKind(key).group]
