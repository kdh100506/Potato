import { useState, useId } from 'react'
import type { FormEvent } from 'react'
import { authApi } from '../services/api.ts'
import { signOut, updateUser } from '../services/auth.ts'
import { useAuth } from '../hooks/useAuth.ts'
import { go } from '../utils/navigation.ts'
import RequireLogin from '../components/RequireLogin.tsx'
import InquiryModal from '../components/InquiryModal.tsx'
import { Button, Callout, Card, Checkbox, IconBox, ListRow, Modal, Switch, TextField, ModalActions } from '../components/ui/index.ts'
import { isDarkNow, setThemeMode } from '../services/theme.ts'

/** 마이: 내 계정 · 권한 · 바로가기 · 비밀번호 · 로그아웃 */
export default function MyPage() {
  return (
    <RequireLogin message="로그인하면 내 예약과 계정 정보를 볼 수 있어요.">
      <MyPageInner />
    </RequireLogin>
  )
}

function MyPageInner() {
  const { user } = useAuth()
  const [panel, setPanel] = useState<'name' | 'password' | 'delete' | null>(null)
  const [asking, setAsking] = useState(false)
  if (!user) return null

  const settings = (
    <>
      <ThemeCard />
      <Card flush title="계정 설정">
        <ListRow left={<IconBox icon="badge" grey />} title="이름 바꾸기" onClick={() => setPanel('name')} />
        <ListRow left={<IconBox icon="lock" grey />} title="비밀번호 바꾸기" onClick={() => setPanel('password')} />
        <ListRow
          left={<IconBox icon="logout" grey />}
          title="로그아웃"
          onClick={async () => {
            await signOut()
            go('/')
          }}
        />
        {user.role !== 'master' && (
          <ListRow left={<IconBox icon="person_remove" danger />} title={<span className="danger-text">회원 탈퇴</span>} onClick={() => setPanel('delete')} />
        )}
      </Card>

      {panel === 'name' && (
        <Modal title="이름 바꾸기" onClose={() => setPanel(null)}>
          <ChangeName current={user.name} onDone={() => setPanel(null)} />
        </Modal>
      )}
      {panel === 'password' && (
        <Modal title="비밀번호 바꾸기" onClose={() => setPanel(null)}>
          <ChangePassword onDone={() => setPanel(null)} />
        </Modal>
      )}
      {panel === 'delete' && (
        <Modal title="회원 탈퇴" onClose={() => setPanel(null)}>
          <DeleteAccount onCancel={() => setPanel(null)} />
        </Modal>
      )}
    </>
  )

  return (
    <>
      <section className="profile-card">
        <div className="profile-main">
          <div className="profile-avatar" aria-hidden="true">
            {[...user.name][0]}
          </div>
          <div className="profile-text">
            <h1>{user.name}님</h1>
            <span>
              @{user.username}
              {user.role === 'master' ? ' · 서비스 관리자' : user.placeId ? ` · ${user.placeName} ${user.placeRole === 'staff' ? '직원' : '관리자'}` : ''}
            </span>
          </div>
        </div>

      </section>

      <Card flush title="바로가기">
        <ListRow href="#/tickets" left={<IconBox icon="confirmation_number" />} title="내 예약" />
        <ListRow href="#/inquiries" left={<IconBox icon="forum" />} title="문의·신고 내역" />
        <ListRow left={<IconBox icon="support_agent" />} title="포테이토에 문의하기" onClick={() => setAsking(true)} />
        {user.placeId && (
          <ListRow
            href="#/place"
            left={<IconBox icon="apartment" />}
            title="관광지 관리"
            description={`${user.placeName} · ${user.placeRole === 'staff' ? '직원' : '관리자'}${user.placeActive ? '' : ' · 제휴 중지'}`}
          />
        )}
        {user.role === 'master' && (
          <ListRow href="#/master" left={<IconBox icon="admin_panel_settings" />} title="서비스 관리자" description="제휴 요청 처리 · 관광지 관리" />
        )}
        {!user.placeId && user.role !== 'master' && (
          <ListRow href="#/place" left={<IconBox icon="handshake" />} title="관광지 제휴 요청" description="관광지를 운영한다면 포토존을 등록할 수 있어요." />
        )}
      </Card>
      {settings}
      {asking && <InquiryModal target="service" onClose={() => setAsking(false)} />}
    </>
  )
}

function ChangeName({ current, onDone }: { current: string; onDone: () => void }) {
  const formId = useId()
  const [name, setName] = useState(current)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { user } = await authApi.updateName(name)
      updateUser(user)
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id={formId} className="form" onSubmit={submit}>
        <TextField label="이름(닉네임)" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} required />
        {error && <Callout tone="error">{error}</Callout>}
        <ModalActions>
          <Button variant="grey" onClick={onDone}>
            취소
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            저장
          </Button>
        </ModalActions>
    </form>
  )
}

function ChangePassword({ onDone }: { onDone: () => void }) {
  const formId = useId()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await authApi.changePassword(current, next)
      setMessage({ tone: 'success', text: '비밀번호를 바꿨어요. 다른 기기에서는 다시 로그인해야 해요.' })
      setTimeout(onDone, 1500)
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id={formId} className="form" onSubmit={submit}>
        <TextField label="현재 비밀번호" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <TextField
          label="새 비밀번호"
          help="영문과 숫자를 섞어 8자 이상"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          required
        />
        {message && <Callout tone={message.tone}>{message.text}</Callout>}
        <ModalActions>
          <Button variant="grey" onClick={onDone}>
            취소
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            바꾸기
          </Button>
        </ModalActions>
    </form>
  )
}

/** 회원 탈퇴: 비밀번호를 한 번 더 확인 */
function DeleteAccount({ onCancel }: { onCancel: () => void }) {
  const formId = useId()
  const [password, setPassword] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!agree) return setError('안내 내용을 확인하고 체크해 주세요.')
    setBusy(true)
    setError(null)
    try {
      await authApi.deleteAccount(password)
      await signOut()
      go('/')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id={formId} className="form" onSubmit={submit}>
        <ul className="rules">
          <li>진행 중인 예약은 모두 취소돼요.</li>
          <li>관광지 관리자·직원 권한이 있다면 함께 없어져요.</li>
          <li>남긴 후기는 '탈퇴한 회원'으로 남아요.</li>
          <li>탈퇴하면 되돌릴 수 없어요.</li>
        </ul>
        <TextField label="비밀번호 확인" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Checkbox checked={agree} onChange={setAgree}>
          위 내용을 확인했고, 탈퇴할게요.
        </Checkbox>
        {error && <Callout tone="error">{error}</Callout>}
        <ModalActions>
          <Button variant="grey" onClick={onCancel}>
            취소
          </Button>
          <Button type="submit" form={formId} variant="danger" loading={busy}>
            탈퇴하기
          </Button>
        </ModalActions>
    </form>
  )
}

/** 다크 모드 켜고 끄기 (처음엔 기기 설정을 따라요) */
function ThemeCard() {
  const [dark, setDark] = useState(isDarkNow)
  return (
    <Card flush title="화면">
      <div className="settings-switches">
        <Switch
          checked={dark}
          onChange={(v) => {
            setDark(v)
            setThemeMode(v ? 'dark' : 'light')
          }}
          icon={dark ? 'dark_mode' : 'light_mode'}
          label="다크 모드"
          description={dark ? '어두운 화면으로 보고 있어요.' : '밝은 화면으로 보고 있어요.'}
        />
      </div>
    </Card>
  )
}
