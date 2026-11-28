// 카카오(다음) 우편번호 서비스 — 무료, API 키 없이 쓰는 주소 검색
// https://postcode.map.daum.net/guide
import { REGIONS } from './format.ts'

export type PostcodeResult = {
  zonecode: string
  address: string
  roadAddress: string
  jibunAddress: string
  userSelectedType: 'R' | 'J'
  sido: string
  buildingName: string
}

type PostcodeOptions = {
  oncomplete: (data: PostcodeResult) => void
  width?: string
  height?: string
}

declare global {
  interface Window {
    daum?: { Postcode: new (options: PostcodeOptions) => { embed: (el: HTMLElement) => void } }
  }
}

// 카카오 안내에 따라 t1.daumcdn.net(2026-11-30 종료) 대신 t1.kakaocdn.net 사용 (같은 파일)
const SCRIPT_URL = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js'
let loading: Promise<void> | null = null

/** 주소 검색 스크립트를 처음 한 번만 불러온다 */
export function loadPostcode(): Promise<void> {
  if (window.daum?.Postcode) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('주소 검색을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'))
    }
    document.head.appendChild(script)
  })
  return loading
}

/** 검색 결과 → 화면에 넣을 주소 (도로명 우선, 건물 이름은 괄호로) */
export function formatAddress(data: PostcodeResult) {
  const base = data.userSelectedType === 'J' ? data.jibunAddress || data.address : data.roadAddress || data.address
  return data.buildingName ? `${base} (${data.buildingName})` : base
}

const LONG_NAMES: Record<string, string> = {
  충청북도: '충북',
  충청남도: '충남',
  전라북도: '전북',
  전라남도: '전남',
  경상북도: '경북',
  경상남도: '경남',
}

/** 시·도 이름 → 포테이토 지역 (예: '강원특별자치도' → '강원', '경상북도' → '경북') */
export function toRegion(sido: string) {
  if (LONG_NAMES[sido]) return LONG_NAMES[sido]
  return REGIONS.find((r) => sido.startsWith(r)) ?? ''
}
