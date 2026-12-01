import { useState } from 'react'
import type { FormEvent } from 'react'
import { placeApi } from '../services/api.ts'
import { confirmDialog } from '../services/dialog.ts'
import { useLive } from '../hooks/useLive.ts'
import { useAuth } from '../hooks/useAuth.ts'
import InviteCode from './InviteCode.tsx'
import { Badge, Button, Callout, Icon, Loading } from './ui/index.ts'

/** 관광지 관리자: 직원 초대(기관 코드 · 아이디) · 직원 목록 · 내보내기 */
export default function StaffManager() {
  const { user } = useAuth()
  const { data: members, error, refresh } = useLive(placeApi.members, [])
  const [username, setUsername] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const m = await placeApi.addStaff(username)
      setUsername('')
      setMessage({ tone: 'success', text: `${m.name}(@${m.username}) 님을 직원으로 추가했어요.` })
      refresh()
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string, name: string, uname: string) {
    const ok = await confirmDialog({
      title: `${name} 님을 직원에서 내보낼까요?`,
      message: `@${uname} 계정은 더 이상 이 관광지의 포토존을 관리할 수 없어요. 계정은 그대로 남아요.`,
      confirmText: '내보내기',
      danger: true,
    })
    if (!ok) return
    setMessage(null)
    try {
      await placeApi.removeStaff(id)
      refresh()
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message })
    }
  }

  const staffCount = members?.filter((m) => m.placeRole === 'staff').length ?? 0

  return (
    <div className="staff-manager">
      <section className="staff-section">
        <h3>기관 코드로 초대</h3>
        <InviteCode />
      </section>

      <section className="staff-section">
        <h3>이미 가입한 계정 추가</h3>
        <form className="staff-add" onSubmit={add}>
          <span className="staff-add-at">@</span>
          <input
            className="staff-add-input"
            aria-label="직원으로 추가할 계정 아이디"
            placeholder="계정 아이디"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))}
            autoCapitalize="none"
            required
          />
          <Button type="submit" size="sm" loading={busy} disabled={!username}>
            추가
          </Button>
        </form>
        {message && <Callout tone={message.tone}>{message.text}</Callout>}
      </section>

      <section className="staff-section">
        <h3>
          함께 관리하는 사람 <span className="staff-count">직원 {staffCount}명</span>
        </h3>
        {error && <Callout tone="error">{error}</Callout>}
        {!members && !error && <Loading variant="rows" />}
        {members && (
          <ul className="staff-list">
            {members.map((m) => (
              <li key={m.id}>
                <span className={`staff-avatar ${m.placeRole}`} aria-hidden="true">
                  {[...m.name][0]}
                </span>
                <span className="staff-who">
                  <b>
                    {m.name}
                    {m.id === user?.id && <span className="staff-me">나</span>}
                  </b>
                  <small>@{m.username}</small>
                </span>
                {m.placeRole === 'admin' ? (
                  <Badge tone="blue">관리자</Badge>
                ) : (
                  <button type="button" className="staff-remove" onClick={() => remove(m.id, m.name, m.username)} aria-label={`${m.name} 내보내기`}>
                    <Icon name="person_remove" size={18} />
                    내보내기
                  </button>
                )}
              </li>
            ))}
            {staffCount === 0 && <li className="staff-empty">아직 직원이 없어요. 위의 기관 코드를 직원에게 알려 주세요.</li>}
          </ul>
        )}
      </section>
    </div>
  )
}
