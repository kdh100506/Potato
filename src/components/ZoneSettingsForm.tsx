import { useState, useId } from 'react'
import type { FormEvent } from 'react'
import { Button, SelectField, TextField, ModalActions } from './ui/index.ts'
import type { Zone, ZoneSettings } from '../types/index.ts'
import { fmtMin, GRACE_OPTIONS, SHOOT_OPTIONS } from '../utils/format.ts'

/** 선택지에 현재 값이 없으면 끼워 넣기 */
const withValue = (options: number[], v: number) => (options.includes(v) ? options : [...options, v].sort((a, b) => a - b))

type Props = { zone: Zone; onSave: (settings: Partial<ZoneSettings>) => Promise<unknown>; onCancel?: () => void }

/** 포토존 운영 규칙(촬영 시간 · 도착 대기 시간 · 소개) 수정 */
export default function ZoneSettingsForm({ zone, onSave, onCancel }: Props) {
  const formId = useId()
  const [maxShootSec, setMaxShootSec] = useState(zone.maxShootSec)
  const [callGraceSec, setCallGraceSec] = useState(zone.callGraceSec)
  const [description, setDescription] = useState(zone.description)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    await onSave({ maxShootSec, callGraceSec, description }).finally(() => setBusy(false))
  }

  return (
    <form id={formId} className="form" onSubmit={submit}>
      <SelectField
        label="팀당 최대 촬영 시간"
        value={maxShootSec}
        options={withValue(SHOOT_OPTIONS, maxShootSec).map((s) => ({ value: s, label: fmtMin(s) }))}
        onChange={setMaxShootSec}
      />
      <SelectField
        label="호출 후 도착 대기 시간"
        value={callGraceSec}
        options={withValue(GRACE_OPTIONS, callGraceSec).map((s) => ({ value: s, label: fmtMin(s) }))}
        onChange={setCallGraceSec}
      />
      <TextField label="한 줄 소개" optional value={description} maxLength={100} onChange={(e) => setDescription(e.target.value)} />
      <ModalActions>
        {onCancel && (
          <Button variant="grey" onClick={onCancel}>
            취소
          </Button>
        )}
        <Button type="submit" form={formId} loading={busy}>
          설정 저장
        </Button>
      </ModalActions>
    </form>
  )
}
