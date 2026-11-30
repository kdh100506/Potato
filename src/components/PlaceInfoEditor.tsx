import { useState, useId } from 'react'
import type { FormEvent } from 'react'
import type { PlaceInfoForm } from '../types/index.ts'
import AddressField from './AddressField.tsx'
import CategoryPicker from './CategoryPicker.tsx'
import PlaceLocationField from './map/PlaceLocationField.tsx'
import { Button, Callout, TextField, ModalActions } from './ui/index.ts'

/** 관광지 정보 수정 폼 (관광지 관리자 · 서비스 관리자 공통) */
export default function PlaceInfoEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: PlaceInfoForm
  onSave: (info: PlaceInfoForm) => Promise<unknown>
  onCancel: () => void
}) {
  const formId = useId()
  const [form, setForm] = useState<PlaceInfoForm>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof PlaceInfoForm>(key: K, value: PlaceInfoForm[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSave(form)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id={formId} className="form" onSubmit={submit}>
      <TextField label="관광지(운영 기관) 이름" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={40} required />
      <AddressField value={form.address} onChange={(v) => set('address', v)} onRegion={(r) => set('region', r)} region={form.region} required />
      <CategoryPicker value={form.category} onChange={(v) => set('category', v)} />
      <PlaceLocationField address={form.address} value={form.location} onChange={(p) => set('location', p)} category={form.category} name={form.name} />
      <TextField label="담당자 이름" value={form.contactName} onChange={(e) => set('contactName', e.target.value)} maxLength={20} required />
      <TextField label="연락처" type="tel" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} required />
      <TextField label="이메일" optional type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
      {error && <Callout tone="error">{error}</Callout>}
      <ModalActions>
        <Button variant="grey" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" form={formId} loading={busy}>
          저장
        </Button>
      </ModalActions>
    </form>
  )
}
