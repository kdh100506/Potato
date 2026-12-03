import { lazy, Suspense } from 'react'
import Home from '../pages/Home.tsx'
import ZonePage from '../pages/ZonePage.tsx'
import TicketPage from '../pages/TicketPage.tsx'
import MyTickets from '../pages/MyTickets.tsx'
import MyPage from '../pages/MyPage.tsx'
import MyInquiries from '../pages/MyInquiries.tsx'
import Login from '../pages/auth/Login.tsx'
import Signup from '../pages/auth/Signup.tsx'
import ErrorPage from '../components/ErrorPage.tsx'
import { Loading } from '../components/ui/index.ts'
import { load } from './routeLoaders.ts'

// 사용자 화면은 바로 싣고(누르자마자 제목·스켈레톤이 뜨게), 관광지·관리자 화면만 열 때 불러와요.
const PlacePage = lazy(load.place)
const PlaceApply = lazy(load.apply)
const ApplicationStatus = lazy(load.application)
const ZoneRegister = lazy(load.zoneRegister)
const PlaceZone = lazy(load.placeZone)
const PlaceInquiries = lazy(load.placeInquiries)
const PlaceFacility = lazy(load.placeFacility)
const MasterPage = lazy(load.master)

/**
 * 화면 코드를 불러오는 동안: 내용이 통째로 서버 데이터인 화면(번호표 · 관광지 관리)만 같은 스켈레톤을,
 * 제목처럼 고정된 부분이 있는 화면은 아무것도 그리지 않아요 (가짜 제목이 깜빡이지 않게).
 */
function fallbackFor(path: string) {
  if (path.startsWith('/ticket/') || path.startsWith('/place/application/')) return <Loading variant="ticket" />
  if (path === '/place' || path.startsWith('/place/zone/') || path.startsWith('/place/facility/')) return <Loading variant="dashboard" />
  return null
}

export default function AppRouter({ path: fullPath }: { path: string }) {
  const [path] = fullPath.split('?')
  return (
    <Suspense fallback={fallbackFor(path)}>
      <Route path={fullPath} />
    </Suspense>
  )
}

function Route({ path: fullPath }: { path: string }) {
  const [path, query = ''] = fullPath.split('?')
  const params = new URLSearchParams(query)
  const next = params.get('next') || '/'
  let m: RegExpMatchArray | null

  if (path === '/' || path === '') return <Home />
  if (path === '/login') return <Login next={params.get('next') || (params.get('kind') === 'place' ? '/place' : '/')} />
  if (path === '/signup') return <Signup staff={params.get('kind') === 'place'} next={next} />
  if (path === '/me') return <MyPage />
  if (path === '/inquiries') return <MyInquiries />

  if ((m = path.match(/^\/zone\/([\w-]+)$/))) return <ZonePage key={m[1]} id={m[1]} focusReview={params.has('review')} reviewId={params.get('rid')} />
  if ((m = path.match(/^\/ticket\/([\w-]+)$/))) return <TicketPage id={m[1]} />
  if (path === '/tickets') return <MyTickets />

  if (path === '/place') return <PlacePage />
  if (path === '/place/apply') return <PlaceApply key={params.get('edit') ?? 'new'} editId={params.get('edit')} />
  if ((m = path.match(/^\/place\/application\/([\w-]+)$/))) return <ApplicationStatus id={m[1]} />
  if (path === '/place/zones/new') return <ZoneRegister />
  if ((m = path.match(/^\/place\/zone\/([\w-]+)$/))) return <PlaceZone id={m[1]} />
  if (path === '/place/inquiries') return <PlaceInquiries />
  if ((m = path.match(/^\/place\/facility\/([\w-]+)$/))) return <PlaceFacility id={m[1]} />

  if (path === '/master') return <MasterPage />
  return <ErrorPage kind="notfound" />
}
