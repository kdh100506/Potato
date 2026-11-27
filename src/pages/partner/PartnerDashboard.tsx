import { useState } from 'react'
import { ApiError, partnerApi } from '../../services/api.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useNow } from '../../hooks/useNow.ts'
import { fmtClock, fmtMin, statusLabel } from '../../utils/format.ts'
import ZoneSettingsForm from '../../components/ZoneSettingsForm.tsx'

type Props = { onLogout: (message?: string) => void }

/** 관광지 파트너: 내 포토존 현장 관리 */
export default function PartnerDashboard({ onLogout }: Props) {
  const { data, error, refresh } = useLive(
    () =>
      partnerApi.zone().catch((e) => {
        // 로그인이 끝났거나 운영자가 서비스를 중지한 경우 → 로그인 화면으로
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) onLogout(e.message)
        throw e
      }),
    [],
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

  if (!data) return error ? <p className="error">{error}</p> : <p className="muted">불러오는 중…</p>

  const { zone, queue, stats, partnerCode } = data
  const active = queue.find((t) => t.status === 'called' || t.status === 'shooting')
  const waiting = queue.filter((t) => t.status === 'waiting')

  return (
    <>
      <header className="dash-head">
        <div className="zone-emoji">{zone.emoji}</div>
        <div>
          <div className="muted small">
            {zone.placeName} · 파트너 코드 {partnerCode}
          </div>
          <h1>{zone.name}</h1>
        </div>
      </header>

      <button
        className={`accept-toggle ${zone.accepting ? 'on' : 'off'}`}
        onClick={() => run(() => partnerApi.updateSettings({ accepting: !zone.accepting }))}
      >
        <span className="dot-live" />
        {zone.accepting ? '줄서기 접수 중 · 누르면 일시 중지' : '줄서기 일시 중지됨 · 누르면 다시 받기'}
      </button>

      {actionError && <p className="error">{actionError}</p>}

      <section className="stats">
        <div>
          <small>대기</small>
          <b>{waiting.length}팀</b>
        </div>
        <div>
          <small>오늘 촬영</small>
          <b>{stats.done ?? 0}팀</b>
        </div>
        <div>
          <small>평균 촬영</small>
          <b>{zone.avgShootSec}초</b>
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
                <>
                  <button className="btn primary" onClick={() => run(() => partnerApi.act(active.id, 'checkin'))}>
                    도착 확인 · 촬영 시작
                  </button>
                  <button className="btn ghost" onClick={() => run(() => partnerApi.act(active.id, 'noshow'))}>
                    미도착
                  </button>
                </>
              )}
              {active.status === 'shooting' && (
                <button className="btn primary" onClick={() => run(() => partnerApi.act(active.id, 'finish'))}>
                  촬영 종료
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
        {waiting.length === 0 ? (
          <p className="muted">없음</p>
        ) : (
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
                    <button className="link" onClick={() => run(() => partnerApi.act(t.id, 'noshow'))}>
                      제외
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <button className="btn ghost" onClick={() => run(() => partnerApi.callNext())}>
          지금 팀 넘기고 다음 팀 호출
        </button>
      </section>

      <details className="card">
        <summary>
          <h2>운영 설정</h2>
          <span className="muted small">
            촬영 {fmtMin(zone.maxShootSec)} · 도착 대기 {fmtMin(zone.callGraceSec)}
          </span>
        </summary>
        <ZoneSettingsForm
          key={`${zone.maxShootSec}-${zone.callGraceSec}-${zone.description}`}
          zone={zone}
          onSave={(s) => run(() => partnerApi.updateSettings(s))}
        />
      </details>

      <button
        className="btn link center"
        onClick={() => {
          partnerApi.logout().catch(() => {})
          onLogout()
        }}
      >
        로그아웃
      </button>
    </>
  )
}
