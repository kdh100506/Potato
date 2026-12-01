import { confirmDialog } from '../services/dialog.ts'
import ErrorPage from '../components/ErrorPage.tsx'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { go } from '../utils/navigation.ts'
import { api } from '../services/api.ts'
import { useLive } from '../hooks/useLive.ts'
import { useNow } from '../hooks/useNow.ts'
import { fmtWait, fmtClock, fmtDate, isOpenStatus, statusLabel } from '../utils/format.ts'
import type { Ticket } from '../types/index.ts'
import QrCode from '../components/QrCode.tsx'
import RequireLogin from '../components/RequireLogin.tsx'
import {
  BottomCTA, Button, Callout, Card, Icon, Loading, Narrow, ProgressBar, StatGrid, Stepper, TextField, Top,
} from '../components/ui/index.ts'

/** 사용자: 내 번호표 (차례가 되면 QR 인증) */
export default function TicketPage({ id }: { id: string }) {
  return (
    <RequireLogin message="번호표와 QR은 예약한 계정으로 로그인해야 볼 수 있어요.">
      <TicketView id={id} />
    </RequireLogin>
  )
}

function TicketView({ id }: { id: string }) {
  const { data: t, error, failure, refresh } = useLive(() => api.ticket(id), [id])
  // QR은 예약한 계정만 받을 수 있음. 열려 있는 예약일 때만 불러온다.
  const open = t ? isOpenStatus(t.status) : false
  const { data: qr } = useLive(() => (open ? api.qr(id) : Promise.resolve(null)), [id, open])
  const now = useNow()
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)

  async function removeRecord() {
    const ok = await confirmDialog({ title: '이 예약 기록을 지울까요?', message: '지우면 되돌릴 수 없어요.', confirmText: '지우기', danger: true })
    if (!ok) return
    try {
      await api.deleteTicket(id)
      go('/tickets')
    } catch (err) {
      setActionError((err as Error).message)
    }
  }

  async function act(action: 'cancel' | 'finish') {
    if (
      action === 'cancel' &&
      !(await confirmDialog({ title: '예약을 취소할까요?', message: '지금 순서가 사라지고, 다시 예약하면 맨 뒤로 가요.', confirmText: '예약 취소', cancelText: '유지하기', danger: true }))
    )
      return
    setBusy(true)
    setActionError(null)
    try {
      await api.act(id, action)
      refresh()
    } catch (err) {
      setActionError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (error) return <ErrorPage failure={failure} onRetry={refresh} />
  if (!t) return <Loading variant="ticket" />

  const remaining = t.deadline ? t.deadline - now : 0
  const total = t.status === 'shooting' ? t.zone.maxShootSec * 1000 : t.zone.callGraceSec * 1000
  const pct = t.deadline ? (remaining / total) * 100 : 0
  const heroClass = t.status === 'called' ? 'called' : t.status === 'shooting' ? 'shooting' : open ? '' : 'ended'

  return (
    <Narrow>
      <Top back={{ href: '#/tickets', label: '내 예약' }} title={statusTitle(t.status, t.peopleAhead)} />

      {open && (
        <section className={`ticket-hero ${heroClass}`}>
          <span className="ticket-zone">
            {t.zone.name}
          </span>
          <span className="ticket-num">{t.number}</span>
          <span className="ticket-who">
            {t.name} · {t.partySize}명 · {statusLabel[t.status]}
          </span>
          {(t.status === 'waiting' || t.status === 'called') && !editing && (
            <Button variant="grey" size="sm" className="ticket-edit-btn" onClick={() => setEditing(true)}>
              <Icon name="edit" size={16} />
              예약자 이름 · 인원 수정
            </Button>
          )}

          {/* 차례가 되면 QR이 크게, 기다리는 중에는 미리 보기로 */}
          {t.status === 'called' && qr && (
            <div className="qr-wrap">
              <QrCode value={qr.qr} size={200} />
              <span className="hint">QR이 안 되면 이 코드를 불러주세요</span>
              <span className="qr-code">{qr.code}</span>
            </div>
          )}
        </section>
      )}

      {editing && (
        <EditTicket
          id={t.id}
          name={t.name}
          partySize={t.partySize}
          onDone={() => {
            setEditing(false)
            refresh()
          }}
        />
      )}

      {t.status === 'waiting' && (
        <>
          <StatGrid
            items={[
              { label: '내 앞에', value: `${t.peopleAhead}팀`, icon: 'groups' },
              { label: '예상 대기', value: fmtWait(t.estWaitSec), tone: 'primary', icon: 'schedule' },
              { label: '지금 순서', value: t.zone.nowServing ? `${t.zone.nowServing.number}번` : '-', icon: 'photo_camera' },
            ]}
          />
          {t.peopleAhead <= 2 ? (
            <Callout tone="warn" icon="notifications_active">
              곧 차례예요! 포토존 근처로 이동해 주세요.
            </Callout>
          ) : (
            <Callout tone="blue" icon="directions_walk">
              줄에 서 있지 않아도 괜찮아요. 주변을 구경하다가 알림이 오면 오세요.
            </Callout>
          )}
          <Callout icon="qr_code_2">차례가 되면 이 화면에 QR이 나와요. 포토존 관리자에게 보여주면 촬영을 시작할 수 있어요.</Callout>
          {/* 취소는 보조 동작이라 화면 아래에 붙이지 않고 맨 끝에 조용히 */}
          <div className="ticket-cancel">
            <button type="button" disabled={busy} onClick={() => act('cancel')}>
              예약 취소
            </button>
          </div>
        </>
      )}

      {t.status === 'called' && (
        <>
          <Card>
            <p className="muted center">남은 도착 시간</p>
            <div className="countdown tone-orange">{fmtClock(remaining)}</div>
            <ProgressBar value={pct} />
            <p className="hint center">시간 안에 QR 인증을 하지 않으면 다음 팀으로 넘어가요.</p>
          </Card>
          {/* 취소는 보조 동작이라 화면 아래에 붙이지 않고 맨 끝에 조용히 */}
          <div className="ticket-cancel">
            <button type="button" disabled={busy} onClick={() => act('cancel')}>
              예약 취소
            </button>
          </div>
        </>
      )}

      {t.status === 'shooting' && (
        <>
          <Card>
            <p className="muted center">남은 촬영 시간</p>
            <div className="countdown tone-green">{fmtClock(remaining)}</div>
            <ProgressBar value={pct} tone="green" />
            <p className="hint center">본인 인증이 끝났어요. 뒷사람 눈치 보지 말고 마음껏 찍으세요!</p>
          </Card>
          <BottomCTA>
            <Button block loading={busy} onClick={() => act('finish')}>
              촬영 끝
            </Button>
          </BottomCTA>
        </>
      )}

      {!open && <EndedTicket t={t} onRemove={removeRecord} />}

      {actionError && <Callout tone="error">{actionError}</Callout>}
    </Narrow>
  )
}

function statusTitle(status: string, ahead: number) {
  switch (status) {
    case 'waiting':
      return ahead === 0 ? '곧 내 차례예요' : `내 앞에 ${ahead}팀 남았어요`
    case 'called':
      return '지금 내 차례예요!\nQR을 보여주세요'
    case 'shooting':
      return '촬영 중이에요'
    default:
      return '지난 예약'
  }
}

/** 대기 중 예약의 예약자 이름 · 인원 수정 */
function EditTicket({ id, name, partySize, onDone }: { id: string; name: string; partySize: number; onDone: () => void }) {
  const [n, setN] = useState(name)
  const [size, setSize] = useState(partySize)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.updateTicket(id, { name: n, partySize: size })
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <Card title="예약 정보 수정">
        <TextField label="예약자 이름" value={n} onChange={(e) => setN(e.target.value)} maxLength={20} required />
        <div className="field">
          <span className="field-label">인원</span>
          <Stepper value={size} onChange={setSize} min={1} max={10} unit="명" />
        </div>
        {error && <Callout tone="error">{error}</Callout>}
        <div className="btn-row">
          <Button variant="grey" size="md" onClick={onDone}>
            취소
          </Button>
          <Button type="submit" size="md" loading={busy}>
            저장
          </Button>
        </div>
      </Card>
    </form>
  )
}

/** 끝난 예약: 결과 + 영수증처럼 정리한 예약 정보 + 다음 행동 */
function EndedTicket({ t, onRemove }: { t: Ticket; onRemove: () => void }) {
  const result =
    t.status === 'done'
      ? { tone: 'done', icon: 'celebration', title: '촬영 완료!', desc: '예쁜 사진 건지셨나요? 다음 사람을 위해 후기를 남겨 주세요.' }
      : t.status === 'noshow'
        ? { tone: 'noshow', icon: 'hourglass_disabled', title: '순서가 넘어갔어요', desc: '시간 안에 QR 인증을 하지 않아 다음 팀에게 순서가 넘어갔어요.' }
        : { tone: 'cancelled', icon: 'event_busy', title: '예약을 취소했어요', desc: '다시 예약하면 지금 줄의 맨 뒤로 들어가요.' }

  return (
    <>
      <section className="ended-card">
        <div className="ended-head">
          <span className={`ended-icon ${result.tone}`}>
            <Icon name={result.icon} filled />
          </span>
          <h2>{result.title}</h2>
          <p>{result.desc}</p>
        </div>

        <dl className="ended-info">
          <div>
            <dt>포토존</dt>
            <dd>
              <a href={`#/zone/${t.zone.id}`}>{t.zone.name}</a>
              <small>{t.zone.placeName}</small>
            </dd>
          </div>
          <div>
            <dt>번호</dt>
            <dd>{t.number}번</dd>
          </div>
          <div>
            <dt>예약자</dt>
            <dd>
              {t.name} · {t.partySize}명
            </dd>
          </div>
          <div>
            <dt>예약한 시간</dt>
            <dd>{fmtDate(t.createdAt)}</dd>
          </div>
          {t.finishedAt && (
            <div>
              <dt>{t.status === 'done' ? '촬영 끝' : '끝난 시간'}</dt>
              <dd>{fmtDate(t.finishedAt)}</dd>
            </div>
          )}
        </dl>

        <div className="btn-row">
          {t.status === 'done' ? (
            <>
              <Button variant="grey" size="md" href="#/">
                다른 포토존
              </Button>
              <Button size="md" href={`#/zone/${t.zone.id}?review=1`}>
                <Icon name="rate_review" size={18} />
                후기 남기기
              </Button>
            </>
          ) : (
            <>
              <Button variant="grey" size="md" href="#/">
                다른 포토존
              </Button>
              <Button size="md" href={`#/zone/${t.zone.id}`}>
                다시 예약하기
              </Button>
            </>
          )}
        </div>
      </section>

      <Button variant="text" size="sm" className="ended-remove" onClick={onRemove}>
        <Icon name="delete" size={16} />
        이 기록 지우기
      </Button>
    </>
  )
}
