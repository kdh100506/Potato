import { IconBox, ListRow } from './ui/index.ts'
import CongestionBadge from './CongestionBadge.tsx'
import type { Zone } from '../types/index.ts'
import { fmtWait } from '../utils/format.ts'

/** 포토존 목록 한 줄 */
export default function ZoneCard({ zone: z, href }: { zone: Zone; href?: string }) {
  const busy = z.waitingCount > 0 || z.nowServing
  return (
    <ListRow
      href={href ?? `#/zone/${z.id}`}
      left={<IconBox icon={z.icon} />}
      title={z.name}
      description={
        <span className="zone-meta">
          {z.rating !== null ? (
            <span className="zone-meta-rating">
              ★ <b>{z.rating.toFixed(1)}</b> ({z.reviewCount})
            </span>
          ) : (
            <span>{z.placeName}</span>
          )}
          <span>
            대기 <b>{z.waitingCount}팀</b>
          </span>
          <span>
            <b>{busy ? fmtWait(z.estWaitSec) : '바로 가능'}</b>
          </span>
        </span>
      }
      right={<CongestionBadge zone={z} />}
    />
  )
}
