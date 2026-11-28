import { useState } from 'react'
import type { FormEvent } from 'react'
import { placeApi } from '../../services/api.ts'
import { handleAuthError } from '../../services/placeAuth.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { useLive } from '../../hooks/useLive.ts'
import type { ZoneForm } from '../../types/index.ts'
import { categoryOf } from '../../utils/categories.ts'
import { fmtMin, GRACE_OPTIONS, SHOOT_OPTIONS } from '../../utils/format.ts'
import { go } from '../../utils/navigation.ts'
import { Button, Callout, Card, Icon, Loading, SelectField, Split, TextField, Top } from '../../components/ui/index.ts'
import PhotoPicker from '../../components/PhotoPicker.tsx'
import ZoneThumb from '../../components/ZoneThumb.tsx'
import { TagEditor, ZoneTagList } from '../../components/ZoneTags.tsx'
import LocationPicker from '../../components/map/LocationPicker.tsx'

const empty: ZoneForm = { name: '', address: '', description: '', icon: 'photo_camera', tags: [], maxShootSec: 120, callGraceSec: 300, location: null }

/** 관광지 관리자: 포토존 등록 (왼쪽 입력 · 오른쪽 사용자에게 보일 모습 미리보기) */
export default function ZoneRegister() {
  const { user } = useAuth()
  const { data: home } = useLive(() => placeApi.me().catch(handleAuthError), [user?.placeId])
  const [form, setForm] = useState<ZoneForm>(empty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const set = <K extends keyof ZoneForm>(key: K, value: ZoneForm[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const zone = await placeApi.createZone(form).catch(handleAuthError)
      // 사진은 포토존을 만든 뒤에 올림 (실패해도 포토존은 만들어졌으니 설정에서 다시 올리면 돼요)
      if (photo) await placeApi.uploadPhoto(zone.id, photo.blob).catch(() => {})
      go(`/place/zone/${zone.id}`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const placeName = home?.place.name ?? user?.placeName ?? ''
  const icon = categoryOf(home?.place.category).icon
  const address = form.address.trim() || home?.place.address || ''

  // 오른쪽: 미리보기 + 등록 버튼
  const aside = (
    <>
      <Card title="미리보기">
        <p className="hint">사용자 앱의 포토존 화면에 이렇게 보여요.</p>
        <div className="zone-preview">
          <ZoneThumb photo={photo?.url ?? null} icon={icon} seed={form.name || 'new'} alt="대표 사진 미리보기" />
          <div className="zone-hero-text">
            <span className="zone-hero-place">{placeName}</span>
            <h3 className={form.name ? '' : 'placeholder'}>{form.name || '포토존 이름'}</h3>
            {address && (
              <span className="zone-hero-address">
                <Icon name="location_on" size={16} />
                {address}
              </span>
            )}
            {form.description && <p className="zone-hero-desc">{form.description}</p>}
            <ZoneTagList zone={form} />
          </div>
        </div>
      </Card>
      {error && <Callout tone="error">{error}</Callout>}
      <Button type="submit" block loading={busy}>
        포토존 등록하기
      </Button>
      <p className="hint center">등록하면 바로 공개되고 예약을 받기 시작해요. 공개와 예약 받기는 나중에 끌 수 있어요.</p>
    </>
  )

  return (
    <form onSubmit={submit}>
      <Top back={{ href: '#/place', label: '우리 포토존' }} title="포토존 등록" subtitle="관광객이 사진을 찍는 자리를 하나씩 등록해요." />
      <Split aside={aside}>
        <Card title="대표 사진">
          <PhotoPicker
            photo={photo?.url ?? null}
            icon={icon}
            seed={form.name || 'new'}
            onPick={(blob) => {
              if (photo) URL.revokeObjectURL(photo.url)
              setPhoto({ blob, url: URL.createObjectURL(blob) })
            }}
            onRemove={() => {
              if (photo) URL.revokeObjectURL(photo.url)
              setPhoto(null)
            }}
          />
        </Card>

        <Card title="기본 정보">
          <TextField label="포토존 이름" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={40} placeholder="예) 갈대밭 데크 전망대" required />
          <TextField
            label="위치"
            optional
            help="비워두면 관광지 주소를 써요."
            value={form.address}
            onChange={(e) => set('address', e.target.value)}
            maxLength={100}
            placeholder="예) 정문에서 300m, 2번 데크"
          />
          <TextField label="한 줄 소개" optional value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={100} placeholder="예) 노을 질 때 가장 예뻐요" />
        </Card>

        <Card title="안내 태그">
          <TagEditor value={form.tags} onChange={(v) => set('tags', v)} />
        </Card>

        <Card title="관광지 안 포토존 위치" right={form.location ? <span className="badge badge-green">핀 꽂음</span> : <span className="badge badge-grey">선택</span>}>
          {home ? (
            <LocationPicker
              value={form.location}
              onChange={(p) => set('location', p)}
              category={home.place.category}
              placeLocation={home.place.location}
              placeName={home.place.name}
              others={home.zones}
            />
          ) : (
            <Loading />
          )}
        </Card>

        <Card title="운영 규칙">
          <div className="field-grid">
            <SelectField
              label="팀당 최대 촬영 시간"
              help="시간이 끝나면 다음 팀을 자동으로 불러요."
              value={form.maxShootSec}
              options={SHOOT_OPTIONS.map((s) => ({ value: s, label: fmtMin(s) }))}
              onChange={(v) => set('maxShootSec', v)}
            />
            <SelectField
              label="호출 후 도착 대기 시간"
              help="이 시간 안에 QR 인증을 안 하면 순서가 넘어가요."
              value={form.callGraceSec}
              options={GRACE_OPTIONS.map((s) => ({ value: s, label: fmtMin(s) }))}
              onChange={(v) => set('callGraceSec', v)}
            />
          </div>
        </Card>
      </Split>
    </form>
  )
}

