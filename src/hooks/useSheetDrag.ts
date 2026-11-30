import { useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

const MOBILE = '(max-width: 767px)'

/**
 * 휴대폰 하단 시트: 손잡이·제목 쪽을 잡고 아래로 당기면 닫혀요.
 *  - 조금만 당기면 제자리로, 충분히(90px) 당기거나 빠르게 휙 내리면 닫힘
 *  - 넓은 화면에서는 아무것도 안 해요
 * 반환값의 ref 는 움직일 시트에, handlers 는 잡는 곳(손잡이·제목줄)에 붙여요.
 */
export function useSheetDrag(onClose: () => void) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null)

  function onPointerDown(e: ReactPointerEvent<HTMLElement>) {
    if (!window.matchMedia(MOBILE).matches) return
    if ((e.target as HTMLElement).closest('button, a, input, textarea, select')) return
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
    const el = sheetRef.current
    if (el) el.style.transition = 'none'
  }

  function onPointerMove(e: ReactPointerEvent<HTMLElement>) {
    const d = drag.current
    const el = sheetRef.current
    if (!d || !el) return
    d.dy = Math.max(0, e.clientY - d.y)
    el.style.transform = `translateY(${d.dy}px)`
  }

  function onPointerUp() {
    const d = drag.current
    const el = sheetRef.current
    drag.current = null
    if (!d || !el) return
    const speed = d.dy / Math.max(1, performance.now() - d.t) // px/ms
    el.style.transition = 'transform 0.2s ease-out'
    if (d.dy > 90 || (d.dy > 30 && speed > 0.6)) {
      el.style.transform = 'translateY(100%)'
      setTimeout(onClose, 180)
    } else {
      el.style.transform = ''
    }
  }

  return {
    sheetRef,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  }
}
