// 권한 오류 처리: 로그인이 끝났으면(401) 로그인 화면으로, 권한이 없으면(403) 관광지 관리 첫 화면으로
import { ApiError } from './api.ts'
import { reloadMe } from './auth.ts'
import { setToken } from './storage.ts'

export function handleAuthError(e: unknown): never {
  if (e instanceof ApiError) {
    if (e.status === 401) {
      setToken('')
      reloadMe()
      location.hash = `/login?next=${encodeURIComponent(location.hash.slice(1))}`
    } else if (e.status === 403) {
      reloadMe()
      location.hash = '/place'
    }
  }
  throw e
}

