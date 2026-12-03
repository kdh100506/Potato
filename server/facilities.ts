// 관광지 시설 (편의시설 · 관리시설): 화장실 · 주차장 · 매점 · 관리사무소 등 — 지도에 핀으로 보여요
import { addColumn, db } from './db.ts'
import { operationOf } from './operation.ts'
import { HttpError, text } from './http.ts'
import type { Body } from './http.ts'

/** 시설 종류 (화면의 src/utils/facilities.ts 와 같은 목록) */
export const FACILITY_KINDS = [
  'toilet', 'parking', 'store', 'food', 'rest', 'info', 'nursing', 'atm',
  'office', 'medical', 'lost', 'ticket', 'security', 'etc',
]

db.exec(`
  CREATE TABLE IF NOT EXISTS facilities (
    id          TEXT PRIMARY KEY,
    place_id    TEXT NOT NULL,
    kind        TEXT NOT NULL,
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    lat         REAL NOT NULL,
    lng         REAL NOT NULL,
    created_at  INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_facilities_place ON facilities(place_id, created_at);
`)
addColumn('facilities', 'open_time', 'TEXT')
addColumn('facilities', 'close_time', 'TEXT')
addColumn('facilities', 'maintenance', 'INTEGER NOT NULL DEFAULT 0')
addColumn('facilities', 'maintenance_note', 'TEXT')
addColumn('facilities', 'closed_days', 'TEXT')

export type FacilityRow = {
  id: string
  place_id: string
  kind: string
  name: string
  description: string
  lat: number
  lng: number
  open_time: string | null
  close_time: string | null
  maintenance: number
  maintenance_note: string | null
  closed_days: string | null
  created_at: number
}

export const fq = {
  ofPlace: db.prepare('SELECT * FROM facilities WHERE place_id = ? ORDER BY created_at'),
  get: db.prepare('SELECT * FROM facilities WHERE id = ?'),
  insert: db.prepare('INSERT INTO facilities (id, place_id, kind, name, description, lat, lng, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
  update: db.prepare('UPDATE facilities SET kind = ?, name = ?, description = ?, lat = ?, lng = ? WHERE id = ?'),
  delete: db.prepare('DELETE FROM facilities WHERE id = ?'),
  setOperation: db.prepare('UPDATE facilities SET open_time = ?, close_time = ?, maintenance = ?, maintenance_note = ?, closed_days = ? WHERE id = ?'),
  deleteOfPlace: db.prepare('DELETE FROM facilities WHERE place_id = ?'),
}

export function facilityView(f: FacilityRow) {
  return { id: f.id, kind: f.kind, name: f.name, description: f.description, location: { lat: f.lat, lng: f.lng }, ...operationOf(f) }
}

export function placeFacilities(placeId: string) {
  return (fq.ofPlace.all(placeId) as FacilityRow[]).map(facilityView)
}

/** 요청 본문 → 종류 · 이름 · 설명 (위치는 readLocation 으로 따로) */
export function readFacility(b: Body) {
  const kind = String(b.kind ?? '')
  if (!FACILITY_KINDS.includes(kind)) throw new HttpError(400, '시설 종류를 골라 주세요.')
  if (!b.location) throw new HttpError(400, '지도에서 시설 위치를 골라 주세요.')
  return { kind, name: text(b, 'name', '시설 이름', 1, 30), description: text(b, 'description', '설명', 0, 80) }
}
