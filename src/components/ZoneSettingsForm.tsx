import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Zone, ZoneSettings } from '../types/index.ts'

type Props = { zone: Zone; onSave: (settings: Partial<ZoneSettings>) => void }

/** 포토존 운영 규칙(촬영 시간 · 도착 대기 시간 · 소개) 수정 폼 */
export default function ZoneSettingsForm({ zone, onSave }: Props) {
  const [maxShootSec, setMaxShootSec] = useState(zone.maxShootSec)
  const [callGraceSec, setCallGraceSec] = useState(zone.callGraceSec)
  const [description, setDescription] = useState(zone.description)

  function submit(e: FormEvent) {
    e.preventDefault()
    onSave({ maxShootSec, callGraceSec, description })
  }

  return (
    <form className="settings" onSubmit={submit}>
      <label>
        팀당 최대 촬영 시간 (초)
        <input type="number" min={30} max={600} step={10} value={maxShootSec} onChange={(e) => setMaxShootSec(Number(e.target.value))} />
      </label>
      <label>
        호출 후 도착 대기 시간 (초)
        <input type="number" min={60} max={1800} step={30} value={callGraceSec} onChange={(e) => setCallGraceSec(Number(e.target.value))} />
      </label>
      <label>
        한 줄 소개
        <input value={description} maxLength={100} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <button className="btn primary">설정 저장</button>
    </form>
  )
}
