import { useEffect, useRef, useState } from 'react'
import { kioskApi, kioskToken } from '../../services/api.ts'
import type { KioskResult } from '../../services/api.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useNow } from '../../hooks/useNow.ts'
import { useQrCamera } from '../../hooks/useQrCamera.ts'
import { categoryOf } from '../../utils/categories.ts'
import { fmtClock } from '../../utils/format.ts'
import DialogHost from '../../components/DialogHost.tsx'
import QrCode from '../../components/QrCode.tsx'
import PinPad from '../../components/PinPad.tsx'
import ExitLock from '../../components/ExitLock.tsx'
import { Button, Icon } from '../../components/ui/index.ts'

/**
 * 셀프 인증 태블릿 (#/kiosk)
 *  포토존 앞에 세워 두면, 차례가 된 사용자가 직접 QR을 비추거나 6자리 코드를 눌러 촬영을 시작해요.
 *  관리자 계정으로 로그인해 두지 않고, 연결할 때 받은 토큰으로만 동작해요.
 */
export default function KioskPage() {
  const [connected, setConnected] = useState(() => !!kioskToken.get())
  if (!connected) return <NotConnected />
  return (
    <>
      <Kiosk onDisconnected={() => setConnected(false)} />
      <DialogHost />
    </>
  )
}

function NotConnected() {
  return (
    <div className="kiosk kiosk-empty">
      <div className="kiosk-empty-box">
        <span className="kiosk-empty-icon">
          <Icon name="tablet_mac" />
        </span>
        <h1>셀프 인증 태블릿을 연결해 주세요</h1>
        <ol>
          <li>이 태블릿에서 관광지 관리자·직원 계정으로 로그인해요.</li>
          <li>관광지 관리 › 포토존 › 설정 › <b>셀프 인증 태블릿</b>에서 "이 기기를 태블릿으로 쓰기"를 눌러요.</li>
          <li>연결되면 자동으로 로그아웃되고 이 화면이 사용자용으로 바뀌어요.</li>
        </ol>
        <Button href="#/login?next=%2Fplace">로그인</Button>
      </div>
    </div>
  )
}

const RESULT_MS = 4500

function Kiosk({ onDisconnected }: { onDisconnected: () => void }) {
  const { data, error, refresh } = useLive(kioskApi.state, [])
  const now = useNow()
  const [result, setResult] = useState<KioskResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [cameraOn, setCameraOn] = useState(true)
  const videoRef = useRef<HTMLVideoElement>(null)

  // 연결이 끊겼으면 (관리 화면에서 해제 등) 안내 화면으로
  useEffect(() => {
    if (error && /연결이 끊긴/.test(error)) {
      kioskToken.set(null)
      onDisconnected()
    }
  }, [error, onDisconnected])

  // 전체 화면: 브라우저는 사용자가 한 번 눌러야 켤 수 있어서 "눌러서 시작" 화면을 보여줘요.
  // 손님이 Esc 등으로 전체 화면을 끄면 다시 이 화면이 떠요. (나가려면 자물쇠 → 관광지 비밀번호)
  const canFullscreen = typeof document.documentElement.requestFullscreen === 'function'
  const [isFull, setIsFull] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const on = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const enterFull = () => document.documentElement.requestFullscreen?.().catch(() => {})

  // 연결돼 있는 동안 다른 화면으로 못 가게 (뒤로 가기 · 주소 바꾸기 → 다시 태블릿 화면) + 창 닫기 전 확인
  useEffect(() => {
    const stay = () => {
      if (location.hash !== '#/kiosk') location.replace('#/kiosk')
    }
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('hashchange', stay)
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('hashchange', stay)
      window.removeEventListener('beforeunload', warn)
    }
  }, [])

  // 화면이 꺼지지 않게 (지원하는 브라우저만)
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => {
      lock?.release().catch(() => {})
    }
  }, [])

  // 결과는 잠깐 크게 보여주고 처음 화면으로
  useEffect(() => {
    if (!result) return
    const t = setTimeout(() => setResult(null), RESULT_MS)
    return () => clearTimeout(t)
  }, [result])

  async function submit(input: { qr?: string; code?: string }) {
    if (busy) return
    setBusy(true)
    try {
      setResult(await kioskApi.checkin(input))
      refresh() // 왼쪽 상태도 바로 바꿔요
    } catch (err) {
      setResult({ result: 'invalid', message: (err as Error).message, number: null })
    } finally {
      setBusy(false)
    }
  }

  const { error: cameraError } = useQrCamera(videoRef, cameraOn && !result && !busy, (text) => submit({ qr: text }), {
    facingMode: 'user',
    resumeKey: result,
  })

  // 관리자용 숨은 동작: 오른쪽 위 자물쇠를 2초 누르면 → 나가기 비밀번호 → 연결 해제
  const [locking, setLocking] = useState(false)
  const holdRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const startHold = () => {
    holdRef.current = setTimeout(() => setLocking(true), 2000)
  }
  const endHold = () => holdRef.current && clearTimeout(holdRef.current)

  if (!data) {
    return (
      <div className="kiosk kiosk-empty">
        <p className="kiosk-loading">{error ?? '불러오는 중…'}</p>
      </div>
    )
  }

  const { zone, active, next } = data
  const cat = categoryOf(zone.category)
  const remaining = active?.deadline ? Math.max(0, active.deadline - now) : 0
  const bookUrl = `${location.origin}${location.pathname}#/zone/${zone.id}`

  return (
    <div className="kiosk">
      <header className="kiosk-head">
        {/* 포테이토 로고 + 포토존 이름 */}
        <span className="kiosk-brand">
          <Icon name="photo_camera" filled />
          포테이토
        </span>
        <div className="kiosk-zone">
          <h1>{zone.name}</h1>
          <span>
            <Icon name={cat.icon} size={16} filled />
            {zone.placeName}
          </span>
        </div>
        <span className="kiosk-clock">{new Date(now).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</span>
        <button
          type="button"
          className="kiosk-admin"
          aria-label="관리자: 2초 눌러 연결 끊기 (나가기 비밀번호 필요)"
          onPointerDown={startHold}
          onPointerUp={endHold}
          onPointerLeave={endHold}
        >
          <Icon name="lock" />
        </button>
      </header>

      <main className="kiosk-body">
        {/* 왼쪽: 지금 상태 */}
        <section className={`kiosk-status ${active ? active.status : 'idle'}`}>
          {active?.status === 'shooting' ? (
            <>
              <span className="kiosk-status-label">
                <Icon name="photo_camera" filled /> 촬영 중
              </span>
              <b className="kiosk-number">{active.number}번</b>
              <span className="kiosk-countdown">{fmtClock(remaining)}</span>
              <p>
                마음껏 찍으세요!
                <br />
                다 찍으면 휴대폰 번호표나 아래 버튼에서 촬영을 끝내 주세요.
              </p>
              <button
                type="button"
                className="kiosk-finish"
                onClick={() =>
                  kioskApi
                    .finish()
                    .catch(() => {})
                    .finally(refresh)
                }
              >
                <Icon name="check" />
                촬영 끝내기
              </button>
            </>
          ) : active?.status === 'called' ? (
            <>
              <span className="kiosk-status-label">
                <Icon name="notifications_active" filled /> 지금 차례
              </span>
              <b className="kiosk-number">{active.number}번</b>
              <span className="kiosk-countdown">{fmtClock(remaining)}</span>
              <p>
                {active.number}번 손님, 오른쪽에 QR을 비추거나
                <br />
                6자리 코드를 눌러 주세요.
              </p>
            </>
          ) : (
            <>
              <span className="kiosk-status-label">
                <Icon name="bolt" filled /> 대기 없음
              </span>
              <b className="kiosk-idle-title">
                지금 바로 찍을 수 있어요
              </b>
              <p className="kiosk-idle-sub">휴대폰 카메라로 QR을 찍고 번호표를 받으세요</p>
              <div className="kiosk-book-qr">
                <QrCode value={bookUrl} size={200} />
              </div>
            </>
          )}

          {next.length > 0 && (
            <div className="kiosk-next">
              <span>다음 차례</span>
              <div>
                {next.map((n) => (
                  <b key={n}>{n}</b>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 오른쪽: 셀프 인증 */}
        <section className="kiosk-auth">
          <h2>번호표 인증</h2>
          <p className="kiosk-auth-sub">번호표의 QR을 카메라에 비춰 주세요.</p>

          <div className="kiosk-camera">
            {cameraOn && !cameraError ? (
              <>
                <video ref={videoRef} playsInline muted />
                <div className="kiosk-camera-frame" />
              </>
            ) : (
              <button type="button" className="kiosk-camera-off" onClick={() => setCameraOn(true)}>
                <Icon name="qr_code_scanner" />
                {cameraError ? '카메라를 쓸 수 없어요 · 코드를 눌러 주세요' : '눌러서 카메라 켜기'}
              </button>
            )}
          </div>

          <p className="kiosk-or">또는 6자리 코드를 눌러 주세요</p>

          <PinPad onComplete={(code) => submit({ code })} disabled={busy || !!result} keyboard={!locking} keypad="always" />
        </section>
      </main>

      {/* 전체 화면이 아니면: 눌러서 전체 화면으로 (자물쇠는 위에 그대로 있어서 관리자는 나갈 수 있어요) */}
      {canFullscreen && !isFull && !locking && (
        <button type="button" className="kiosk-start" onClick={enterFull}>
          <Icon name="fullscreen" />
          <b>화면을 눌러 시작해 주세요</b>
          <span>전체 화면으로 바뀌어요. 끄려면 오른쪽 위 자물쇠를 2초 누르고 관광지 비밀번호를 넣어 주세요.</span>
        </button>
      )}

      {/* 인증 결과: 화면 전체에 크게 */}
      {result && <ResultOverlay result={result} onClose={() => setResult(null)} />}

      {locking && (
        <ExitLock
          check={(pin) => kioskApi.unlock(pin).then((r) => r.ok)}
          onCancel={() => setLocking(false)}
          onUnlocked={() => {
            kioskToken.set(null)
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
            onDisconnected()
          }}
        />
      )}
    </div>
  )
}

function ResultOverlay({ result, onClose }: { result: KioskResult; onClose: () => void }) {
  const ok = result.result === 'started'
  const icon = ok ? 'check_circle' : result.result === 'not_yet' ? 'hourglass_top' : result.result === 'already' ? 'photo_camera' : 'error'
  const tone = ok ? 'ok' : result.result === 'not_yet' || result.result === 'already' ? 'wait' : 'bad'
  const title = ok
    ? `${result.number}번 인증 완료!`
    : result.result === 'not_yet'
      ? '아직 차례가 아니에요'
      : result.result === 'already'
        ? '이미 촬영 중이에요'
        : '인증하지 못했어요'
  return (
    <div className={`kiosk-result ${tone}`} role="alert" onClick={onClose}>
      <Icon name={icon} filled />
      <h2>{title}</h2>
      <p>{ok ? '촬영을 시작하세요. 시간이 끝나면 다음 팀을 불러요.' : result.message}</p>
      <span className="kiosk-result-hint">화면을 누르면 닫혀요</span>
    </div>
  )
}
