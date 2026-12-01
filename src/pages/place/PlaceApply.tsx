import { useState } from 'react'
import ErrorPage from '../../components/ErrorPage.tsx'
import type { FormEvent } from 'react'
import { placeApi } from '../../services/api.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { useLive } from '../../hooks/useLive.ts'
import type { ApplicationForm } from '../../types/index.ts'
import { go } from '../../utils/navigation.ts'
import RequireLogin from '../../components/RequireLogin.tsx'
import AddressField from '../../components/AddressField.tsx'
import CategoryPicker from '../../components/CategoryPicker.tsx'
import PlaceLocationField from '../../components/map/PlaceLocationField.tsx'
import {
  BottomCTA, Button, Callout, Card, Checkbox, Loading, TextArea, TextField, Top,
} from '../../components/ui/index.ts'

/** 관광지 관리자: 제휴 요청 보내기 / 확인 중인 요청 수정 (editId) */
export default function PlaceApply({ editId }: { editId?: string | null }) {
  return (
    <RequireLogin message="제휴 요청은 로그인한 계정으로 보내요. 수락되면 이 계정이 관광지 관리자가 돼요.">
      {editId ? <EditLoader id={editId} /> : <ApplyForm />}
    </RequireLogin>
  )
}

/** 수정할 요청을 불러온 뒤 폼을 채워서 보여줌 */
function EditLoader({ id }: { id: string }) {
  const { data, error, failure, refresh } = useLive(() => placeApi.application(id), [id])
  if (error) return <ErrorPage failure={failure} onRetry={refresh} />
  if (!data) return <Loading variant="form" />
  if (data.status !== 'pending') return <Callout tone="warn">이미 처리된 요청은 수정할 수 없어요.</Callout>
  const { placeName, region, category, location, address, message, contactName, contactPhone, contactEmail } = data
  return <ApplyForm editId={id} initial={{ placeName, region, category, location, address, message, contactName, contactPhone, contactEmail }} />
}

function ApplyForm({ editId, initial }: { editId?: string; initial?: ApplicationForm }) {
  const { user } = useAuth()
  const [form, setForm] = useState<ApplicationForm>(
    () =>
      initial ?? {
        placeName: '',
        region: '',
        category: '',
        location: null,
        address: '',
        message: '',
        contactName: user?.name ?? '',
        contactPhone: '',
        contactEmail: '',
      },
  )
  const [agree, setAgree] = useState(!!editId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof ApplicationForm>(key: K, value: ApplicationForm[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!agree) return setError('개인정보 수집에 동의해 주세요.')
    setBusy(true)
    try {
      const app = editId ? await placeApi.updateApplication(editId, form) : await placeApi.apply(form)
      go(`/place/application/${app.id}`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (user?.placeId) {
    return (
      <Callout tone="success" icon="check_circle">
        이 계정은 이미 {user.placeName} 관리자예요. <a href="#/place">관광지 관리로 가기</a>
      </Callout>
    )
  }

  return (
    <form className="form narrow" onSubmit={submit}>
      <Top
        back={editId ? { href: `#/place/application/${editId}`, label: '요청 결과' } : { href: '#/place', label: '관광지 관리' }}
        title={editId ? '제휴 요청 수정' : '제휴 요청'}
        subtitle={`관광지 정보를 보내주시면 포테이토 서비스 관리자가 확인해요. 수락되면 이 계정(@${user?.username})에 관광지 관리자 권한이 생겨요.`}
      />

      <Card title="관광지 정보">
        <TextField label="관광지(운영 기관) 이름" value={form.placeName} onChange={(e) => set('placeName', e.target.value)} maxLength={40} placeholder="예) 순천만국가정원" required />
        <AddressField value={form.address} onChange={(v) => set('address', v)} onRegion={(r) => set('region', r)} region={form.region} required />
        <CategoryPicker value={form.category} onChange={(v) => set('category', v)} />
        <PlaceLocationField address={form.address} value={form.location} onChange={(p) => set('location', p)} category={form.category} name={form.placeName} />
        <TextArea
          label="소개"
          optional
          value={form.message}
          onChange={(e) => set('message', e.target.value)}
          maxLength={300}
          placeholder="관광지 소개, 등록하고 싶은 포토존, 하루 방문객 수 등을 적어주세요."
        />
      </Card>

      <Card title="담당자">
        <TextField label="이름" value={form.contactName} onChange={(e) => set('contactName', e.target.value)} maxLength={20} required />
        <TextField label="연락처" type="tel" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} placeholder="010-0000-0000" required />
        <TextField label="이메일" optional type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
        <Checkbox checked={agree} onChange={setAgree}>
          담당자 연락처를 제휴 심사와 안내에만 쓰는 데 동의해요.
        </Checkbox>
      </Card>

      {error && <Callout tone="error">{error}</Callout>}
      <BottomCTA>
        <Button type="submit" block loading={busy}>
          {editId ? '수정 내용 저장' : '제휴 요청 보내기'}
        </Button>
      </BottomCTA>
    </form>
  )
}
