import { Badge } from './ui/index.ts'
import type { Zone } from '../types/index.ts'
import { congestionLabel, congestionTone } from '../utils/format.ts'
import { opLabel, opTone } from '../utils/operation.ts'

/** 포토존 현재 상태: 여유 · 보통 · 혼잡 · 포화 (점검 중 · 운영 종료 · 예약 중지가 먼저) */
export default function CongestionBadge({ zone, large }: { zone: Pick<Zone, 'congestion' | 'accepting'> & Partial<Pick<Zone, 'status'>>; large?: boolean }) {
  if (zone.status && zone.status !== 'open') {
    return (
      <Badge tone={opTone[zone.status]} large={large}>
        {opLabel[zone.status]}
      </Badge>
    )
  }
  if (!zone.accepting) {
    return (
      <Badge tone="grey" large={large}>
        예약 중지
      </Badge>
    )
  }
  return (
    <Badge tone={congestionTone[zone.congestion]} large={large}>
      {congestionLabel[zone.congestion]}
    </Badge>
  )
}
