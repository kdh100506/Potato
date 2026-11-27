import type { Ticket } from '../types/index.ts'
import { fmtWait, statusLabel } from '../utils/format.ts'

export default function TicketRow({ ticket: t }: { ticket: Ticket }) {
  return (
    <a className={`ticket-row ${t.status}`} href={`#/ticket/${t.id}`}>
      <div className="ticket-row-num">{t.number}</div>
      <div className="ticket-row-info">
        <b>
          {t.zone.emoji} {t.zone.name}
        </b>
        <span className="muted small">
          {statusLabel[t.status]}
          {t.status === 'waiting' && ` · 앞에 ${t.peopleAhead}팀 · ${fmtWait(t.estWaitSec)}`}
        </span>
      </div>
      <span className="chev">›</span>
    </a>
  )
}
