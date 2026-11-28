import { confirmDialog } from '../../services/dialog.ts'
import { useState } from 'react'
import { kioskToken, placeApi } from '../../services/api.ts'
import { signOut } from '../../services/auth.ts'
import { handleAuthError } from '../../services/placeAuth.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useNow } from '../../hooks/useNow.ts'
import type { PlaceZoneDetail, Ticket, VerifyResult } from '../../types/index.ts'
import { fmtClock, fmtMin, fmtWait, numBoxClass, statusLabel } from '../../utils/format.ts'
import CongestionBadge from '../../components/CongestionBadge.tsx'
import QrScanner from '../../components/QrScanner.tsx'
import type { ScanOutcome } from '../../components/QrScanner.tsx'
import ZoneSettingsForm from '../../components/ZoneSettingsForm.tsx'
import ZoneInfoForm from '../../components/ZoneInfoForm.tsx'
import PhotoPicker from '../../components/PhotoPicker.tsx'
import ZoneLocationForm from '../../components/map/ZoneLocationForm.tsx'
import { go } from '../../utils/navigation.ts'
import {
  Badge, Button, Callout, Card, EmptyState, Icon, IconBox, ListRow, Loading, Modal, StatGrid, Switch, Tabs, Top,
} from '../../components/ui/index.ts'

type Tab = 'scan' | 'list' | 'settings'

/** 관광지 관리자: 포토존 하나 운영 (QR 확인 · 예약 목록 · 설정) */
export default function PlaceZone({ id }: { id: string }) {
  const { data, error, refresh } = useLive(() => placeApi.zone(id).catch(handleAuthError), [id])
  const now = useNow()
  const [tab, setTab] = useState<Tab>('scan')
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

  if (!data) return error ? <Callout tone="error">{error}</Callout> : <Loading />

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
          { key: 'scan', label: 'QR 확인' },
          { key: 'list', label: '예약 목록', count: queue.length },
          { key: 'settings', label: '설정' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {actionError && <Callout tone="error">{actionError}</Callout>}

      <div key={tab} className="tab-panel">
        {tab === 'scan' && <VerifyPanel zoneId={zone.id} onCheckedIn={refresh} />}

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

        {tab === 'settings' && <ZoneSettingsPanel zone={zone} run={run} refresh={refresh} />}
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

const verdict: Record<VerifyResult['result'], { cls: string; icon: string; title: string }> = {
  ok: { cls: 'ok', icon: 'check_circle', title: '예약 확인됨' },
  not_yet: { cls: 'warn', icon: 'hourglass_top', title: '아직 차례가 아니에요' },
  already: { cls: 'warn', icon: 'photo_camera', title: '이미 촬영 중이에요' },
  expired: { cls: 'bad', icon: 'block', title: '지난 예약이에요' },
  wrong_zone: { cls: 'bad', icon: 'wrong_location', title: '다른 포토존 예약이에요' },
  invalid: { cls: 'bad', icon: 'error', title: '확인할 수 없는 QR이에요' },
}

/** QR 스캔 → 결과 확인 → 촬영 시작 */
function VerifyPanel({ zoneId, onCheckedIn }: { zoneId: string; onCheckedIn: () => void }) {
  // QR · 코드 확인 → 지금 차례면 바로 촬영 시작 (고객이 직접 써도 되게)
  async function scan(input: { qr?: string; code?: string }): Promise<ScanOutcome> {
    const r = await placeApi.verify(zoneId, input).catch(handleAuthError)
    if (r.result === 'ok' && r.ticket && r.code) {
      await placeApi.checkin(r.ticket.id, r.code)
      onCheckedIn()
      return { tone: 'ok', title: `${r.ticket.number}번 인증 완료!`, message: `${r.ticket.name} · ${r.ticket.partySize}명 — 촬영을 시작하세요.` }
    }
    const wait = r.result === 'not_yet' || r.result === 'already'
    return { tone: wait ? 'wait' : 'bad', title: verdict[r.result].title, message: r.message }
  }

  return (
    <Card title="예약자 QR 확인">
      <p className="muted">
        시작하면 화면 전체가 QR 스캐너와 숫자 키패드가 돼요. 차례인 예약이 맞으면 바로 촬영이 시작되고, 닫을 때는 나가기 비밀번호가 필요해요. 기기를 고객에게 맡겨도 돼요.
      </p>
      <QrScanner onScan={scan} checkExit={(pin) => placeApi.checkExitPin(pin).then((r) => r.ok)} />
    </Card>
  )
}

/** 셀프 인증 태블릿: 포토존 앞 태블릿에서 사용자가 직접 QR · 코드로 인증 */
function KioskCard({ zoneId, connected, onChange }: { zoneId: string; connected: boolean; onChange: () => void }) {
  const [busy, setBusy] = useState(false)

  async function useThisDevice() {
    const ok = await confirmDialog({
      title: '이 기기를 셀프 인증 태블릿으로 쓸까요?',
      message: connected
        ? '이미 연결된 태블릿은 끊기고 이 기기로 바뀌어요. 연결하면 이 기기에서는 자동으로 로그아웃돼요.'
        : '연결하면 이 기기에서는 자동으로 로그아웃되고, 사용자가 직접 인증하는 화면만 보여요.',
      confirmText: '태블릿으로 쓰기',
    })
    if (!ok) return
    setBusy(true)
    try {
      const { token } = await placeApi.connectKiosk(zoneId)
      kioskToken.set(token)
      await signOut() // 태블릿에 관리자 로그인이 남지 않게
      go('/kiosk')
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
    <div className="settings-modal-body">
      <p className="muted">
        포토존 앞에 태블릿을 세워 두면, 차례가 된 사용자가 직접 QR을 비추거나 6자리 코드를 눌러 촬영을 시작해요. 직원이 없어도 운영할 수 있어요.
      </p>
      <div className="btn-row modal-actions">
        {connected && (
          <Button variant="grey" onClick={disconnect}>
            연결 끊기
          </Button>
        )}
        <Button loading={busy} onClick={useThisDevice}>
          <Icon name="tablet_mac" size={18} />
          이 기기를 태블릿으로 쓰기
        </Button>
      </div>
    </div>
  )
}

type Panel = 'photo' | 'info' | 'location' | 'rules' | 'kiosk' | null

/** 포토존 설정: 묶음 목록으로 한눈에 보고, 고칠 항목만 모달로 열어요 */
function ZoneSettingsPanel({ zone, run, refresh }: { zone: PlaceZoneDetail['zone']; run: (fn: () => Promise<unknown>) => Promise<void>; refresh: () => void }) {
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
      <Card flush title="운영">
        <div className="settings-switches">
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
        </div>
      </Card>

      <Card flush title="포토존 정보">
        <ListRow
          left={zone.photo ? <img className="settings-thumb" src={zone.photo} alt="" /> : <IconBox icon="add_photo_alternate" grey />}
          title="대표 사진"
          description={zone.photo ? '사진이 올라가 있어요' : '아직 사진이 없어요'}
          onClick={() => setPanel('photo')}
        />
        <ListRow left={<IconBox icon="edit_note" grey />} title="이름 · 안내 태그" description={`${zone.name}${zone.tags.length ? ` · 태그 ${zone.tags.length}개` : ''}`} onClick={() => setPanel('info')} />
        <ListRow
          left={<IconBox icon="location_on" grey />}
          title="관광지 안 위치"
          description={zone.location ? '지도에 핀이 있어요' : '아직 정하지 않았어요'}
          onClick={() => setPanel('location')}
        />
        <ListRow
          left={<IconBox icon="timer" grey />}
          title="운영 규칙 · 소개"
          description={`촬영 ${fmtMin(zone.maxShootSec)} · 도착 인증 ${fmtMin(zone.callGraceSec)}`}
          onClick={() => setPanel('rules')}
        />
      </Card>

      <Card flush title="현장 기기">
        <ListRow
          left={<IconBox icon="tablet_mac" grey />}
          title="셀프 인증 태블릿"
          description="포토존 앞 태블릿에서 사용자가 직접 인증해요"
          right={<Badge tone={zone.kioskConnected ? 'green' : 'grey'}>{zone.kioskConnected ? '연결됨' : '연결 안 됨'}</Badge>}
          chevron
          onClick={() => setPanel('kiosk')}
        />
      </Card>

      <Card flush>
        <ListRow left={<IconBox icon="delete" danger />} title={<span className="danger-text">포토존 삭제</span>} description="예약 기록 · 후기까지 모두 지워져요" onClick={removeZone} />
      </Card>

      {panel === 'photo' && (
        <Modal title="대표 사진" onClose={close}>
          <PhotoPicker
            photo={zone.photo}
            icon={zone.icon}
            seed={zone.id}
            onPick={(blob) => save(() => placeApi.uploadPhoto(zone.id, blob))}
            onRemove={() => save(() => placeApi.deletePhoto(zone.id))}
          />
        </Modal>
      )}
      {panel === 'info' && (
        <Modal title="이름 · 안내 태그" onClose={close}>
          <ZoneInfoForm zone={zone} onSave={(v) => save(() => placeApi.updateZone(zone.id, v))} />
        </Modal>
      )}
      {panel === 'location' && (
        <Modal title="관광지 안 포토존 위치" onClose={close} size="lg">
          <ZoneLocationForm zone={zone} onCancel={close} onSave={(location) => save(() => placeApi.updateZone(zone.id, { location }))} />
        </Modal>
      )}
      {panel === 'rules' && (
        <Modal title="운영 규칙 · 소개" onClose={close}>
          <ZoneSettingsForm zone={zone} onSave={(v) => save(() => placeApi.updateZone(zone.id, v))} />
        </Modal>
      )}
      {panel === 'kiosk' && (
        <Modal title="셀프 인증 태블릿" onClose={close}>
          <KioskCard
            zoneId={zone.id}
            connected={!!zone.kioskConnected}
            onChange={() => {
              refresh()
              close()
            }}
          />
        </Modal>
      )}
    </>
  )
}
