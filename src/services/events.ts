// 서버가 SSE로 보내는 "데이터가 바뀌었어요" 신호 구독
//  서버는 8초마다 ping 을 보내요. 중간 프록시(예: Cloudflare 임시 터널)가 스트림을 막아
//  신호가 안 오면 isLive() 가 false 가 되고, 화면(useLive)은 2초마다 직접 다시 불러와요.

const listeners = new Set<() => void>()
let source: EventSource | null = null
let lastBeat = 0

export function subscribeUpdates(fn: () => void) {
  listeners.add(fn)
  if (!source) {
    source = new EventSource('/api/events')
    source.addEventListener('update', () => {
      lastBeat = Date.now()
      listeners.forEach((l) => l())
    })
    source.addEventListener('ping', () => {
      lastBeat = Date.now()
    })
  }
  return () => {
    listeners.delete(fn)
  }
}

/** 실시간 신호가 최근 15초 안에 왔는지 */
export const isLive = () => Date.now() - lastBeat < 15_000
