import { Badge } from './ui/index.ts'
import type { Zone } from '../types/index.ts'
import { congestionLabel, congestionTone } from '../utils/format.ts'

/** 포토존 현재 상태: 여유 · 보통 · 혼잡 · 포화 (예약 중지면 "예약 중지") */
export default function CongestionBadge({ zone, large }: { zone: Pick<Zone, 'congestion' | 'accepting'>; large?: boolean }) {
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
