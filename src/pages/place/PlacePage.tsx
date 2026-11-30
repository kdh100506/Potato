import { useAuth } from '../../hooks/useAuth.ts'
import RequireLogin from '../../components/RequireLogin.tsx'
import PlaceLanding from './PlaceLanding.tsx'
import PlaceHome from './PlaceHome.tsx'

/** #/place : 관광지 관리자 권한이 있으면 우리 포토존 현황, 없으면 제휴 안내·요청 */
export default function PlacePage() {
  const { user } = useAuth()
  return (
    <RequireLogin message="로그인하면 우리 관광지 포토존을 관리하거나, 제휴를 요청할 수 있어요.">
      {user?.placeId ? <PlaceHome /> : <PlaceLanding />}
    </RequireLogin>
  )
}
