import { api } from '../services/api.ts'
import { useLive } from '../hooks/useLive.ts'
import { isOpenStatus } from '../utils/format.ts'
import TicketRow from '../components/TicketRow.tsx'
import RequireLogin from '../components/RequireLogin.tsx'
import { Button, Callout, Card, EmptyState, Loading, Top } from '../components/ui/index.ts'

/** 사용자: 내 예약 목록 */
export default function MyTickets() {
  return (
    <RequireLogin message="로그인하면 내 예약을 어느 기기에서든 볼 수 있어요.">
      <MyTicketsInner />
    </RequireLogin>
  )
}

function MyTicketsInner() {
  const { data: tickets, error } = useLive(api.myTickets, [])
  const open = (tickets ?? []).filter((t) => isOpenStatus(t.status))
  const past = (tickets ?? []).filter((t) => !isOpenStatus(t.status))

  return (
    <>
      <Top title="내 예약" />
      {error && <Callout tone="error">{error}</Callout>}
      {!tickets && !error && <Loading variant="card" />}

      {tickets && (
        <Card flush grid={open.length > 0} title={`진행 중 ${open.length}건`}>
          {open.map((t) => (
            <TicketRow key={t.id} ticket={t} />
          ))}
          {open.length === 0 && (
            <EmptyState
              icon="confirmation_number"
              title="예약한 포토존이 없어요"
              description="포토존을 골라 번호표를 받아보세요."
              action={<Button size="md" href="#/">포토존 둘러보기</Button>}
            />
          )}
        </Card>
      )}

      {past.length > 0 && (
        <Card flush grid title={`지난 예약 ${past.length}건`}>
          {past.map((t) => (
            <TicketRow key={t.id} ticket={t} />
          ))}
        </Card>
      )}
    </>
  )
}
