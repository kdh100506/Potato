import { useEffect, useRef, useState } from 'react'
import type { LatLng } from '../../types/index.ts'
import { categoryOf } from '../../utils/categories.ts'
import { Button, Callout, Icon } from '../ui/index.ts'
import { KOREA_CENTER, KOREA_ZOOM, roundLatLng } from './mapCore.ts'
import type { PinSpec } from './mapCore.ts'
import { useMap } from './useMap.ts'

type Props = {
  value: LatLng | null
  onChange: (p: LatLng | null) => void
  /** 관광지 종류 (핀 색) */
  category: string
  /** 관광지 위치 — 지도를 여기서 시작하고 참고용 핀으로 보여줘요 */
  placeLocation: LatLng | null
  placeName: string
  /** 같은 관광지의 다른 포토존 (참고용 흐린 핀) */
  others?: { id: string; name: string; location: LatLng | null }[]
  /** 무엇의 자리를 고르는지 (안내 문구) — 기본 '포토존' */
  subject?: string
  /** 고르는 핀 모양 — 기본 포토존 핀 */
  pin?: { kind: 'zone' | 'facility'; icon: string; color?: string }
}

/** 관광지 안에서 포토존 자리 정하기: 지도를 누르면 핀, 핀은 끌어서 옮기기 */
export default function LocationPicker({ value, onChange, category, placeLocation, placeName, others = [], subject = '포토존', pin = { kind: 'zone', icon: 'photo_camera' } }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const start = value ?? placeLocation
  const { map } = useMap(boxRef, start ?? KOREA_CENTER, start ? 17 : KOREA_ZOOM)
  const onChangeRef = useRef(onChange)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cat = categoryOf(category)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!map) return
    map.onClick((p) => onChangeRef.current(p))
  }, [map])

  // 참고용: 관광지 핀 + 다른 포토존
  const othersKey = others.map((o) => `${o.id}:${o.location?.lat},${o.location?.lng}`).join('|')
  useEffect(() => {
    if (!map) return
    const pins: PinSpec[] = []
    if (placeLocation) pins.push({ id: 'place', kind: 'place', position: placeLocation, icon: cat.icon, color: cat.color, label: placeName, faded: true })
    for (const o of others) if (o.location) pins.push({ id: o.id, kind: 'zone', position: o.location, icon: 'photo_camera', color: cat.color, label: o.name, faded: true })
    map.setPins(pins)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, placeLocation?.lat, placeLocation?.lng, othersKey, category])

  // 이 포토존 핀
  useEffect(() => {
    map?.setEditPin(value ? { kind: pin.kind, icon: pin.icon, color: pin.color ?? cat.color, label: `이 ${subject}` } : null, value, (p) => onChangeRef.current(p))
  }, [map, value, cat.color, pin.kind, pin.icon, pin.color, subject])

  function locateMe() {
    if (!navigator.geolocation) return setError('이 브라우저에서는 현재 위치를 쓸 수 없어요.')
    setLocating(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = roundLatLng({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        map?.setView(p, 18)
        onChangeRef.current(p)
        setLocating(false)
      },
      () => {
        setError('현재 위치를 가져오지 못했어요. 위치 권한을 허용하거나 지도를 직접 눌러 주세요.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="location-picker">
      {!placeLocation && (
        <Callout tone="warn" icon="info">
          관광지 위치가 아직 없어요. 관광지 정보에서 주소를 다시 골라 저장하면 지도가 관광지에서 시작해요.
        </Callout>
      )}
      <div className="map-frame">
        <div ref={boxRef} className="map-box picking" style={{ height: 340 }} role="application" aria-label={`${subject} 위치 지도`} />
        {!value && <div className="map-hint">{placeLocation ? `관광지 안에서 ${subject} 자리를 눌러 주세요` : `${subject} 자리를 눌러 핀을 꽂아 주세요`}</div>}
      </div>
      <div className="location-foot">
        <span className="hint">
          <Icon name={value ? 'drag_pan' : 'touch_app'} size={16} />
          {value ? '핀을 끌어서 정확한 자리로 옮길 수 있어요' : placeLocation ? `${placeName || '관광지'} 핀 주변에서 ${subject === '포토존' ? '사진 찍는 자리' : `${subject} 자리`}를 골라 주세요` : `지도를 확대해서 ${subject} 자리를 눌러 주세요`}
        </span>
        <div className="row">
          <Button variant="grey" size="sm" loading={locating} onClick={locateMe}>
            <Icon name="my_location" size={18} />
            지금 여기
          </Button>
          {value && (
            <Button variant="text" size="sm" onClick={() => onChange(null)}>
              핀 지우기
            </Button>
          )}
        </div>
      </div>
      {error && <Callout tone="error">{error}</Callout>}
    </div>
  )
}
