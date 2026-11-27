import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../services/api.ts'
import { getAdminPin, setAdminPin } from '../services/storage.ts'
import { useLive } from '../hooks/useLive.ts'
import { useNow } from '../hooks/useNow.ts'
import { fmtClock, statusLabel } from '../utils/format.ts'

export default function Admin() {
  const [pin, setPin] = useState(getAdminPin)
  const [pinInput, setPinInput] = useState('')
  const { data: zones } = useLive(api.zones, [])
  const [zoneId, setZoneId] = useState('hallasan')
  const { data, error, refresh } = useLive(
    () => (pin ? api.admin.zone(pin, zoneId) : Promise.resolve(null)),
    [pin, zoneId],
  )
  const now = useNow()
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

  function login(e: FormEvent) {
    e.preventDefault()
    setAdminPin(pinInput)
    setPin(pinInput)
  }

  if (!pin || error?.includes('PIN')) {
    return (
      <form className="card" onSubmit={login}>
        <h1 className="page-title">현장 관리자</h1>
        <p className="muted">포토존 현장 직원용 화면이에요. 관리자 PIN을 입력하세요. (기본값 1234)</p>
        {pin && error && <p className="error">{error}</p>}
        <input
          type="password"
          inputMode="numeric"
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value)}
          placeholder="PIN"
        />
        <button className="btn primary">들어가기</button>
      </form>
    )
  }

  const active = data?.queue.find((t) => t.status === 'called' || t.status === 'shooting')
  const waiting = data?.queue.filter((t) => t.status === 'waiting') ?? []

  return (
    <>
      <h1 className="page-title">현장 관리자</h1>
      <select className="search" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
        {(zones ?? []).map((z) => (
          <option key={z.id} value={z.id}>
            {z.emoji} {z.name} ({z.waitingCount}팀 대기)
          </option>
        ))}
      </select>

      {error && <p className="error">{error}</p>}
      {actionError && <p className="error">{actionError}</p>}

      {data && (
        <>
          <section className="stats">
            <div>
              <small>대기</small>
              <b>{waiting.length}팀</b>
            </div>
            <div>
              <small>오늘 완료</small>
              <b>{data.stats.done ?? 0}팀</b>
            </div>
            <div>
              <small>평균 촬영</small>
              <b>{data.zone.avgShootSec}초</b>
            </div>
          </section>

          <section className="card">
            <h2>지금 차례</h2>
            {active ? (
              <>
                <div className="now-serving">
                  <span className="ticket-row-num">{active.number}</span>
                  <div>
                    <b>
                      {active.name} · {active.partySize}명
                    </b>
                    <div className="muted small">
                      {statusLabel[active.status]} · 남은 시간 {fmtClock((active.deadline ?? now) - now)}
                    </div>
                  </div>
                </div>
                <div className="btn-row">
                  {active.status === 'called' && (
                    <button className="btn primary" onClick={() => run(() => api.admin.act(pin, active.id, 'checkin'))}>
                      도착 확인 · 촬영 시작
                    </button>
                  )}
                  {active.status === 'shooting' && (
                    <button className="btn primary" onClick={() => run(() => api.admin.act(pin, active.id, 'finish'))}>
                      촬영 종료
                    </button>
                  )}
                  {active.status === 'called' && (
                    <button className="btn ghost" onClick={() => run(() => api.admin.act(pin, active.id, 'noshow'))}>
                      미도착 처리
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="muted">대기 중인 팀이 없어요.</p>
            )}
          </section>

          <section className="card">
            <h2>대기 순서</h2>
            {waiting.length === 0 && <p className="muted">없음</p>}
            <table className="queue-table">
              <tbody>
                {waiting.map((t, i) => (
                  <tr key={t.id}>
                    <td className="num">{t.number}</td>
                    <td>
                      {t.name} <span className="muted small">· {t.partySize}명</span>
                    </td>
                    <td className="muted small">{i + 1}번째</td>
                    <td>
                      <button className="link" onClick={() => run(() => api.admin.act(pin, t.id, 'noshow'))}>
                        제외
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <button className="btn ghost" onClick={() => run(() => api.admin.callNext(pin, zoneId))}>
            지금 팀 넘기고 다음 팀 호출
          </button>
          <button
            className="btn link center"
            onClick={() => {
              setAdminPin('')
              setPin('')
            }}
          >
            로그아웃
          </button>
        </>
      )}
    </>
  )
}
