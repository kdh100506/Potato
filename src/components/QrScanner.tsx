import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQrCamera } from '../hooks/useQrCamera.ts'
import ExitLock from './ExitLock.tsx'
import PinPad from './PinPad.tsx'
import { Button, Icon } from './ui/index.ts'

/** 확인 결과 (전체 화면 안에서 잠깐 크게 보여줘요) */
export type ScanOutcome = { tone: 'ok' | 'wait' | 'bad'; title: string; message: string }

type Props = {
  /** QR을 읽었거나 코드를 다 눌렀을 때: 확인(+ 촬영 시작)하고 보여줄 결과를 돌려줘요 */
  onScan: (input: { qr?: string; code?: string }) => Promise<ScanOutcome>
  /** 나가기 비밀번호 확인 (정하지 않았으면 빈 값에도 true) */
  checkExit: (pin: string) => Promise<boolean>
}

const RESULT_MS = 3500

/**
 * 예약자 QR 확인: 시작하면 화면 전체가 카메라 + 6자리 키패드가 돼요.
 * 고객이 직접 써도 되게, 결과는 전체 화면 안에서 보여주고 다시 스캔 상태로 돌아가요.
 * 닫을 때는 관광지에서 정한 나가기 비밀번호가 필요해요.
 */
export default function QrScanner({ onScan, checkExit }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button block size="lg" onClick={() => setOpen(true)}>
        <Icon name="qr_code_scanner" size={22} />
        QR 스캔 · 코드 입력 시작
      </Button>
      {open && createPortal(<ScanScreen onScan={onScan} checkExit={checkExit} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function ScanScreen({ onScan, checkExit, onClose }: Props & { onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null)
  const [locking, setLocking] = useState(false)

  const handle = useCallback(
    async (input: { qr?: string; code?: string }) => {
      setBusy(true)
      try {
        setOutcome(await onScan(input))
      } catch (err) {
        setOutcome({ tone: 'bad', title: '확인하지 못했어요', message: (err as Error).message })
      } finally {
        setBusy(false)
      }
    },
    [onScan],
  )

  const { error } = useQrCamera(videoRef, !busy && !outcome && !locking, (text) => handle({ qr: text }), { resumeKey: outcome })

  // 결과는 잠깐 보여주고 다시 스캔으로
  useEffect(() => {
    if (!outcome) return
    const t = setTimeout(() => setOutcome(null), RESULT_MS)
    return () => clearTimeout(t)
  }, [outcome])

  // 부모가 다시 그려질 때마다 함수가 새로 만들어져도 전체 화면이 다시 켜졌다 꺼지지 않게 ref 로 들고 있어요
  // (예전엔 실시간 갱신 때마다 effect 가 다시 돌아서 전체 화면이 커졌다 작아졌다 했어요)
  const exitRef = useRef({ checkExit, onClose })
  useEffect(() => {
    exitRef.current = { checkExit, onClose }
  })

  // 나가기: 비밀번호를 정하지 않았으면 바로, 정했으면 잠금 화면
  const tryExit = useCallback(async () => {
    const free = await exitRef.current.checkExit('').catch(() => false)
    if (free) exitRef.current.onClose()
    else setLocking(true)
  }, [])

  // 브라우저 전체 화면 · Esc · 뒤 화면 스크롤 막기 (열릴 때 한 번만)
  useEffect(() => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {})
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        tryExit()
      }
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [tryExit])

  return (
    <div className="scan-screen" role="dialog" aria-modal="true" aria-label="예약자 QR 확인">
      <div className="scan-camera">
        {error ? (
          <div className="scan-camera-error">
            <Icon name="no_photography" />
            <p>
              카메라를 켤 수 없어요.
              <br />
              번호표 화면의 6자리 코드를 눌러 주세요.
            </p>
          </div>
        ) : (
          <>
            <video ref={videoRef} playsInline muted />
            <div className="scan-frame">
              <span />
            </div>
          </>
        )}
        <div className="scan-top">
          <div>
            <b>번호표 QR을 비춰 주세요</b>
            <span>네모 안에 맞추면 바로 확인하고 촬영을 시작해요.</span>
          </div>
          <button type="button" className="scan-close" aria-label="닫기 (관리자)" onClick={tryExit}>
            <Icon name="lock" size={20} />
          </button>
        </div>
      </div>

      <div className="scan-pin">
        <b>또는 6자리 코드</b>
        <PinPad dark onComplete={(code) => handle({ code })} disabled={busy || !!outcome} keyboard={!locking} />
      </div>

      {outcome && (
        <div className={`kiosk-result ${outcome.tone}`} role="alert" onClick={() => setOutcome(null)}>
          <Icon name={outcome.tone === 'ok' ? 'check_circle' : outcome.tone === 'wait' ? 'hourglass_top' : 'error'} filled />
          <h2>{outcome.title}</h2>
          <p>{outcome.message}</p>
          <span className="kiosk-result-hint">화면을 누르면 닫혀요</span>
        </div>
      )}

      {locking && <ExitLock check={checkExit} onUnlocked={onClose} onCancel={() => setLocking(false)} />}
    </div>
  )
}
