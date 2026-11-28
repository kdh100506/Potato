// 포토존 사진 저장: data/uploads/ 에 파일로 저장하고 /uploads/<파일> 로 제공
import type { IncomingMessage, ServerResponse } from 'node:http'
import { mkdirSync } from 'node:fs'
import { readFile, unlink, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { HttpError } from './http.ts'

export const UPLOAD_DIR = fileURLToPath(new URL('../data/uploads/', import.meta.url))
mkdirSync(UPLOAD_DIR, { recursive: true })

const MAX_BYTES = 5 * 1024 * 1024 // 5MB

/** 파일 앞부분(매직 바이트)으로 이미지 종류 확인 — Content-Type만 믿지 않음 */
function detectImage(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: 'png', mime: 'image/png' }
  }
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' }
  }
  return null
}

const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

/** 요청 본문(이미지 그대로)을 읽어서 저장하고 공개 주소를 돌려줌 */
export async function saveImage(req: IncomingMessage, prefix: string): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > MAX_BYTES) throw new HttpError(413, '사진은 5MB 이하로 올려 주세요.')
    chunks.push(chunk as Buffer)
  }
  const buf = Buffer.concat(chunks)
  const kind = detectImage(buf)
  if (!kind) throw new HttpError(400, 'JPG, PNG, WEBP 사진만 올릴 수 있어요.')
  const name = `${prefix}-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}.${kind.ext}`
  await writeFile(join(UPLOAD_DIR, name), buf)
  return `/uploads/${name}`
}

/** 예전 사진 파일 지우기 (없으면 무시) */
export async function removeImage(url: string | null | undefined) {
  if (!url?.startsWith('/uploads/')) return
  await unlink(join(UPLOAD_DIR, basename(url))).catch(() => {})
}

/** GET /uploads/<파일> */
export async function serveUpload(res: ServerResponse, path: string) {
  const name = basename(decodeURIComponent(path)) // 폴더 밖으로 나가는 경로 차단
  const ext = name.split('.').pop() ?? ''
  try {
    const data = await readFile(join(UPLOAD_DIR, name))
    res.writeHead(200, {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable', // 파일 이름이 매번 달라서 오래 캐시해도 됨
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(data)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('사진을 찾을 수 없어요.')
  }
}
