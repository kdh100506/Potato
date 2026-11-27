import { useState } from 'react'
import { api } from '../services/api.ts'
import { useLive } from '../hooks/useLive.ts'
import { useNow } from '../hooks/useNow.ts'
import { fmtWait, fmtClock, statusLabel } from '../utils/format.ts'

export default function TicketPage({ id }: { id: string }) {
  const { data: t, error, refresh } = useLive(() => api.ticket(id), [id])
  const now = useNow()
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  async function act(action: 'cancel' | 'checkin' | 'finish') {
    if (action === 'cancel' && !confirm('예약을 취소할까요? 순서가 사라져요.')) return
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

  if (error) return <p className="error">{error}</p>
  if (!t) return <p className="muted">불러오는 중…</p>

  const remaining = t.deadline ? t.deadline - now : 0
  const total = t.status === 'shooting' ? t.zone.maxShootSec * 1000 : t.zone.callGraceSec * 1000
  const pct = t.deadline ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0

  return (
    <>
      <a className="back" href="#/tickets">
        ← 내 대기 목록
      </a>
      <section className={`ticket ${t.status}`}>
        <div className="ticket-zone">
          {t.zone.emoji} {t.zone.name}
        </div>
        <div className="ticket-number">
          <small>내 번호</small>
          {t.number}
        </div>
        <div className="ticket-who">
          {t.name} · {t.partySize}명 · <b>{statusLabel[t.status]}</b>
        </div>
      </section>

      {t.status === 'waiting' && (
        <section className="card">
          <div className="stats inline">
            <div>
              <small>내 앞에</small>
              <b>{t.peopleAhead}팀</b>
            </div>
            <div>
              <small>예상 대기</small>
              <b>{fmtWait(t.estWaitSec)}</b>
            </div>
            <div>
              <small>지금 순서</small>
              <b>{t.zone.nowServing ? `${t.zone.nowServing.number}번` : '-'}</b>
            </div>
          </div>
          {t.peopleAhead <= 2 ? (
            <p className="notice warn">🔔 곧 차례예요! 포토존 근처로 이동해 주세요.</p>
          ) : (
            <p className="notice">🚶 줄에 서 있지 않아도 괜찮아요. 주변을 구경하다가 알림이 오면 오세요.</p>
          )}
          <button className="btn ghost" disabled={busy} onClick={() => act('cancel')}>
            예약 취소
          </button>
        </section>
      )}

      {t.status === 'called' && (
        <section className="card highlight">
          <h2>📣 지금 내 차례예요!</h2>
          <p>
            <b>{fmtClock(remaining)}</b> 안에 포토존에 도착해서 아래 버튼을 눌러 주세요. 늦으면 다음 팀으로 넘어가요.
          </p>
          <div className="bar">
            <div style={{ width: `${pct}%` }} />
          </div>
          <button className="btn primary" disabled={busy} onClick={() => act('checkin')}>
            도착했어요 · 촬영 시작
          </button>
          <p className="muted small center">실제 서비스에서는 포토존의 QR을 찍어 도착을 확인해요.</p>
          <button className="btn ghost" disabled={busy} onClick={() => act('cancel')}>
            예약 취소
          </button>
        </section>
      )}

      {t.status === 'shooting' && (
        <section className="card">
          <h2>📸 촬영 중</h2>
          <div className="timer">{fmtClock(remaining)}</div>
          <div className="bar shoot">
            <div style={{ width: `${pct}%` }} />
          </div>
          <p className="muted center">남은 촬영 시간이 끝나면 다음 팀이 호출돼요. 뒷사람 눈치 보지 말고 마음껏 찍으세요!</p>
          <button className="btn primary" disabled={busy} onClick={() => act('finish')}>
            촬영 끝
          </button>
        </section>
      )}

      {t.status === 'done' && (
        <section className="card center">
          <h2>🎉 촬영 완료!</h2>
          <p>예쁜 사진 건지셨나요? 다른 포토존도 둘러보세요.</p>
          <a className="btn primary" href="#/">
            다른 포토존 보기
          </a>
        </section>
      )}

      {(t.status === 'cancelled' || t.status === 'noshow') && (
        <section className="card center">
          <h2>{t.status === 'cancelled' ? '예약이 취소됐어요' : '시간 안에 도착하지 않아 순서가 넘어갔어요'}</h2>
          <a className="btn primary" href={`#/zone/${t.zone.id}`}>
            다시 줄서기
          </a>
        </section>
      )}

      {actionError && <p className="error">{actionError}</p>}
    </>
  )
}
