import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Zone, ZoneSettings } from '../types/index.ts'
import { TagEditor } from './ZoneTags.tsx'
import { Button, TextField } from './ui/index.ts'

/** 포토존 기본 정보 수정: 이름 · 위치 · 안내 태그 */
export default function ZoneInfoForm({ zone, onSave }: { zone: Zone; onSave: (s: Partial<ZoneSettings>) => Promise<unknown> }) {
  const [name, setName] = useState(zone.name)
  const [address, setAddress] = useState(zone.address)
  const [tags, setTags] = useState(zone.tags)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    await onSave({ name, address, tags }).finally(() => setBusy(false))
  }

  return (
    <form className="form" onSubmit={submit}>
      <TextField label="포토존 이름" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
      <TextField label="위치" help="비워두면 관광지 주소를 써요." value={address} onChange={(e) => setAddress(e.target.value)} maxLength={100} />
      <TagEditor value={tags} onChange={setTags} />
      <div className="modal-actions">
        <Button type="submit" block loading={busy}>
          기본 정보 저장
        </Button>
      </div>
    </form>
  )
}
