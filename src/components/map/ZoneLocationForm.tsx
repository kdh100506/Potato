import { useState } from 'react'
import type { LatLng, Zone } from '../../types/index.ts'
import { Button } from '../ui/index.ts'
import LocationPicker from './LocationPicker.tsx'

/** 포토존 설정: 관광지 안에서 포토존 자리를 바꾸고 저장 */
export default function ZoneLocationForm({ zone, onSave, onCancel }: { zone: Zone; onSave: (p: LatLng | null) => Promise<unknown>; onCancel?: () => void }) {
  const [value, setValue] = useState<LatLng | null>(zone.location)
  const [busy, setBusy] = useState(false)
  const changed = value?.lat !== zone.location?.lat || value?.lng !== zone.location?.lng

  return (
    <div className="settings-modal-body">
      <LocationPicker value={value} onChange={setValue} category={zone.category} placeLocation={zone.placeLocation} placeName={zone.placeName} />
      <div className="btn-row modal-actions">
      {onCancel && (
        <Button variant="grey" onClick={onCancel}>
          취소
        </Button>
      )}
      <Button
        disabled={!changed}
        loading={busy}
        onClick={async () => {
          setBusy(true)
          await onSave(value).finally(() => setBusy(false))
        }}
      >
        {value === null && zone.location ? '핀 지우고 저장' : '위치 저장'}
      </Button>
      </div>
    </div>
  )
}
