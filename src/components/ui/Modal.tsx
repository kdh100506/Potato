import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon.tsx'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  /** 넓은 폼이면 'lg' */
  size?: 'md' | 'lg'
}

/**
 * 폼을 띄우는 모달 (휴대폰에서는 아래에서 올라오는 시트)
 * 제목은 고정되고 내용만 모달 안에서 스크롤돼요. (셀렉트 목록은 화면 기준으로 떠서 잘리지 않아요)
 */
export default function Modal({ title, onClose, children, size = 'md' }: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.querySelector<HTMLElement>('input, textarea, button:not(.form-modal-close)')?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [])

  return createPortal(
    <div
      className="form-modal-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) closeRef.current()
      }}
    >
      <div ref={panelRef} className={`form-modal form-modal-${size}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="form-modal-head">
          <h2 id="modal-title">{title}</h2>
          <button type="button" className="icon-btn form-modal-close" aria-label="닫기" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <div className="form-modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
