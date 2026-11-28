// 화면 뼈대용 컴포넌트: Top · Card · BottomCTA · StatGrid · EmptyState · Loading
import type { CSSProperties, ReactNode } from 'react'
import Icon from './Icon.tsx'

/** 화면 맨 위 제목 영역 */
export function Top({
  title,
  subtitle,
  upper,
  back,
}: {
  title: ReactNode
  subtitle?: ReactNode
  /** 제목 위 작은 글씨 */
  upper?: ReactNode
  /** 뒤로가기 링크 { href, label } */
  back?: { href: string; label: string }
}) {
  return (
    <header className="top">
      {back && (
        <a className="top-back" href={back.href}>
          <Icon name="arrow_back_ios_new" size={18} />
          {back.label}
        </a>
      )}
      {upper && <div className="top-upper">{upper}</div>}
      <h1 className="top-title">{title}</h1>
      {subtitle && <p className="top-sub">{subtitle}</p>}
    </header>
  )
}

/** 흰 카드. flush면 안쪽 여백 없이 ListRow를 담는다. grid면 넓은 화면에서 목록을 여러 열로 보여준다. */
export function Card({
  title,
  right,
  flush,
  grid,
  className,
  children,
}: {
  title?: ReactNode
  right?: ReactNode
  flush?: boolean
  /** 태블릿 2열 · PC 3열 */
  grid?: boolean
  className?: string
  children?: ReactNode
}) {
  return (
    <section className={['card', flush && 'card-flush', grid && 'card-grid', className].filter(Boolean).join(' ')}>
      {(title || right) && (
        <div className="card-head">
          {title && <h2 className="card-title">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

// ───── 반응형 배치 ─────

/**
 * 넓은 화면에서 2열: 왼쪽 본문 + 오른쪽 보조 영역(따라 내려옴).
 * 휴대폰에서는 본문 → 보조 순서로 한 줄로 쌓인다.
 */
export function Split({
  aside,
  asideFirst,
  className,
  children,
}: {
  aside: ReactNode
  /** 휴대폰에서 보조 영역을 위에 (선택한 항목의 자세한 정보 등) */
  asideFirst?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div className={['split', asideFirst && 'aside-first', className].filter(Boolean).join(' ')}>
      <div className="split-main">{children}</div>
      <aside className="split-aside">{aside}</aside>
    </div>
  )
}

/** 넓은 화면에서도 읽기 좋은 폭으로 가운데 정렬 (폼 · 번호표 등) */
export function Narrow({ children }: { children: ReactNode }) {
  return <div className="narrow">{children}</div>
}

/** 카드 여러 개를 넓은 화면에서 2열로 */
export function Columns({ children }: { children: ReactNode }) {
  return <div className="columns">{children}</div>
}

/** 화면 아래에 붙어 있는 큰 버튼 영역 */
export function BottomCTA({ children }: { children: ReactNode }) {
  return <div className="bottom-cta">{children}</div>
}

type Stat = { label: string; value: ReactNode; tone?: 'primary' | 'blue' | 'green' | 'orange' | 'red'; /** Material Symbols 이름 */ icon?: string }

/** 숫자 요약 칸 */
export function StatGrid({ items }: { items: Stat[] }) {
  return (
    <div className="stat-grid" style={{ '--cols': items.length } as CSSProperties}>
      {items.map((s) => (
        <div className={`stat${s.tone ? ` stat-${s.tone}` : ''}`} key={s.label}>
          <span className="stat-label">
            {s.icon && <Icon name={s.icon} size={18} />}
            {s.label}
          </span>
          <b className={`stat-value ${s.tone ? `tone-${s.tone}` : ''}`}>{s.value}</b>
        </div>
      ))}
    </div>
  )
}

/** 내용이 없을 때 */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  /** Material Symbols 이름 */
  icon?: string
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty">
      {icon && (
        <div className="empty-icon">
          <Icon name={icon} />
        </div>
      )}
      <p className="empty-title">{title}</p>
      {description && <p className="empty-desc">{description}</p>}
      {action}
    </div>
  )
}

export function Loading() {
  return <div className="loading" role="status" aria-label="불러오는 중" />
}
