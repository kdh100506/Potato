import { useState } from 'react'
import type { FormEvent } from 'react'
import { authApi, masterApi } from '../../services/api.ts'
import { handleAuthError } from '../../services/placeAuth.ts'
import { signIn, signOut } from '../../services/auth.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { useLive } from '../../hooks/useLive.ts'
import type { User } from '../../types/index.ts'
import { Button, Callout, Card, Loading, Narrow, Tabs, TextField, Top } from '../../components/ui/index.ts'
import ApplicationsTab from './ApplicationsTab.tsx'
import PlacesTab from './PlacesTab.tsx'
import RegisterPlaceTab from './RegisterPlaceTab.tsx'

type Tab = 'requests' | 'places' | 'register'

/** 서비스 관리자 (#/master) — 서비스 관리자 계정이 아니면 바로 관리자 로그인 화면 */
export default function MasterPage() {
  const { ready, user } = useAuth()
  if (!ready) return <Loading />
  return user?.role === 'master' ? <MasterDashboard /> : <MasterLogin current={user} />
}

/** 서비스 관리자 전용 로그인 */
function MasterLogin({ current }: { current: User | null }) {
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
      if (user.role !== 'master') {
        // 일반 계정이면 방금 만든 로그인은 바로 끊고, 지금 로그인 상태는 그대로 둠
        await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {})
        setError('서비스 관리자 계정이 아니에요. 관리자 아이디로 로그인해 주세요.')
        return
      }
      signIn(token, user)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Narrow>
      <form className="form" onSubmit={submit}>
        <Top upper={<span className="brand">포테이토</span>} title="서비스 관리자 로그인" subtitle="관광지 제휴 요청을 처리하고, 관광지 관리자 권한을 주는 화면이에요." />
        {current && (
          <Callout icon="info">
            지금 <b>@{current.username}</b> 계정으로 로그인돼 있어요. 서비스 관리자 계정으로 로그인하면 바뀌어요.
          </Callout>
        )}
        <Card>
          <TextField
            label="관리자 아이디"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            required
          />
          <TextField label="비밀번호" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          {error && <Callout tone="error">{error}</Callout>}
          <Button type="submit" block loading={busy}>
            관리자로 로그인
          </Button>
          <p className="hint center">시연용 관리자 계정 · admin / admin1234</p>
        </Card>
      </form>
    </Narrow>
  )
}

function MasterDashboard() {
  const [tab, setTab] = useState<Tab>('requests')
  const apps = useLive(() => masterApi.applications().catch(handleAuthError), [])
  const places = useLive(() => masterApi.places().catch(handleAuthError), [])
  const pending = (apps.data ?? []).filter((a) => a.status === 'pending').length

  const refreshAll = () => {
    apps.refresh()
    places.refresh()
  }

  return (
    <>
      <div className="master-head">
        <Top upper="포테이토 서비스 관리자" title={pending ? `확인할 제휴 요청이\n${pending}건 있어요` : '새 제휴 요청이 없어요'} />
        <Button variant="grey" size="sm" onClick={() => signOut()}>
          로그아웃
        </Button>
      </div>
      <Tabs<Tab>
        items={[
          { key: 'requests', label: '제휴 요청', count: pending },
          { key: 'places', label: '관광지', count: places.data?.length },
          { key: 'register', label: '관광지 등록' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'requests' && <ApplicationsTab applications={apps.data} error={apps.error} onChange={refreshAll} />}
      {tab === 'places' && <PlacesTab places={places.data} error={places.error} onChange={refreshAll} />}
      {tab === 'register' && (
        <RegisterPlaceTab
          onCreated={() => {
            refreshAll()
          }}
        />
      )}
    </>
  )
}
