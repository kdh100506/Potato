import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { masterApi } from '../../services/api.ts'
import type { PlaceForm } from '../../types/index.ts'
import { Button, Callout, Modal, ModalActions, TextField } from '../../components/ui/index.ts'
import AddressField from '../../components/AddressField.tsx'
import CategoryPicker from '../../components/CategoryPicker.tsx'
import PlaceLocationField from '../../components/map/PlaceLocationField.tsx'

const empty: PlaceForm = { name: '', region: '', category: '', location: null, address: '', contactName: '', contactPhone: '', contactEmail: '', adminUsername: '' }

/** 서비스 관리자: 제휴 요청 없이 관광지를 직접 추가하고, 계정에 관광지 관리자 권한 주기 */
export default function AddPlaceModal({ onClose, onCreated }: { onClose: () => void; onCreated: (placeId: string, message: string) => void }) {
  const formId = useId()
  const [form, setForm] = useState<PlaceForm>(empty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof PlaceForm>(key: K, value: PlaceForm[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { placeId, admin } = await masterApi.createPlace(form)
      onCreated(
        placeId,
        admin
          ? `${form.name}을(를) 추가하고 ${admin.name}(@${admin.username})에게 관광지 관리자 권한을 줬어요.`
          : `${form.name}을(를) 추가했어요. 관리자 계정을 지정해 주세요.`,
      )
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="관광지 추가" onClose={onClose} size="lg">
      <form id={formId} className="form" onSubmit={submit}>
        <TextField label="관광지(운영 기관) 이름" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={40} required autoFocus />
        <AddressField value={form.address} onChange={(v) => set('address', v)} onRegion={(r) => set('region', r)} region={form.region} required />
        <CategoryPicker value={form.category} onChange={(v) => set('category', v)} />
        <PlaceLocationField address={form.address} value={form.location} onChange={(p) => set('location', p)} category={form.category} name={form.name} />
        <TextField label="담당자 이름" value={form.contactName} onChange={(e) => set('contactName', e.target.value)} maxLength={20} required />
        <TextField label="연락처" type="tel" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} placeholder="010-0000-0000" required />
        <TextField label="이메일" optional type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
        <TextField
          label="관리자 권한을 줄 계정 아이디"
          optional
          value={form.adminUsername}
          onChange={(e) => set('adminUsername', e.target.value.toLowerCase().trim())}
          autoCapitalize="none"
        />
        {error && <Callout tone="error">{error}</Callout>}
      </form>
      <ModalActions>
        <Button variant="grey" onClick={onClose}>
          취소
        </Button>
        <Button type="submit" form={formId} loading={busy}>
          추가하기
        </Button>
      </ModalActions>
    </Modal>
  )
}
