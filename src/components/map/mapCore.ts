// 지도 공통: 핀 모양 · 지도 엔진 고르기 · 주소 → 좌표
//  - .env.local 에 VITE_KAKAO_MAP_KEY(카카오 JavaScript 키)를 넣으면 카카오맵
//  - 없으면 OpenStreetMap(Leaflet) — 키 없이 바로 동작
import type { LatLng } from '../../types/index.ts'

/** 대한민국 전체가 보이는 기본 위치 */
export const KOREA_CENTER: LatLng = { lat: 36.3, lng: 127.8 }
export const KOREA_ZOOM = 8
/** 이 확대 단계부터 관광지 안의 포토존 핀이 보여요 */
export const ZONE_ZOOM = 15
/** 더 멀리 축소하지 못하게 (지도 바깥 빈 곳이 보이지 않게) */
export const MIN_ZOOM = 8
/** 지도를 끌어서 갈 수 있는 범위: 대한민국 주변 */
export const KOREA_BOUNDS = { south: 32.6, west: 124.2, north: 38.9, east: 131.9 }

export const KAKAO_KEY = (import.meta.env.VITE_KAKAO_MAP_KEY as string | undefined)?.trim() || ''
export const MAP_PROVIDER: 'kakao' | 'osm' = KAKAO_KEY ? 'kakao' : 'osm'

/**
 * 핀
 *  - place: 관광지 (관광지 종류 색 · 아이콘, 큰 물방울)
 *  - zone: 관광지 안의 포토존 (작은 흰 핀)
 *  - facility: 관광지 시설 (화장실 · 주차장 등, 더 작은 색 핀)
 */
export type PinSpec = {
  id: string
  position: LatLng
  kind: 'place' | 'zone' | 'facility'
  icon: string
  color: string
  /** 마우스를 올리면 보이는 이름 */
  label?: string
  /** 흐리게 (참고용) */
  faded?: boolean
  /** 누르면 뜨는 말풍선 */
  popup?: () => HTMLElement
}

export const PIN_SIZE = { place: [44, 52], zone: [34, 40], facility: [28, 33] } as const

/** 핀 DOM (문자열 HTML 을 쓰지 않아 이름 등이 HTML 로 해석되지 않아요) */
export function pinElement(p: Pick<PinSpec, 'kind' | 'icon' | 'color' | 'label' | 'faded'> & { editing?: boolean }) {
  const el = document.createElement('div')
  el.className = `pin pin-${p.kind}${p.faded ? ' faded' : ''}${p.editing ? ' editing' : ''}`
  el.style.setProperty('--pin', p.color)
  const head = document.createElement('span')
  head.className = 'pin-head'
  const icon = document.createElement('span')
  icon.className = 'icon'
  icon.textContent = p.icon
  head.appendChild(icon)
  el.appendChild(head)
  if (p.label) {
    const label = document.createElement('span')
    label.className = 'pin-label'
    label.textContent = p.label
    el.appendChild(label)
  }
  return el
}

/** 지도 하나를 다루는 공통 손잡이 (Leaflet · 카카오 같은 모양) — 확대 단계는 Leaflet 기준(7=전국, 17=건물) */
export interface MapHandle {
  setPins(pins: PinSpec[]): void
  /** 끌어서 옮길 수 있는 핀 하나 (null 이면 지움) */
  setEditPin(pin: Omit<PinSpec, 'id' | 'position' | 'popup'> | null, position: LatLng | null, onMove: (p: LatLng) => void): void
  fit(points: LatLng[], maxZoom: number): void
  setView(p: LatLng, zoom: number): void
  getZoom(): number
  onZoom(cb: (zoom: number) => void): void
  onClick(cb: (p: LatLng) => void): void
  /** 크기가 바뀌었을 때 다시 그리기 */
  relayout(): void
  destroy(): void
}

/** 지도 만들기 — 카카오 키가 있으면 카카오맵, 불러오기에 실패하면 OpenStreetMap */
export async function createMapHandle(el: HTMLElement, center: LatLng, zoom: number): Promise<MapHandle> {
  if (MAP_PROVIDER === 'kakao') {
    try {
      const { createKakaoMap } = await import('./kakaoMap.ts')
      return await createKakaoMap(el, center, zoom)
    } catch (err) {
      console.warn('카카오맵을 불러오지 못해 OpenStreetMap 으로 보여줘요.', err)
    }
  }
  const { createLeafletMap } = await import('./leafletMap.ts')
  return createLeafletMap(el, center, zoom)
}

export const roundLatLng = (p: LatLng): LatLng => ({ lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 })

/**
 * 주소 → 좌표
 *  카카오 키가 있으면 카카오 주소 검색, 없으면 OpenStreetMap(Nominatim) 검색.
 *  OSM 은 한국 상세 주소를 못 찾는 일이 있어, 못 찾으면 뒤에서부터 한 단어씩 줄여 다시 찾아요.
 */
export async function geocode(address: string): Promise<LatLng | null> {
  const q = address.replace(/\(.*?\)/g, '').trim()
  if (!q) return null
  if (MAP_PROVIDER === 'kakao') {
    try {
      const { kakaoGeocode } = await import('./kakaoMap.ts')
      const p = await kakaoGeocode(q)
      if (p) return p
    } catch {
      /* 아래 OSM 으로 */
    }
  }
  const words = q.split(/\s+/)
  for (let n = words.length; n >= Math.min(2, words.length); n--) {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=kr&limit=1&accept-language=ko&q=${encodeURIComponent(words.slice(0, n).join(' '))}`,
    )
    if (!res.ok) break
    const list = (await res.json()) as { lat: string; lon: string }[]
    if (list[0]) return roundLatLng({ lat: Number(list[0].lat), lng: Number(list[0].lon) })
  }
  return null
}

/** 카카오맵 바로가기 (API 키 없이 쓰는 공개 링크) */
export const kakaoMapLink = (name: string, p: LatLng) =>
  `https://map.kakao.com/link/map/${encodeURIComponent(name)},${p.lat},${p.lng}`
export const kakaoRouteLink = (name: string, p: LatLng) =>
  `https://map.kakao.com/link/to/${encodeURIComponent(name)},${p.lat},${p.lng}`
