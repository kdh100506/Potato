// 문의 · 신고 API
//  사용자: 포토존 문의 / 포토존 신고 / 후기 신고 · 내가 보낸 문의·신고와 답변 보기
//  관광지(관리자·직원): 우리 포토존에 온 문의·신고 보기 · 답변
//  서비스 관리자: 모든 문의·신고 보기 · 신고 처리 완료 (후기 신고는 후기 삭제도) · 포테이토 문의 답변
//  사용자 · 관광지: 포테이토 서비스 자체에 문의
import { randomUUID } from 'node:crypto'
import { db } from '../db.ts'
import { HttpError, send, readJson, text } from '../http.ts'
import type { Ctx } from '../http.ts'
import { requireUser, requireMaster } from '../session.ts'
import { getZone, broadcast } from '../queue.ts'
import { requirePlace } from './place.ts'
import { maskName } from './reviews.ts'

type InquiryRow = {
  id: string
  kind: 'inquiry' | 'report'
  target: 'zone' | 'review' | 'service'
  zone_id: string
  place_id: string
  review_id: string | null
  review_text: string | null
  user_id: string | null
  author_name: string
  reason: string | null
  content: string
  status: 'open' | 'answered' | 'resolved'
  answer: string | null
  answered_by: string | null
  answered_at: number | null
  answerer_role: 'place' | 'master' | null
  answerer_name: string | null
  created_at: number
  zone_name?: string | null
  place_name?: string | null
  username?: string | null
  r_author_id?: string | null
  r_author_name?: string | null
  r_author_username?: string | null
}

/** 신고 사유 (화면의 utils/reports.ts 와 같은 key) */
const INQUIRY_TOPICS = ['howto', 'hours', 'booking', 'facility', 'etc']
/** 포테이토 서비스 문의 종류 */
const SERVICE_TOPICS = ['account', 'ticket', 'partner', 'bug', 'idea', 'etc']
const ZONE_REASONS = ['wrong_info', 'safety', 'operation', 'etc']
const REVIEW_REASONS = ['abuse', 'spam', 'unrelated', 'privacy', 'etc']

const SELECT = `
  SELECT i.*, z.name AS zone_name, p.name AS place_name, u.username AS username,
    COALESCE(i.review_author_id, rv.user_id) AS r_author_id,
    COALESCE(i.review_author_name, rv.author_name) AS r_author_name,
    ru.username AS r_author_username
  FROM inquiries i
  LEFT JOIN zones z ON z.id = i.zone_id
  LEFT JOIN places p ON p.id = i.place_id
  LEFT JOIN users u ON u.id = i.user_id
  LEFT JOIN reviews rv ON rv.id = i.review_id
  LEFT JOIN users ru ON ru.id = COALESCE(i.review_author_id, rv.user_id)`

const q = {
  insert: db.prepare(`
    INSERT INTO inquiries (id, kind, target, zone_id, place_id, review_id, review_text, user_id, author_name, reason, content, created_at, review_author_id, review_author_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
  get: db.prepare(`${SELECT} WHERE i.id = ?`),
  mine: db.prepare(`${SELECT} WHERE i.user_id = ? ORDER BY i.created_at DESC LIMIT 100`),
  // 관광지: 우리 포토존에 온 문의·신고 (후기 신고 포함 · 후기 삭제는 서비스 관리자만)
  ofPlace: db.prepare(`${SELECT} WHERE i.place_id = ? AND i.target IN ('zone', 'review') ORDER BY i.status = 'open' DESC, i.created_at DESC LIMIT 200`),
  // 서비스 관리자: 모든 문의 · 신고
  all: db.prepare(`${SELECT} ORDER BY i.status = 'open' DESC, i.created_at DESC LIMIT 500`),
  review: db.prepare('SELECT * FROM reviews WHERE id = ?'),
  reportedOnce: db.prepare("SELECT 1 FROM inquiries WHERE review_id = ? AND user_id = ? AND status = 'open'"),
  answer: db.prepare('UPDATE inquiries SET status = ?, answer = ?, answered_by = ?, answered_at = ?, answerer_role = ?, answerer_name = ? WHERE id = ?'),
  remove: db.prepare('DELETE FROM inquiries WHERE id = ?'),
  edit: db.prepare('UPDATE inquiries SET reason = ?, content = ? WHERE id = ?'),
  deleteReview: db.prepare('DELETE FROM reviews WHERE id = ?'),
  reviewExists: db.prepare('SELECT 1 FROM reviews WHERE id = ?'),
}

function view(r: InquiryRow, opts: { withAuthor?: boolean } = {}) {
  return {
    id: r.id,
    kind: r.kind,
    target: r.target,
    zoneId: r.zone_id,
    zoneName: r.target === 'service' ? '포테이토' : (r.zone_name ?? '삭제된 포토존'),
    placeName: r.place_name ?? '',
    reviewId: r.review_id,
    reviewText: r.review_text,
    reviewExists: r.review_id ? !!q.reviewExists.get(r.review_id) : false,
    /** 신고한 후기를 쓴 사람 (신고한 사람에게는 가운데를 가린 이름만, 관리 화면에는 아이디까지) */
    reviewAuthor:
      r.target === 'review'
        ? {
            name: !r.r_author_name ? '알 수 없음' : !r.r_author_id ? '탈퇴한 회원' : opts.withAuthor ? r.r_author_name : maskName(r.r_author_name),
            username: opts.withAuthor ? (r.r_author_username ?? null) : null,
          }
        : null,
    reason: r.reason,
    content: r.content,
    status: r.status,
    answer: r.answer,
    answeredBy: r.answered_by,
    /** 답변한 쪽 · 사람 (예전 기록은 answeredBy 로 짐작) */
    answerer: r.answer
      ? {
          role: r.answerer_role ?? (r.answered_by?.startsWith('포테이토') ? 'master' : 'place'),
          org: r.answerer_role === 'master' || r.answered_by?.startsWith('포테이토') ? '포테이토 운영팀' : (r.place_name ?? r.answered_by ?? '관광지'),
          name: r.answerer_name,
        }
      : null,
    answeredAt: r.answered_at,
    createdAt: r.created_at,
    author: opts.withAuthor ? { name: r.user_id ? r.author_name : '탈퇴한 회원', username: r.username ?? null } : null,
  }
}

const get = (id: string) => q.get.get(id) as InquiryRow | undefined

export async function inquiryRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  let m: RegExpMatchArray | null

  // 포토존 문의 · 신고
  if (method === 'POST' && (m = path.match(/^\/api\/zones\/([\w-]+)\/inquiries$/))) {
    const user = requireUser(req)
    const zone = getZone(m[1])
    if (!zone) throw new HttpError(404, '포토존을 찾을 수 없어요.')
    const b = await readJson(req)
    const kind = b.kind === 'report' ? 'report' : 'inquiry'
    // 신고는 사유, 문의는 문의 종류
    const reason = String(b.reason ?? '')
    if (kind === 'report' && !ZONE_REASONS.includes(reason)) throw new HttpError(400, '신고 사유를 골라 주세요.')
    if (kind === 'inquiry' && !INQUIRY_TOPICS.includes(reason)) throw new HttpError(400, '문의 종류를 골라 주세요.')
    const content = text(b, 'content', kind === 'report' ? '신고 내용' : '문의 내용', 5, 500)
    const id = randomUUID()
    q.insert.run(id, kind, 'zone', zone.id, zone.place_id, null, null, user.id, user.name, reason, content, Date.now(), null, null)
    broadcast()
    send(res, 201, view(get(id)!))
    return true
  }

  // 포테이토 서비스에 문의 (포토존 · 관광지와 상관없는 문의 → 서비스 관리자가 답변)
  if (method === 'POST' && path === '/api/inquiries') {
    const user = requireUser(req)
    const b = await readJson(req)
    const reason = String(b.reason ?? '')
    if (!SERVICE_TOPICS.includes(reason)) throw new HttpError(400, '문의 종류를 골라 주세요.')
    const content = text(b, 'content', '문의 내용', 5, 1000)
    const id = randomUUID()
    q.insert.run(id, 'inquiry', 'service', '', '', null, null, user.id, user.name, reason, content, Date.now(), null, null)
    broadcast()
    send(res, 201, view(get(id)!))
    return true
  }

  // 후기 신고
  if (method === 'POST' && (m = path.match(/^\/api\/reviews\/([\w-]+)\/report$/))) {
    const user = requireUser(req)
    const r = q.review.get(m[1]) as { id: string; zone_id: string; user_id: string | null; author_name: string; content: string } | undefined
    if (!r) throw new HttpError(404, '후기를 찾을 수 없어요.')
    if (r.user_id === user.id) throw new HttpError(400, '내 후기는 신고할 수 없어요.')
    if (q.reportedOnce.get(r.id, user.id)) throw new HttpError(409, '이 후기는 이미 신고했어요. 처리 결과는 마이 › 문의·신고 내역에서 볼 수 있어요.')
    const zone = getZone(r.zone_id)
    if (!zone) throw new HttpError(404, '포토존을 찾을 수 없어요.')
    const b = await readJson(req)
    const reason = String(b.reason ?? '')
    if (!REVIEW_REASONS.includes(reason)) throw new HttpError(400, '신고 사유를 골라 주세요.')
    const content = text(b, 'content', '신고 내용', 0, 300)
    const id = randomUUID()
    q.insert.run(id, 'report', 'review', zone.id, zone.place_id, r.id, r.content, user.id, user.name, reason, content, Date.now(), r.user_id, r.author_name)
    broadcast()
    send(res, 201, view(get(id)!))
    return true
  }

  // 내가 보낸 문의 · 신고
  if (method === 'GET' && path === '/api/me/inquiries') {
    const user = requireUser(req)
    send(res, 200, (q.mine.all(user.id) as InquiryRow[]).map((r) => view(r)))
    return true
  }

  // 내 문의 · 신고 고치기 (답변 · 처리 전까지만)
  if (method === 'PATCH' && (m = path.match(/^\/api\/me\/inquiries\/([\w-]+)$/))) {
    const user = requireUser(req)
    const r = get(m[1])
    if (!r || r.user_id !== user.id) throw new HttpError(404, '문의를 찾을 수 없어요.')
    if (r.status !== 'open') throw new HttpError(409, '이미 답변이나 처리가 끝나서 고칠 수 없어요.')
    const b = await readJson(req)
    const reason = String(b.reason ?? '')
    const list = r.target === 'service' ? SERVICE_TOPICS : r.target === 'review' ? REVIEW_REASONS : r.kind === 'report' ? ZONE_REASONS : INQUIRY_TOPICS
    if (!list.includes(reason)) throw new HttpError(400, r.kind === 'report' ? '신고 사유를 골라 주세요.' : '문의 종류를 골라 주세요.')
    const content = text(b, 'content', '내용', r.target === 'review' ? 0 : 5, r.target === 'service' ? 1000 : 500)
    q.edit.run(reason, content, r.id)
    broadcast()
    send(res, 200, view(get(r.id)!))
    return true
  }

  // 내 문의 · 신고 지우기
  if (method === 'DELETE' && (m = path.match(/^\/api\/me\/inquiries\/([\w-]+)$/))) {
    const user = requireUser(req)
    const r = get(m[1])
    if (!r || r.user_id !== user.id) throw new HttpError(404, '문의를 찾을 수 없어요.')
    q.remove.run(r.id)
    broadcast()
    send(res, 200, { ok: true })
    return true
  }

  // 관광지: 우리 포토존에 온 문의 · 신고
  if (method === 'GET' && path === '/api/place/inquiries') {
    const { place } = requirePlace(req)
    send(res, 200, (q.ofPlace.all(place.id) as InquiryRow[]).map((r) => view(r, { withAuthor: true })))
    return true
  }

  // 관광지: 답변 (다시 보내면 답변 수정)
  if (method === 'POST' && (m = path.match(/^\/api\/place\/inquiries\/([\w-]+)\/answer$/))) {
    const { user, place } = requirePlace(req)
    const r = get(m[1])
    if (!r || r.place_id !== place.id || r.target === 'service') throw new HttpError(404, '문의를 찾을 수 없어요.')
    const answer = text(await readJson(req), 'answer', '답변', 2, 500)
    q.answer.run(r.status === 'resolved' ? 'resolved' : 'answered', answer, place.name, Date.now(), 'place', user.name, r.id)
    broadcast()
    send(res, 200, view(get(r.id)!, { withAuthor: true }))
    return true
  }

  // 서비스 관리자: 모든 문의 · 신고 (문의는 보기만, 답변은 관광지가 해요)
  if (method === 'GET' && path === '/api/master/inquiries') {
    requireMaster(req)
    send(res, 200, (q.all.all() as InquiryRow[]).map((r) => view(r, { withAuthor: true })))
    return true
  }

  // 서비스 관리자: 포테이토 문의에 답변 (다시 보내면 답변 수정)
  if (method === 'POST' && (m = path.match(/^\/api\/master\/inquiries\/([\w-]+)\/answer$/))) {
    const master = requireMaster(req)
    const r = get(m[1])
    if (!r || r.target !== 'service') throw new HttpError(404, '문의를 찾을 수 없어요.')
    const answer = text(await readJson(req), 'answer', '답변', 2, 1000)
    q.answer.run('answered', answer, '포테이토 운영팀', Date.now(), 'master', master.name, r.id)
    broadcast()
    send(res, 200, view(get(r.id)!, { withAuthor: true }))
    return true
  }

  // 서비스 관리자: 처리 완료 (후기 신고면 후기도 지울 수 있음)
  if (method === 'POST' && (m = path.match(/^\/api\/master\/reports\/([\w-]+)\/resolve$/))) {
    const master = requireMaster(req)
    const r = get(m[1])
    if (!r || r.kind !== 'report') throw new HttpError(404, '신고를 찾을 수 없어요.')
    const b = await readJson(req)
    const answer = text(b, 'answer', '처리 결과', 2, 300)
    db.exec('BEGIN')
    try {
      if (b.deleteReview === true && r.review_id) q.deleteReview.run(r.review_id)
      q.answer.run('resolved', answer, '포테이토 운영팀', Date.now(), 'master', master.name, r.id)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
    broadcast()
    send(res, 200, view(get(r.id)!, { withAuthor: true }))
    return true
  }

  return false
}
