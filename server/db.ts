// 포테이토 데이터베이스 (Node 내장 SQLite 사용 → 별도 설치 필요 없음)
//
//  users (계정) ── role: user | master, place_id 가 있으면 그 관광지의 관리자
//  places (관광지 기관) 1 ── N zones (포토존) 1 ── N tickets (예약, user_id = 예약한 계정)
//  place_applications : 계정이 보낸 관광지 제휴 요청
//  reviews            : 포토존 후기 (촬영을 마친 계정만)
//  user_sessions      : 로그인
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { hashPassword } from './auth.ts'

// DB는 프로젝트의 data/ 폴더에 저장 (server/ 안에 두면 --watch가 계속 재시작함)
const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url))
mkdirSync(DATA_DIR, { recursive: true })
const DB_PATH = process.env.POTATO_DB ?? `${DATA_DIR}potato.db`

export const db = new DatabaseSync(DB_PATH)

db.exec(`
  PRAGMA journal_mode = WAL;

  -- 제휴된 관광지(운영 기관). 관광지 관리자는 파트너 코드 + PIN으로 로그인
  CREATE TABLE IF NOT EXISTS places (
    id             TEXT PRIMARY KEY,
    name           TEXT NOT NULL,
    region         TEXT NOT NULL,
    address        TEXT NOT NULL,
    contact_name   TEXT NOT NULL DEFAULT '',
    contact_phone  TEXT NOT NULL DEFAULT '',
    contact_email  TEXT NOT NULL DEFAULT '',
    partner_code   TEXT NOT NULL UNIQUE,
    pin_hash       TEXT NOT NULL,
    active         INTEGER NOT NULL DEFAULT 1,  -- 0이면 서비스 관리자가 제휴 중지
    created_at     INTEGER NOT NULL
  );

  -- 포토존 (관광지 관리자가 등록)
  CREATE TABLE IF NOT EXISTS zones (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    region          TEXT NOT NULL,
    address         TEXT NOT NULL,
    description     TEXT NOT NULL,
    emoji           TEXT NOT NULL,     -- 아이콘 (Google Material Symbols 이름)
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

  -- 관광지의 제휴 요청
  CREATE TABLE IF NOT EXISTS place_applications (
    id             TEXT PRIMARY KEY,
    place_name     TEXT NOT NULL,
    region         TEXT NOT NULL,
    address        TEXT NOT NULL,
    message        TEXT NOT NULL,     -- 소개 · 등록하고 싶은 포토존 등
    contact_name   TEXT NOT NULL,
    contact_phone  TEXT NOT NULL,
    contact_email  TEXT NOT NULL,
    pin_hash       TEXT NOT NULL,     -- 승인 후 로그인에 쓸 PIN
    status         TEXT NOT NULL,     -- pending | approved | rejected
    reject_reason  TEXT,
    place_id       TEXT,              -- 승인되어 만들어진 관광지
    created_at     INTEGER NOT NULL,
    reviewed_at    INTEGER
  );

  -- 계정 (회원가입)
  CREATE TABLE IF NOT EXISTS users (
    id             TEXT PRIMARY KEY,
    username       TEXT NOT NULL UNIQUE,  -- 아이디 (영문 소문자·숫자·_)
    password_hash  TEXT NOT NULL,
    name           TEXT NOT NULL,
    role           TEXT NOT NULL DEFAULT 'user',  -- user | master(서비스 관리자)
    place_id       TEXT REFERENCES places(id),   -- 관광지 관리자 권한
    created_at     INTEGER NOT NULL
  );

  -- 후기: 그 포토존에서 촬영을 마친 계정만, 포토존마다 하나
  CREATE TABLE IF NOT EXISTS reviews (
    id          TEXT PRIMARY KEY,
    zone_id     TEXT NOT NULL REFERENCES zones(id),
    user_id     TEXT REFERENCES users(id),
    author_name TEXT NOT NULL,
    rating      INTEGER NOT NULL,   -- 1~5
    content     TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER,
    UNIQUE (zone_id, user_id)
  );
  CREATE INDEX IF NOT EXISTS idx_reviews_zone ON reviews(zone_id, created_at);

  CREATE TABLE IF NOT EXISTS user_sessions (
    token       TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id),
    created_at  INTEGER NOT NULL
  );

  -- 이전 개발 버전에서 쓰던 테이블 정리 (파트너 코드 + PIN 로그인)
  DROP TABLE IF EXISTS place_sessions;
  DROP TABLE IF EXISTS partner_sessions;
  DROP TABLE IF EXISTS partner_applications;
`)

// 이전 버전 DB의 zones 테이블에 칸 추가 (이미 있으면 건너뜀)
const zoneColumns = new Set((db.prepare('PRAGMA table_info(zones)').all() as { name: string }[]).map((c) => c.name))
for (const [name, def] of [
  ['place_id', 'TEXT'],                          // 소속 관광지
  ['active', 'INTEGER NOT NULL DEFAULT 1'],      // 0이면 숨김
  ['accepting', 'INTEGER NOT NULL DEFAULT 1'],   // 0이면 줄서기 접수 일시 중지
  ['created_at', 'INTEGER NOT NULL DEFAULT 0'],
]) {
  if (!zoneColumns.has(name)) db.exec(`ALTER TABLE zones ADD COLUMN ${name} ${def}`)
}

// 이전 버전 DB에 칸 추가 (이미 있으면 건너뜀)
export function addColumn(table: string, name: string, def: string) {
  const cols = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name))
  if (!cols.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`)
}
addColumn('tickets', 'checkin_code', 'TEXT')            // QR 인증 코드 (현장에서 관광지 관리자가 스캔)
addColumn('tickets', 'user_id', 'TEXT')                 // 예약한 계정
addColumn('place_applications', 'user_id', 'TEXT')      // 제휴를 요청한 계정 (수락되면 이 계정이 관리자)
addColumn('zones', 'lat', 'REAL')                        // 지도 위치 (위도)
addColumn('zones', 'lng', 'REAL')                        // 지도 위치 (경도)
addColumn('places', 'category', "TEXT NOT NULL DEFAULT 'etc'")            // 관광지 종류 (지도 핀 색·아이콘)
addColumn('place_applications', 'category', "TEXT NOT NULL DEFAULT 'etc'")

// 예시 관광지 종류 (아직 '기타'인 것만)
{
  const seedCategory = db.prepare("UPDATE places SET category = ? WHERE id = ? AND category = 'etc'")
  for (const [id, c] of [
    ['p-halla', 'nature'], ['p-haeundae', 'sea'], ['p-gamcheon', 'village'], ['p-gyeongju', 'heritage'],
    ['p-palace', 'heritage'], ['p-namsan', 'city'], ['p-jeonju', 'village'], ['p-boseong', 'park'],
  ]) seedCategory.run(c, id)
}
addColumn('zones', 'photo_url', 'TEXT')                  // 포토존 대표 사진 (/uploads/...)
addColumn('zones', 'tags', "TEXT NOT NULL DEFAULT '[]'") // 관광지가 정하는 안내 태그 (JSON 배열, 예: ["주차 가능"])
db.exec('CREATE INDEX IF NOT EXISTS idx_tickets_user ON tickets(user_id)')

// ───────── 시연용 데이터 ─────────
// 관광지마다 관리자 계정: 아이디 = code 소문자 (예: halla), 비밀번호 = potato1234
type SeedPlace = { id: string; code: string; name: string; region: string; address: string; zones: [id: string, name: string, description: string, icon: string][] }

const seedPlaces: SeedPlace[] = [
  { id: 'p-halla', code: 'HALLA', name: '한라산국립공원', region: '제주', address: '제주 서귀포시 토평동 산15-1',
    zones: [['hallasan', '한라산 백록담 정상 표지석', '4시간 등산 끝에 만나는 정상 인증샷 명소', 'landscape']] },
  { id: 'p-haeundae', code: 'HAEUNDAE', name: '해운대구청', region: '부산', address: '부산 해운대구 중동 산3-9',
    zones: [['cheongsapo', '청사포 다릿돌전망대', '바다 위 투명 스카이워크와 등대 배경', 'waves']] },
  { id: 'p-gamcheon', code: 'GAMCHEON', name: '감천문화마을', region: '부산', address: '부산 사하구 감내2로 203',
    zones: [['gamcheon', '감천문화마을 어린왕자 포토존', '마을을 내려다보는 어린왕자 조형물', 'pets']] },
  { id: 'p-gyeongju', code: 'GYEONGJU', name: '경주시청', region: '경북', address: '경북 경주시 원화로 102',
    zones: [['donggung', '경주 동궁과 월지', '연못에 비친 야경이 아름다운 명소', 'temple_buddhist']] },
  { id: 'p-palace', code: 'PALACE', name: '경복궁관리소', region: '서울', address: '서울 종로구 사직로 161',
    zones: [['gyeongbokgung', '경복궁 근정전 앞', '한복 입고 찍는 대표 궁궐 포토존', 'castle']] },
  { id: 'p-namsan', code: 'NAMSAN', name: 'N서울타워', region: '서울', address: '서울 용산구 남산공원길 105',
    zones: [['namsan', 'N서울타워 사랑의 자물쇠', '자물쇠 울타리와 서울 전경', 'lock']] },
  { id: 'p-jeonju', code: 'JEONJU', name: '전주시청', region: '전북', address: '전북 전주시 완산구 기린대로 55',
    zones: [['jeonju', '전주 한옥마을 오목대', '한옥 지붕이 한눈에 내려다보이는 곳', 'holiday_village']] },
  { id: 'p-boseong', code: 'BOSEONG', name: '대한다원', region: '전남', address: '전남 보성군 보성읍 녹차로 763-67',
    zones: [['boseong', '보성 녹차밭 전망대', '계단식 녹차밭 초록 물결', 'eco']] },
]

const placeCount = (db.prepare('SELECT COUNT(*) AS n FROM places').get() as { n: number }).n
if (placeCount === 0) {
  const now = Date.now()
  const insertPlace = db.prepare(
    'INSERT INTO places (id, name, region, address, partner_code, pin_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
  const zoneExists = db.prepare('SELECT 1 FROM zones WHERE id = ?')
  const insertZone = db.prepare(
    'INSERT INTO zones (id, name, region, address, description, emoji, max_shoot_sec, call_grace_sec, place_id, created_at) VALUES (?, ?, ?, ?, ?, ?, 120, 300, ?, ?)',
  )
  const linkZone = db.prepare('UPDATE zones SET place_id = ? WHERE id = ?')
  for (const p of seedPlaces) {
    insertPlace.run(p.id, p.name, p.region, p.address, p.code, '', now)
    for (const [id, name, description, icon] of p.zones) {
      if (zoneExists.get(id)) linkZone.run(p.id, id) // 이전 버전에서 이미 만든 포토존은 관광지에 연결만
      else insertZone.run(id, name, p.region, p.address, description, icon, p.id, now)
    }
  }
}

// 이전 버전에서 이모지로 저장한 포토존 아이콘 → Google Material Symbols 이름
const EMOJI_TO_ICON: Record<string, string> = {
  '⛰️': 'landscape', '🌊': 'waves', '🦊': 'pets', '🏯': 'temple_buddhist', '👘': 'castle', '🔒': 'lock',
  '🏘️': 'holiday_village', '🍵': 'eco', '📸': 'photo_camera', '🌸': 'local_florist', '🌾': 'grass',
  '🏖️': 'beach_access', '🗼': 'tour', '🎡': 'attractions', '🌉': 'sailing', '🌅': 'wb_twilight',
}
for (const z of db.prepare('SELECT id, emoji FROM zones').all() as { id: string; emoji: string }[]) {
  if (!/^[a-z0-9_]+$/.test(z.emoji)) {
    db.prepare('UPDATE zones SET emoji = ? WHERE id = ?').run(EMOJI_TO_ICON[z.emoji] ?? 'photo_camera', z.id)
  }
}

// 시연용 계정 (계정이 하나도 없을 때만)
//  서비스 관리자  admin / admin1234
//  관광지 관리자  halla, haeundae, gamcheon, gyeongju, palace, namsan, jeonju, boseong / potato1234
//  사용자         demo / potato1234
const userCount = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n
if (userCount === 0) {
  const now = Date.now()
  const insertUser = db.prepare(
    'INSERT INTO users (id, username, password_hash, name, role, place_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
  insertUser.run('u-admin', 'admin', hashPassword('admin1234'), '포테이토 운영팀', 'master', null, now)
  insertUser.run('u-demo', 'demo', hashPassword('potato1234'), '김포테', 'user', null, now)
  for (const p of seedPlaces) {
    insertUser.run(`u-${p.code.toLowerCase()}`, p.code.toLowerCase(), hashPassword('potato1234'), `${p.name} 담당자`, 'user', p.id, now)
  }
}

// 시연용 포토존 실제 좌표 (위치가 비어 있을 때만 채움)
const SEED_COORDS: Record<string, [number, number]> = {
  hallasan: [33.3617, 126.5292], // 한라산 백록담
  cheongsapo: [35.1605, 129.1915], // 청사포 다릿돌전망대
  gamcheon: [35.0975, 129.0106], // 감천문화마을
  donggung: [35.8347, 129.2266], // 동궁과 월지
  gyeongbokgung: [37.5788, 126.977], // 경복궁 근정전
  namsan: [37.5512, 126.9882], // N서울타워
  jeonju: [35.8133, 127.1533], // 전주 오목대
  boseong: [34.7139, 127.0815], // 보성 대한다원
}
const setCoord = db.prepare('UPDATE zones SET lat = ?, lng = ? WHERE id = ? AND lat IS NULL')
for (const [id, [lat, lng]] of Object.entries(SEED_COORDS)) setCoord.run(lat, lng, id)

// 관광지 위치 (주소로 정한 지도 위치) — 예시 관광지는 포토존 위치 평균으로
// 관광지 안에서의 역할: admin(관광지 관리자 — 직원 추가 가능) | staff(관광지 직원 — 포토존 운영)
addColumn('users', 'place_role', "TEXT NOT NULL DEFAULT 'admin'")
// 시연용 관광지 직원 (없을 때만) — staff / potato1234 · 한라산국립공원 직원
if (!db.prepare("SELECT 1 FROM users WHERE username = 'staff'").get() && db.prepare("SELECT 1 FROM places WHERE id = 'p-halla'").get()) {
  db.prepare(
    "INSERT INTO users (id, username, password_hash, name, role, place_id, place_role, created_at) VALUES ('u-staff', 'staff', ?, '한라산 현장 직원', 'user', 'p-halla', 'staff', ?)",
  ).run(hashPassword('potato1234'), Date.now())
}

// 기관 코드: 관광지 관리자가 발급, 회원가입 때 넣으면 그 관광지 직원이 돼요
addColumn('places', 'invite_code', 'TEXT')
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_places_invite ON places(invite_code)')

// 셀프 인증 태블릿(키오스크) 연결 토큰 — 포토존마다 하나, 해시로 저장
addColumn('zones', 'kiosk_token_hash', 'TEXT')
addColumn('zones', 'banner_url', 'TEXT')                  // 상세 화면 위 배너 사진 (없으면 목록 사진)
// 나가기 비밀번호 (숫자 6자리): 스캐너 전체 화면 · 셀프 인증 태블릿을 닫을 때
addColumn('places', 'exit_pin_hash', 'TEXT')

addColumn('places', 'lat', 'REAL')
addColumn('places', 'lng', 'REAL')
addColumn('place_applications', 'lat', 'REAL')
addColumn('place_applications', 'lng', 'REAL')
db.exec(`
  UPDATE places SET
    lat = (SELECT AVG(lat) FROM zones WHERE zones.place_id = places.id AND lat IS NOT NULL),
    lng = (SELECT AVG(lng) FROM zones WHERE zones.place_id = places.id AND lng IS NOT NULL)
  WHERE lat IS NULL AND id LIKE 'p-%'
`)

// 문의 · 신고
//  kind: inquiry(문의 → 관광지가 답변) | report(신고 → 관광지·서비스 관리자가 확인)
//  target: zone(포토존) | review(후기 — 서비스 관리자만 처리)
db.exec(`
  CREATE TABLE IF NOT EXISTS inquiries (
    id            TEXT PRIMARY KEY,
    kind          TEXT NOT NULL,
    target        TEXT NOT NULL,
    zone_id       TEXT NOT NULL,
    place_id      TEXT NOT NULL,
    review_id     TEXT,
    review_text   TEXT,               -- 신고할 때의 후기 내용 (후기가 지워져도 남김)
    user_id       TEXT,
    author_name   TEXT NOT NULL,
    reason        TEXT,               -- 신고 사유 (utils/reports.ts 의 key)
    content       TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'open',  -- open | answered | resolved
    answer        TEXT,
    answered_by   TEXT,
    answered_at   INTEGER,
    created_at    INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_inquiries_place ON inquiries(place_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_inquiries_user ON inquiries(user_id, created_at);
  -- 같은 사람은 처리 전인 신고가 있으면 같은 후기를 또 신고할 수 없어요 (검사는 routes/inquiries.ts)
  DROP INDEX IF EXISTS idx_inquiries_review_once;
`)
addColumn('inquiries', 'answerer_role', 'TEXT')   // 답변한 쪽: place(관광지) | master(포테이토 운영팀)
addColumn('inquiries', 'answerer_name', 'TEXT')   // 답변한 사람 이름
addColumn('inquiries', 'review_author_id', 'TEXT')     // 신고한 후기를 쓴 사람 (후기가 지워져도 남김)
addColumn('inquiries', 'review_author_name', 'TEXT')

// 운영 시간 · 점검 (포토존) — 시간이 비어 있으면 항상 운영, 점검 중이면 시간과 상관없이 운영 안 함
addColumn('zones', 'open_time', 'TEXT')                   // 'HH:MM' (한국 시간)
addColumn('zones', 'close_time', 'TEXT')
addColumn('zones', 'maintenance', 'INTEGER NOT NULL DEFAULT 0')
addColumn('zones', 'maintenance_note', 'TEXT')
addColumn('zones', 'closed_days', 'TEXT')               // 정기 휴무 요일 '0,6' (0=일요일)
