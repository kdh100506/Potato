// 포테이토 API 서버
// 실행: node server/index.ts  (Node 24는 TypeScript를 바로 실행할 수 있어요)
//
// server/
// ├── index.ts          서버 시작 · 라우팅 · 빌드된 화면 제공
// ├── db.ts             테이블 생성 · 시연용 데이터
// ├── auth.ts           PIN 해시 · 토큰 · 파트너 코드
// ├── http.ts           요청/응답 도우미
// ├── queue.ts          대기열 규칙 · 실시간 알림
// └── routes/
//     ├── public.ts     관광객용 (포토존 조회 · 줄서기)
//     ├── partner.ts    관광지 파트너용 (제휴 신청 · 현장 관리)
//     └── master.ts     서비스 운영자용 (신청 심사 · 포토존 관리)
import http from 'node:http'
import type { ServerResponse } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { HttpError, send } from './http.ts'
import type { Ctx } from './http.ts'
import { sql, advanceZone, broadcast, sseClients } from './queue.ts'
import type { ZoneRow } from './queue.ts'
import { publicRoutes } from './routes/public.ts'
import { partnerRoutes } from './routes/partner.ts'
import { masterRoutes, MASTER_PIN } from './routes/master.ts'

const PORT = Number(process.env.PORT ?? 3001)
const DIST_DIR = fileURLToPath(new URL('../dist/', import.meta.url))

// 1초마다 모든 포토존의 대기열을 진행 (시간 초과 → 다음 팀 호출)
setInterval(() => {
  let changed = false
  for (const zone of sql.allZones.all() as ZoneRow[]) changed = advanceZone(zone) || changed
  if (changed) broadcast()
}, 1000)

// 연결 유지용 신호
setInterval(() => {
  for (const res of sseClients) res.write(': ping\n\n')
}, 25000)

const routes = [publicRoutes, partnerRoutes, masterRoutes]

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
}

async function serveStatic(res: ServerResponse, path: string) {
  const safe = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '')
  let file = join(DIST_DIR, safe)
  if (!file.startsWith(DIST_DIR)) file = join(DIST_DIR, 'index.html')
  try {
    if (!(await stat(file)).isFile()) file = join(DIST_DIR, 'index.html')
  } catch {
    file = join(DIST_DIR, 'index.html')
  }
  try {
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' })
    res.end(data)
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
    else await serveStatic(res, path)
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message })
    console.error(err)
    send(res, 500, { error: '서버 오류가 발생했어요.' })
  }
})

server.listen(PORT, () => {
  console.log(`🥔 포테이토 서버 실행 중: http://localhost:${PORT}`)
  console.log(`   운영자 PIN: ${MASTER_PIN}  ·  시연용 파트너 로그인: 코드 HALLASAN / PIN 1234`)
})
