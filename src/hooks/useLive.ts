import { useEffect, useState } from 'react'
import { subscribeUpdates } from '../services/events.ts'

/** 데이터를 불러오고, 서버 변경 알림이 오거나 10초가 지나면 자동으로 다시 불러온다. */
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
    const timer = setInterval(run, 10_000)
    return () => {
      alive = false
      off()
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  return { data, error, refresh: () => setVersion((v) => v + 1) }
}
