import { useId, useState } from 'react'
import type React from 'react'
import { masterApi } from '../../services/api.ts'
import type { MasterApplication } from '../../types/index.ts'
import { applicationStatusLabel, applicationTone, fmtDate } from '../../utils/format.ts'
import { Badge, Button, Callout, Card, Columns, EmptyState, Icon, ListRow, Loading, Modal, ModalActions, TextArea } from '../../components/ui/index.ts'
import { alertDialog, confirmDialog } from '../../services/dialog.ts'
import { categoryOf } from '../../utils/categories.ts'
import PlaceMiniMap from '../../components/map/PlaceMiniMap.tsx'

type Props = {
  applications: MasterApplication[] | null
  error: string | null
  onChange: () => void
}

/** 서비스 관리자: 제휴 요청 수락 / 거절 */
export default function ApplicationsTab({ applications, error, onChange }: Props) {
  const [notice, setNotice] = useState<string | null>(null)

  if (error) return <Callout tone="error">{error}</Callout>
  if (!applications) return <Loading variant="card" />

  const pending = applications.filter((a) => a.status === 'pending')
  const done = applications.filter((a) => a.status !== 'pending')

  return (
    <>
      {notice && (
        <Callout tone="success" icon="check_circle">
          {notice}
        </Callout>
      )}

      {pending.length === 0 && (
        <Card>
          <EmptyState icon="inbox" title="기다리는 제휴 요청이 없어요" description="관광지가 제휴를 요청하면 여기에 나와요." />
        </Card>
      )}
      <PendingWrap many={pending.length > 1}>
        {pending.map((a) => (
          <PendingCard
            key={a.id}
            app={a}
            onApproved={(adminName) => {
              setNotice(
                adminName
                  ? `${a.placeName} 제휴를 수락했어요. 요청한 계정(${adminName})에 관광지 관리자 권한을 줬어요.`
                  : `${a.placeName} 제휴를 수락했어요. 관광지 탭에서 관리자 계정을 지정해 주세요.`,
              )
              onChange()
            }}
            onRejected={onChange}
          />
        ))}
      </PendingWrap>

      {done.length > 0 && (
        <Card flush title="처리한 요청">
          {done.map((a) => (
            <ListRow
              key={a.id}
              title={a.placeName}
              description={
                a.status === 'rejected' ? `거절 사유: ${a.rejectReason}` : `${a.region} · ${a.applicant ? `@${a.applicant.username}` : ''} · ${a.reviewedAt ? fmtDate(a.reviewedAt) : ''} 수락`
              }
              right={
                <>
                  <Badge tone={applicationTone[a.status]}>{applicationStatusLabel[a.status]}</Badge>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="기록 삭제"
                    onClick={async () => {
                      const ok = await confirmDialog({
                        title: `'${a.placeName}' 요청 기록을 지울까요?`,
                        message: '처리한 제휴 요청 기록만 지워지고, 관광지는 그대로예요.',
                        confirmText: '지우기',
                        danger: true,
                      })
                      if (!ok) return
                      await masterApi.deleteApplication(a.id).catch((e: Error) => alertDialog('기록을 지우지 못했어요', e.message))
                      onChange()
                    }}
                  >
                    <Icon name="delete" size={20} />
                  </button>
                </>
              }
            />
          ))}
        </Card>
      )}
    </>
  )
}

function PendingCard({ app: a, onApproved, onRejected }: { app: MasterApplication; onApproved: (adminName: string | null) => void; onRejected: () => void }) {
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const formId = useId()
  const [open, setOpen] = useState(false)

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const cat = categoryOf(a.category)

  return (
    <section className={`card app-card${open ? ' open' : ''}`}>
      <button type="button" className="app-card-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="app-card-title">
          <b>{a.placeName}</b>
          <span>
            {cat.label} · {a.region || '-'} · {fmtDate(a.createdAt)} 요청
          </span>
        </span>
        <Badge tone="orange">확인 필요</Badge>
        <Icon name="expand_more" size={22} />
      </button>

      {open && (
        <div className="app-body">
          <div className="app-detail">
            <section>
              <h4>관광지</h4>
              <dl className="kv">
                <dt>종류</dt>
                <dd className="app-cat" style={{ color: cat.color }}>
                  <Icon name={cat.icon} size={18} filled />
                  <span>{cat.label}</span>
                </dd>
                <dt>주소</dt>
                <dd>{a.address || '-'}</dd>
                <dt>소개</dt>
                <dd className="app-message">{a.message || '-'}</dd>
              </dl>
              {a.location ? <PlaceMiniMap value={a.location} category={a.category} name={a.placeName} /> : <p className="muted app-noloc">지도 위치가 정해지지 않았어요.</p>}
            </section>

            <section>
              <h4>담당자</h4>
              <dl className="kv">
                <dt>이름</dt>
                <dd>{a.contactName || '-'}</dd>
                <dt>전화</dt>
                <dd>{a.contactPhone ? <a href={`tel:${a.contactPhone}`}>{a.contactPhone}</a> : '-'}</dd>
                <dt>이메일</dt>
                <dd>{a.contactEmail ? <a href={`mailto:${a.contactEmail}`}>{a.contactEmail}</a> : '-'}</dd>
              </dl>
            </section>

            <section>
              <h4>요청</h4>
              <dl className="kv">
                <dt>요청 계정</dt>
                <dd>{a.applicant ? `${a.applicant.name} (@${a.applicant.username})` : '-'}</dd>
                <dt>요청일</dt>
                <dd>{fmtDate(a.createdAt)}</dd>
              </dl>
            </section>
          </div>

          <div className="btn-row">
            <Button variant="grey" size="md" onClick={() => setRejecting(true)}>
              거절
            </Button>
            <Button
              size="md"
              loading={busy && !rejecting}
              onClick={() =>
                run(async () => {
                  const { admin } = await masterApi.approve(a.id)
                  onApproved(admin ? `@${admin.username}` : null)
                })
              }
            >
              수락하고 권한 주기
            </Button>
          </div>
          {error && !rejecting && <Callout tone="error">{error}</Callout>}
        </div>
      )}

      {rejecting && (
        <Modal title={`'${a.placeName}' 제휴 요청 거절`} onClose={() => setRejecting(false)}>
          <form
            id={formId}
            onSubmit={(e) => {
              e.preventDefault()
              if (!reason.trim()) return
              run(async () => {
                await masterApi.reject(a.id, reason)
                setRejecting(false)
                onRejected()
              })
            }}
          >
            <TextArea label="거절 사유" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="요청한 관광지에 보여줄 사유를 적어주세요." autoFocus />
            {error && <Callout tone="error">{error}</Callout>}
          </form>
          <ModalActions>
            <Button variant="grey" onClick={() => setRejecting(false)}>
              취소
            </Button>
            <Button type="submit" form={formId} variant="danger" loading={busy} disabled={!reason.trim()}>
              거절하기
            </Button>
          </ModalActions>
        </Modal>
      )}
    </section>
  )
}

/** 요청이 여러 개면 2열, 하나면 가로 전체 */
function PendingWrap({ many, children }: { many: boolean; children: React.ReactNode }) {
  return many ? <Columns>{children}</Columns> : <>{children}</>
}
