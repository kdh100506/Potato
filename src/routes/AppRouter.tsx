import Home from '../pages/Home.tsx'
import ZonePage from '../pages/ZonePage.tsx'
import TicketPage from '../pages/TicketPage.tsx'
import MyTickets from '../pages/MyTickets.tsx'
import MyPage from '../pages/MyPage.tsx'
import MyInquiries from '../pages/MyInquiries.tsx'
import Login from '../pages/auth/Login.tsx'
import Signup from '../pages/auth/Signup.tsx'
import PlacePage from '../pages/place/PlacePage.tsx'
import PlaceApply from '../pages/place/PlaceApply.tsx'
import ApplicationStatus from '../pages/place/ApplicationStatus.tsx'
import ZoneRegister from '../pages/place/ZoneRegister.tsx'
import PlaceZone from '../pages/place/PlaceZone.tsx'
import PlaceInquiries from '../pages/place/PlaceInquiries.tsx'
import MasterPage from '../pages/master/MasterPage.tsx'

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
  const [path, query = ''] = fullPath.split('?')
  const params = new URLSearchParams(query)
  const next = params.get('next') || '/'
  let m: RegExpMatchArray | null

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
  return <Home />
}
