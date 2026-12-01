import { lazy, Suspense } from 'react'
import Home from '../pages/Home.tsx'
import ZonePage from '../pages/ZonePage.tsx'
import ErrorPage from '../components/ErrorPage.tsx'
import { Loading } from '../components/ui/index.ts'
import type { LoadingVariant } from '../components/ui/index.ts'
import { load } from './routeLoaders.ts'

// 자주 쓰는 첫 화면(홈·포토존)만 바로 싣고, 나머지는 그 화면을 열 때 불러와요.
const TicketPage = lazy(load.ticket)
const MyTickets = lazy(load.tickets)
const MyPage = lazy(load.me)
const MyInquiries = lazy(load.inquiries)
const Login = lazy(load.login)
const Signup = lazy(load.signup)
const PlacePage = lazy(load.place)
const PlaceApply = lazy(load.apply)
const ApplicationStatus = lazy(load.application)
const ZoneRegister = lazy(load.zoneRegister)
const PlaceZone = lazy(load.placeZone)
const PlaceInquiries = lazy(load.placeInquiries)
const MasterPage = lazy(load.master)

/** 화면을 불러오는 동안 보일 스켈레톤 모양 */
function fallbackFor(path: string): LoadingVariant {
  if (path.startsWith('/ticket/') || path.startsWith('/place/application/')) return 'ticket'
  if (path === '/place' || path.startsWith('/place/zone/')) return 'dashboard'
  if (path === '/place/apply' || path === '/place/zones/new' || path === '/login' || path === '/signup') return 'form'
  return 'list'
}

/**
 * 주소(# 뒤 경로) → 화면
 *
 * 계정
 *  /login?next=…              로그인 (계정은 하나 · 끝나면 next 로 이동)
 *  /signup?next=…             회원가입 (?kind=place 면 기관 코드 칸을 펼친 채로)
 *  /me                        마이 (내 정보 · 권한 · 비밀번호 · 로그아웃)
 *  /inquiries                 보낸 문의·신고와 답변 (로그인 필요)
 * 사용자
 *  /                          포토존 목록
 *  /zone/:id[?review][?rid]   포토존 상세 (rid: 그 후기로 이동) · 예약 현황 · 예약(로그인 필요) · 후기
 *  /tickets                   내 예약 (로그인 필요)
 *  /ticket/:id                내 번호표, 차례가 되면 QR (로그인 필요)
 * 관광지 관리자 (로그인 필요)
 *  /place                     권한 없음: 제휴 안내·요청 목록 / 권한 있음: 우리 포토존 현황
 *  /place/apply[?edit=id]     제휴 요청 (edit 가 있으면 확인 중인 요청 수정)
 *  /place/application/:id     제휴 요청 결과
 *  /place/zones/new           포토존 등록
 *  /place/zone/:id            포토존 운영 (QR 확인 · 예약 목록 · 설정)
 *  /place/inquiries           우리 포토존에 온 문의·신고 · 답변
 * 서비스 관리자 (서비스 관리자 계정만 · 같은 로그인)
 *  /master                    제휴 요청 수락/거절 · 관광지 (추가·관리)
 */
export default function AppRouter({ path: fullPath }: { path: string }) {
  const [path] = fullPath.split('?')
  return (
    <Suspense fallback={<Loading variant={fallbackFor(path)} />}>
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

  if (path === '/master') return <MasterPage />
  return <ErrorPage kind="notfound" />
}
