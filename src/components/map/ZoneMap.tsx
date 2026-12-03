import { useEffect, useRef, useState } from 'react'
import type { Facility, LatLng, Zone } from '../../types/index.ts'
import { facilityColor, facilityKind } from '../../utils/facilities.ts'
import { fmtSchedule, opLabel } from '../../utils/operation.ts'
import { categoryOf } from '../../utils/categories.ts'
import { congestionLabel, fmtWait } from '../../utils/format.ts'
import { KOREA_CENTER, KOREA_ZOOM, ZONE_ZOOM } from './mapCore.ts'
import type { PinSpec } from './mapCore.ts'
import { useMap } from './useMap.ts'

type PlaceGroup = { id: string; name: string; category: string; position: LatLng; zones: Zone[] }

const avg = (pts: LatLng[]): LatLng => ({
  lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length,
  lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length,
})

/** 포토존들을 관광지별로 묶기 (관광지 위치가 없으면 포토존 위치 평균) */
function groupByPlace(zones: Zone[]): PlaceGroup[] {
  const map = new Map<string, Zone[]>()
  for (const z of zones) map.set(z.placeId, [...(map.get(z.placeId) ?? []), z])
  const out: PlaceGroup[] = []
  for (const [id, list] of map) {
    const pts = list.map((z) => z.location).filter((p): p is LatLng => p !== null)
    const position = list[0].placeLocation ?? (pts.length ? avg(pts) : null)
    if (position) out.push({ id, name: list[0].placeName, category: list[0].category, position, zones: list })
  }
  return out
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => {
  const e = document.createElement(tag)
  e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

const zoneStatus = (z: Zone) =>
  z.status !== 'open' ? opLabel[z.status] : !z.accepting ? '예약 중지' : z.waitingCount > 0 || z.nowServing ? `${congestionLabel[z.congestion]} · 대기 ${z.waitingCount}팀 · ${fmtWait(z.estWaitSec)}` : '바로 가능'

/** 관광지 말풍선: 이름 · 종류 · 포토존 목록 */
function placePopup(g: PlaceGroup) {
  const cat = categoryOf(g.category)
  const box = el('div', 'map-popup')
  const head = el('div', 'map-popup-head')
  head.append(el('b', '', g.name), el('span', 'map-popup-cat', cat.label))
  head.style.setProperty('--pin', cat.color)
  box.append(head, el('span', 'map-popup-sub', `포토존 ${g.zones.length}곳`))
  const list = el('div', 'map-popup-list')
  for (const z of g.zones.slice(0, 5)) {
    const a = el('a', 'map-popup-zone')
    a.href = `#/zone/${z.id}`
    a.append(el('b', '', z.name), el('span', `map-popup-status c-${z.accepting ? z.congestion : 'off'}`, zoneStatus(z)))
    list.append(a)
  }
  box.append(list)
  return box
}

/** 시설 말풍선: 이름 · 종류 · 설명 */
function facilityPopup(f: Facility) {
  const k = facilityKind(f.kind)
  const box = el('div', 'map-popup')
  box.append(el('b', '', f.name), el('span', 'map-popup-sub', [k.label !== f.name ? k.label : '', f.status !== 'open' ? opLabel[f.status] : f.hours || f.closedDays.length ? fmtSchedule(f) : '', f.description].filter(Boolean).join(' · ') || k.label))
  return box
}

function zonePopup(z: Zone) {
  const a = el('a', 'map-popup')
  a.href = `#/zone/${z.id}`
  a.append(el('b', '', z.name), el('span', 'map-popup-sub', `${z.placeName} · ${zoneStatus(z)}`), el('span', 'map-popup-more', '자세히 보기 ›'))
  return a
}

/**
 * 포토존 지도
 *  - 기본: 관광지 핀(종류별 색·아이콘). 확대하면 관광지 안의 포토존 핀도 보여요.
 *  - focus: 포토존 상세 — 이 포토존 핀 + 관광지 핀(흐리게)
 */
export default function ZoneMap({ zones, focus, height = 420, facilities = [] }: { zones: Zone[]; focus?: boolean; height?: number; facilities?: Facility[] }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { map, sizeKey } = useMap(boxRef, KOREA_CENTER, KOREA_ZOOM)
  const [zoom, setZoom] = useState(KOREA_ZOOM)
  const showZones = focus || zoom >= ZONE_ZOOM

  useEffect(() => {
    if (!map) return
    map.onZoom(setZoom)
  }, [map])

  const groups = groupByPlace(zones)

  // 핀 그리기
  useEffect(() => {
    if (!map) return
    const pins: PinSpec[] = groups.map((g) => {
      const cat = categoryOf(g.category)
      return {
        id: `p-${g.id}`,
        kind: 'place',
        position: g.position,
        icon: cat.icon,
        color: cat.color,
        label: g.name,
        faded: focus,
        popup: focus ? undefined : () => placePopup(g),
      }
    })
    if (showZones) {
      for (const z of zones) {
        if (!z.location) continue
        const cat = categoryOf(z.category)
        pins.push({ id: z.id, kind: 'zone', position: z.location, icon: 'photo_camera', color: cat.color, label: z.name, popup: focus ? undefined : () => zonePopup(z) })
      }
    }
    // 관광지 시설 (화장실 · 주차장 등)
    for (const f of facilities) {
      pins.push({ id: `f-${f.id}`, kind: 'facility', position: f.location, icon: facilityKind(f.kind).icon, color: facilityColor(f.kind), label: f.name, faded: f.status !== 'open', popup: () => facilityPopup(f) })
    }
    map.setPins(pins)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, zones, showZones, focus, facilities])

  // 위치 목록이 바뀔 때만 화면 맞춤 (실시간 갱신 때 지도가 튀지 않게)
  const fitKey = focus
    ? [...zones.map((z) => `${z.location?.lat},${z.location?.lng}`), ...facilities.map((f) => `${f.location.lat},${f.location.lng}`)].join('|')
    : groups.map((g) => `${g.id}:${g.position.lat},${g.position.lng}`).join('|')
  useEffect(() => {
    if (!map) return
    if (focus) {
      const z = zones[0]
      map.fit([z.location, z.placeLocation, ...facilities.map((f) => f.location)].filter((p): p is LatLng => p !== null), 17)
    } else map.fit(groups.map((g) => g.position), 13)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey, focus, sizeKey])

  return (
    <div className="map-frame">
      <div ref={boxRef} className="map-box" style={{ height }} role="region" aria-label="포토존 지도" />
      {!focus && groups.length > 0 && !showZones && <div className="map-hint soft">관광지 핀을 누르거나 확대하면 포토존이 보여요</div>}
    </div>
  )
}
