import type { CSSProperties } from 'react'
import { CATEGORIES } from '../utils/categories.ts'
import { Icon } from './ui/index.ts'

/** 홈: 관광지 종류별로 보기 (가로로 넘기는 칩, 지도 핀 색과 같아요) */
export default function CategoryFilter({ value, counts, onChange }: { value: string; counts: Record<string, number>; onChange: (key: string) => void }) {
  const items = [{ key: 'all', label: '전체', icon: 'apps', color: 'var(--grey-800)' }, ...CATEGORIES]
  return (
    <div className="category-filter" role="radiogroup" aria-label="관광지 종류">
      {items.map((c) => {
        const n = counts[c.key] ?? 0
        if (c.key !== 'all' && n === 0 && value !== c.key) return null
        const on = value === c.key
        return (
          <button
            key={c.key}
            type="button"
            role="radio"
            aria-checked={on}
            className={`category-chip${on ? ' on' : ''}${c.key === 'all' ? ' is-all' : ''}`}
            style={{ '--cat': c.color } as CSSProperties}
            onClick={() => onChange(on && c.key !== 'all' ? 'all' : c.key)}
          >
            <Icon name={c.icon} size={18} filled />
            {c.label}
            <span className="category-count">{n}</span>
          </button>
        )
      })}
    </div>
  )
}
