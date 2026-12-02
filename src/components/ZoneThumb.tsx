import type { ReactNode, CSSProperties } from 'react'
import { Icon } from './ui/index.ts'

/** 사진이 없을 때 쓰는 배경 색 (포토존마다 다르게, 항상 같은 색) */
function toneOf(seed: string) {
  // FNV-1a 해시: 비슷한 이름도 색이 고르게 나뉘도록
  let h = 0x811c9dc5
  for (const ch of seed) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h % 5
}

/**
 * 포토존 대표 사진 (16:9). 사진이 없으면 은은한 그라데이션 + 큰 아이콘.
 * children 은 사진 위에 얹는 배지 등.
 */
export default function ZoneThumb({
  photo,
  icon,
  seed,
  alt,
  children,
  className,
  style,
}: {
  photo: string | null
  icon: string
  seed: string
  alt: string
  children?: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <div className={`zone-thumb${photo ? '' : ` no-photo tone-${toneOf(seed)}`}${className ? ` ${className}` : ''}`} style={style}>
      {photo ? <img src={photo} alt={alt} loading="lazy" decoding="async" /> : <Icon name={icon} className="zone-thumb-icon" />}
      {children}
    </div>
  )
}
