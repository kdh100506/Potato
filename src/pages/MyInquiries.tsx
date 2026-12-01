import { useState } from 'react'
import { api } from '../services/api.ts'
import InquiryModal from '../components/InquiryModal.tsx'
import type { Inquiry } from '../types/index.ts'
import { useLive } from '../hooks/useLive.ts'
import { useAuth } from '../hooks/useAuth.ts'
import { fmtDate } from '../utils/format.ts'
import { alertDialog, confirmDialog } from '../services/dialog.ts'
import RequireLogin from '../components/RequireLogin.tsx'
import { inquiryHeading } from '../utils/reports.ts'
import MoreMenu from '../components/MoreMenu.tsx'
import FoldCard from '../components/FoldCard.tsx'
import { InquiryBadge, InquiryBody } from '../components/InquiryParts.tsx'
import { Button, Callout, Card, EmptyState, Icon, Loading, Top } from '../components/ui/index.ts'

/** 마이 › 문의·신고 내역 (#/inquiries) */
export default function MyInquiries() {
  return (
    <RequireLogin message="로그인하면 보낸 문의와 신고를 볼 수 있어요.">
      <List />
    </RequireLogin>
  )
}

function List() {
  const { user } = useAuth()
  const { data, error } = useLive(api.myInquiries, [user?.id])
  const [asking, setAsking] = useState(false)
  const [editing, setEditing] = useState<Inquiry | null>(null)

  async function remove(i: Inquiry) {
    const ok = await confirmDialog({
      title: `이 ${i.kind === 'report' ? '신고' : '문의'}를 지울까요?`,
      message: '지우면 되돌릴 수 없어요. 아직 확인 중이면 상대방도 더 볼 수 없어요.',
      confirmText: '삭제',
      danger: true,
    })
    if (!ok) return
    await api.deleteInquiry(i.id).catch((e: Error) => alertDialog('지우지 못했어요', e.message))
  }

  return (
    <>
      <div className="master-head">
        <Top back={{ href: '#/me', label: '마이' }} title="문의·신고 내역" />
        <Button variant="grey" size="sm" className="add-btn" onClick={() => setAsking(true)}>
          <Icon name="support_agent" size={18} />
          포테이토에 문의하기
        </Button>
      </div>
      {asking && <InquiryModal target="service" onClose={() => setAsking(false)} />}
      {editing && <InquiryModal target="edit" inquiry={editing} onClose={() => setEditing(null)} />}
      {error && <Callout tone="error">{error}</Callout>}
      {!data && !error && <Loading variant="card" />}
      {data?.length === 0 && (
        <Card>
          <EmptyState icon="forum" title="보낸 문의·신고가 없어요" description="포토존 화면의 ⋯ 버튼에서 문의하거나 신고할 수 있어요." />
        </Card>
      )}
      {data?.map((i) => (
        <FoldCard
          key={i.id}
          title={inquiryHeading(i)}
          sub={`${fmtDate(i.createdAt)} 보냄`}
          right={<InquiryBadge i={i} />}
          menu={
            <MoreMenu
              items={[
                ...(i.status === 'open' ? [{ label: '수정', icon: 'edit', onClick: () => setEditing(i) }] : []),
                { label: '삭제', icon: 'delete', danger: true, onClick: () => remove(i) },
              ]}
            />
          }
        >
          <InquiryBody i={i} />
        </FoldCard>
      ))}
    </>
  )
}
