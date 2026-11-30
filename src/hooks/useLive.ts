import { useEffect, useState } from 'react'
import { isLive, subscribeUpdates } from '../services/events.ts'

/**
 * 데이터를 불러오고, 서버 변경 알림이 오면 다시 불러온다.
 * 알림이 잘 오면 10초마다, 알림이 막혀 있으면(isLive=false) 2초마다 직접 다시 불러온다.
 */
export function useLive<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let alive = true
    const run = () =>
      load()
        .then((d) => {
          if (!alive) return
          setData(d)
          setError(null)
        })
        .catch((e: Error) => alive && setError(e.message))
    run()
    const off = subscribeUpdates(run)
    let last = Date.now()
    const timer = setInterval(() => {
      if (Date.now() - last >= (isLive() ? 10_000 : 2_000)) {
        last = Date.now()
        run()
      }
    }, 1000)
    return () => {
      alive = false
      off()
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  return { data, error, refresh: () => setVersion((v) => v + 1) }
}
