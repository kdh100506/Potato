import { useState } from 'react'
import { placeApi } from '../../services/api.ts'
import { handleAuthError } from '../../services/placeAuth.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { fmtDate } from '../../utils/format.ts'
import RequireLogin from '../../components/RequireLogin.tsx'
import { inquiryHeading } from '../../utils/reports.ts'
import FoldCard from '../../components/FoldCard.tsx'
import { InquiryBadge, InquiryBody } from '../../components/InquiryParts.tsx'
import AnswerForm from '../../components/AnswerForm.tsx'
import { Callout, Card, EmptyState, Loading, Tabs, Top } from '../../components/ui/index.ts'

type Filter = 'open' | 'done'

/** 관광지 › 문의·신고 (#/place/inquiries): 우리 포토존에 온 문의·신고 보기 · 답변 */
export default function PlaceInquiries() {
  return (
    <RequireLogin>
      <List />
    </RequireLogin>
  )
}

function List() {
  const { user } = useAuth()
  const { data, error } = useLive(() => placeApi.inquiries().catch(handleAuthError), [user?.placeId])
  const [filter, setFilter] = useState<Filter>('open')

  const open = (data ?? []).filter((i) => i.status === 'open')
  const done = (data ?? []).filter((i) => i.status !== 'open')
  const shown = filter === 'open' ? open : done

  return (
    <>
      <Top back={{ href: '#/place', label: '관광지 관리' }} title="문의·신고" />
      <Tabs<Filter>
        items={[
          { key: 'open', label: '답변 대기', count: open.length },
          { key: 'done', label: '답변 완료', count: done.length },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {error && <Callout tone="error">{error}</Callout>}
      {!data && !error && <Loading variant="card" />}
      {data && shown.length === 0 && (
        <Card>
          <EmptyState icon="forum" title={filter === 'open' ? '답변을 기다리는 문의가 없어요' : '답변한 문의가 없어요'} />
        </Card>
      )}
      {shown.map((i) => (
        <FoldCard
          key={i.id}
          title={inquiryHeading(i)}
          sub={`${i.author?.name ?? ''} · ${fmtDate(i.createdAt)}`}
          right={<InquiryBadge i={i} />}
        >
          <InquiryBody i={i} showAuthor />
          <AnswerForm i={i} send={placeApi.answer} />
        </FoldCard>
      ))}
    </>
  )
}
