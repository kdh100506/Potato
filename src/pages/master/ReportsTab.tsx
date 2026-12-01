import { useState } from 'react'
import type { FormEvent } from 'react'
import { masterApi } from '../../services/api.ts'
import type { Inquiry } from '../../types/index.ts'
import { fmtDate } from '../../utils/format.ts'
import { inquiryHeading } from '../../utils/reports.ts'
import AnswerForm from '../../components/AnswerForm.tsx'
import FoldCard from '../../components/FoldCard.tsx'
import { InquiryBadge, InquiryBody } from '../../components/InquiryParts.tsx'
import { Button, Callout, Card, Checkbox, Chips, EmptyState, Loading, TextArea } from '../../components/ui/index.ts'

type Props = { reports: Inquiry[] | null; error: string | null }

const FILTERS = ['신고', '포테이토 문의', '관광지 문의'] as const

/** 서비스 관리자: 신고 확인 · 처리, 문의 보기 (문의 답변은 관광지가 해요) */
export default function ReportsTab({ reports: all, error }: Props) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('신고')
  if (error) return <Callout tone="error">{error}</Callout>
  if (!all) return <Loading variant="card" />
  const groupOf = (r: Inquiry): (typeof FILTERS)[number] => (r.kind === 'report' ? '신고' : r.target === 'service' ? '포테이토 문의' : '관광지 문의')
  const reports = all.filter((r) => groupOf(r) === filter)
  const counts = Object.fromEntries(FILTERS.map((f) => [f, all.filter((r) => groupOf(r) === f).length]))
  const kind = filter === '신고' ? 'report' : 'inquiry'
  return (
    <>
      <Chips items={[...FILTERS]} value={filter} onChange={(v) => setFilter(v as typeof filter)} counts={counts} />
      {reports.length === 0 && (
        <Card>
          <EmptyState
            icon={kind === 'report' ? 'flag' : 'forum'}
            title={kind === 'report' ? '들어온 신고가 없어요' : '들어온 문의가 없어요'}
            description={
              filter === '신고'
                ? '사용자가 포토존이나 후기를 신고하면 여기에 나와요.'
                : filter === '포테이토 문의'
                  ? '마이 › 포테이토에 문의하기로 들어온 문의가 여기에 나와요.'
                  : '사용자가 포토존에 문의하면 여기에 나와요. 답변은 관광지가 해요.'
            }
          />
        </Card>
      )}
      {reports.map((r) => (
        <FoldCard
          key={r.id}
          title={inquiryHeading(r)}
          sub={`${r.placeName} · ${fmtDate(r.createdAt)}`}
          right={<InquiryBadge i={r} />}
        >
          <InquiryBody i={r} showAuthor />
          {r.kind === 'report' && r.status !== 'resolved' && <ResolveForm r={r} />}
          {r.target === 'service' && <AnswerForm i={r} send={masterApi.answer} />}
        </FoldCard>
      ))}
    </>
  )
}

function ResolveForm({ r }: { r: Inquiry }) {
  const canDelete = r.target === 'review' && r.reviewExists
  const [answer, setAnswer] = useState('')
  const [deleteReview, setDeleteReview] = useState(canDelete)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await masterApi.resolveReport(r.id, answer, canDelete && deleteReview)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <TextArea
        label="처리 결과"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        maxLength={300}
        placeholder={r.target === 'review' ? '신고한 분에게 보여요. 예) 확인 후 후기를 삭제했어요.' : '신고한 분에게 보여요. 예) 관광지에 전달해 고쳤어요.'}
        required
        minLength={2}
      />
      {canDelete && (
        <Checkbox checked={deleteReview} onChange={setDeleteReview}>
          신고된 후기 삭제하기
        </Checkbox>
      )}
      {error && <Callout tone="error">{error}</Callout>}
      <Button type="submit" size="md" loading={busy}>
        처리 완료
      </Button>
    </form>
  )
}
