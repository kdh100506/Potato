// OpenStreetMap 지도 (Leaflet) — 카카오 키가 없을 때
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLng } from '../../types/index.ts'
import { KOREA_BOUNDS, MIN_ZOOM, PIN_SIZE, pinElement, roundLatLng } from './mapCore.ts'
import type { MapHandle, PinSpec } from './mapCore.ts'

function divIcon(p: Parameters<typeof pinElement>[0]) {
  const [w, h] = PIN_SIZE[p.kind]
  return L.divIcon({ html: pinElement(p), className: 'pin-wrap', iconSize: [w, h], iconAnchor: [w / 2, h], popupAnchor: [0, -h + 4] })
}

export function createLeafletMap(el: HTMLElement, center: LatLng, zoom: number): MapHandle {
  const host = document.createElement('div')
  host.className = 'map-host'
  el.appendChild(host)
  const map = L.map(host, {
    zoomControl: false,
    minZoom: MIN_ZOOM,
    maxBounds: L.latLngBounds([KOREA_BOUNDS.south - 1, KOREA_BOUNDS.west - 1], [KOREA_BOUNDS.north + 1, KOREA_BOUNDS.east + 1]),
    maxBoundsViscosity: 1,
  }).setView(center, zoom)
  L.control.zoom({ position: 'bottomright' }).addTo(map)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map)
  const layer = L.layerGroup().addTo(map)
  let edit: L.Marker | null = null
  let editMove: (p: LatLng) => void = () => {}

  return {
    setPins(pins: PinSpec[]) {
      layer.clearLayers()
      for (const p of pins) {
        const m = L.marker(p.position, { icon: divIcon(p), keyboard: true, zIndexOffset: p.kind === 'zone' ? 500 : 0 })
        if (p.popup) m.bindPopup(p.popup(), { closeButton: false, className: 'map-popup-wrap', maxWidth: 280 })
        m.addTo(layer)
      }
    },
    setEditPin(pin, position, onMove) {
      editMove = onMove
      if (!pin || !position) {
        edit?.remove()
        edit = null
        return
      }
      const icon = divIcon({ ...pin, editing: true })
      if (!edit) {
        edit = L.marker(position, { icon, draggable: true, autoPan: true, zIndexOffset: 1000 }).addTo(map)
        const marker = edit
        marker.on('dragend', () => editMove(roundLatLng(marker.getLatLng())))
      } else {
        edit.setLatLng(position)
        edit.setIcon(icon)
      }
    },
    fit(points, maxZoom) {
      if (points.length === 0) return
      map.invalidateSize()
      if (points.length === 1) map.setView(points[0], maxZoom)
      else map.fitBounds(L.latLngBounds(points), { padding: [56, 56], maxZoom })
    },
    setView: (p, z) => map.setView(p, z),
    getZoom: () => map.getZoom(),
    onZoom: (cb) => map.on('zoomend', () => cb(map.getZoom())),
    onClick: (cb) => map.on('click', (e: L.LeafletMouseEvent) => cb(roundLatLng(e.latlng))),
    relayout: () => map.invalidateSize(),
    destroy: () => {
      map.remove()
      host.remove()
    },
  }
}
