import { useEffect, useRef, useState } from 'react'
import Icon from './ui/Icon.tsx'

/** 마우스·키보드를 쓰는 기기인지 (데스크탑) */
function useDesktop() {
  const query = '(hover: hover) and (pointer: fine)'
  const [desktop, setDesktop] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia(query)
    const on = () => setDesktop(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return desktop
}

type Props = {
  onComplete: (code: string) => void
  disabled?: boolean
  length?: number
  dark?: boolean
  /** 키보드 숫자 입력을 받을지 (화면에 PIN 입력이 둘 겹칠 때 뒤쪽은 끄기) */
  keyboard?: boolean
  /** 'auto': 데스크탑이면 화면 키패드를 숨기고 키보드로 / 'always': 늘 화면 키패드 (태블릿 키오스크) */
  keypad?: 'auto' | 'always'
}

/**
 * 6자리 숫자 입력
 *  - 휴대폰·태블릿: 화면 키패드
 *  - 데스크탑: 키보드 숫자 키 · Backspace · Esc(모두 지우기) — 화면 키패드는 숨겨요
 */
export default function PinPad({ onComplete, disabled, length = 6, dark, keyboard = true, keypad = 'auto' }: Props) {
  const [pin, setPin] = useState('')
  const desktop = useDesktop()
  const showKeys = keypad === 'always' || !desktop

  const stateRef = useRef({ pin, disabled, length, onComplete })
  useEffect(() => {
    stateRef.current = { pin, disabled, length, onComplete }
  })

  function press(d: string) {
    const { pin: cur, disabled: off, length: len, onComplete: done } = stateRef.current
    if (off) return
    const next = (cur + d).slice(0, len)
    setPin(next)
    if (next.length === len) {
      done(next)
      setPin('')
    }
  }

  // 키보드로 입력
  useEffect(() => {
    if (!keyboard) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (/^\d$/.test(e.key)) {
        e.preventDefault()
        press(e.key)
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        setPin((p) => p.slice(0, -1))
      } else if (e.key === 'Delete') {
        setPin('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keyboard])

  return (
    <div className={`pinpad${dark ? ' dark' : ''}${showKeys ? '' : ' typing'}`}>
      {showKeys ? (
        <div className="pinpad-dots" aria-label={`입력한 코드 ${pin.length}자리`}>
          {Array.from({ length }, (_, i) => (
            <span key={i} className={i < pin.length ? 'filled' : ''} />
          ))}
        </div>
      ) : (
        // 데스크탑: 칸 6개 + 키보드 안내
        <>
          <div className="pinpad-boxes" aria-label={`입력한 코드 ${pin.length}자리`} aria-live="polite">
            {Array.from({ length }, (_, i) => (
              <span key={i} className={i < pin.length ? 'filled' : i === pin.length ? 'current' : ''}>
                {i < pin.length ? '●' : ''}
              </span>
            ))}
          </div>
          <span className="pinpad-hint">
            <Icon name="keyboard" size={18} />
            키보드로 숫자 {length}자리를 입력하세요 · 지우기는 Backspace
          </span>
        </>
      )}

      {showKeys && (
        <div className="pinpad-keys">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} type="button" onClick={() => press(d)} disabled={disabled}>
              {d}
            </button>
          ))}
          <button type="button" className="muted-key" onClick={() => setPin('')} disabled={disabled}>
            전체 삭제
          </button>
          <button type="button" onClick={() => press('0')} disabled={disabled}>
            0
          </button>
          <button type="button" className="muted-key" onClick={() => setPin((p) => p.slice(0, -1))} aria-label="한 자리 지우기" disabled={disabled}>
            <Icon name="backspace" />
          </button>
        </div>
      )}
    </div>
  )
}
