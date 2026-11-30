import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { Zone } from '../types/index.ts'
import { fmtMin } from '../utils/format.ts'
import { Button, Icon } from './ui/index.ts'
import { MAX_TAGS, TAG_PRESETS, tagIcon as iconOf } from '../utils/zoneOptions.ts'


/** 포토존 안내 태그 보여주기: 운영 규칙(촬영 시간·도착 시간) + 관광지가 정한 태그 */
export function ZoneTagList({ zone }: { zone: Pick<Zone, 'maxShootSec' | 'callGraceSec' | 'tags'> }) {
  return (
    <div className="zone-hero-tags">
      <span>
        <Icon name="timer" size={16} />팀당 촬영 {fmtMin(zone.maxShootSec)}
      </span>
      <span>
        <Icon name="qr_code_2" size={16} />도착 인증 {fmtMin(zone.callGraceSec)} 안에
      </span>
      {zone.tags.map((t) => (
        <span key={t} className="custom">
          <Icon name={iconOf(t)} size={16} />
          {t}
        </span>
      ))}
    </div>
  )
}

/** 안내 태그 고르기: 자주 쓰는 태그를 누르거나 직접 입력 (최대 6개) */
export function TagEditor({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const [input, setInput] = useState('')
  const full = value.length >= MAX_TAGS

  const toggle = (label: string) =>
    onChange(value.includes(label) ? value.filter((t) => t !== label) : full ? value : [...value, label])

  function addCustom() {
    const t = input.trim().slice(0, 12)
    if (!t || value.includes(t) || full) return
    onChange([...value, t])
    setInput('')
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault() // 폼 제출 막기
      addCustom()
    }
  }

  const custom = value.filter((t) => !TAG_PRESETS.some((p) => p.label === t))

  return (
    <div className="field">
      <span className="field-label">
        안내 태그 <span className="field-optional">(선택) {value.length}/{MAX_TAGS}</span>
      </span>
      <div className="tag-picker">
        {TAG_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className={value.includes(p.label) ? 'on' : ''}
            disabled={full && !value.includes(p.label)}
            onClick={() => toggle(p.label)}
          >
            <Icon name={value.includes(p.label) ? 'check' : p.icon} size={16} />
            {p.label}
          </button>
        ))}
        {custom.map((t) => (
          <button key={t} type="button" className="on" onClick={() => toggle(t)} aria-label={`${t} 태그 빼기`}>
            <Icon name="close" size={16} />
            {t}
          </button>
        ))}
      </div>
      <div className="inline-form">
        <div className="field">
          <input
            className="field-control"
            aria-label="직접 입력할 태그"
            placeholder="직접 입력 (예: 벚꽃 명소)"
            value={input}
            maxLength={12}
            disabled={full}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
          />
        </div>
        <Button variant="grey" size="md" disabled={!input.trim() || full} onClick={addCustom}>
          추가
        </Button>
      </div>
      <p className="field-help">포토존 소개에 촬영 시간·도착 인증 안내와 함께 보여요.</p>
    </div>
  )
}
