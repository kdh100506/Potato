import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon.tsx'
import { useSheetDrag } from '../../hooks/useSheetDrag.ts'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  /** 넓은 폼이면 'lg' */
  size?: 'md' | 'lg'
}

/** 모달 아래 버튼 자리 (제목처럼 스크롤 밖에 고정) */
const FooterSlot = createContext<HTMLElement | null | undefined>(undefined)

/**
 * 모달 아래 버튼 묶음: 모달 안에서 쓰면 스크롤 영역 밖 아래칸에 그려져요 (모달 밖에서는 그 자리에).
 * 제출 버튼은 `form="폼 id"` 로 폼과 연결하세요 (DOM 위치가 폼 밖이 되기 때문).
 */
export function ModalActions({ children }: { children: ReactNode }) {
  const slot = useContext(FooterSlot)
  const row = <div className="btn-row modal-actions">{children}</div>
  if (slot === undefined) return row // 모달 밖
  if (slot === null) return null // 아래칸 준비 전 (바로 다시 그려져요)
  return createPortal(row, slot)
}

/**
 * 폼을 띄우는 모달 (휴대폰에서는 아래에서 올라오는 시트)
 * 제목은 고정되고 내용만 모달 안에서 스크롤돼요. (셀렉트 목록은 화면 기준으로 떠서 잘리지 않아요)
 */
export default function Modal({ title, onClose, children, size = 'md' }: Props) {
  const closeRef = useRef(onClose)
  const { sheetRef: panelRef, handlers: dragHandlers } = useSheetDrag(() => closeRef.current())
  const [footer, setFooter] = useState<HTMLDivElement | null>(null)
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
  }, [panelRef])

  return createPortal(
    <div
      className="form-modal-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) closeRef.current()
      }}
    >
      <div ref={panelRef} className={`form-modal form-modal-${size}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        {/* 휴대폰: 손잡이를 아래로 당기면 닫혀요 */}
        <div className="sheet-grip" aria-hidden="true" {...dragHandlers} />
        <div className="form-modal-head" {...dragHandlers}>
          <h2 id="modal-title">{title}</h2>
          <button type="button" className="icon-btn form-modal-close" aria-label="닫기" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <FooterSlot.Provider value={footer}>
          <div className="form-modal-body">{children}</div>
        </FooterSlot.Provider>
        <div className="form-modal-foot" ref={setFooter} />
      </div>
    </div>,
    document.body,
  )
}
