import { placeApi } from '../../services/api.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import type { Application } from '../../types/index.ts'
import { applicationStatusLabel, applicationTone, fmtDate } from '../../utils/format.ts'
import { categoryOf } from '../../utils/categories.ts'
import { alertDialog, confirmDialog } from '../../services/dialog.ts'
import { go } from '../../utils/navigation.ts'
import FoldCard from '../../components/FoldCard.tsx'
import MoreMenu from '../../components/MoreMenu.tsx'
import { Badge, Button, Callout, Card, Icon, IconBox, ListRow, Top } from '../../components/ui/index.ts'

/** 관광지 관리자 권한이 없는 계정: 제휴 안내 + 보낸 제휴 요청 */
export default function PlaceLanding() {
  const { user } = useAuth()
  const { data: applications } = useLive(placeApi.myApplications, [user?.id])
  const pending = (applications ?? []).some((a) => a.status === 'pending')

  const aside = (
    <>
      {applications && applications.length > 0 && (
        <>
          <h3 className="section-title">보낸 제휴 요청</h3>
          {applications.map((a) => (
            <SentApplication key={a.id} app={a} />
          ))}
        </>
      )}
      {user && (
        <Callout icon="info">
          이미 계약한 관광지라면, 포테이토 서비스 관리자에게 이 계정 아이디(<b>@{user.username}</b>)를 알려주세요. 관리자 권한을 바로 줄 수 있어요.
        </Callout>
      )}
    </>
  )

  return (
    <>
      <Top
        upper="관광지 관리자"
        title={'우리 관광지 포토존,\n포테이토로 관리하세요'}
        subtitle="관광지·지자체·시설 운영 기관이라면 제휴를 요청하세요. 승인되면 이 계정에 관광지 관리자 권한이 생기고, 포토존을 직접 등록할 수 있어요."
      />
      <Card flush>
        <ListRow left={<IconBox icon="directions_walk" />} title="포토존 앞 줄이 사라져요" description="관광객은 번호표를 받고 주변을 구경해요." />
        <ListRow left={<IconBox icon="timer" />} title="알박기 없이 공정하게" description="팀당 촬영 시간이 끝나면 다음 팀을 자동으로 불러요." />
        <ListRow left={<IconBox icon="qr_code_scanner" />} title="QR로 본인 확인" description="예약한 사람이 맞는지 현장에서 QR로 확인해요." />
      </Card>
      {!pending && (
        <Button block href="#/place/apply">
          제휴 요청하기
        </Button>
      )}
      {aside}
    </>
  )
}

/** 보낸 제휴 요청 하나: 누르면 접었다 펴요 · 확인 중이면 ⋯ 메뉴로 수정 · 취소 */
function SentApplication({ app: a }: { app: Application }) {
  const cat = categoryOf(a.category)
  async function cancel() {
    const ok = await confirmDialog({ title: '제휴 요청을 취소할까요?', message: '보낸 요청이 지워져요. 나중에 다시 요청할 수 있어요.', confirmText: '요청 취소', cancelText: '유지하기', danger: true })
    if (!ok) return
    await placeApi.cancelApplication(a.id).catch((e: Error) => alertDialog('요청을 취소하지 못했어요', e.message))
  }
  return (
    <FoldCard
      title={a.placeName}
      sub={`${a.region} · ${fmtDate(a.createdAt)} 요청`}
      right={<Badge tone={applicationTone[a.status]}>{applicationStatusLabel[a.status]}</Badge>}
      menu={
        a.status === 'pending' ? (
          <MoreMenu
            items={[
              { label: '수정', icon: 'edit', onClick: () => go(`/place/apply?edit=${a.id}`) },
              { label: '요청 취소', icon: 'delete', danger: true, onClick: cancel },
            ]}
          />
        ) : undefined
      }
    >
      {a.status === 'rejected' && <Callout tone="error">거절 사유: {a.rejectReason}</Callout>}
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
        <dt>담당자</dt>
        <dd>
          {a.contactName} · {a.contactPhone}
          {a.contactEmail && ` · ${a.contactEmail}`}
        </dd>
      </dl>
      {a.status === 'rejected' && (
        <Button variant="secondary" size="md" href="#/place/apply">
          내용 고쳐서 다시 요청하기
        </Button>
      )}
    </FoldCard>
  )
}
