// 서버가 SSE로 보내는 "데이터가 바뀌었어요" 신호 구독

const listeners = new Set<() => void>()
let source: EventSource | null = null

export function subscribeUpdates(fn: () => void) {
  listeners.add(fn)
  if (!source) {
    source = new EventSource('/api/events')
    source.addEventListener('update', () => listeners.forEach((l) => l()))
  }
  return () => {
    listeners.delete(fn)
  }
}
