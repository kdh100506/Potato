import { useState } from 'react'
import type { FormEvent } from 'react'
import { partnerApi } from '../../services/api.ts'
import { rememberApplication } from '../../services/storage.ts'
import type { ApplicationForm } from '../../types/index.ts'
import { REGIONS, fmtMin } from '../../utils/format.ts'
import { go } from '../../utils/navigation.ts'

const EMOJIS = ['📸', '⛰️', '🌊', '🏯', '🌸', '🌾', '🏖️', '🗼', '🎡', '🌉', '🏘️', '🌅']
const SHOOT_OPTIONS = [60, 90, 120, 180, 300]
const GRACE_OPTIONS = [180, 300, 600, 900]

const empty: ApplicationForm = {
  placeName: '',
  zoneName: '',
  region: '',
  address: '',
  description: '',
  emoji: '📸',
  maxShootSec: 120,
  callGraceSec: 300,
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  pin: '',
}

export default function PartnerApply() {
  const [form, setForm] = useState<ApplicationForm>(empty)
  const [pinConfirm, setPinConfirm] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof ApplicationForm>(key: K, value: ApplicationForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (form.pin !== pinConfirm) return setError('PIN 확인이 일치하지 않아요.')
    if (!agree) return setError('개인정보 수집에 동의해 주세요.')
    setBusy(true)
    try {
      const app = await partnerApi.apply(form)
      rememberApplication(app.id)
      go(`/partner/application/${app.id}`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <a className="back" href="#/partner">
        ← 파트너 홈
      </a>
      <h1 className="page-title">제휴 신청</h1>
      <p className="muted">포토존 정보를 보내주시면 포테이토 운영팀이 확인 후 승인해 드려요.</p>

      <form className="form" onSubmit={submit}>
        <section className="card">
          <h2>1. 관광지 정보</h2>
          <label>
            관광지(운영 기관) 이름
            <input value={form.placeName} onChange={(e) => set('placeName', e.target.value)} maxLength={40} placeholder="예) 순천만국가정원" required />
          </label>
          <label>
            포토존 이름
            <input value={form.zoneName} onChange={(e) => set('zoneName', e.target.value)} maxLength={40} placeholder="예) 갈대밭 데크 전망대" required />
          </label>
          <label>
            지역
            <select value={form.region} onChange={(e) => set('region', e.target.value)} required>
              <option value="">선택하세요</option>
              {REGIONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label>
            주소
            <input value={form.address} onChange={(e) => set('address', e.target.value)} maxLength={100} placeholder="도로명 또는 지번 주소" required />
          </label>
          <label>
            한 줄 소개 <span className="muted small">(선택)</span>
            <input value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={100} placeholder="예) 갈대 사이로 걷는 노을 명소" />
          </label>
          <div className="field">
            <span>아이콘</span>
            <div className="emoji-pick">
              {EMOJIS.map((em) => (
                <button type="button" key={em} className={form.emoji === em ? 'on' : ''} onClick={() => set('emoji', em)}>
                  {em}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="card">
          <h2>2. 운영 규칙</h2>
          <label>
            팀당 최대 촬영 시간
            <select value={form.maxShootSec} onChange={(e) => set('maxShootSec', Number(e.target.value))}>
              {SHOOT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {fmtMin(s)}
                </option>
              ))}
            </select>
          </label>
          <label>
            호출 후 도착 대기 시간
            <select value={form.callGraceSec} onChange={(e) => set('callGraceSec', Number(e.target.value))}>
              {GRACE_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {fmtMin(s)}
                </option>
              ))}
            </select>
          </label>
          <p className="muted small">승인 후에도 현장 관리 화면에서 바꿀 수 있어요.</p>
        </section>

        <section className="card">
          <h2>3. 담당자 · 로그인 PIN</h2>
          <label>
            담당자 이름
            <input value={form.contactName} onChange={(e) => set('contactName', e.target.value)} maxLength={20} required />
          </label>
          <label>
            연락처
            <input type="tel" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} placeholder="010-0000-0000" required />
          </label>
          <label>
            이메일 <span className="muted small">(선택)</span>
            <input type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
          </label>
          <label>
            로그인 PIN (숫자 4~8자리)
            <input type="password" inputMode="numeric" value={form.pin} onChange={(e) => set('pin', e.target.value)} pattern="\d{4,8}" required />
          </label>
          <label>
            PIN 확인
            <input type="password" inputMode="numeric" value={pinConfirm} onChange={(e) => setPinConfirm(e.target.value)} required />
          </label>
          <label className="check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            담당자 연락처는 제휴 심사와 안내에만 쓰는 데 동의해요.
          </label>
        </section>

        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? '보내는 중…' : '제휴 신청 보내기'}
        </button>
      </form>
    </>
  )
}
