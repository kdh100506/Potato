import { placeApi } from '../../services/api.ts'
import ErrorPage from '../../components/ErrorPage.tsx'
import { useLive } from '../../hooks/useLive.ts'
import RequireLogin from '../../components/RequireLogin.tsx'
import { go } from '../../utils/navigation.ts'
import { applicationStatusLabel, applicationTone, fmtDate } from '../../utils/format.ts'
import { Badge, Button, Callout, Card, Loading, Top } from '../../components/ui/index.ts'
import { alertDialog, confirmDialog } from '../../services/dialog.ts'

/** 관광지 관리자: 보낸 제휴 요청의 처리 결과 */
export default function ApplicationStatus({ id }: { id: string }) {
  return (
    <RequireLogin>
      <StatusView id={id} />
    </RequireLogin>
  )
}

function StatusView({ id }: { id: string }) {
  const { data: a, error, failure, refresh } = useLive(() => placeApi.application(id), [id])

  if (error) return <ErrorPage failure={failure} onRetry={refresh} />
  if (!a) return <Loading variant="ticket" />

  return (
    <>
      <Top
        back={{ href: '#/place', label: '관광지 관리' }}
        upper={
          <Badge tone={applicationTone[a.status]} large>
            {applicationStatusLabel[a.status]}
          </Badge>
        }
        title={a.placeName}
        subtitle={`${a.region} · ${fmtDate(a.createdAt)} 요청`}
      />

      {a.status === 'pending' && (
        <Card title="확인하고 있어요">
          <p className="muted">포테이토 서비스 관리자가 관광지 정보를 확인하고 있어요. 결과가 나오면 이 화면이 자동으로 바뀌어요.</p>
          <dl className="kv">
            <dt>주소</dt>
            <dd>{a.address}</dd>
            <dt>담당자</dt>
            <dd>
              {a.contactName} · {a.contactPhone}
            </dd>
            {a.message && (
              <>
                <dt>소개</dt>
                <dd>{a.message}</dd>
              </>
            )}
          </dl>
          <div className="btn-row">
            <Button
              variant="danger"
              size="md"
              onClick={async () => {
                const ok = await confirmDialog({ title: '제휴 요청을 취소할까요?', message: '보낸 요청이 지워져요. 나중에 다시 요청할 수 있어요.', confirmText: '요청 취소', cancelText: '유지하기', danger: true })
                if (!ok) return
                await placeApi.cancelApplication(a.id).catch((e: Error) => alertDialog('요청을 취소하지 못했어요', e.message))
                go('/place')
              }}
            >
              요청 취소
            </Button>
            <Button variant="secondary" size="md" href={`#/place/apply?edit=${a.id}`}>
              내용 수정
            </Button>
          </div>
        </Card>
      )}

      {a.status === 'approved' && (
        <Card title="제휴가 승인됐어요">
          <p className="muted">이 계정에 관광지 관리자 권한이 생겼어요. 이제 포토존을 등록하고 예약을 관리할 수 있어요.</p>
          <Button block href="#/place/zones/new">
            첫 포토존 등록하기
          </Button>
          <Button block variant="grey" href="#/place">
            관광지 관리로 가기
          </Button>
        </Card>
      )}

      {a.status === 'rejected' && (
        <Card title="제휴 요청이 거절됐어요">
          <Callout tone="error">사유: {a.rejectReason}</Callout>
          <Button block variant="secondary" href="#/place/apply">
            내용 고쳐서 다시 요청하기
          </Button>
        </Card>
      )}
    </>
  )
}
