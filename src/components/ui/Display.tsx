// 정보 표시용 컴포넌트: Badge · ListRow · Callout · ProgressBar
import type { ReactNode } from 'react'
import Icon from './Icon.tsx'

export type Tone = 'blue' | 'green' | 'orange' | 'red' | 'grey'

/** 작은 상태 표시 */
export function Badge({ tone = 'grey', large, children }: { tone?: Tone; large?: boolean; children: ReactNode }) {
  return <span className={`badge badge-${tone}${large ? ' badge-lg' : ''}`}>{children}</span>
}

/**
 * 목록 한 줄. href → 링크, onClick → 버튼, 둘 다 없으면 그냥 표시.
 * <ListRow left={<IconBox icon="landscape" />} title="한라산" description="대기 3팀" right={<Badge>여유</Badge>} href="#/zone/x" />
 */
export function ListRow({
  left,
  title,
  description,
  right,
  href,
  onClick,
  chevron,
  selected,
}: {
  left?: ReactNode
  title: ReactNode
  description?: ReactNode
  right?: ReactNode
  href?: string
  onClick?: () => void
  /** 오른쪽 화살표 (링크면 기본 표시) */
  chevron?: boolean
  /** 지금 고른 줄 */
  selected?: boolean
}) {
  const cls = `list-row${selected ? ' selected' : ''}`
  const showChevron = chevron ?? Boolean(href || onClick)
  const inner = (
    <>
      {left && <div className="list-row-left">{left}</div>}
      <div className="list-row-body">
        <div className="list-row-title">{title}</div>
        {description && <div className="list-row-desc">{description}</div>}
      </div>
      {(right || showChevron) && (
        <div className="list-row-right">
          {right}
          {showChevron && <Icon name="chevron_right" className="list-row-chevron" />}
        </div>
      )}
    </>
  )
  if (href) {
    return (
      <a className={cls} href={href} aria-current={selected || undefined}>
        {inner}
      </a>
    )
  }
  if (onClick) {
    return (
      <button type="button" className={cls} onClick={onClick} aria-pressed={selected}>
        {inner}
      </button>
    )
  }
  return <div className={cls}>{inner}</div>
}

/** 아이콘을 담는 둥근 사각형 (icon: Material Symbols 이름) */
export function IconBox({ icon, large, grey, danger }: { icon: string; large?: boolean; grey?: boolean; danger?: boolean }) {
  return (
    <div className={['icon-box', large && 'icon-box-lg', grey && 'icon-box-grey', danger && 'icon-box-danger'].filter(Boolean).join(' ')}>
      <Icon name={icon} />
    </div>
  )
}

/** 안내 상자 */
export function Callout({
  tone = 'info',
  icon,
  children,
}: {
  tone?: 'info' | 'blue' | 'warn' | 'error' | 'success'
  /** Material Symbols 이름 */
  icon?: string
  children: ReactNode
}) {
  return (
    <div className={`callout callout-${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      {icon && (
        <span className="callout-icon">
          <Icon name={icon} />
        </span>
      )}
      <div>{children}</div>
    </div>
  )
}

/** 진행 막대 (0~100) */
export function ProgressBar({ value, tone = 'orange' }: { value: number; tone?: 'orange' | 'green' }) {
  return (
    <div className={`progress${tone === 'green' ? ' green' : ''}`} role="progressbar" aria-valuenow={Math.round(value)}>
      <div style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}
