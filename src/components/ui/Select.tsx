import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode, CSSProperties } from 'react'
import Icon from './Icon.tsx'
import { useInvalid } from '../../utils/validation.ts'
import { useSheetDrag } from '../../hooks/useSheetDrag.ts'

export type SelectOption<V extends string | number> = { value: V; label: string; description?: string }

type Props<V extends string | number> = {
  label?: ReactNode
  /** 라벨 옆 "(선택)" */
  optional?: boolean
  help?: ReactNode
  value: V | ''
  options: SelectOption<V>[]
  onChange: (value: V) => void
  placeholder?: string
  required?: boolean
  /** 휴대폰 시트 제목 (라벨이 없을 때) */
  sheetTitle?: string
}

/**
 * 직접 만든 선택칸 (브라우저 기본 select 대신)
 *  - 넓은 화면: 칸 아래로 목록이 펼쳐짐
 *  - 휴대폰: 화면 아래에서 시트가 올라옴
 *  - 키보드: ↑↓로 이동, Enter로 고르기, Esc로 닫기
 */
export default function SelectField<V extends string | number>({
  label,
  optional,
  help,
  value,
  options,
  onChange,
  placeholder = '선택하세요',
  required,
  sheetTitle,
}: Props<V>) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  /** 아래 공간이 모자라면 위로 펼침 */
  const [dropUp, setDropUp] = useState(false)
  /** 넓은 화면: 목록을 화면 기준(fixed)으로 띄워서 스크롤되는 모달 안에서도 잘리지 않게 */
  const [floatStyle, setFloatStyle] = useState<CSSProperties | undefined>(undefined)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const selected = options.find((o) => o.value === value)
  const invalid = useInvalid('항목을 골라 주세요.')
  const { sheetRef, handlers: dragHandlers } = useSheetDrag(() => setOpen(false))

  function openList() {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    // 펼칠 목록 높이(최대 300px)만큼 아래 공간이 없고 위가 더 넓으면 위로
    const rect = triggerRef.current?.getBoundingClientRect()
    if (rect) {
      const need = Math.min(300, options.length * 52 + 12) + 12
      const below = window.innerHeight - rect.bottom
      const up = below < need && rect.top > below
      setDropUp(up)
      if (window.matchMedia('(min-width: 768px)').matches) {
        const width = Math.max(rect.width, 220)
        setFloatStyle({
          position: 'fixed',
          left: Math.max(8, Math.min(rect.left, rect.right - width)),
          width,
          right: 'auto',
          top: up ? 'auto' : rect.bottom + 6,
          bottom: up ? window.innerHeight - rect.top + 6 : 'auto',
          zIndex: 260,
        })
      } else setFloatStyle(undefined)
    }
    setOpen(true)
  }

  function choose(v: V) {
    invalid.clear()
    onChange(v)
    setOpen(false)
  }

  // 바깥을 누르면 닫기
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    // 목록 밖이 스크롤되면 위치가 어긋나니 닫기 (목록 안 스크롤은 그대로)
    const onScroll = (e: Event) => {
      if (!listRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [open])

  // 고른 항목이 보이도록 "목록 안에서만" 스크롤
  // (scrollIntoView 는 페이지 전체까지 움직여서 화면이 튀어요)
  useEffect(() => {
    const list = listRef.current
    const item = list?.children[active] as HTMLElement | undefined
    if (!open || !list || !item) return
    const top = item.offsetTop - list.offsetTop
    const bottom = top + item.offsetHeight
    if (top < list.scrollTop) list.scrollTop = top
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
  }, [open, active])

  function onKeyDown(e: KeyboardEvent) {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        openList()
      }
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(options.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (options[active]) choose(options[active].value)
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className={`field${invalid.message ? ' field-error' : ''}`} ref={rootRef}>
      {label && (
        <label className="field-label" htmlFor={id}>
          {label}
          {optional && <span className="field-optional"> (선택)</span>}
        </label>
      )}
      <div className={['select', open && 'open', dropUp && 'drop-up'].filter(Boolean).join(' ')}>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className={`select-trigger${selected ? '' : ' is-empty'}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKeyDown}
        >
          <span>{selected ? selected.label : placeholder}</span>
          <Icon name="expand_more" className="select-chevron" />
        </button>

        {/* 폼 필수 검사용 숨은 칸 */}
        {required && (
          <input
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            value={String(value)}
            onChange={() => {}}
            onInvalid={(e) => invalid.onInvalid(e, triggerRef.current)}
            required
          />
        )}

        {open && (
          <>
            <div className="select-backdrop" onClick={() => setOpen(false)} />
            <div className="select-panel" style={floatStyle} ref={sheetRef}>
              <div className="sheet-grip" aria-hidden="true" {...dragHandlers} />
              <div className="select-sheet-head" {...dragHandlers}>
                <b>{label ?? sheetTitle ?? placeholder}</b>
                <button type="button" aria-label="닫기" onClick={() => setOpen(false)}>
                  <Icon name="close" />
                </button>
              </div>
              <ul className="select-list" role="listbox" ref={listRef} aria-labelledby={id}>
                {options.map((o, i) => (
                  <li
                    key={String(o.value)}
                    role="option"
                    aria-selected={o.value === value}
                    className={[o.value === value && 'selected', i === active && 'active'].filter(Boolean).join(' ')}
                    onPointerEnter={() => setActive(i)}
                    onClick={() => choose(o.value)}
                  >
                    <span className="select-option-text">
                      {o.label}
                      {o.description && <small>{o.description}</small>}
                    </span>
                    {o.value === value && <Icon name="check" className="select-check" />}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
      {(invalid.message || help) && <p className="field-help">{invalid.message || help}</p>}
    </div>
  )
}
