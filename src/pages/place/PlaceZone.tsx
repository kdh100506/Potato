import { alertDialog, confirmDialog } from '../../services/dialog.ts'
import ErrorPage from '../../components/ErrorPage.tsx'
import { useEffect, useState } from 'react'
import { kioskToken, placeApi } from '../../services/api.ts'
import { signOut } from '../../services/auth.ts'
import { handleAuthError } from '../../services/placeAuth.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useNow } from '../../hooks/useNow.ts'
import type { PlaceZoneDetail, Ticket } from '../../types/index.ts'
import { fmtClock, fmtMin, fmtWait, numBoxClass, statusLabel } from '../../utils/format.ts'
import CongestionBadge from '../../components/CongestionBadge.tsx'
import OperationCard from '../../components/OperationCard.tsx'
import ZoneSettingsForm from '../../components/ZoneSettingsForm.tsx'
import ZoneInfoForm from '../../components/ZoneInfoForm.tsx'
import PhotoPicker from '../../components/PhotoPicker.tsx'
import ZoneLocationForm from '../../components/map/ZoneLocationForm.tsx'
import { go } from '../../utils/navigation.ts'
import { Button, Callout, Card, EmptyState, Icon, IconBox, ListRow, Loading, Modal, StatGrid, Switch, Tabs, Top, ModalActions } from '../../components/ui/index.ts'

type Tab = 'device' | 'list' | 'settings'

/** 관광지 관리자: 포토존 하나 운영 (셀프 인증 태블릿 · 예약 목록 · 설정) */
export default function PlaceZone({ id }: { id: string }) {
  const { data, error, failure, refresh } = useLive(() => placeApi.zone(id).catch(handleAuthError), [id])
  const now = useNow()
  const [tab, setTab] = useState<Tab>('device')
  const [actionError, setActionError] = useState<string | null>(null)

  async function run(fn: () => Promise<unknown>) {
    setActionError(null)
    try {
      await fn()
      refresh()
    } catch (err) {
      setActionError((err as Error).message)
    }
  }

  if (!data) return error ? <ErrorPage failure={failure} onRetry={refresh} /> : <Loading variant="dashboard" />

  const { zone, queue, stats } = data
  const active = queue.find((t) => t.status === 'called' || t.status === 'shooting')
  const waiting = queue.filter((t) => t.status === 'waiting')

  return (
    <>
      <Top back={{ href: '#/place', label: '우리 포토존' }} upper={<IconBox large icon={zone.icon} />} title={zone.name} subtitle={zone.address} />

      {/* 위에서 아래로: 지금 상태 → 탭 → 탭 내용 */}
      <Card title="지금 상태" right={<CongestionBadge zone={zone} large />}>
        <StatGrid
          items={[
            { label: '대기', value: `${waiting.length}팀`, tone: 'primary', icon: 'groups' },
            { label: '예상 대기', value: waiting.length ? fmtWait(zone.estWaitSec) : '-', icon: 'schedule' },
            { label: '오늘 촬영', value: `${stats.done ?? 0}팀`, icon: 'photo_camera' },
          ]}
        />
        {active && (
          <ListRow
            left={<div className={`num-box ${numBoxClass(active.status)}`}>{active.number}</div>}
            title={`${active.name} · ${active.partySize}명`}
            description={`${statusLabel[active.status]} · 남은 시간 ${fmtClock((active.deadline ?? now) - now)}`}
            right={
              active.status === 'shooting' ? (
                <Button size="sm" variant="secondary" onClick={() => run(() => placeApi.act(active.id, 'finish'))}>
                  촬영 종료
                </Button>
              ) : (
                <Button size="sm" variant="danger" onClick={() => run(() => placeApi.act(active.id, 'noshow'))}>
                  미도착
                </Button>
              )
            }
          />
        )}
      </Card>

      <Tabs<Tab>
        items={[
          { key: 'device', label: '셀프 인증' },
          { key: 'list', label: '예약 목록', count: queue.length },
          { key: 'settings', label: '설정' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {actionError && <Callout tone="error">{actionError}</Callout>}

      <div key={tab} className="tab-panel">
        {tab === 'device' && <KioskPanel zoneId={zone.id} connected={!!zone.kioskConnected} onChange={refresh} />}

        {tab === 'list' && (
          <Card flush title="예약 목록">
            {queue.map((t, i) => (
              <QueueRow key={t.id} ticket={t} order={t.status === 'waiting' ? i + (active ? 0 : 1) : 0} onExclude={() => run(() => placeApi.act(t.id, 'noshow'))} />
            ))}
            {queue.length === 0 && <EmptyState icon="event_available" title="예약이 없어요" description="새 예약이 들어오면 여기에 바로 보여요." />}
            {active && (
              <div style={{ padding: '12px 12px 4px' }}>
                <Button variant="grey" size="md" block onClick={() => run(() => placeApi.callNext(zone.id))}>
                  지금 팀 넘기고 다음 팀 부르기
                </Button>
              </div>
            )}
          </Card>
        )}

        {tab === 'settings' && <ZoneSettingsPanel zone={zone} run={run} />}
      </div>
    </>
  )
}

function QueueRow({ ticket: t, order, onExclude }: { ticket: Ticket; order: number; onExclude: () => void }) {
  return (
    <ListRow
      left={<div className={`num-box ${numBoxClass(t.status)}`}>{t.number}</div>}
      title={`${t.name} · ${t.partySize}명`}
      description={t.status === 'waiting' ? `${order}번째 대기 · ${fmtWait(t.estWaitSec)}` : statusLabel[t.status]}
      right={
        t.status !== 'shooting' && (
          <Button variant="grey" size="sm" onClick={onExclude}>
            제외
          </Button>
        )
      }
    />
  )
}

/** 셀프 인증 태블릿: 포토존 앞 태블릿에서 사용자가 직접 QR · 코드로 인증 */
function KioskPanel({ zoneId, connected, onChange }: { zoneId: string; connected: boolean; onChange: () => void }) {
  const [busy, setBusy] = useState(false)

  async function useThisDevice() {
    const ok = await confirmDialog({
      title: '이 기기를 셀프 인증 태블릿으로 쓸까요?',
      message: connected
        ? '이미 연결된 태블릿은 끊기고 이 기기로 바뀌어요. 연결하면 이 기기에서는 자동으로 로그아웃돼요.'
        : '연결하면 이 기기에서는 자동으로 로그아웃되고, 손님이 직접 인증하는 화면만 보여요.',
      confirmText: '태블릿으로 쓰기',
    })
    if (!ok) return
    setBusy(true)
    try {
      const { token } = await placeApi.connectKiosk(zoneId)
      kioskToken.set(token)
      await signOut() // 태블릿에 관리자 로그인이 남지 않게
      go('/kiosk')
    } catch (err) {
      await alertDialog('태블릿을 연결하지 못했어요', (err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function disconnect() {
    const ok = await confirmDialog({ title: '태블릿 연결을 끊을까요?', message: '연결된 태블릿은 바로 사용할 수 없게 돼요.', confirmText: '연결 끊기', danger: true })
    if (!ok) return
    await placeApi.disconnectKiosk(zoneId)
    onChange()
  }

  return (
    <>
      <Card>
        <div className={`kiosk-status-card${connected ? ' on' : ''}`}>
          <span className="kiosk-status-icon">
            <Icon name="tablet_mac" />
          </span>
          <div>
            <b>{connected ? '셀프 인증 태블릿이 연결돼 있어요' : '아직 연결된 태블릿이 없어요'}</b>
            <p>{connected ? '손님이 차례가 되면 태블릿에서 직접 QR이나 6자리 코드로 인증하고 촬영을 시작해요.' : '포토존 앞에 태블릿을 세워 두면 직원 없이도 손님이 직접 인증하고 촬영을 시작해요.'}</p>
          </div>
        </div>
        <div className="btn-row">
          {connected && (
            <Button variant="grey" onClick={disconnect}>
              연결 끊기
            </Button>
          )}
          <Button loading={busy} onClick={useThisDevice}>
            <Icon name="tablet_mac" size={18} />
            {connected ? '이 기기로 바꾸기' : '이 기기를 태블릿으로 쓰기'}
          </Button>
        </div>
      </Card>

      <Card title="이렇게 설치해요">
        <ol className="kiosk-setup">
          <li>
            <b>포토존 앞에 태블릿을 세워요</b>
            <span>손님이 QR을 비추기 쉽게 앞 카메라가 보이는 쪽으로 두세요.</span>
          </li>
          <li>
            <b>태블릿에서 관리자·직원 계정으로 로그인 후 "이 기기를 태블릿으로 쓰기"</b>
            <span>연결되면 자동으로 로그아웃되고 손님용 인증 화면만 보여요.</span>
          </li>
          <li>
            <b>나가기 비밀번호를 정해 두세요</b>
            <span>관광지 관리 홈 › 나가기 비밀번호. 손님이 태블릿을 마음대로 끄지 못해요.</span>
          </li>
        </ol>
      </Card>
    </>
  )
}

type Panel = 'photo' | 'banner' | 'info' | 'location' | 'rules' | null

/** 포토존 설정: 묶음 목록으로 한눈에 보고, 고칠 항목만 모달로 열어요 */
function ZoneSettingsPanel({ zone, run }: { zone: PlaceZoneDetail['zone']; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [panel, setPanel] = useState<Panel>(null)
  const close = () => setPanel(null)
  const save = (fn: () => Promise<unknown>) => run(fn).then(close)

  async function removeZone() {
    const ok = await confirmDialog({
      title: `'${zone.name}' 포토존을 지울까요?`,
      message: '지난 예약 기록과 후기도 함께 지워지고, 되돌릴 수 없어요. 진행 중인 예약이 있으면 지울 수 없어요.',
      confirmText: '포토존 지우기',
      danger: true,
    })
    if (!ok) return
    run(async () => {
      await placeApi.deleteZone(zone.id)
      go('/place')
    })
  }

  return (
    <>
      <OperationCard
        target="zones"
        id={zone.id}
        status={zone.status}
        manual={zone.manual}
        hours={zone.hours}
        closedDays={zone.closedDays}
        maintenanceNote={zone.maintenanceNote}
        onChange={() => run(() => Promise.resolve())}
      >
        <Switch
          checked={zone.accepting}
          onChange={(v) => run(() => placeApi.updateZone(zone.id, { accepting: v }))}
          icon={zone.accepting ? 'event_available' : 'event_busy'}
          label="예약 받기"
          description={zone.accepting ? '사용자가 지금 예약할 수 있어요.' : '새 예약을 잠시 받지 않아요.'}
        />
        <Switch
          checked={zone.active}
          onChange={(v) => run(() => placeApi.updateZone(zone.id, { active: v }))}
          icon={zone.active ? 'visibility' : 'visibility_off'}
          label="사용자 앱에 공개"
          description={zone.active ? '포토존 목록에 보여요.' : '목록에서 숨겨져 있어요.'}
        />
      </OperationCard>

      <Card flush title="포토존 정보">
        <ListRow
          left={zone.photo ? <img className="settings-thumb" src={zone.photo} alt="" /> : <IconBox icon="add_photo_alternate" grey />}
          title="목록 사진"
          description={zone.photo ? '포토존 목록 카드에 보여요 (16:9)' : '아직 사진이 없어요'}
          onClick={() => setPanel('photo')}
        />
        <ListRow
          left={zone.banner ? <img className="settings-thumb" src={zone.banner} alt="" /> : <IconBox icon="panorama" grey />}
          title="상세 배너 사진"
          description={zone.banner ? '포토존 화면 맨 위에 보여요 (3:1)' : '없으면 목록 사진을 써요'}
          onClick={() => setPanel('banner')}
        />
        <ListRow
          left={<IconBox icon="edit_note" grey />}
          title="이름 · 안내 태그"
          description={`${zone.name}${zone.tags.length ? ` · 태그 ${zone.tags.length}개` : ''}`}
          onClick={() => setPanel('info')}
        />
        <ListRow left={<IconBox icon="location_on" grey />} title="관광지 안 위치" description={zone.location ? '지도에 핀이 있어요' : '아직 정하지 않았어요'} onClick={() => setPanel('location')} />
        <ListRow
          left={<IconBox icon="timer" grey />}
          title="운영 규칙 · 소개"
          description={`촬영 ${fmtMin(zone.maxShootSec)} · 도착 인증 ${fmtMin(zone.callGraceSec)}`}
          onClick={() => setPanel('rules')}
        />
      </Card>

      <Card flush>
        <ListRow left={<IconBox icon="delete" danger />} title={<span className="danger-text">포토존 삭제</span>} description="예약 기록 · 후기까지 모두 지워져요" onClick={removeZone} />
      </Card>

      {panel === 'photo' && (
        <Modal title="목록 사진" onClose={close}>
          <PhotoForm
            current={zone.photo}
            icon={zone.icon}
            seed={zone.id}
            aspect={16 / 9}
            outWidth={1280}
            emptyLabel="목록 사진 올리기"
            onCancel={close}
            onSave={(blob) => save(() => (blob ? placeApi.uploadPhoto(zone.id, blob) : placeApi.deletePhoto(zone.id)))}
          />
        </Modal>
      )}
      {panel === 'banner' && (
        <Modal title="상세 배너 사진" onClose={close} size="lg">
          <PhotoForm
            current={zone.banner}
            icon={zone.icon}
            seed={zone.id}
            aspect={3}
            outWidth={1800}
            emptyLabel="배너 사진 올리기"
            onCancel={close}
            onSave={(blob) => save(() => (blob ? placeApi.uploadBanner(zone.id, blob) : placeApi.deleteBanner(zone.id)))}
          />
        </Modal>
      )}
      {panel === 'info' && (
        <Modal title="이름 · 안내 태그" onClose={close}>
          <ZoneInfoForm zone={zone} onCancel={close} onSave={(v) => save(() => placeApi.updateZone(zone.id, v))} />
        </Modal>
      )}
      {panel === 'location' && (
        <Modal title="관광지 안 포토존 위치" onClose={close} size="lg">
          <ZoneLocationForm zone={zone} onCancel={close} onSave={(location) => save(() => placeApi.updateZone(zone.id, { location }))} />
        </Modal>
      )}
      {panel === 'rules' && (
        <Modal title="운영 규칙 · 소개" onClose={close}>
          <ZoneSettingsForm zone={zone} onCancel={close} onSave={(v) => save(() => placeApi.updateZone(zone.id, v))} />
        </Modal>
      )}
    </>
  )
}

/** 사진 모달 내용: 고르고 자른 사진은 미리 보기만 하고, "저장"을 눌러야 올려요 */
function PhotoForm({
  current,
  icon,
  seed,
  aspect,
  outWidth,
  emptyLabel,
  onSave,
  onCancel,
}: {
  current: string | null
  icon: string
  seed: string
  aspect: number
  outWidth: number
  emptyLabel: string
  /** blob 이 null 이면 사진 빼기 */
  onSave: (blob: Blob | null) => Promise<unknown>
  onCancel: () => void
}) {
  const [pending, setPending] = useState<{ blob: Blob; url: string } | 'remove' | null>(null)
  const [busy, setBusy] = useState(false)
  const shown = pending === 'remove' ? null : pending ? pending.url : current

  useEffect(
    () => () => {
      if (pending && pending !== 'remove') URL.revokeObjectURL(pending.url)
    },
    [pending],
  )

  async function submit() {
    if (!pending) return
    setBusy(true)
    await onSave(pending === 'remove' ? null : pending.blob).finally(() => setBusy(false))
  }

  return (
    <div className="settings-modal-body">
      <PhotoPicker
        photo={shown}
        icon={icon}
        seed={seed}
        aspect={aspect}
        outWidth={outWidth}
        emptyLabel={emptyLabel}
        onPick={(blob) => setPending({ blob, url: URL.createObjectURL(blob) })}
        onRemove={shown ? () => setPending('remove') : undefined}
      />
      <ModalActions>
        <Button variant="grey" onClick={onCancel}>
          취소
        </Button>
        <Button onClick={submit} loading={busy} disabled={!pending}>
          {pending === 'remove' ? '사진 빼고 저장' : '저장'}
        </Button>
      </ModalActions>
    </div>
  )
}
