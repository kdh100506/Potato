import type { Zone } from '../types/index.ts'
import { congestionLabel, fmtWait } from '../utils/format.ts'
import ZoneThumb from './ZoneThumb.tsx'
import { Icon } from './ui/index.ts'

/** 포토존 카드 (유튜브처럼 위에 사진, 아래에 이름과 정보) */
export default function ZoneTile({ zone: z }: { zone: Zone }) {
  const busy = z.waitingCount > 0 || z.nowServing
  const wait = !z.accepting ? '예약 중지' : busy ? `대기 ${z.waitingCount}팀 · ${fmtWait(z.estWaitSec)}` : '바로 가능'

  return (
    <a className="zone-tile" href={`#/zone/${z.id}`}>
      <ZoneThumb photo={z.photo} icon={z.icon} seed={z.id} alt={`${z.name} 사진`}>
        <span className="thumb-tags">
          {z.accepting && <span className={`thumb-badge ${z.congestion}`}>{congestionLabel[z.congestion]}</span>}
          <span className="thumb-time">{wait}</span>
        </span>
      </ZoneThumb>
      <div className="zone-tile-body">
        <span className="zone-tile-icon" aria-hidden="true">
          <Icon name={z.icon} size={20} />
        </span>
        <div className="zone-tile-text">
          <h3>{z.name}</h3>
          <p>
            {z.placeName} · {z.region}
          </p>
          <p>
            {z.rating !== null ? (
              <>
                <span className="tile-star">★ {z.rating.toFixed(1)}</span> 후기 {z.reviewCount}개
              </>
            ) : (
              '아직 후기가 없어요'
            )}
          </p>
        </div>
      </div>
    </a>
  )
}
