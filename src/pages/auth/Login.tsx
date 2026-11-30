import { useState } from 'react'
import type { FormEvent } from 'react'
import { authApi } from '../../services/api.ts'
import { signIn } from '../../services/auth.ts'
import { go } from '../../utils/navigation.ts'
import { Button, Callout, TextField } from '../../components/ui/index.ts'

/**
 * 로그인 (#/login?next=…) — 계정은 하나예요.
 *  관광지 관리자·직원, 서비스 관리자도 같은 화면에서 로그인하고, 권한은 로그인한 뒤 화면마다 확인해요.
 */
export default function Login({ next }: { next: string }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { token, user } = await authApi.login(username, password)
      signIn(token, user)
      go(next)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // 시연용 계정: 누르면 채워져요 (내 컴퓨터에서 열 때만 보여요 · 공개 주소에서는 숨김)
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname)
  const demos = [
    { id: 'demo', pw: 'potato1234', label: '사용자 demo' },
    { id: 'admin', pw: 'admin1234', label: '서비스 관리자 admin' },
  ]

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-head">
          <h1>로그인</h1>
          <p>포토존 번호표를 받고, 관광지라면 포토존을 관리해요.</p>
        </div>

        <div className="auth-fields">
          <TextField
            label="아이디"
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
          로그인
        </Button>

        {/* 계정이 없을 때: 한 줄 안내 + 링크 */}
        <div className="auth-links">
          <p>
            계정이 없으신가요? <a href={`#/signup?next=${encodeURIComponent(next)}`}>회원가입</a>
          </p>
        </div>

        {isLocal && (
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
        )}
      </form>
    </div>
  )
}
