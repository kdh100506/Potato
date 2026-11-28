import type { CSSProperties } from 'react'
import { CATEGORIES } from '../utils/categories.ts'
import { Icon } from './ui/index.ts'

/** 관광지 종류 고르기 (아이콘 칩, 하나만 선택) */
export default function CategoryPicker({ value, onChange, help }: { value: string; onChange: (key: string) => void; help?: string }) {
  return (
    <div className="field">
      <span className="field-label" id="category-label">
        관광지 종류
      </span>
      <div className="category-picker" role="radiogroup" aria-labelledby="category-label">
        {CATEGORIES.map((c) => {
          const on = value === c.key
          return (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={on}
              className={`category-option${on ? ' on' : ''}`}
              style={{ '--cat': c.color } as CSSProperties}
              onClick={() => onChange(c.key)}
            >
              <span className="category-dot">
                <Icon name={c.icon} size={18} filled />
              </span>
              {c.label}
            </button>
          )
        })}
      </div>
      <p className="field-help">{help ?? '지도에서 이 종류의 색과 아이콘으로 핀이 표시돼요.'}</p>
    </div>
  )
}
