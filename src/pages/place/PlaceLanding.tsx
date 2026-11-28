import { placeApi } from '../../services/api.ts'
import { useLive } from '../../hooks/useLive.ts'
import { useAuth } from '../../hooks/useAuth.ts'
import { applicationStatusLabel, applicationTone, fmtDate } from '../../utils/format.ts'
import { Badge, Button, Callout, Card, IconBox, ListRow, Top } from '../../components/ui/index.ts'

/** 관광지 관리자 권한이 없는 계정: 제휴 안내 + 보낸 제휴 요청 */
export default function PlaceLanding() {
  const { user } = useAuth()
  const { data: applications } = useLive(placeApi.myApplications, [user?.id])
  const pending = (applications ?? []).some((a) => a.status === 'pending')

  const aside = (
    <>
      <Card flush title="보낸 제휴 요청">
        {(applications ?? []).map((a) => (
          <ListRow
            key={a.id}
            href={`#/place/application/${a.id}`}
            title={a.placeName}
            description={`${a.region} · ${fmtDate(a.createdAt)} 요청`}
            right={<Badge tone={applicationTone[a.status]}>{applicationStatusLabel[a.status]}</Badge>}
          />
        ))}
        {applications && applications.length === 0 && (
          <div style={{ padding: '4px 12px 12px' }}>
            <p className="muted">아직 보낸 요청이 없어요.</p>
          </div>
        )}
      </Card>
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
      {pending ? (
        <Callout tone="warn" icon="hourglass_top">
          확인 중인 제휴 요청이 있어요. 결과가 나오면 이 화면에서 바로 알 수 있어요.
        </Callout>
      ) : (
        <Button block href="#/place/apply">
          제휴 요청하기
        </Button>
      )}
      {aside}
    </>
  )
}
