import { ListRow } from './ui/index.ts'
import type { Ticket } from '../types/index.ts'
import { fmtWait, numBoxClass, statusLabel } from '../utils/format.ts'

/** 예약 목록 한 줄 */
export default function TicketRow({ ticket: t }: { ticket: Ticket }) {
  return (
    <ListRow
      href={`#/ticket/${t.id}`}
      left={<div className={`num-box ${numBoxClass(t.status)}`}>{t.number}</div>}
      title={t.zone.name}
      description={
        t.status === 'waiting'
          ? `앞에 ${t.peopleAhead}팀 · ${fmtWait(t.estWaitSec)}`
          : statusLabel[t.status]
      }
    />
  )
}
