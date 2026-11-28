// 선택·조작용 컴포넌트: Tabs · Chips · Switch · Stepper
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Icon from './Icon.tsx'

/** 세그먼트 탭 */
export function Tabs<K extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: K; label: string; count?: number }[]
  value: K
  onChange: (key: K) => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null)
  const [ready, setReady] = useState(false) // 처음 위치 잡을 땐 미끄러지지 않게

  // 선택된 탭 위치로 흰 표시를 옮겨요 (크기가 바뀌어도 다시 맞춤)
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => {
      const el = box.querySelector<HTMLElement>('button.on')
      if (el) setPill({ x: el.offsetLeft, w: el.offsetWidth })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    return () => ro.disconnect()
  }, [value, items.length])

  useEffect(() => {
    if (!pill || ready) return
    const id = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(id)
  }, [pill, ready])

  return (
    <div className={`tabs${ready ? ' animated' : ''}`} role="tablist" ref={boxRef}>
      {pill && <span className="tabs-pill" style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} aria-hidden="true" />}
      {items.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={t.key === value}
          className={t.key === value ? 'on' : ''}
          onClick={() => onChange(t.key)}
        >
          {t.label}
          {!!t.count && <span className="tabs-count">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

/** 가로로 넘기는 필터 칩 (counts 를 주면 옆에 개수, 0이면 흐리게) */
export function Chips({
  items,
  value,
  onChange,
  counts,
}: {
  items: string[]
  value: string
  onChange: (v: string) => void
  counts?: Record<string, number>
}) {
  return (
    <div className="chips">
      {items.map((item) => {
        const n = counts?.[item]
        const cls = ['chip', item === value && 'on', n === 0 && 'is-zero'].filter(Boolean).join(' ')
        return (
          <button key={item} type="button" className={cls} aria-pressed={item === value} onClick={() => onChange(item)}>
            {item}
            {n !== undefined && <span className="chip-count">{n}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** 켜기/끄기 스위치 */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  icon,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
  /** 왼쪽 아이콘 (목록 줄과 같은 모양) */
  icon?: string
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" disabled={disabled} onClick={() => onChange(!checked)}>
      {icon && (
        <span className="switch-icon">
          <Icon name={icon} />
        </span>
      )}
      <span className="switch-text">
        <span className="switch-label">{label}</span>
        {description && <span className="switch-desc">{description}</span>}
      </span>
      <span className="switch-track" />
    </button>
  )
}

/** − 숫자 + */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 10,
  unit = '',
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  unit?: string
}) {
  return (
    <div className="stepper">
      <button type="button" aria-label="줄이기" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <span className="stepper-value">
        {value}
        {unit}
      </span>
      <button type="button" aria-label="늘리기" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        +
      </button>
    </div>
  )
}
