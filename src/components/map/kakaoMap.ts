// 카카오맵 — .env.local 의 VITE_KAKAO_MAP_KEY 가 있을 때
//  카카오 개발자 콘솔 > 내 애플리케이션 > 플랫폼 > Web 에 사이트 도메인(예: http://localhost:5178)을 등록해야 해요.
import type { LatLng } from '../../types/index.ts'
import { KAKAO_KEY, KOREA_BOUNDS, MIN_ZOOM, PIN_SIZE, pinElement, roundLatLng } from './mapCore.ts'
import type { MapHandle, PinSpec } from './mapCore.ts'

let loading: Promise<void> | null = null

/** SDK 한 번만 불러오기 */
export function loadKakao(): Promise<void> {
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      const s = document.createElement('script')
      s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KAKAO_KEY)}&libraries=services&autoload=false`
      s.async = true
      s.onload = () => (window.kakao?.maps ? kakao.maps.load(() => resolve()) : reject(new Error('카카오맵 SDK 오류')))
      s.onerror = () => reject(new Error('카카오맵 SDK 를 불러오지 못했어요'))
      document.head.appendChild(s)
    }).catch((err) => {
      loading = null
      throw err
    })
  }
  return loading
}

declare global {
  interface Window {
    kakao?: typeof kakao
  }
}

// Leaflet 확대 단계 ↔ 카카오 레벨 (카카오는 숫자가 작을수록 확대)
const toLevel = (zoom: number) => Math.min(14, Math.max(1, Math.round(20 - zoom)))
const toZoom = (level: number) => 20 - level
const ll = (p: LatLng) => new kakao.maps.LatLng(p.lat, p.lng)

export async function createKakaoMap(el: HTMLElement, center: LatLng, zoom: number): Promise<MapHandle> {
  await loadKakao()
  // 지도마다 안쪽 상자를 따로 만들어요 (개발 모드에서 두 번 만들어졌다 지워질 때 서로 지우지 않게)
  const host = document.createElement('div')
  host.className = 'map-host'
  el.appendChild(host)
  const map = new kakao.maps.Map(host, { center: ll(center), level: toLevel(zoom) })
  requestAnimationFrame(() => map.relayout())
  // 너무 멀리 축소하거나 한국 밖으로 끌고 가지 못하게
  map.setMaxLevel(toLevel(MIN_ZOOM))
  // 범위 밖으로 끌면 놓은 뒤 튕겨 돌아오는 대신, 끄는 동안 그 자리에 바로 멈춰요
  const keepInside = () => {
    const c = map.getCenter()
    const lat = Math.min(KOREA_BOUNDS.north, Math.max(KOREA_BOUNDS.south, c.getLat()))
    const lng = Math.min(KOREA_BOUNDS.east, Math.max(KOREA_BOUNDS.west, c.getLng()))
    if (lat !== c.getLat() || lng !== c.getLng()) map.setCenter(ll({ lat, lng }))
  }
  kakao.maps.event.addListener(map, 'drag', keepInside)
  kakao.maps.event.addListener(map, 'zoom_changed', keepInside)
  kakao.maps.event.addListener(map, 'dragend', keepInside)
  // 확대·축소 버튼: 카카오 기본 막대 대신 둥근 모서리 안쪽에 작게 (모서리에 잘리지 않게)
  const zoomBox = document.createElement('div')
  zoomBox.className = 'map-zoom'
  for (const [label, d] of [['확대', -1], ['축소', 1]] as const) {
    const b = document.createElement('button')
    b.type = 'button'
    b.setAttribute('aria-label', label)
    b.textContent = d < 0 ? '+' : '−'
    b.onclick = () => map.setLevel(Math.min(toLevel(MIN_ZOOM), Math.max(1, map.getLevel() + d)))
    zoomBox.appendChild(b)
  }
  el.appendChild(zoomBox)

  let overlays: kakao.maps.CustomOverlay[] = []
  let popup: kakao.maps.CustomOverlay | null = null
  let edit: kakao.maps.CustomOverlay | null = null
  let editMove: (p: LatLng) => void = () => {}
  const closePopup = () => {
    popup?.setMap(null)
    popup = null
  }
  kakao.maps.event.addListener(map, 'click', closePopup)

  function showPopup(p: PinSpec) {
    closePopup()
    const box = document.createElement('div')
    box.className = 'kakao-popup'
    box.style.marginBottom = `${PIN_SIZE[p.kind][1] + 6}px`
    box.appendChild(p.popup!())
    popup = new kakao.maps.CustomOverlay({ position: ll(p.position), content: box, xAnchor: 0.5, yAnchor: 1, zIndex: 10, clickable: true, map })
  }

  return {
    setPins(pins) {
      closePopup()
      overlays.forEach((o) => o.setMap(null))
      overlays = pins.map((p) => {
        const content = pinElement(p)
        if (p.popup) content.addEventListener('click', () => showPopup(p))
        return new kakao.maps.CustomOverlay({ position: ll(p.position), content, xAnchor: 0.5, yAnchor: 1, zIndex: p.kind === 'zone' ? 3 : 2, clickable: true, map })
      })
    },
    setEditPin(pin, position, onMove) {
      editMove = onMove
      if (!pin || !position) {
        edit?.setMap(null)
        edit = null
        return
      }
      const content = pinElement({ ...pin, editing: true })
      // 끌어서 옮기기: 누른 채 움직이는 동안 지도 끌기를 막고 커서 위치를 좌표로 바꿔요
      content.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        e.stopPropagation()
        map.setDraggable(false)
        const rect = host.getBoundingClientRect()
        const at = (ev: PointerEvent) => map.getProjection().coordsFromContainerPoint(new kakao.maps.Point(ev.clientX - rect.left, ev.clientY - rect.top))
        const move = (ev: PointerEvent) => edit?.setPosition(at(ev))
        const up = (ev: PointerEvent) => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          map.setDraggable(true)
          const p = at(ev)
          editMove(roundLatLng({ lat: p.getLat(), lng: p.getLng() }))
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
      })
      edit?.setMap(null)
      edit = new kakao.maps.CustomOverlay({ position: ll(position), content, xAnchor: 0.5, yAnchor: 1, zIndex: 5, clickable: true, map })
    },
    fit(points, maxZoom) {
      if (points.length === 0) return
      if (points.length === 1) {
        map.setCenter(ll(points[0]))
        map.setLevel(toLevel(maxZoom))
        return
      }
      const b = new kakao.maps.LatLngBounds()
      points.forEach((p) => b.extend(ll(p)))
      map.setBounds(b, 56, 56, 56, 56)
      if (map.getLevel() < toLevel(maxZoom)) map.setLevel(toLevel(maxZoom))
    },
    setView(p, z) {
      map.setCenter(ll(p))
      map.setLevel(toLevel(z))
    },
    getZoom: () => toZoom(map.getLevel()),
    onZoom: (cb) => kakao.maps.event.addListener(map, 'zoom_changed', () => cb(toZoom(map.getLevel()))),
    onClick: (cb) => kakao.maps.event.addListener(map, 'click', (e) => cb(roundLatLng({ lat: e.latLng.getLat(), lng: e.latLng.getLng() }))),
    relayout: () => {
      // 크기가 바뀌어도 보던 곳(가운데)은 그대로
      const c = map.getCenter()
      map.relayout()
      map.setCenter(c)
    },
    destroy() {
      closePopup()
      overlays.forEach((o) => o.setMap(null))
      edit?.setMap(null)
      host.remove()
      zoomBox.remove()
    },
  }
}

export async function kakaoGeocode(address: string): Promise<LatLng | null> {
  await loadKakao()
  return new Promise((resolve) => {
    new kakao.maps.services.Geocoder().addressSearch(address, (result, status) => {
      resolve(status === kakao.maps.services.Status.OK && result[0] ? roundLatLng({ lat: Number(result[0].y), lng: Number(result[0].x) }) : null)
    })
  })
}
