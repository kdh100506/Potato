import { useState } from 'react'
import type { FormEvent } from 'react'
import { partnerApi } from '../../services/api.ts'
import { useLive } from '../../hooks/useLive.ts'
import { applicationStatusLabel, fmtDate } from '../../utils/format.ts'

type Props = { notice: string | null; onLogin: (token: string) => void }

export default function PartnerLanding({ notice, onLogin }: Props) {
  const [code, setCode] = useState('')
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { data: applications } = useLive(partnerApi.myApplications, [])

  async function login(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { token } = await partnerApi.login(code, pin)
      onLogin(token)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="hero">
        <div className="logo">🥔 포테이토 파트너</div>
        <h1>우리 포토존 대기줄, 포테이토로 관리하세요</h1>
        <p>관광지·지자체·시설 운영자라면 제휴를 신청하세요. 승인되면 포토존이 앱에 올라가고 현장 관리 화면을 쓸 수 있어요.</p>
      </header>

      <ul className="benefits">
        <li>
          <b>🚶 줄이 사라져요</b>
          <span>관광객은 폰으로 번호표를 받고 주변을 구경해요. 포토존 앞 혼잡과 통행 불편이 줄어요.</span>
        </li>
        <li>
          <b>⏱️ 알박기 없이 공정하게</b>
          <span>팀당 촬영 시간을 정하면 시간이 끝날 때 자동으로 다음 팀을 불러요.</span>
        </li>
        <li>
          <b>📊 현장 운영 현황</b>
          <span>대기 팀, 오늘 촬영 팀, 평균 촬영 시간을 한눈에 볼 수 있어요.</span>
        </li>
      </ul>

      <a className="btn primary" href="#/partner/apply">
        제휴 신청하기
      </a>

      {applications && applications.length > 0 && (
        <section className="card">
          <h2>내 제휴 신청</h2>
          {applications.map((a) => (
            <a key={a.id} className="list-row" href={`#/partner/application/${a.id}`}>
              <div>
                <b>{a.zoneName}</b>
                <div className="muted small">
                  {a.placeName} · {fmtDate(a.createdAt)} 신청
                </div>
              </div>
              <span className={`pill ${a.status}`}>{applicationStatusLabel[a.status]}</span>
            </a>
          ))}
        </section>
      )}

      <form className="card" onSubmit={login}>
        <h2>제휴 관광지 로그인</h2>
        <p className="muted small">승인 때 받은 파트너 코드와, 신청할 때 정한 PIN을 입력하세요.</p>
        {notice && <p className="error">{notice}</p>}
        <label>
          파트너 코드
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="예) HALLASAN"
            autoCapitalize="characters"
            required
          />
        </label>
        <label>
          PIN
          <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? '확인 중…' : '로그인'}
        </button>
        <p className="muted small center">시연용 계정: HALLASAN / 1234</p>
      </form>

      <a className="back center" href="#/master">
        포테이토 서비스 운영자 화면 →
      </a>
    </>
  )
}
