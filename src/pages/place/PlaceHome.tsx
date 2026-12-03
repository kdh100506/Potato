import { useState } from 'react'
import ErrorPage from '../../components/ErrorPage.tsx'
import { placeApi } from '../../services/api.ts'
import PlaceInfoEditor from '../../components/PlaceInfoEditor.tsx'
import StaffManager from '../../components/StaffManager.tsx'
import ExitPinForm from '../../components/ExitPinForm.tsx'
import { handleAuthError } from '../../services/placeAuth.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { fmtWait } from '../../utils/format.ts'
import { categoryOf } from '../../utils/categories.ts'
import CongestionBadge from '../../components/CongestionBadge.tsx'
import FacilityModal from './FacilityModal.tsx'
import { FACILITY_GROUP_LABEL, facilityKind } from '../../utils/facilities.ts'
import { fmtSchedule, opLabel, opTone } from '../../utils/operation.ts'
import {
  Badge, Button, Icon, Card, EmptyState, IconBox, ListRow, Loading, Modal, StatGrid, Top,
} from '../../components/ui/index.ts'

/** 관광지 관리자 홈: 우리 포토존들의 현재 상태 */
export default function PlaceHome() {
  const { user } = useAuth()
  const { data, error, failure, refresh } = useLive(() => placeApi.me().catch(handleAuthError), [user?.placeId])
  const [editingInfo, setEditingInfo] = useState(false)
  const [staffOpen, setStaffOpen] = useState(false)
  const [pinOpen, setPinOpen] = useState(false)
  const [addingFacility, setAddingFacility] = useState(false)
  const inquiries = useLive(() => placeApi.inquiries().catch(() => []), [user?.placeId])
  const openInquiries = (inquiries.data ?? []).filter((i) => i.status === 'open').length

  if (!data) return error ? <ErrorPage failure={failure} onRetry={refresh} /> : <Loading variant="dashboard" />

  const { place, zones, facilities, role, hasExitPin } = data

  const isAdmin = role === 'admin'
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id: _id, ...placeForm } = place
  const totalWaiting = zones.reduce((n, z) => n + z.waitingCount, 0)
  const totalDone = zones.reduce((n, z) => n + (z.today.done ?? 0), 0)
  const busiest = zones.filter((z) => z.congestion === 'full' || z.congestion === 'high').length

  return (
    <>
      <Top upper={isAdmin ? '관광지 관리자' : '관광지 직원'} title={place.name} subtitle={place.address} />

      <StatGrid
        items={[
          { label: '전체 대기', value: `${totalWaiting}팀`, tone: 'primary', icon: 'groups' },
          { label: '오늘 촬영', value: `${totalDone}팀`, icon: 'photo_camera' },
          { label: '혼잡·포화', value: `${busiest}곳`, tone: busiest ? 'red' : undefined, icon: 'warning' },
        ]}
      />

      <Card flush grid title={`포토존 ${zones.length}곳`} right={
          <Button size="sm" variant="grey" href="#/place/zones/new" className="add-btn">
            <Icon name="add" size={18} />
            포토존 추가
          </Button>
        }>
        {zones.map((z) => (
          <ListRow
            key={z.id}
            href={`#/place/zone/${z.id}`}
            left={<IconBox icon={z.icon} grey={!z.active} />}
            title={z.name}
            description={
              <span className="zone-meta">
                <span>
                  대기 <b>{z.waitingCount}팀</b>
                </span>
                <span>{z.nowServing ? `${z.nowServing.number}번 진행 중` : '진행 중인 팀 없음'}</span>
                {z.waitingCount > 0 && <span>예상 {fmtWait(z.estWaitSec)}</span>}
                {!z.active && <span>· 비공개</span>}
              </span>
            }
            right={<CongestionBadge zone={z} />}
          />
        ))}
        {zones.length === 0 && (
          <EmptyState
            icon="add_a_photo"
            title="아직 등록한 포토존이 없어요"
            description="포토존을 등록하면 바로 사용자 앱에 공개돼요."
            action={<Button size="md" href="#/place/zones/new">포토존 등록하기</Button>}
          />
        )}
      </Card>

      <Card flush grid title={`편의·관리 시설 ${facilities.length}곳`} right={
          <Button size="sm" variant="grey" className="add-btn" onClick={() => setAddingFacility(true)}>
            <Icon name="add" size={18} />
            시설 추가
          </Button>
        }>
        {facilities.map((f) => {
          const k = facilityKind(f.kind)
          return (
            <ListRow
              key={f.id}
              href={`#/place/facility/${f.id}`}
              left={<IconBox icon={k.icon} grey />}
              title={f.name}
              description={[FACILITY_GROUP_LABEL[k.group], k.label !== f.name ? k.label : '', f.hours || f.closedDays.length ? fmtSchedule(f) : '', f.description].filter(Boolean).join(' · ')}
              right={
                <Badge tone={opTone[f.status]}>
                  {opLabel[f.status]}
                </Badge>
              }
            />
          )
        })}
        {facilities.length === 0 && (
          <EmptyState
            icon="wc"
            title="등록한 시설이 없어요"
            description="화장실 · 주차장 · 매점 같은 편의시설이나 관리사무소 · 의무실 같은 관리시설을 지도에 표시할 수 있어요."
          />
        )}
      </Card>

      {addingFacility && (
        <FacilityModal
          home={data}
          onClose={() => setAddingFacility(false)}
          onSaved={() => {
            setAddingFacility(false)
            refresh()
          }}
        />
      )}

      {staffOpen && (
        <Modal title="직원 관리" onClose={() => setStaffOpen(false)}>
          <StaffManager />
        </Modal>
      )}

      {pinOpen && (
        <Modal title="나가기 비밀번호" onClose={() => setPinOpen(false)}>
          <ExitPinForm
            hasPin={hasExitPin}
            onDone={() => {
              setPinOpen(false)
              refresh()
            }}
          />
        </Modal>
      )}

      {editingInfo && isAdmin && (
        <Modal title="관광지 정보 수정" onClose={() => setEditingInfo(false)}>
          <PlaceInfoEditor
            initial={placeForm}
            onCancel={() => setEditingInfo(false)}
            onSave={async (info) => {
              await placeApi.updatePlace(info)
              setEditingInfo(false)
              refresh()
            }}
          />
        </Modal>
      )}

      <Card flush>
        <ListRow
          href="#/place/inquiries"
          left={<IconBox icon="forum" grey />}
          title="문의·신고"
          description={openInquiries ? `답변을 기다리는 문의 ${openInquiries}건` : '사용자가 보낸 문의와 신고를 확인하고 답변해요.'}
          right={openInquiries ? <Badge tone="orange">{openInquiries}</Badge> : undefined}
        />
        {isAdmin ? (
          <>
            <ListRow
              left={<IconBox icon="group" grey />}
              title="직원 관리"
              description="직원 계정을 추가하면 포토존 운영을 함께 할 수 있어요."
              onClick={() => setStaffOpen(true)}
            />
            <ListRow
              left={<IconBox icon="lock" grey />}
              title="나가기 비밀번호"
              description={hasExitPin ? '설정됨 · 셀프 인증 태블릿 연결을 끊을 때 필요해요' : '설정 안 됨 · 손님이 태블릿 연결을 끊을 수 있어요'}
              onClick={() => setPinOpen(true)}
            />
            <ListRow
              left={<IconBox icon="edit_location_alt" grey />}
              title="관광지 정보 수정"
              description={`${categoryOf(place.category).label} · ${place.contactName || '담당자 없음'} · ${place.contactPhone || '-'}`}
              onClick={() => setEditingInfo(true)}
            />
          </>
        ) : (
          <ListRow
            left={<IconBox icon="badge" grey />}
            title="직원 계정이에요"
            description="관광지 정보 수정과 직원 관리는 관광지 관리자만 할 수 있어요."
          />
        )}
        <ListRow href="#/me" left={<IconBox icon="manage_accounts" grey />} title="내 계정" description={user ? `${user.name} · @${user.username}` : undefined} />
      </Card>
    </>
  )
}
