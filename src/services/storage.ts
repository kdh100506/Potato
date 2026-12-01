// 브라우저 저장소: 로그인 토큰만 저장해요. (예약·제휴 요청은 계정에 저장돼요)

import { liveCache } from './liveCache.ts'

const KEY = 'potato.token'

export function getToken() {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function setToken(token: string) {
  if (token !== getToken()) liveCache.clear()
  try {
    if (token) localStorage.setItem(KEY, token)
    else localStorage.removeItem(KEY)
  } catch {
    /* 저장 불가 환경은 무시 */
  }
}
