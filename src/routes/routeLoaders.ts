// 화면별 코드 묶음 불러오기
export const load = {
  place: () => import('../pages/place/PlacePage.tsx'),
  apply: () => import('../pages/place/PlaceApply.tsx'),
  application: () => import('../pages/place/ApplicationStatus.tsx'),
  zoneRegister: () => import('../pages/place/ZoneRegister.tsx'),
  placeZone: () => import('../pages/place/PlaceZone.tsx'),
  placeInquiries: () => import('../pages/place/PlaceInquiries.tsx'),
  placeFacility: () => import('../pages/place/PlaceFacility.tsx'),
  master: () => import('../pages/master/MasterPage.tsx'),
}

/** 첫 화면이 뜨고 한가할 때 관광지 관리 화면을 미리 받아 둬요 (눌렀을 때 바로 뜨게) */
export function prefetchRoutes() {
  const run = () => [load.place, load.placeZone].forEach((f) => f().catch(() => {}))
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 2500)
}

