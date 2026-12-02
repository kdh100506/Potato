import { useEffect, useState } from 'react'
import { isLive, subscribeUpdates } from '../services/events.ts'
import { liveCache } from '../services/liveCache.ts'
import { ApiError } from '../services/api.ts'

/** 불러오기 실패 정보 (status 0 = 서버에 연결 못 함) */
export type LoadFailure = { message: string; status: number }

export function toFailure(e: unknown): LoadFailure {
  if (e instanceof ApiError) return { message: e.message, status: e.status }
  return { message: '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.', status: 0 }
}

/**
 * 데이터를 불러오고, 서버 변경 알림이 오면 다시 불러온다.
 * 알림이 잘 오면 10초마다, 알림이 막혀 있으면(isLive=false) 2초마다 직접 다시 불러온다.
 * 화면이 가려져 있으면 쉬었다가, 다시 보이면 바로 불러온다.
 *  - 한 번 본 화면은 저장해 둔 데이터를 바로 보여줘요 (스켈레톤이 매번 깜빡이지 않게)
 *  - 이미 내용이 떠 있으면 잠깐 연결이 끊겨도 오류 화면으로 바꾸지 않아요
 */
export function useLive<T>(load: () => Promise<T>, deps: unknown[]) {
  const key = `${load.toString()}|${JSON.stringify(deps)}`
  const [state, setState] = useState<{ key: string; data: T | null; failure: LoadFailure | null }>(() => ({
    key,
    data: liveCache.get<T>(key) ?? null,
    failure: null,
  }))
  const [version, setVersion] = useState(0)

  // 다른 대상(다른 포토존 등)으로 바뀌면 이전 내용을 보여주지 않게
  if (state.key !== key) setState({ key, data: liveCache.get<T>(key) ?? null, failure: null })

  useEffect(() => {
    let alive = true
    const run = () =>
      load()
        .then((d) => {
          if (!alive) return
          liveCache.set(key, d)
          setState({ key, data: d, failure: null })
        })
        .catch((e: unknown) => {
          if (!alive) return
          setState((s) => (s.key === key && s.data !== null ? s : { key, data: null, failure: toFailure(e) }))
        })
    run()
    const off = subscribeUpdates(run)
    let last = Date.now()
    const timer = setInterval(() => {
      if (document.hidden) return // 다른 탭·앱을 보는 동안은 쉬어요 (배터리·데이터 절약)
      if (Date.now() - last >= (isLive() ? 10_000 : 2_000)) {
        last = Date.now()
        run()
      }
    }, 1000)
    // 다시 돌아오면 바로 새로 불러와요
    const onVisible = () => {
      if (document.hidden) return
      last = Date.now()
      run()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      off()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version])

  const current = state.key === key ? state : { data: liveCache.get<T>(key) ?? null, failure: null }
  return {
    data: current.data,
    error: current.failure?.message ?? null,
    failure: current.failure,
    refresh: () => setVersion((v) => v + 1),
  }
}
