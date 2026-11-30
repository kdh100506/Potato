import { useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './ui/index.ts'

/** 머리를 누르면 접었다 펴는 카드 (제휴 요청 · 문의 · 신고 목록) */
export default function FoldCard({
  title,
  sub,
  right,
  menu,
  defaultOpen = false,
  children,
}: {
  title: ReactNode
  sub?: ReactNode
  right?: ReactNode
  /** 머리 오른쪽 ⋯ 메뉴 (수정 · 삭제 등) */
  menu?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`card app-card${open ? ' open' : ''}`}>
      <div className="app-card-row">
        <button type="button" className="app-card-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="app-card-title">
            <b>{title}</b>
            {sub && <span>{sub}</span>}
          </span>
          {right}
          <Icon name="expand_more" size={22} />
        </button>
        {menu && <div className="app-card-menu">{menu}</div>}
      </div>
      {open && <div className="app-body">{children}</div>}
    </section>
  )
}
