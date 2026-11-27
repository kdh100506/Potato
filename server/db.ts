// 포테이토 데이터베이스 (Node 내장 SQLite 사용 → 별도 설치 필요 없음)
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { hashPin } from './auth.ts'

// DB는 프로젝트의 data/ 폴더에 저장 (server/ 안에 두면 --watch가 계속 재시작함)
const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url))
mkdirSync(DATA_DIR, { recursive: true })
const DB_PATH = process.env.POTATO_DB ?? `${DATA_DIR}potato.db`

export const db = new DatabaseSync(DB_PATH)

db.exec(`
  PRAGMA journal_mode = WAL;

  -- 제휴된 포토존
  CREATE TABLE IF NOT EXISTS zones (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    region          TEXT NOT NULL,
    address         TEXT NOT NULL,
    description     TEXT NOT NULL,
    emoji           TEXT NOT NULL,
    max_shoot_sec   INTEGER NOT NULL,  -- 1팀당 최대 촬영 시간 (알박기 방지)
    call_grace_sec  INTEGER NOT NULL   -- 호출 후 도착까지 기다려 주는 시간
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id                TEXT PRIMARY KEY,
    zone_id           TEXT NOT NULL REFERENCES zones(id),
    number            INTEGER NOT NULL,
    name              TEXT NOT NULL,
    party_size        INTEGER NOT NULL,
    device_id         TEXT NOT NULL,
    status            TEXT NOT NULL,   -- waiting | called | shooting | done | cancelled | noshow
    created_at        INTEGER NOT NULL,
    called_at         INTEGER,
    shoot_started_at  INTEGER,
    finished_at       INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_tickets_zone_status ON tickets(zone_id, status);

  -- 관광지의 제휴 신청서
  CREATE TABLE IF NOT EXISTS partner_applications (
    id              TEXT PRIMARY KEY,
    place_name      TEXT NOT NULL,     -- 신청 기관/관광지 이름
    zone_name       TEXT NOT NULL,     -- 등록할 포토존 이름
    region          TEXT NOT NULL,
    address         TEXT NOT NULL,
    description     TEXT NOT NULL,
    emoji           TEXT NOT NULL,
    max_shoot_sec   INTEGER NOT NULL,
    call_grace_sec  INTEGER NOT NULL,
    contact_name    TEXT NOT NULL,
    contact_phone   TEXT NOT NULL,
    contact_email   TEXT NOT NULL,
    pin_hash        TEXT NOT NULL,     -- 승인 후 파트너 로그인에 쓸 PIN
    status          TEXT NOT NULL,     -- pending | approved | rejected
    reject_reason   TEXT,
    zone_id         TEXT,              -- 승인되어 만들어진 포토존
    created_at      INTEGER NOT NULL,
    reviewed_at     INTEGER
  );

  -- 파트너 로그인 세션
  CREATE TABLE IF NOT EXISTS partner_sessions (
    token       TEXT PRIMARY KEY,
    zone_id     TEXT NOT NULL REFERENCES zones(id),
    created_at  INTEGER NOT NULL
  );
`)

// 이전 버전 DB에 제휴용 칸 추가 (이미 있으면 건너뜀)
const zoneColumns = new Set((db.prepare('PRAGMA table_info(zones)').all() as { name: string }[]).map((c) => c.name))
const addColumn = (name: string, def: string) => {
  if (!zoneColumns.has(name)) db.exec(`ALTER TABLE zones ADD COLUMN ${name} ${def}`)
}
addColumn('partner_code', 'TEXT')                    // 파트너 로그인 코드
addColumn('partner_pin', 'TEXT')                     // PIN 해시
addColumn('place_name', "TEXT NOT NULL DEFAULT ''")  // 운영 기관/관광지 이름
addColumn('active', 'INTEGER NOT NULL DEFAULT 1')    // 0이면 운영자가 노출 중지
addColumn('accepting', 'INTEGER NOT NULL DEFAULT 1') // 0이면 파트너가 줄서기 접수 일시 중지
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_zones_partner_code ON zones(partner_code)')

// 시연용 기본 제휴 포토존 (파트너 코드 = 영문 id 대문자, PIN = 1234)
type SeedZone = [id: string, name: string, region: string, address: string, description: string, emoji: string, place: string]

const seedZones: SeedZone[] = [
  ['hallasan', '한라산 백록담 정상 표지석', '제주', '제주 서귀포시 토평동 산15-1', '4시간 등산 끝에 만나는 정상 인증샷 명소', '⛰️', '한라산국립공원'],
  ['cheongsapo', '청사포 다릿돌전망대', '부산', '부산 해운대구 중동 산3-9', '바다 위 투명 스카이워크와 등대 배경', '🌊', '해운대구청'],
  ['gamcheon', '감천문화마을 어린왕자 포토존', '부산', '부산 사하구 감내2로 203', '마을을 내려다보는 어린왕자 조형물', '🦊', '감천문화마을 주민협의회'],
  ['donggung', '경주 동궁과 월지', '경북', '경북 경주시 원화로 102', '연못에 비친 야경이 아름다운 명소', '🏯', '경주시청'],
  ['gyeongbokgung', '경복궁 근정전 앞', '서울', '서울 종로구 사직로 161', '한복 입고 찍는 대표 궁궐 포토존', '👘', '경복궁관리소'],
  ['namsan', 'N서울타워 사랑의 자물쇠', '서울', '서울 용산구 남산공원길 105', '자물쇠 울타리와 서울 전경', '🔒', 'N서울타워'],
  ['jeonju', '전주 한옥마을 오목대', '전북', '전북 전주시 완산구 기린대로 55', '한옥 지붕이 한눈에 내려다보이는 곳', '🏘️', '전주시청'],
  ['boseong', '보성 녹차밭 전망대', '전남', '전남 보성군 보성읍 녹차로 763-67', '계단식 녹차밭 초록 물결', '🍵', '대한다원'],
]

const zoneCount = (db.prepare('SELECT COUNT(*) AS n FROM zones').get() as { n: number }).n
if (zoneCount === 0) {
  const insert = db.prepare(
    'INSERT INTO zones (id, name, region, address, description, emoji, max_shoot_sec, call_grace_sec) VALUES (?, ?, ?, ?, ?, ?, 120, 300)',
  )
  for (const [id, name, region, address, description, emoji] of seedZones) insert.run(id, name, region, address, description, emoji)
}

// 파트너 정보가 없는 기존 포토존에 시연용 로그인 정보 채우기
const placeById = new Map(seedZones.map((z) => [z[0], z[6]]))
for (const z of db.prepare('SELECT id FROM zones WHERE partner_code IS NULL').all() as { id: string }[]) {
  db.prepare('UPDATE zones SET partner_code = ?, partner_pin = ?, place_name = ? WHERE id = ?').run(
    z.id.toUpperCase(),
    hashPin('1234'),
    placeById.get(z.id) ?? '',
    z.id,
  )
}
