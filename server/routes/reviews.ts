// 후기 API
//  누구나: 포토존 후기 목록 · 평균 별점
//  촬영을 마친 계정: 후기 쓰기 (포토존마다 하나) · 내 후기 수정/삭제
//  서비스 관리자: 부적절한 후기 삭제
import { randomUUID } from 'node:crypto'
import { db } from '../db.ts'
import { HttpError, send, readJson, text, int } from '../http.ts'
import type { Ctx } from '../http.ts'
import { getUser, requireUser } from '../session.ts'
import { getZone, broadcast } from '../queue.ts'

type ReviewRow = {
  id: string
  zone_id: string
  user_id: string | null
  author_name: string
  rating: number
  content: string
  created_at: number
  updated_at: number | null
}

const q = {
  list: db.prepare('SELECT * FROM reviews WHERE zone_id = ? ORDER BY created_at DESC LIMIT 100'),
  summary: db.prepare('SELECT AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE zone_id = ?'),
  stars: db.prepare('SELECT rating, COUNT(*) AS n FROM reviews WHERE zone_id = ? GROUP BY rating'),
  get: db.prepare('SELECT * FROM reviews WHERE id = ?'),
  mine: db.prepare('SELECT id FROM reviews WHERE zone_id = ? AND user_id = ?'),
  visited: db.prepare("SELECT 1 FROM tickets WHERE zone_id = ? AND user_id = ? AND status = 'done' LIMIT 1"),
  insert: db.prepare(
    'INSERT INTO reviews (id, zone_id, user_id, author_name, rating, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ),
  update: db.prepare('UPDATE reviews SET rating = ?, content = ?, updated_at = ? WHERE id = ?'),
  remove: db.prepare('DELETE FROM reviews WHERE id = ?'),
  myOpenReports: db.prepare("SELECT review_id FROM inquiries WHERE user_id = ? AND zone_id = ? AND target = 'review' AND status = 'open'"),
}

/** 이름은 가운데를 가려서 보여줌 (예: 김포테 → 김*테) */
export function maskName(name: string) {
  const chars = [...name]
  if (chars.length <= 1) return name
  if (chars.length === 2) return chars[0] + '*'
  return chars[0] + '*'.repeat(chars.length - 2) + chars[chars.length - 1]
}

function view(r: ReviewRow, userId: string | undefined, reported?: Set<string>) {
  return {
    id: r.id,
    rating: r.rating,
    content: r.content,
    authorName: r.user_id ? maskName(r.author_name) : '탈퇴한 회원',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    mine: !!userId && r.user_id === userId,
    /** 내가 신고해서 처리 중인 후기 */
    reportedByMe: !!reported?.has(r.id),
  }
}

function readReview(b: Record<string, unknown>) {
  return { rating: int(b, 'rating', '별점', 1, 5), content: text(b, 'content', '후기', 5, 300) }
}

export async function reviewRoutes({ req, res, method, path }: Ctx): Promise<boolean> {
  let m: RegExpMatchArray | null

  // 포토존 후기 목록 + 평균 + 내가 쓸 수 있는지
  if (method === 'GET' && (m = path.match(/^\/api\/zones\/([\w-]+)\/reviews$/))) {
    const zone = getZone(m[1])
    if (!zone) throw new HttpError(404, '포토존을 찾을 수 없어요.')
    const user = getUser(req)
    const s = q.summary.get(zone.id) as { avg: number | null; n: number }
    const stars = Object.fromEntries((q.stars.all(zone.id) as { rating: number; n: number }[]).map((r) => [r.rating, r.n]))
    const myReview = user ? (q.mine.get(zone.id, user.id) as { id: string } | undefined) : undefined
    const reported = new Set(user ? (q.myOpenReports.all(user.id, zone.id) as { review_id: string }[]).map((x) => x.review_id) : [])
    send(res, 200, {
      average: s.avg === null ? null : Math.round(s.avg * 10) / 10,
      count: s.n,
      stars,
      canWrite: !!user && !myReview && !!q.visited.get(zone.id, user.id),
      hasVisited: !!user && !!q.visited.get(zone.id, user.id),
      items: (q.list.all(zone.id) as ReviewRow[]).map((r) => view(r, user?.id, reported)),
    })
    return true
  }

  // 후기 쓰기
  if (method === 'POST' && (m = path.match(/^\/api\/zones\/([\w-]+)\/reviews$/))) {
    const user = requireUser(req)
    const zone = getZone(m[1])
    if (!zone) throw new HttpError(404, '포토존을 찾을 수 없어요.')
    if (!q.visited.get(zone.id, user.id)) throw new HttpError(403, '이 포토존에서 촬영을 마친 뒤에 후기를 쓸 수 있어요.')
    if (q.mine.get(zone.id, user.id)) throw new HttpError(409, '이미 이 포토존에 후기를 썼어요. 내 후기를 수정해 주세요.')
    const r = readReview(await readJson(req))
    const id = randomUUID()
    q.insert.run(id, zone.id, user.id, user.name, r.rating, r.content, Date.now())
    broadcast()
    send(res, 201, view(q.get.get(id) as ReviewRow, user.id))
    return true
  }

  // 내 후기 수정 / 삭제 (삭제는 서비스 관리자도 가능)
  if ((method === 'PATCH' || method === 'DELETE') && (m = path.match(/^\/api\/reviews\/([\w-]+)$/))) {
    const user = requireUser(req)
    const r = q.get.get(m[1]) as ReviewRow | undefined
    if (!r) throw new HttpError(404, '후기를 찾을 수 없어요.')
    const mine = r.user_id === user.id
    if (method === 'PATCH') {
      if (!mine) throw new HttpError(403, '내 후기만 수정할 수 있어요.')
      const v = readReview(await readJson(req))
      q.update.run(v.rating, v.content, Date.now(), r.id)
      broadcast()
      send(res, 200, view(q.get.get(r.id) as ReviewRow, user.id))
      return true
    }
    if (!mine && user.role !== 'master') throw new HttpError(403, '내 후기만 지울 수 있어요.')
    q.remove.run(r.id)
    broadcast()
    send(res, 200, { ok: true })
    return true
  }

  return false
}
