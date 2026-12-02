// HTTP 도우미
import type { IncomingMessage, ServerResponse } from 'node:http'
import { gzipSync } from 'node:zlib'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type Body = Record<string, unknown>

export type Ctx = {
  req: IncomingMessage
  res: ServerResponse
  method: string
  path: string
}

export function send(res: ServerResponse, status: number, body: unknown) {
  const json = JSON.stringify(body)
  const headers: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  // 1KB 넘는 응답은 gzip 으로 줄여서 (포토존 목록처럼 커지는 응답)
  if (json.length > 1024 && /\bgzip\b/.test(String(res.req?.headers['accept-encoding'] ?? ''))) {
    res.writeHead(status, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' })
    res.end(gzipSync(json))
    return
  }
  res.writeHead(status, headers)
  res.end(json)
}

export async function readJson(req: IncomingMessage): Promise<Body> {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 20_000) throw new HttpError(413, '요청이 너무 커요.')
  }
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return typeof parsed === 'object' && parsed ? parsed : {}
  } catch {
    throw new HttpError(400, 'JSON 형식이 올바르지 않아요.')
  }
}

/** 문자열 입력 검사: 앞뒤 공백 제거 후 길이 확인 */
export function text(body: Body, key: string, label: string, min: number, max: number) {
  const v = String(body[key] ?? '').trim()
  if (v.length < min || v.length > max) {
    throw new HttpError(400, min > 0 ? `${label}: ${min}~${max}자로 입력해 주세요.` : `${label}: ${max}자 이내로 입력해 주세요.`)
  }
  return v
}

/** 정수 입력 검사 */
export function int(body: Body, key: string, label: string, min: number, max: number, fallback?: number) {
  const v = body[key] === undefined && fallback !== undefined ? fallback : Number(body[key])
  if (!Number.isInteger(v) || v < min || v > max) throw new HttpError(400, `${label}: ${min}~${max} 사이로 입력해 주세요.`)
  return v
}
