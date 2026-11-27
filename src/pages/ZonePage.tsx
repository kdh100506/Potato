import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../services/api.ts'
import { rememberTicket } from '../services/storage.ts'
import { useLive } from '../hooks/useLive.ts'
import { fmtWait, fmtMin, congestionLabel, isOpenStatus } from '../utils/format.ts'
import { go } from '../utils/navigation.ts'
import { requestNotifyPermission } from '../utils/notify.ts'

export default function ZonePage({ id }: { id: string }) {
  const { data: zone, error } = useLive(() => api.zone(id), [id])
  const { data: mine } = useLive(api.myTickets, [id])
  const [name, setName] = useState('')
  const [partySize, setPartySize] = useState(2)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const myOpen = (mine ?? []).find((t) => t.zone.id === id && isOpenStatus(t.status))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setFormError(null)
    try {
      await requestNotifyPermission()
      const ticket = await api.join(id, name, partySize)
      rememberTicket(ticket.id)
      go(`/ticket/${ticket.id}`)
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (error) return <p className="error">{error}</p>
  if (!zone) return <p className="muted">불러오는 중…</p>

  return (
    <>
      <a className="back" href="#/">
        ← 포토존 목록
      </a>
      <section className="zone-hero">
        <div className="big-emoji">{zone.emoji}</div>
        <span className="region">{zone.region}</span>
        <h1>{zone.name}</h1>
        <p className="muted">{zone.address}</p>
        <p>{zone.description}</p>
      </section>

      <section className="stats">
        <div>
          <small>지금 대기</small>
          <b>{zone.waitingCount}팀</b>
        </div>
        <div>
          <small>예상 대기</small>
          <b>{zone.waitingCount || zone.nowServing ? fmtWait(zone.estWaitSec) : '바로'}</b>
        </div>
        <div>
          <small>혼잡도</small>
          <b className={`text-${zone.congestion}`}>{congestionLabel[zone.congestion]}</b>
        </div>
      </section>

      {zone.queue.length > 0 && (
        <section className="card">
          <h2>대기 현황</h2>
          <div className="queue-dots">
            {zone.queue.map((q) => (
              <span key={q.number} className={`dot ${q.status}`} title={`${q.number}번 · ${q.partySize}명`}>
                {q.number}
              </span>
            ))}
          </div>
          <p className="muted small">초록: 촬영 중 · 주황: 호출됨 · 회색: 대기</p>
        </section>
      )}

      {myOpen ? (
        <section className="card highlight">
          <h2>이미 이 포토존에 줄을 섰어요</h2>
          <p>
            내 번호 <b>{myOpen.number}번</b> · 앞에 {myOpen.peopleAhead}팀
          </p>
          <a className="btn primary" href={`#/ticket/${myOpen.id}`}>
            내 대기 보기
          </a>
        </section>
      ) : (
        <form className="card" onSubmit={submit}>
          <h2>원격 줄서기</h2>
          <label>
            이름(닉네임)
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="예) 도현" required />
          </label>
          <label>
            인원
            <div className="stepper">
              <button type="button" onClick={() => setPartySize((n) => Math.max(1, n - 1))}>
                −
              </button>
              <span>{partySize}명</span>
              <button type="button" onClick={() => setPartySize((n) => Math.min(10, n + 1))}>
                +
              </button>
            </div>
          </label>
          <ul className="rules">
            <li>⏱️ 한 팀당 촬영은 최대 <b>{fmtMin(zone.maxShootSec)}</b>이에요. 시간이 되면 다음 팀으로 넘어가요.</li>
            <li>📣 호출 후 <b>{fmtMin(zone.callGraceSec)}</b> 안에 도착하지 않으면 순서가 넘어가요.</li>
            <li>🔔 앞에 2팀이 남으면 알림을 보내드려요.</li>
          </ul>
          {formError && <p className="error">{formError}</p>}
          <button className="btn primary" disabled={busy}>
            {busy ? '등록 중…' : '번호표 받기'}
          </button>
        </form>
      )}
    </>
  )
}
