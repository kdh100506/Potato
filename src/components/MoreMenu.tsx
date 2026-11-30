import { useEffect, useRef, useState } from 'react'
import { Icon } from './ui/index.ts'

type Item = { label: string; icon: string; onClick: () => void; danger?: boolean }

/** ⋮ 더보기 버튼 → 작은 메뉴 (바깥을 누르거나 Esc 로 닫혀요) */
export default function MoreMenu({ items, label = '더보기' }: { items: Item[]; label?: string }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (items.length === 0) return null
  return (
    <div className="more-menu" ref={rootRef}>
      <button type="button" className="more-menu-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Icon name="more_horiz" size={20} />
      </button>
      {open && (
        <ul className="more-menu-list" role="menu">
          {items.map((it) => (
            <li key={it.label} role="none">
              <button
                type="button"
                role="menuitem"
                className={it.danger ? 'danger' : ''}
                onClick={() => {
                  setOpen(false)
                  it.onClick()
                }}
              >
                <Icon name={it.icon} size={18} />
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
