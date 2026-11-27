import { api } from '../services/api.ts'
import { useLive } from '../hooks/useLive.ts'
import { isOpenStatus } from '../utils/format.ts'
import TicketRow from '../components/TicketRow.tsx'

export default function MyTickets() {
  const { data: tickets, error } = useLive(api.myTickets, [])
  const open = (tickets ?? []).filter((t) => isOpenStatus(t.status))
  const past = (tickets ?? []).filter((t) => !isOpenStatus(t.status))

  return (
    <>
      <h1 className="page-title">내 대기</h1>
      {error && <p className="error">{error}</p>}
      {tickets && open.length === 0 && (
        <div className="card center">
          <p>지금 줄 서 있는 포토존이 없어요.</p>
          <a className="btn primary" href="#/">
            포토존 둘러보기
          </a>
        </div>
      )}
      {open.map((t) => (
        <TicketRow key={t.id} ticket={t} />
      ))}
      {past.length > 0 && (
        <>
          <h2 className="section-title">지난 예약</h2>
          {past.map((t) => (
            <TicketRow key={t.id} ticket={t} />
          ))}
        </>
      )}
    </>
  )
}
