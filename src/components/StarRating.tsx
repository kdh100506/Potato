import { Icon } from './ui/index.ts'

/** 별점 보기 (예: ★★★★☆) */
export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={`별점 ${value}점`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" filled size={size} className={n <= Math.round(value) ? 'on' : ''} />
      ))}
    </span>
  )
}

/** 별점 고르기 (1~5) */
export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const labels = ['', '별로예요', '그저 그래요', '괜찮아요', '좋아요', '최고예요']
  return (
    <div className="star-input">
      <div role="radiogroup" aria-label="별점">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}점`}
            className={n <= value ? 'on' : ''}
            onClick={() => onChange(n)}
          >
            <Icon name="star" filled size={32} />
          </button>
        ))}
      </div>
      <span className="star-input-label">{value ? labels[value] : '별점을 골라 주세요'}</span>
    </div>
  )
}
