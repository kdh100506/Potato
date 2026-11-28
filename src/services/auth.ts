// 로그인 상태 저장소: 어느 화면에서든 useAuth() 로 지금 로그인한 계정을 알 수 있어요.
import { authApi } from './api.ts'
import { getToken, setToken } from './storage.ts'
import type { User } from '../types/index.ts'

type State = { ready: boolean; user: User | null }

let state: State = { ready: false, user: null }
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  listeners.forEach((l) => l())
}

export function subscribeAuth(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export const getAuth = () => state

/** 서버에서 내 계정 정보를 다시 가져온다 (권한이 바뀌었을 수 있으니 화면 이동마다 호출) */
export async function reloadMe() {
  if (!getToken()) return set({ ready: true, user: null })
  try {
    const { user } = await authApi.me()
    if (!user) setToken('') // 로그인이 끝난 토큰
    set({ ready: true, user })
  } catch {
    set({ ready: true, user: state.user }) // 서버 연결 실패: 기존 상태 유지
  }
}

export function signIn(token: string, user: User) {
  setToken(token)
  set({ ready: true, user })
}

export async function signOut() {
  await authApi.logout().catch(() => {})
  setToken('')
  set({ ready: true, user: null })
}

export function updateUser(user: User) {
  set({ ready: true, user })
}
