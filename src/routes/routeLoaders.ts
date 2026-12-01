// 화면별 코드 묶음 불러오기
export const load = {
  ticket: () => import('../pages/TicketPage.tsx'),
  tickets: () => import('../pages/MyTickets.tsx'),
  me: () => import('../pages/MyPage.tsx'),
  inquiries: () => import('../pages/MyInquiries.tsx'),
  login: () => import('../pages/auth/Login.tsx'),
  signup: () => import('../pages/auth/Signup.tsx'),
  place: () => import('../pages/place/PlacePage.tsx'),
  apply: () => import('../pages/place/PlaceApply.tsx'),
  application: () => import('../pages/place/ApplicationStatus.tsx'),
  zoneRegister: () => import('../pages/place/ZoneRegister.tsx'),
  placeZone: () => import('../pages/place/PlaceZone.tsx'),
  placeInquiries: () => import('../pages/place/PlaceInquiries.tsx'),
  master: () => import('../pages/master/MasterPage.tsx'),
}

/** 첫 화면이 뜨고 한가할 때 사용자 화면들을 미리 받아 둬요 (눌렀을 때 바로 뜨게) */
export function prefetchRoutes() {
  const run = () => [load.ticket, load.tickets, load.me, load.login, load.signup, load.inquiries].forEach((f) => f().catch(() => {}))
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 2500)
}

