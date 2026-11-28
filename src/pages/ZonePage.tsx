import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../services/api.ts'
import { useAuth } from '../hooks/useAuth.ts'
import { useLive } from '../hooks/useLive.ts'
import { fmtWait, fmtMin, isOpenStatus } from '../utils/format.ts'
import { go } from '../utils/navigation.ts'
import { requestNotifyPermission } from '../utils/notify.ts'
import CongestionBadge from '../components/CongestionBadge.tsx'
import ZoneThumb from '../components/ZoneThumb.tsx'
import ZoneMap from '../components/map/ZoneMap.tsx'
import { kakaoMapLink, kakaoRouteLink } from '../components/map/mapCore.ts'
import ReviewSection from '../components/ReviewSection.tsx'
import { Stars } from '../components/StarRating.tsx'
import { ZoneTagList } from '../components/ZoneTags.tsx'
import type { ZoneDetail } from '../types/index.ts'
import {
  BottomCTA, Button, Callout, Card, Icon, IconBox, Loading, Split, StatGrid, Stepper, TextField,
} from '../components/ui/index.ts'

/** 사용자: 포토존 상세 · 현재 예약 현황 · 예약하기 */
export default function ZonePage({ id, focusReview }: { id: string; focusReview?: boolean }) {
  const loggedIn = !!useAuth().user
  const { data: zone, error } = useLive(() => api.zone(id), [id])

  if (error) return <Callout tone="error">{error}</Callout>
  if (!zone) return <Loading />

  const busyNow = zone.waitingCount > 0 || zone.nowServing !== null

  return (
    <>
      <a className="top-back" href="#/">
        <Icon name="arrow_back_ios_new" size={18} />
        포토존 목록
      </a>

      {zone.photo && <ZoneThumb photo={zone.photo} icon={zone.icon} seed={zone.id} alt={`${zone.name} 사진`} className="zone-hero-photo" />}

      {/* 포토존 소개 (가로 전체) */}
      <section className="zone-hero-card">
        <IconBox large icon={zone.icon} />
        <div className="zone-hero-text">
          <span className="zone-hero-place">
            {zone.placeName} · {zone.region}
          </span>
          <h1>{zone.name}</h1>
          <span className="zone-hero-address">
            <Icon name="location_on" size={16} />
            {zone.address}
          </span>
          {zone.rating !== null && (
            <a className="zone-hero-rating" href={`#/zone/${zone.id}?review=1`}>
              <Stars value={zone.rating} size={16} />
              <b>{zone.rating.toFixed(1)}</b>
              <span>후기 {zone.reviewCount}개</span>
            </a>
          )}
          {zone.description && <p className="zone-hero-desc">{zone.description}</p>}
          <ZoneTagList zone={zone} />
        </div>
        <div className="zone-hero-badge">
          <CongestionBadge zone={zone} large />
        </div>
      </section>

      <Split className="zone-split" aside={<BookingCard zone={zone} />}>
        <Card title="지금 예약 현황">
          <StatGrid
            items={[
              { label: '기다리는 팀', value: `${zone.waitingCount}팀`, icon: 'groups' },
              { label: '예상 대기', value: busyNow ? fmtWait(zone.estWaitSec) : '바로 가능', tone: busyNow ? 'primary' : 'green', icon: busyNow ? 'schedule' : 'bolt' },
              { label: '지금 순서', value: zone.nowServing ? `${zone.nowServing.number}번` : '없음', icon: 'photo_camera' },
            ]}
          />
          {zone.queue.length > 0 ? (
            <div className="queue-box">
              <div className="queue-dots" aria-label="대기 순서">
                {zone.queue.map((q) => (
                  <span key={q.number} className={`queue-dot ${q.status}`} title={`${q.number}번 · ${q.partySize}명`}>
                    {q.number}
                  </span>
                ))}
              </div>
              <div className="queue-legend">
                <span className="legend shooting">촬영 중</span>
                <span className="legend called">호출됨</span>
                <span className="legend waiting">대기</span>
              </div>
            </div>
          ) : (
            <p className="queue-empty">
              <Icon name="sentiment_satisfied" size={20} />
              지금 기다리는 팀이 없어요. 지금 예약하면 바로 차례가 와요.
            </p>
          )}
        </Card>

        {(zone.location || zone.placeLocation) && (
          <Card title="위치" className="location-card">
            <ZoneMap zones={[zone]} focus height={260} />
            <p className="muted small-text">
              {zone.address}
              {!zone.location && ' · 관광지 위치예요 (포토존 자리는 아직 등록 전)'}
            </p>
            <div className="btn-row">
              <Button variant="grey" size="md" href={kakaoMapLink(zone.name, (zone.location ?? zone.placeLocation)!)} external>
                <Icon name="map" size={18} />
                카카오맵에서 보기
              </Button>
              <Button variant="secondary" size="md" href={kakaoRouteLink(zone.name, (zone.location ?? zone.placeLocation)!)} external>
                <Icon name="directions" size={18} />
                길찾기
              </Button>
            </div>
          </Card>
        )}

        {/* 로그인 전에는 오른쪽 번호표 카드에 같은 순서가 있어서 숨겨요 */}
        {loggedIn && (
          <Card title="이렇게 이용해요" className="steps-card">
            <ol className="steps">
              <li>
                <span className="step-num">1</span>
                <div>
                  <b>번호표 받기</b>
                  <p>줄을 서지 않고 앱에서 번호표를 받아요.</p>
                </div>
              </li>
              <li>
                <span className="step-num">2</span>
                <div>
                  <b>주변 구경하기</b>
                  <p>앞에 2팀이 남으면 알림을 보내드려요.</p>
                </div>
              </li>
              <li>
                <span className="step-num">3</span>
                <div>
                  <b>QR 보여주기</b>
                  <p>차례가 되면 {fmtMin(zone.callGraceSec)} 안에 포토존에서 QR을 보여주세요.</p>
                </div>
              </li>
              <li>
                <span className="step-num">4</span>
                <div>
                  <b>마음껏 촬영</b>
                  <p>최대 {fmtMin(zone.maxShootSec)} 동안 뒷사람 눈치 보지 않고 찍어요.</p>
                </div>
              </li>
            </ol>
          </Card>
        )}
        <ReviewSection zoneId={zone.id} focus={focusReview} />
      </Split>
    </>
  )
}

/** 오른쪽(휴대폰은 아래) 예약 카드 */
function BookingCard({ zone }: { zone: ZoneDetail }) {
  const { user } = useAuth()
  const { data: mine } = useLive(api.myTickets, [zone.id, user?.id])
  const [name, setName] = useState<string | null>(null) // null 이면 계정 이름 사용
  const bookingName = name ?? user?.name ?? ''
  const [partySize, setPartySize] = useState(2)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const myOpen = (mine ?? []).find((t) => t.zone.id === zone.id && isOpenStatus(t.status))
  const next = encodeURIComponent(`/zone/${zone.id}`)
  const myOrder = zone.waitingCount + (zone.nowServing ? 1 : 0) + 1
  const busyNow = zone.waitingCount > 0 || zone.nowServing !== null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setFormError(null)
    try {
      await requestNotifyPermission()
      const ticket = await api.join(zone.id, bookingName, partySize)
      go(`/ticket/${ticket.id}`)
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // 지금 받으면 몇 번째인지 요약
  const summary = (
    <div className="booking-summary">
      <div>
        <Icon name="confirmation_number" size={20} />
        <span>지금 받으면</span>
        <b>{myOrder}번째</b>
      </div>
      <div className={busyNow ? '' : 'good'}>
        <Icon name={busyNow ? 'schedule' : 'bolt'} size={20} />
        <span>예상 대기</span>
        <b>{busyNow ? fmtWait(zone.estWaitSec) : '바로 가능'}</b>
      </div>
    </div>
  )

  if (myOpen) {
    return (
      <Card title="이미 번호표를 받았어요">
        <div className="booking-summary">
          <div>
            <Icon name="confirmation_number" size={20} />
            <span>내 번호</span>
            <b>{myOpen.number}번</b>
          </div>
          <div>
            <Icon name="groups" size={20} />
            <span>내 앞에</span>
            <b>{myOpen.peopleAhead}팀</b>
          </div>
        </div>
        <Button block href={`#/ticket/${myOpen.id}`}>
          내 번호표 보기
        </Button>
      </Card>
    )
  }

  if (!zone.accepting) {
    return (
      <Card title="번호표 받기">
        <Callout tone="warn" icon="pause_circle">
          지금은 관광지에서 예약을 잠시 멈췄어요. 잠시 뒤 다시 확인해 주세요.
        </Callout>
      </Card>
    )
  }

  if (!user) {
    return (
      <Card title="번호표 받기">
        {summary}
        {/* 번호표를 받으면 어떻게 되는지 미리 보여줘요 */}
        <ol className="booking-steps">
          <li>
            <span className="booking-step-icon">
              <Icon name="confirmation_number" size={20} />
            </span>
            <div>
              <b>번호표 받기</b>
              <small>줄 서지 않고 앱에서 순서를 맡아요</small>
            </div>
          </li>
          <li>
            <span className="booking-step-icon">
              <Icon name="notifications_active" size={20} />
            </span>
            <div>
              <b>주변 구경하다가 알림 받기</b>
              <small>차례가 가까워지면 화면에 알려 드려요</small>
            </div>
          </li>
          <li>
            <span className="booking-step-icon">
              <Icon name="qr_code_2" size={20} />
            </span>
            <div>
              <b>QR 보여주고 촬영</b>
              <small>현장에서 QR로 본인 확인 후 바로 찍어요</small>
            </div>
          </li>
        </ol>
        <div className="booking-login">
          <Button block href={`#/login?next=${next}`}>
            로그인하고 번호표 받기
          </Button>
          <Button variant="grey" block href={`#/signup?next=${next}`}>
            처음이에요 · 회원가입
          </Button>
          <p className="hint center">예약과 QR은 내 계정에 안전하게 저장돼요.</p>
        </div>
      </Card>
    )
  }

  return (
    <form className="form" onSubmit={submit}>
      <Card title="번호표 받기">
        {summary}
        <TextField
          label="예약자 이름"
          help="현장에서 관광지 관리자에게 보여요."
          value={bookingName}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
          required
        />
        <div className="field">
          <span className="field-label">인원</span>
          <Stepper value={partySize} onChange={setPartySize} min={1} max={10} unit="명" />
        </div>
        {formError && <Callout tone="error">{formError}</Callout>}
        <div className="booking-submit">
          <Button type="submit" block loading={busy}>
            번호표 받기
          </Button>
        </div>
      </Card>
      {/* 휴대폰에서는 화면 아래 고정 버튼 */}
      <div className="booking-submit-mobile">
        <BottomCTA>
          <Button type="submit" block loading={busy}>
            번호표 받기
          </Button>
        </BottomCTA>
      </div>
    </form>
  )
}
