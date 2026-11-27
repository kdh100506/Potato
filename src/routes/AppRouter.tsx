import Home from '../pages/Home.tsx'
import ZonePage from '../pages/ZonePage.tsx'
import TicketPage from '../pages/TicketPage.tsx'
import MyTickets from '../pages/MyTickets.tsx'
import Admin from '../pages/Admin.tsx'

/**
 * 주소(# 뒤 경로) → 화면
 *  /              포토존 목록
 *  /zone/:id      포토존 상세 · 줄서기
 *  /ticket/:id    내 번호표
 *  /tickets       내 대기 목록
 *  /admin         현장 관리자
 */
export default function AppRouter({ path }: { path: string }) {
  let m: RegExpMatchArray | null
  if ((m = path.match(/^\/zone\/([\w-]+)$/))) return <ZonePage id={m[1]} />
  if ((m = path.match(/^\/ticket\/([\w-]+)$/))) return <TicketPage id={m[1]} />
  if (path === '/tickets') return <MyTickets />
  if (path === '/admin') return <Admin />
  return <Home />
}
