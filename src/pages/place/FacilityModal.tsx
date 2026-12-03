import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { Facility, LatLng, PlaceHome } from '../../types/index.ts'
import { placeApi } from '../../services/api.ts'
import { FACILITY_GROUP_LABEL, FACILITY_KINDS, facilityColor, facilityKind } from '../../utils/facilities.ts'
import LocationPicker from '../../components/map/LocationPicker.tsx'
import { Button, Callout, Modal, ModalActions, SelectField, TextField } from '../../components/ui/index.ts'

/** 시설 추가 · 고치기: 종류 · 이름 · 설명(선택) · 지도 위치 */
export default function FacilityModal({
  home,
  facility,
  onClose,
  onSaved,
}: {
  home: PlaceHome
  /** 있으면 고치기 */
  facility?: Facility
  onClose: () => void
  onSaved: () => void
}) {
  const [kind, setKind] = useState(facility?.kind ?? '')
  const [name, setName] = useState(facility?.name ?? '')
  const [description, setDescription] = useState(facility?.description ?? '')
  const [location, setLocation] = useState<LatLng | null>(facility?.location ?? null)
  const [busy, setBusy] = useState(false)
  const formId = useId()
  const [error, setError] = useState<string | null>(null)
  const k = kind ? facilityKind(kind) : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!location) return setError('지도에서 시설 위치를 눌러 주세요.')
    setBusy(true)
    setError(null)
    try {
      const form = { kind, name: name.trim() || k!.label, description: description.trim(), location }
      if (facility) await placeApi.updateFacility(facility.id, form)
      else await placeApi.addFacility(form)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={facility ? '시설 정보 수정' : '시설 추가'} onClose={onClose} size="lg">
      <form id={formId} className="form" onSubmit={submit}>
        <SelectField
          label="종류"
          value={kind}
          placeholder="시설 종류를 골라 주세요"
          options={FACILITY_KINDS.map((f) => ({ value: f.key, label: f.label, description: FACILITY_GROUP_LABEL[f.group] }))}
          onChange={setKind}
          required
        />
        <TextField
          label="이름"
          optional
          value={name}
          placeholder={k ? `비우면 '${k.label}'(으)로 보여요` : '예: 정문 화장실'}
          maxLength={30}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="설명"
          optional
          value={description}
          placeholder="예: 09:00~18:00 · 장애인 화장실 있음"
          maxLength={80}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="field">
          <span className="field-label">위치</span>
          <LocationPicker
            value={location}
            onChange={setLocation}
            category={home.place.category}
            placeLocation={home.place.location}
            placeName={home.place.name}
            others={home.zones}
            subject="시설"
            pin={{ kind: 'facility', icon: k?.icon ?? 'place', color: kind ? facilityColor(kind) : undefined }}
          />
        </div>
        {error && <Callout tone="error">{error}</Callout>}
        <ModalActions>
          <Button type="button" variant="grey" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            {facility ? '저장' : '추가'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  )
}
