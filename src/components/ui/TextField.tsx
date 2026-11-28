import { useId, useLayoutEffect, useRef } from 'react'
import Icon from './Icon.tsx'
import { useInvalid } from '../../utils/validation.ts'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

type FieldProps = {
  label?: ReactNode
  /** 라벨 옆에 "(선택)" 표시 */
  optional?: boolean
  /** 아래 안내 문구 */
  help?: ReactNode
  /** 오류 문구 (있으면 빨간 테두리) */
  error?: string | null
}

function Field({ id, label, optional, help, error, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={`field${error ? ' field-error' : ''}`}>
      {label && (
        <label className="field-label" htmlFor={id}>
          {label}
          {optional && <span className="field-optional"> (선택)</span>}
        </label>
      )}
      {children}
      {(error || help) && <p className="field-help">{error || help}</p>}
    </div>
  )
}

/** 한 줄 입력칸 */
export function TextField({ label, optional, help, error, className, onInvalid, onInput, ...input }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const v = useInvalid()
  return (
    <Field id={id} label={label} optional={optional} help={help} error={error || v.message}>
      <input
        id={id}
        className={`field-control ${className ?? ''}`}
        {...input}
        onInvalid={(e) => {
          onInvalid?.(e)
          v.onInvalid(e)
        }}
        onInput={(e) => {
          onInput?.(e)
          v.clear()
        }}
      />
    </Field>
  )
}

/** 여러 줄 입력칸 — 크기 조절 손잡이 없이, 내용 길이에 맞춰 높이가 자동으로 늘어나요 */
export function TextArea({ label, optional, help, error, className, onInvalid, onInput, ...input }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  const v = useInvalid()
  const ref = useRef<HTMLTextAreaElement>(null)

  // 값이 바뀔 때마다 내용 높이에 맞추기
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [input.value])

  return (
    <Field id={id} label={label} optional={optional} help={help} error={error || v.message}>
      <textarea
        ref={ref}
        id={id}
        rows={input.rows ?? 2}
        className={`field-control autosize ${className ?? ''}`}
        {...input}
        onInvalid={(e) => {
          onInvalid?.(e)
          v.onInvalid(e)
        }}
        onInput={(e) => {
          onInput?.(e)
          v.clear()
        }}
      />
    </Field>
  )
}

/** 체크박스 + 문구 (브라우저 기본 모양 대신 직접 그린 상자) */
export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className={`checkbox${checked ? ' checked' : ''}`}>
      <input type="checkbox" className="checkbox-input" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="checkbox-box" aria-hidden="true">
        <Icon name="check" size={18} />
      </span>
      <span>{children}</span>
    </label>
  )
}
