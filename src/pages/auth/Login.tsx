import { useState } from 'react'
import type { FormEvent } from 'react'
import { authApi } from '../../services/api.ts'
import type { LoginKind } from '../../services/api.ts'
import { signIn } from '../../services/auth.ts'
import { go } from '../../utils/navigation.ts'
import { Button, Callout, Icon, Tabs, TextField } from '../../components/ui/index.ts'

/**
 * 로그인
 *  #/login?next=…            일반 회원 (포토존 예약)
 *  #/login?kind=place        기관 — 관광지 관리자 · 직원 (포토존 관리)
 */
export default function Login({ kind, next }: { kind: LoginKind; next: string }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const place = kind === 'place'

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { token, user } = await authApi.login(username, password, kind)
      signIn(token, user)
      go(next)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // 탭을 바꾸면 주소도 바꿔요 (기관 로그인은 끝나면 관광지 관리로)
  const switchKind = (k: LoginKind) => go(k === 'place' ? '/login?kind=place' : '/login')

  // 시연용 계정: 누르면 채워져요
  const demos = place
    ? [
        { id: 'halla', pw: 'potato1234', label: '관리자 halla' },
        { id: 'staff', pw: 'potato1234', label: '직원 staff' },
      ]
    : [
        { id: 'demo', pw: 'potato1234', label: '사용자 demo' },
        { id: 'admin', pw: 'admin1234', label: '서비스 관리자 admin' },
      ]

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand">
          <span className="auth-logo">
            <Icon name="photo_camera" filled />
          </span>
          포테이토{place && <span className="auth-brand-sub">기관</span>}
        </div>
        <div className="auth-head">
          <h1>{place ? '관광지 계정으로 로그인' : '로그인'}</h1>
          <p>{place ? '관광지 관리자와 직원이 포토존을 관리하는 곳이에요.' : '포토존 번호표를 받고 내 예약을 확인해요.'}</p>
        </div>

        <Tabs<LoginKind>
          items={[
            { key: 'user', label: '일반 회원' },
            { key: 'place', label: '기관 (관광지)' },
          ]}
          value={kind}
          onChange={switchKind}
        />

        <div className="auth-fields">
          <TextField
            label={place ? '관리자 · 직원 아이디' : '아이디'}
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            required
          />
          <TextField
            label="비밀번호"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        {error && <Callout tone="error">{error}</Callout>}

        <Button type="submit" block loading={busy}>
          {place ? '기관 로그인' : '로그인'}
        </Button>

        {/* 계정이 없을 때: 한 줄 안내 + 링크 */}
        <div className="auth-links">
          {place ? (
            <>
              <p>
                기관 코드를 받으셨나요? <a href="#/signup?kind=place">직원으로 가입</a>
              </p>
              <p>
                아직 제휴 전인가요? <a href={`#/signup?next=${encodeURIComponent('/place')}`}>제휴 요청하기</a>
              </p>
            </>
          ) : (
            <p>
              계정이 없으신가요? <a href={`#/signup?next=${encodeURIComponent(next)}`}>회원가입</a>
            </p>
          )}
        </div>

        <div className="auth-demo">
          <span>시연용 계정</span>
          <div>
            {demos.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setUsername(d.id)
                  setPassword(d.pw)
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </form>
    </div>
  )
}
