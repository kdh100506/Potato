import { useState } from 'react'
import { placeApi } from '../services/api.ts'
import PinPad from './PinPad.tsx'
import { Button, Callout } from './ui/index.ts'

/** 관광지 관리자: 나가기 비밀번호(숫자 6자리) 정하기 — 두 번 눌러서 확인 */
export default function ExitPinForm({ hasPin, onDone }: { hasPin: boolean; onDone: () => void }) {
  const [first, setFirst] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function complete(pin: string) {
    if (!first) {
      setFirst(pin)
      setError(null)
      return
    }
    if (pin !== first) {
      setFirst(null)
      setError('두 번 누른 비밀번호가 달라요. 처음부터 다시 눌러 주세요.')
      return
    }
    setBusy(true)
    try {
      await placeApi.setExitPin(pin)
      onDone()
    } catch (err) {
      setError((err as Error).message)
      setFirst(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="exit-pin-form">
      <p className="muted">
        QR 스캐너 전체 화면과 셀프 인증 태블릿을 닫을 때 이 비밀번호가 필요해요. 고객이 기기를 마음대로 끄거나 관리 화면으로 나가지 못해요.
      </p>
      <b className="exit-pin-step">{first ? '한 번 더 눌러 주세요' : hasPin ? '새 비밀번호 6자리' : '비밀번호 6자리'}</b>
      <PinPad key={first ?? 'first'} onComplete={complete} disabled={busy} />
      {error && <Callout tone="error">{error}</Callout>}
      {hasPin && (
        <Button
          variant="grey"
          size="md"
          block
          onClick={async () => {
            await placeApi.clearExitPin()
            onDone()
          }}
        >
          비밀번호 없애기 (누구나 닫을 수 있게)
        </Button>
      )}
    </div>
  )
}
