import type { Zone } from '../types/index.ts'
import { congestionLabel, fmtWait, statusLabel } from '../utils/format.ts'

export default function ZoneCard({ zone: z }: { zone: Zone }) {
  return (
    <a className="zone-card" href={`#/zone/${z.id}`}>
      <div className="zone-emoji">{z.emoji}</div>
      <div className="zone-info">
        <div className="zone-top">
          <span className="region">{z.region}</span>
          <span className={`badge ${z.congestion}`}>{congestionLabel[z.congestion]}</span>
        </div>
        <h3>{z.name}</h3>
        <div className="zone-meta">
          <span>
            대기 <b>{z.waitingCount}</b>팀
          </span>
          <span>
            예상 <b>{z.waitingCount || z.nowServing ? fmtWait(z.estWaitSec) : '바로 가능'}</b>
          </span>
          {z.nowServing && (
            <span>
              {z.nowServing.number}번 {statusLabel[z.nowServing.status]}
            </span>
          )}
        </div>
      </div>
    </a>
  )
}
