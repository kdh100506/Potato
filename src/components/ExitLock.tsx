import { useState } from 'react'
import PinPad from './PinPad.tsx'
import { Icon } from './ui/index.ts'

/**
 * 나가기 잠금: 관광지에서 정한 6자리 비밀번호를 눌러야 전체 화면을 닫을 수 있어요.
 * check 는 서버에 비밀번호를 확인해서 true/false 를 돌려줘요.
 */
export default function ExitLock({ check, onUnlocked, onCancel }: { check: (pin: string) => Promise<boolean>; onUnlocked: () => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shake, setShake] = useState(0)

  async function submit(pin: string) {
    setBusy(true)
    setError(null)
    try {
      if (await check(pin)) onUnlocked()
      else {
        setError('비밀번호가 맞지 않아요.')
        setShake((n) => n + 1)
      }
    } catch (err) {
      setError((err as Error).message)
      setShake((n) => n + 1)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="exit-lock" role="dialog" aria-modal="true" aria-label="나가기 비밀번호">
      <div className="exit-lock-box" key={shake} data-shake={shake > 0}>
        <span className="exit-lock-icon">
          <Icon name="lock" filled />
        </span>
        <h2>관리자 비밀번호</h2>
        <p>{error ?? '화면을 닫으려면 관광지에서 정한 6자리 비밀번호를 눌러 주세요.'}</p>
        <PinPad dark onComplete={submit} disabled={busy} />
        <button type="button" className="exit-lock-cancel" onClick={onCancel}>
          계속 사용하기
        </button>
      </div>
    </div>
  )
}
