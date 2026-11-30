// 포테이토 API 서버
// 실행: node server/index.ts  (Node 24는 TypeScript를 바로 실행할 수 있어요)
//
// server/
// ├── index.ts          서버 시작 · 라우팅 · 빌드된 화면 제공
// ├── db.ts             테이블 생성 · 시연용 데이터
// ├── auth.ts           비밀번호 해시 · 토큰 · 코드 생성
// ├── session.ts        로그인 세션 · 권한 확인
// ├── http.ts           요청/응답 도우미
// ├── queue.ts          대기열 규칙 · 실시간 알림
// └── routes/
//     ├── auth.ts       회원가입 · 로그인 · 내 정보
//     ├── reviews.ts    후기 (쓰기 · 수정 · 삭제)
//     ├── inquiries.ts  문의 · 신고 (포토존 · 후기)
//     ├── public.ts     사용자 (포토존 목록 · 예약 현황 · 예약 · 내 QR)
//     ├── place.ts      관광지 관리자 (제휴 요청 · 포토존 등록 · 예약 목록 · QR 확인)
//     └── master.ts     서비스 관리자 (제휴 수락/거절 · 관광지 등록 · 권한 부여)
import http from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { gzipSync } from 'node:zlib'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { HttpError, send } from './http.ts'
import { serveUpload } from './uploads.ts'
import type { Ctx } from './http.ts'
import { sql, advanceZone, broadcast, sseClients } from './queue.ts'
import type { ZoneRow } from './queue.ts'
import { authRoutes } from './routes/auth.ts'
import { publicRoutes } from './routes/public.ts'
import { reviewRoutes } from './routes/reviews.ts'
import { inquiryRoutes } from './routes/inquiries.ts'
import { placeRoutes } from './routes/place.ts'
import { masterRoutes } from './routes/master.ts'
import { kioskRoutes } from './routes/kiosk.ts'

const PORT = Number(process.env.PORT ?? 3001)
const DIST_DIR = fileURLToPath(new URL('../dist/', import.meta.url))

// 1초마다 모든 포토존의 대기열을 진행 (시간 초과 → 다음 팀 호출)
setInterval(() => {
  let changed = false
  for (const zone of sql.allZones.all() as ZoneRow[]) changed = advanceZone(zone) || changed
  if (changed) broadcast()
}, 1000)

// 연결 유지 + "실시간 신호가 잘 오고 있어요" 확인용 (화면은 이게 끊기면 2초마다 직접 새로 불러와요)
setInterval(() => {
  for (const res of sseClients) res.write('event: ping\ndata: 1\n\n')
}, 8000)

const routes = [authRoutes, inquiryRoutes, reviewRoutes, publicRoutes, placeRoutes, masterRoutes, kioskRoutes]

async function handleApi(ctx: Ctx) {
  for (const route of routes) if (await route(ctx)) return
  throw new HttpError(404, '없는 API예요.')
}

// 빌드된 프런트엔드(dist) 제공 → npm start 하나로 실행 가능
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
}

// 글자 파일(html·js·css 등)은 gzip 으로 줄여서 보내요 (한 번 줄인 건 메모리에 보관)
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest'])
const gzCache = new Map<string, Buffer>()

async function serveStatic(req: IncomingMessage, res: ServerResponse, path: string) {
  const safe = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '')
  let file = join(DIST_DIR, safe)
  if (!file.startsWith(DIST_DIR)) file = join(DIST_DIR, 'index.html')
  try {
    if (!(await stat(file)).isFile()) file = join(DIST_DIR, 'index.html')
  } catch {
    file = join(DIST_DIR, 'index.html')
  }
  try {
    const ext = extname(file)
    const headers: Record<string, string> = {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      // 빌드 파일(assets/이름-해시.js)은 내용이 바뀌면 이름도 바뀌어서 오래 캐시해도 돼요. index.html 은 늘 새로.
      'Cache-Control': file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
      Vary: 'Accept-Encoding',
    }
    const gzipOk = COMPRESSIBLE.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))
    if (gzipOk) {
      let gz = gzCache.get(file)
      if (!gz) {
        gz = gzipSync(await readFile(file), { level: 9 })
        if (file.includes(`${sep}assets${sep}`)) gzCache.set(file, gz) // index.html 은 다시 빌드하면 바뀌어서 보관 안 함
      }
      res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip' })
      res.end(gz)
      return
    }
    res.writeHead(200, headers)
    res.end(await readFile(file))
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('프런트엔드가 아직 빌드되지 않았어요. 개발 중에는 npm run dev 로 실행하세요.')
  }
}

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname
  const method = req.method ?? 'GET'
  try {
    if (path.startsWith('/api/')) await handleApi({ req, res, method, path })
    else if (path.startsWith('/uploads/')) await serveUpload(res, path)
    else await serveStatic(req, res, path)
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message })
    console.error(err)
    send(res, 500, { error: '서버 오류가 발생했어요.' })
  }
})

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ ${PORT}번 포트를 이미 다른 프로그램이 쓰고 있어요. 예전에 켠 포테이토 서버가 남아 있을 수 있어요.`)
    console.error(`   끄는 방법: kill $(lsof -t -iTCP:${PORT} -sTCP:LISTEN)\n`)
    process.exit(1)
  }
  throw err
})

server.listen(PORT, () => {
  console.log(`🥔 포테이토 서버 실행 중: http://localhost:${PORT}`)
  console.log('   시연용 계정 · 서비스 관리자 admin / admin1234 · 관광지 관리자 halla / potato1234 · 사용자 demo / potato1234')
})
