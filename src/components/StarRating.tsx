import { Icon } from './ui/index.ts'

/** 별점 보기 (예: ★★★★☆) */
export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={`별점 ${value}점`}>
      {[1, 2, 3, 4, 5].map((n) => {
        // 4.5점이면 다섯 번째 별은 반만 칠해요
        const fill = Math.max(0, Math.min(1, value - (n - 1)))
        return (
          // 별 모양은 그대로 두고, 아이콘 글자의 좌우 여백만큼 겹쳐서 별 사이를 촘촘하게
          <span key={n} className="star" style={{ width: size, height: size, marginLeft: n > 1 ? -Math.round(size * 0.14) : 0 }}>
            <Icon name="star" filled size={size} />
            {fill > 0 && (
              <span className="star-fill" style={{ width: `${fill * 100}%` }}>
                <Icon name="star" filled size={size} />
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}

/** 별 다섯 개 + (후기 수) — 목록·상세 공통 */
export function RatingLine({ rating, count, size = 16 }: { rating: number | null; count: number; size?: number }) {
  if (rating === null) return <span className="rating-line is-empty">아직 후기가 없어요</span>
  return (
    <span className="rating-line">
      <Stars value={rating} size={size} />
      <span className="rating-count">({count.toLocaleString()})</span>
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
