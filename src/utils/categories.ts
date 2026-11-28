// 관광지 종류 — 지도 핀 색·아이콘, 홈 필터에 쓰여요 (서버 server/routes/place.ts 의 CATEGORIES 와 같은 목록)

export type CategoryKey = 'nature' | 'sea' | 'heritage' | 'culture' | 'city' | 'park' | 'village' | 'theme' | 'etc'

export type Category = {
  key: CategoryKey
  label: string
  /** Google Material Symbols 이름 */
  icon: string
  /** 핀·칩 색 */
  color: string
}

export const CATEGORIES: Category[] = [
  { key: 'nature', label: '자연·산', icon: 'landscape', color: '#0f9d58' },
  { key: 'sea', label: '바다·해변', icon: 'sailing', color: '#1e88e5' },
  { key: 'heritage', label: '역사·문화재', icon: 'temple_buddhist', color: '#b8682a' },
  { key: 'culture', label: '문화·예술', icon: 'palette', color: '#8e44ec' },
  { key: 'city', label: '도시·전망', icon: 'location_city', color: '#3f51b5' },
  { key: 'park', label: '공원·정원', icon: 'local_florist', color: '#e5498a' },
  { key: 'village', label: '마을·거리', icon: 'storefront', color: '#f07b0f' },
  { key: 'theme', label: '테마파크·체험', icon: 'attractions', color: '#e53935' },
  { key: 'etc', label: '기타', icon: 'place', color: '#6b7684' },
]

const byKey = new Map(CATEGORIES.map((c) => [c.key, c]))
export const categoryOf = (key: string | null | undefined): Category => byKey.get(key as CategoryKey) ?? byKey.get('etc')!
