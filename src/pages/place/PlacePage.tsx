import { useAuth } from '../../hooks/useAuth.ts'
import RequireLogin from '../../components/RequireLogin.tsx'
import PlaceLanding from './PlaceLanding.tsx'
import PlaceHome from './PlaceHome.tsx'

/** #/place : 관광지 관리자 권한이 있으면 우리 포토존 현황, 없으면 제휴 안내·요청 */
export default function PlacePage() {
  const { user } = useAuth()
  return (
    <RequireLogin kind="place" message="관광지 관리자·직원 계정으로 로그인하면 포토존을 관리할 수 있어요. 아직 제휴 전이라면 일반 회원으로 로그인한 뒤 제휴를 요청해 주세요.">
      {user?.placeId ? <PlaceHome /> : <PlaceLanding />}
    </RequireLogin>
  )
}
