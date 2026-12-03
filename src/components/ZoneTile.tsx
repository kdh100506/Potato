import type { Zone } from '../types/index.ts'
import { congestionLabel, fmtWait } from '../utils/format.ts'
import { fmtHours, opLabel } from '../utils/operation.ts'
import ZoneThumb from './ZoneThumb.tsx'
import { RatingLine } from './StarRating.tsx'

/** 포토존 카드 (유튜브처럼 위에 사진, 아래에 이름과 정보) */
export default function ZoneTile({ zone: z, preview }: { zone: Zone; /** 등록 미리보기 (눌러도 이동하지 않음) */ preview?: boolean }) {
  const busy = z.waitingCount > 0 || z.nowServing
  const openNow = z.status === 'open'
  const wait =
    z.status === 'maintenance' ? '점검 중' : z.status === 'holiday' ? '오늘 휴무' : z.status === 'closed' ? `운영 ${fmtHours(z.hours)}` : !z.accepting ? '예약 중지' : busy ? `대기 ${z.waitingCount}팀 · ${fmtWait(z.estWaitSec)}` : '바로 가능'

  return (
    <a className={`zone-tile${preview ? ' is-preview' : ''}`} href={preview ? undefined : `#/zone/${z.id}`} aria-disabled={preview || undefined}>
      <ZoneThumb photo={z.photo} icon={z.icon} seed={z.id} alt={`${z.name} 사진`}>
        <span className="thumb-tags">
          {openNow && z.accepting && <span className={`thumb-badge ${z.congestion}`}>{congestionLabel[z.congestion]}</span>}
          {!openNow && <span className={`thumb-badge op-${z.status}`}>{opLabel[z.status]}</span>}
          <span className="thumb-time">{wait}</span>
        </span>
      </ZoneThumb>
      <div className="zone-tile-body">
        <div className="zone-tile-text">
          <h3>{z.name}</h3>
          <p>
            {z.placeName}
          </p>
          <p>
            <RatingLine rating={z.rating} count={z.reviewCount} size={14} />
          </p>
        </div>
      </div>
    </a>
  )
}
