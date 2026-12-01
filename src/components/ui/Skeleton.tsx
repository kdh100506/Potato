import type { CSSProperties, ReactNode } from 'react'

/** 회색 자리표시 막대 하나 (반짝이는 효과) */
export function Skeleton({ w, h = 14, r, className, style }: { w?: number | string; h?: number | string; r?: number | string; className?: string; style?: CSSProperties }) {
  return <span className={`sk${className ? ` ${className}` : ''}`} style={{ width: w, height: h, borderRadius: r, ...style }} />
}

export type LoadingVariant = 'page' | 'zones' | 'zone' | 'ticket' | 'list' | 'dashboard' | 'form' | 'rows' | 'card' | 'box'

/** 불러오는 동안 실제 화면 모양을 흉내 낸 뼈대 */
export function Loading({ variant = 'page' }: { variant?: LoadingVariant }) {
  return (
    <div className={`sk-wrap sk-v-${variant}${variant === 'ticket' ? ' narrow' : ''}`} role="status" aria-busy="true" aria-label="불러오는 중">
      {render(variant)}
    </div>
  )
}

function Title() {
  return (
    <div className="sk-title">
      <Skeleton w={160} h={28} r={8} />
      <Skeleton w={220} h={14} />
    </div>
  )
}

function Rows({ n = 4 }: { n?: number }) {
  return (
    <div className="sk-rows">
      {Array.from({ length: n }, (_, i) => (
        <div className="sk-row" key={i}>
          <Skeleton w={40} h={40} r={12} />
          <div className="sk-lines">
            <Skeleton w={`${55 + ((i * 13) % 30)}%`} h={15} />
            <Skeleton w={`${35 + ((i * 17) % 25)}%`} h={12} />
          </div>
        </div>
      ))}
    </div>
  )
}

function CardBlock({ children, title = true }: { children: ReactNode; title?: boolean }) {
  return (
    <div className="card sk-card">
      {title && <Skeleton w={120} h={18} r={6} />}
      {children}
    </div>
  )
}

function render(v: LoadingVariant) {
  switch (v) {
    case 'zones':
      return (
        <>
          <div className="sk-chips">
            <Skeleton w={76} h={38} r={19} />
            <Skeleton w={72} h={38} r={19} />
          </div>
          <div className="sk-bar">
            <Skeleton w={96} h={20} r={6} />
            <Skeleton w={120} h={40} r={12} />
          </div>
          <div className="zone-tile-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="sk-tile" key={i}>
                <Skeleton className="sk-thumb" h="auto" r={18} />
                <Skeleton w="45%" h={18} r={6} />
                <Skeleton w="70%" h={13} />
                <Skeleton w="35%" h={13} />
              </div>
            ))}
          </div>
        </>
      )
    case 'zone':
      return (
        <>
          <Skeleton w={90} h={16} />
          <div className="card sk-card sk-hero">
            <Skeleton className="sk-photo" h="auto" r={0} />
            <div className="sk-hero-body">
              <Skeleton w={200} h={22} r={11} />
              <Skeleton w={140} h={32} r={8} />
              <Skeleton w={160} h={14} />
              <div className="sk-chips">
                {[72, 64, 80, 56].map((w, i) => (
                  <Skeleton key={i} w={w} h={30} r={8} />
                ))}
              </div>
            </div>
          </div>
          <CardBlock>
            <div className="sk-row">
              <Skeleton w={48} h={48} r={24} />
              <div className="sk-lines">
                <Skeleton w="60%" h={20} r={6} />
                <Skeleton w="80%" h={13} />
              </div>
            </div>
            <div className="sk-split">
              <Skeleton w="40%" h={36} r={8} />
              <Skeleton w="40%" h={36} r={8} />
            </div>
          </CardBlock>
          <CardBlock>
            <Skeleton w="100%" h={220} r={14} />
          </CardBlock>
        </>
      )
    case 'ticket':
      return (
        <>
          <div className="sk-title">
            <Skeleton w={70} h={15} />
            <Skeleton w={190} h={28} r={8} />
            <Skeleton w={150} h={28} r={8} />
          </div>
          <div className="card sk-card sk-center">
            <Skeleton w={64} h={15} />
            <Skeleton w={64} h={72} r={12} />
            <Skeleton w={150} h={15} />
            <Skeleton w={170} h={32} r={10} />
            <Skeleton w={200} h={200} r={20} />
            <Skeleton w={150} h={13} />
            <Skeleton w={160} h={26} r={8} />
          </div>
        </>
      )
    case 'dashboard':
      return (
        <>
          <Title />
          <div className="sk-stats">
            {[0, 1, 2].map((i) => (
              <div className="card sk-card" key={i}>
                <Skeleton w="50%" h={13} />
                <Skeleton w="35%" h={24} r={6} />
              </div>
            ))}
          </div>
          <CardBlock>
            <Rows n={3} />
          </CardBlock>
        </>
      )
    case 'form':
      return (
        <>
          <Title />
          <CardBlock>
            {[0, 1, 2].map((i) => (
              <div className="sk-field" key={i}>
                <Skeleton w={80} h={13} />
                <Skeleton w="100%" h={54} r={14} />
              </div>
            ))}
          </CardBlock>
        </>
      )
    case 'list':
      return (
        <>
          <Title />
          <CardBlock>
            <Rows />
          </CardBlock>
        </>
      )
    case 'rows':
      return <Rows n={3} />
    case 'card':
      return (
        <CardBlock>
          <Rows n={2} />
        </CardBlock>
      )
    case 'box':
      return <Skeleton w="100%" h={260} r={14} />
    default:
      return (
        <>
          <Title />
          <CardBlock>
            <Rows n={3} />
          </CardBlock>
        </>
      )
  }
}
