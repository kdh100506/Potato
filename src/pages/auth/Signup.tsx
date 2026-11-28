import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { authApi } from '../../services/api.ts'
import type { LoginKind } from '../../services/api.ts'
import { formatInvite } from '../../utils/format.ts'
import { signIn } from '../../services/auth.ts'
import { go } from '../../utils/navigation.ts'
import { BottomCTA, Button, Callout, Card, Checkbox, Narrow, Tabs, TextField, Top } from '../../components/ui/index.ts'

const USERNAME_RULE = /^[a-z0-9_]{4,20}$/

function passwordProblem(pw: string) {
  if (!pw) return null
  if (pw.length < 8) return '8자 이상으로 정해 주세요.'
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return '영문과 숫자를 함께 넣어 주세요.'
  return null
}

/**
 * 회원가입
 *  #/signup?next=…        일반 회원
 *  #/signup?kind=place    관광지 직원 (관광지 관리자에게 받은 기관 코드 필요)
 */
export default function Signup({ kind, next }: { kind: LoginKind; next: string }) {
  const staff = kind === 'place'
  const [invite, setInvite] = useState('')
  const [invitePlace, setInvitePlace] = useState<{ code: string; name: string | null } | null>(null)
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [agree, setAgree] = useState(false)
  const [taken, setTaken] = useState<{ username: string; available: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 기관 코드 확인 (8자를 다 넣으면 어느 관광지인지 보여줘요)
  const inviteRaw = invite.toUpperCase().replace(/[^A-Z0-9]/g, '')
  useEffect(() => {
    if (!staff || inviteRaw.length !== 8) return
    let dead = false
    authApi
      .checkInvite(inviteRaw)
      .then((r) => !dead && setInvitePlace({ code: inviteRaw, name: r.placeName }))
      .catch(() => !dead && setInvitePlace({ code: inviteRaw, name: null }))
    return () => {
      dead = true
    }
  }, [staff, inviteRaw])
  const inviteChecked = invitePlace?.code === inviteRaw ? invitePlace : null
  const inviteError = inviteChecked && !inviteChecked.name ? '기관 코드가 맞지 않아요. 관광지 관리자에게 다시 확인해 주세요.' : null

  // 아이디 중복 확인 (입력이 멈추면)
  useEffect(() => {
    if (!USERNAME_RULE.test(username)) return
    const t = setTimeout(() => {
      authApi
        .checkUsername(username)
        .then((r) => setTaken({ username, available: r.available }))
        .catch(() => {})
    }, 350)
    return () => clearTimeout(t)
  }, [username])

  const usernameError =
    username && !USERNAME_RULE.test(username)
      ? '영문 소문자·숫자·_ 4~20자로 정해 주세요.'
      : taken?.username === username && !taken.available
        ? '이미 쓰고 있는 아이디예요.'
        : null
  const usernameHelp = taken?.username === username && taken.available ? '쓸 수 있는 아이디예요.' : '영문 소문자·숫자·_ 4~20자'
  const pwError = passwordProblem(password)
  const confirmError = confirm && confirm !== password ? '비밀번호가 일치하지 않아요.' : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (usernameError || pwError || confirmError) return setError('입력한 내용을 다시 확인해 주세요.')
    if (staff && !inviteChecked?.name) return setError('관광지 관리자에게 받은 기관 코드를 넣어 주세요.')
    if (!agree) return setError('이용약관과 개인정보 수집에 동의해 주세요.')
    setBusy(true)
    try {
      const { token, user } = await authApi.signup(username, password, name, staff ? inviteRaw : undefined)
      signIn(token, user)
      go(staff ? '/place' : next)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Narrow>
      <form className="form" onSubmit={submit}>
        <Top
          back={{ href: staff ? '#/login?kind=place' : `#/login?next=${encodeURIComponent(next)}`, label: '로그인' }}
          title={staff ? '관광지 직원 가입' : '회원가입'}
          subtitle={staff ? '관광지 관리자에게 받은 기관 코드를 넣으면, 가입하자마자 그 관광지 직원이 돼요.' : '포토존 번호표를 받고 후기를 남길 수 있어요.'}
        />
        <Tabs<LoginKind>
          items={[
            { key: 'user', label: '일반 회원' },
            { key: 'place', label: '관광지 직원' },
          ]}
          value={kind}
          onChange={(k) => go(k === 'place' ? '/signup?kind=place' : '/signup')}
        />
        <Card>
          {staff && (
            <TextField
              label="기관 코드"
              value={invite}
              onChange={(e) => setInvite(formatInvite(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)))}
              placeholder="예) ABCD-2345"
              autoCapitalize="characters"
              autoComplete="off"
              error={inviteError}
              help={inviteChecked?.name ? `${inviteChecked.name} 직원으로 가입해요.` : '관광지 관리자가 직원 관리 화면에서 알려줘요.'}
              required
            />
          )}
          <TextField label="이름(닉네임)" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="nickname" required />
          <TextField
            label="아이디"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))}
            maxLength={20}
            autoComplete="username"
            autoCapitalize="none"
            error={usernameError}
            help={usernameHelp}
            required
          />
          <TextField
            label="비밀번호"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            error={pwError}
            help="영문과 숫자를 섞어 8자 이상"
            required
          />
          <TextField
            label="비밀번호 확인"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            error={confirmError}
            required
          />
          <Checkbox checked={agree} onChange={setAgree}>
            이용약관과 개인정보(이름·아이디) 수집에 동의해요.
          </Checkbox>
          {error && <Callout tone="error">{error}</Callout>}
        </Card>
        <BottomCTA>
          <Button type="submit" block loading={busy}>
            가입하기
          </Button>
        </BottomCTA>
      </form>
    </Narrow>
  )
}
