import { useState } from 'react'
import type { FormEvent } from 'react'
import { masterApi } from '../../services/api.ts'
import type { PlaceForm } from '../../types/index.ts'
import { Button, Callout, Card, TextField } from '../../components/ui/index.ts'
import AddressField from '../../components/AddressField.tsx'
import CategoryPicker from '../../components/CategoryPicker.tsx'
import PlaceLocationField from '../../components/map/PlaceLocationField.tsx'

const empty: PlaceForm = { name: '', region: '', category: '', location: null, address: '', contactName: '', contactPhone: '', contactEmail: '', adminUsername: '' }

/** 서비스 관리자: 새 관광지를 직접 등록하고 계정에 관광지 관리자 권한 주기 */
export default function RegisterPlaceTab({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState<PlaceForm>(empty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const set = <K extends keyof PlaceForm>(key: K, value: PlaceForm[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      const { admin } = await masterApi.createPlace(form)
      setDone(
        admin
          ? `${form.name}을(를) 등록하고 ${admin.name}(@${admin.username})에게 관광지 관리자 권한을 줬어요.`
          : `${form.name}을(를) 등록했어요. 관광지 탭에서 관리자 계정을 지정해 주세요.`,
      )
      setForm(empty)
      onCreated()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form narrow" onSubmit={submit}>
      <Callout tone="blue" icon="lightbulb">
        제휴 요청 없이 계약한 관광지를 직접 등록해요. 관광지 담당자가 회원가입한 계정 아이디를 적으면 그 계정에 바로 관리자 권한이 생겨요.
      </Callout>
      {done && (
        <Callout tone="success" icon="check_circle">
          {done}
        </Callout>
      )}
      <Card title="관광지 정보">
        <TextField label="관광지(운영 기관) 이름" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={40} required />
        <AddressField key={done ?? 'new'} value={form.address} onChange={(v) => set('address', v)} onRegion={(r) => set('region', r)} region={form.region} required />
        <CategoryPicker value={form.category} onChange={(v) => set('category', v)} />
        <PlaceLocationField address={form.address} value={form.location} onChange={(p) => set('location', p)} category={form.category} name={form.name} />
      </Card>
      <Card title="담당자 · 관리자 계정">
        <TextField label="담당자 이름" value={form.contactName} onChange={(e) => set('contactName', e.target.value)} maxLength={20} required />
        <TextField label="연락처" type="tel" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} placeholder="010-0000-0000" required />
        <TextField label="이메일" optional type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
        <TextField
          label="관리자 권한을 줄 계정 아이디"
          optional
          help="담당자가 포테이토에 회원가입한 아이디. 비워두면 나중에 관광지 탭에서 줄 수 있어요."
          value={form.adminUsername}
          onChange={(e) => set('adminUsername', e.target.value.toLowerCase().trim())}
          autoCapitalize="none"
        />
      </Card>
      {error && <Callout tone="error">{error}</Callout>}
      <Button type="submit" block loading={busy}>
        관광지 등록하기
      </Button>
    </form>
  )
}
