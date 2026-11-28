import { useSyncExternalStore } from 'react'
import { getAuth, subscribeAuth } from '../services/auth.ts'

/** 지금 로그인한 계정. ready 가 false 면 아직 확인 중 */
export function useAuth() {
  return useSyncExternalStore(subscribeAuth, getAuth)
}
