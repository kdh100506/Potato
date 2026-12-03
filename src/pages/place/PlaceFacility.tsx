import { useEffect, useRef, useState } from 'react'
import type { Facility, PlaceHome } from '../../types/index.ts'
import { placeApi } from '../../services/api.ts'
import { handleAuthError } from '../../services/placeAuth.ts'
import { alertDialog, confirmDialog } from '../../services/dialog.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { go } from '../../utils/navigation.ts'
import { categoryOf } from '../../utils/categories.ts'
import { FACILITY_GROUP_LABEL, facilityColor, facilityKind } from '../../utils/facilities.ts'
import { useMap } from '../../components/map/useMap.ts'
import type { PinSpec } from '../../components/map/mapCore.ts'
import ErrorPage from '../../components/ErrorPage.tsx'
import FacilityModal from './FacilityModal.tsx'
import OperationCard from '../../components/OperationCard.tsx'
import { Card, IconBox, ListRow, Loading, Top } from '../../components/ui/index.ts'

/** 관광지 관리 › 시설 자세히 보기 (#/place/facility/:id): 정보 · 위치 · 수정 · 삭제 */
export default function PlaceFacility({ id }: { id: string }) {
  const { user } = useAuth()
  const { data, error, failure, refresh } = useLive(() => placeApi.me().catch(handleAuthError), [user?.placeId])
  const [editing, setEditing] = useState(false)

  if (error) return <ErrorPage failure={failure} onRetry={refresh} />
  if (!data) return <Loading variant="dashboard" />
  const f = data.facilities.find((x) => x.id === id)
  if (!f) return <ErrorPage kind="notfound" message="지워졌거나 우리 관광지의 시설이 아니에요." />

  const k = facilityKind(f.kind)

  async function remove() {
    const ok = await confirmDialog({ title: `${f!.name}을(를) 지울까요?`, message: '사용자 지도에서도 사라져요.', confirmText: '지우기', danger: true })
    if (!ok) return
    try {
      await placeApi.deleteFacility(f!.id)
      go('/place')
    } catch (e) {
      alertDialog('지우지 못했어요', (e as Error).message)
    }
  }

  return (
    <>
      <Top back={{ href: '#/place', label: '관광지 관리' }} upper={<IconBox large icon={k.icon} grey />} title={f.name} subtitle={`${FACILITY_GROUP_LABEL[k.group]} · ${k.label}`} />

      <Card title="정보">
        <dl className="facility-info">
          <div>
            <dt>종류</dt>
            <dd>
              {FACILITY_GROUP_LABEL[k.group]} · {k.label}
            </dd>
          </div>
          <div>
            <dt>설명</dt>
            <dd>{f.description || <span className="muted">없음</span>}</dd>
          </div>
        </dl>
      </Card>

      <OperationCard target="facilities" id={f.id} status={f.status} manual={f.manual} hours={f.hours} closedDays={f.closedDays} maintenanceNote={f.maintenanceNote} onChange={refresh} />

      <Card title="위치">
        <FacilityMap home={data} facility={f} />
        <p className="hint">사용자 앱의 포토존 지도에 이 자리로 보여요.</p>
      </Card>

      <Card flush title="관리">
        <ListRow left={<IconBox icon="edit" grey />} title="정보 수정" description="종류 · 이름 · 설명 · 위치" onClick={() => setEditing(true)} />
        <ListRow left={<IconBox icon="delete" danger />} title={<span className="danger-text">시설 삭제</span>} description="사용자 지도에서도 사라져요" onClick={remove} />
      </Card>

      {editing && (
        <FacilityModal
          home={data}
          facility={f}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            refresh()
          }}
        />
      )}
    </>
  )
}

/** 보기 전용 지도: 이 시설 핀 + 관광지·포토존 (흐리게) */
function FacilityMap({ home, facility }: { home: PlaceHome; facility: Facility }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { map, sizeKey } = useMap(boxRef, facility.location, 17)
  const cat = categoryOf(home.place.category)
  const k = facilityKind(facility.kind)

  useEffect(() => {
    if (!map) return
    const pins: PinSpec[] = []
    if (home.place.location) pins.push({ id: 'place', kind: 'place', position: home.place.location, icon: cat.icon, color: cat.color, label: home.place.name, faded: true })
    for (const z of home.zones) if (z.location) pins.push({ id: z.id, kind: 'zone', position: z.location, icon: 'photo_camera', color: cat.color, label: z.name, faded: true })
    pins.push({ id: facility.id, kind: 'facility', position: facility.location, icon: k.icon, color: facilityColor(facility.kind), label: facility.name })
    map.setPins(pins)
    map.setView(facility.location, 17)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, facility.location.lat, facility.location.lng, facility.kind, facility.name, sizeKey])

  return <div ref={boxRef} className="map-box" style={{ height: 260 }} role="img" aria-label={`${facility.name} 위치 지도`} />
}
