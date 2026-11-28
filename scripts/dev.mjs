// npm run dev : API 서버(3001)와 화면(vite)을 함께 켜고, Ctrl+C 하면 둘 다 같이 끈다.
// (예전 "node server & vite" 방식은 Ctrl+C 때 서버가 남아 다음 실행에서 3001 포트 충돌이 났음)
import { spawn } from 'node:child_process'

const children = [
  spawn(process.execPath, ['--watch-path=server', 'server/index.ts'], { stdio: 'inherit' }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], { stdio: 'inherit' }),
]

let stopping = false
function stopAll(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM')
  setTimeout(() => process.exit(code), 300)
}

process.on('SIGINT', () => stopAll(0))
process.on('SIGTERM', () => stopAll(0))
// 하나가 죽으면 나머지도 정리
for (const child of children) child.on('exit', (code) => stopAll(code ?? 0))
