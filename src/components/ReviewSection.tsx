import { useEffect, useRef, useState, useId } from 'react'
import type { FormEvent } from 'react'
import { api } from '../services/api.ts'
import { useAuth } from '../hooks/useAuth.ts'
import { useLive } from '../hooks/useLive.ts'
import type { Review } from '../types/index.ts'
import { fmtDate } from '../utils/format.ts'
import { Stars, StarInput } from './StarRating.tsx'
import { Button, Callout, Card, Loading, Modal, TextArea, ModalActions } from './ui/index.ts'
import MoreMenu from './MoreMenu.tsx'
import InquiryModal from './InquiryModal.tsx'
import { go } from '../utils/navigation.ts'
import { alertDialog, confirmDialog } from '../services/dialog.ts'

/** 포토존 후기: 평균 별점 · 후기 목록 · 쓰기(촬영을 마친 사람만) · 내 후기 수정/삭제 */
export default function ReviewSection({ zoneId, focus, highlight }: { zoneId: string; focus?: boolean; highlight?: string }) {
  const { user } = useAuth()
  const { data, error, refresh } = useLive(() => api.reviews(zoneId), [zoneId, user?.id])
  const [editing, setEditing] = useState<Review | 'new' | null>(null)
  const [reporting, setReporting] = useState<string | null>(null)
  const report = (r: Review) => (user ? setReporting(r.id) : go(`/login?next=${encodeURIComponent(`/zone/${zoneId}`)}`))
  const ref = useRef<HTMLDivElement>(null)

  // 번호표 화면의 "후기 남기기"·별점으로 들어오면 후기 쪽으로 "한 번만" 스크롤 + 쓰기 열기
  // (실시간 갱신으로 data 가 바뀔 때마다 다시 끌려가지 않게, 스크롤한 뒤 주소의 ?review 도 지워요)
  const scrolled = useRef(false)
  const hasData = !!data
  const canWrite = !!data?.canWrite
  useEffect(() => {
    if (!focus || !hasData || scrolled.current) return
    scrolled.current = true
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    history.replaceState(null, '', `#/zone/${zoneId}`)
    // 스크롤이 끝날 즈음 쓰기 창 열기
    if (canWrite) setTimeout(() => setEditing('new'), 400)
  }, [focus, hasData, canWrite, zoneId])

  // 신고 내역 등에서 특정 후기로 들어오면: 그 후기로 스크롤하고 잠깐 강조 (한 번만)
  const [lit, setLit] = useState<string | null>(null)
  const jumped = useRef(false)
  useEffect(() => {
    if (!highlight || !hasData || jumped.current) return
    jumped.current = true
    history.replaceState(null, '', `#/zone/${zoneId}`)
    const el = document.getElementById(`review-${highlight}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const t1 = setTimeout(() => setLit(highlight), 0)
    const t2 = setTimeout(() => setLit(null), 2600)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [highlight, hasData, zoneId])

  async function remove(r: Review) {
    const ok = await confirmDialog({
      title: r.mine ? '내 후기를 지울까요?' : '이 후기를 지울까요?',
      message: r.mine ? '지운 후기는 되돌릴 수 없어요.' : '서비스 관리자 권한으로 다른 사람의 후기를 지워요.',
      confirmText: '지우기',
      danger: true,
    })
    if (!ok) return
    await api.deleteReview(r.id).catch((e: Error) => alertDialog('후기를 지우지 못했어요', e.message))
    refresh()
  }

  if (error) return <Callout tone="error">{error}</Callout>
  if (!data) return <Loading variant="card" />

  const total = data.count
  return (
    <div ref={ref} className="reviews-anchor">
      <Card title={`후기 ${total}개`} className="reviews-card">
        {total > 0 && data.average !== null && (
          <div className="review-summary">
            <div className="review-average">
              <b>{data.average.toFixed(1)}</b>
              <Stars value={data.average} size={20} />
            </div>
            <div className="review-bars">
              {[5, 4, 3, 2, 1].map((n) => {
                const c = data.stars[n] ?? 0
                return (
                  <div key={n} className="review-bar">
                    <span>{n}점</span>
                    <div>
                      <i style={{ width: `${total ? (c / total) * 100 : 0}%` }} />
                    </div>
                    <span>{c}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {reporting && <InquiryModal target="review" reviewId={reporting} onClose={() => setReporting(null)} />}

        {editing && (
          <Modal title={editing === 'new' ? '후기 쓰기' : '후기 수정'} onClose={() => setEditing(null)}>
            <ReviewForm
              zoneId={zoneId}
              review={editing === 'new' ? null : editing}
              onDone={() => {
                setEditing(null)
                refresh()
              }}
              onCancel={() => setEditing(null)}
            />
          </Modal>
        )}

        {data.canWrite ? (
          <Button variant="secondary" block onClick={() => setEditing('new')}>
            후기 쓰기
          </Button>
        ) : !user ? (
          <p className="hint">이 포토존에서 촬영한 뒤 로그인하면 후기를 남길 수 있어요.</p>
        ) : !data.hasVisited ? (
          <p className="hint">이 포토존에서 촬영을 마치면 후기를 남길 수 있어요.</p>
        ) : null}

        {total === 0 ? (
          <p className="review-empty">아직 후기가 없어요. 첫 후기를 남겨 주세요.</p>
        ) : (
          <ul className="review-list">
            {data.items.map((r) => (
              <li key={r.id} id={`review-${r.id}`} className={lit === r.id ? 'is-lit' : undefined}>
                <div className="review-head">
                  <Stars value={r.rating} size={16} />
                  <span className="review-author">{r.mine ? '내 후기' : r.authorName}</span>
                  {r.reportedByMe && <span className="review-reported">신고함</span>}
                  <span className="review-date">
                    {fmtDate(r.createdAt)}
                    {r.updatedAt ? ' · 수정됨' : ''}
                  </span>
                  <MoreMenu
                    items={[
                      ...(r.mine ? [{ label: '수정', icon: 'edit', onClick: () => setEditing(r) }] : []),
                      ...(!r.mine && !r.reportedByMe ? [{ label: '신고', icon: 'report', danger: true, onClick: () => report(r) }] : []),
                      ...(r.mine || user?.role === 'master' ? [{ label: '삭제', icon: 'delete', danger: true, onClick: () => remove(r) }] : []),
                    ]}
                  />
                </div>
                <p className="review-content">{r.content}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function ReviewForm({
  zoneId,
  review,
  onDone,
  onCancel,
}: {
  zoneId: string
  review: Review | null
  onDone: () => void
  onCancel: () => void
}) {
  const formId = useId()
  const [rating, setRating] = useState(review?.rating ?? 0)
  const [content, setContent] = useState(review?.content ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!rating) return setError('별점을 골라 주세요.')
    setBusy(true)
    setError(null)
    try {
      if (review) await api.updateReview(review.id, rating, content)
      else await api.writeReview(zoneId, rating, content)
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id={formId} className="review-form" onSubmit={submit}>
      <StarInput value={rating} onChange={setRating} />
      <TextArea
        aria-label="후기 내용"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        maxLength={300}
        placeholder="대기 시간, 사진 잘 나오는 시간대, 팁 등을 알려주세요. (5자 이상)"
        help={`${content.length}/300`}
        required
      />
      {error && <Callout tone="error">{error}</Callout>}
      <ModalActions>
        <Button variant="grey" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" form={formId} loading={busy}>
          {review ? '수정하기' : '후기 등록'}
        </Button>
      </ModalActions>
    </form>
  )
}
