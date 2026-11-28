// 브라우저 기본 경고 말풍선 대신, 입력칸 밑에 빨간 문구로 보여주기
import { useState } from 'react'
import type { FormEvent } from 'react'

type Control = HTMLInputElement | HTMLTextAreaElement

/** 어떤 규칙에 걸렸는지 → 한국어 문구 */
export function invalidMessage(el: Control, missing = '이 칸을 입력해 주세요.') {
  const v = el.validity
  if (v.valueMissing) return missing
  if (v.typeMismatch) return el.type === 'email' ? '이메일 형식이 올바르지 않아요. 예) name@example.com' : '형식이 올바르지 않아요.'
  if (v.tooShort) return `${(el as HTMLInputElement).minLength}자 이상 입력해 주세요.`
  if (v.tooLong) return `${(el as HTMLInputElement).maxLength}자 이하로 입력해 주세요.`
  if (v.rangeUnderflow || v.rangeOverflow) return '입력할 수 있는 범위를 벗어났어요.'
  if (v.patternMismatch) return el.title || '형식이 올바르지 않아요.'
  return el.validationMessage
}

// 한 번 제출할 때 첫 번째로 틀린 칸으로만 이동
let lastFocus = 0
export function focusFirstInvalid(el: HTMLElement) {
  const now = Date.now()
  if (now - lastFocus < 300) return
  lastFocus = now
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

/** 입력칸용: onInvalid 에 걸면 message 가 채워지고, 다시 입력하면 지워져요 */
export function useInvalid(missing?: string) {
  const [message, setMessage] = useState<string | null>(null)
  return {
    message,
    clear: () => setMessage(null),
    onInvalid: (e: FormEvent<Control>, focusTarget?: HTMLElement | null) => {
      e.preventDefault() // 기본 말풍선 안 띄우기
      setMessage(invalidMessage(e.currentTarget, missing))
      focusFirstInvalid(focusTarget ?? e.currentTarget)
    },
  }
}
