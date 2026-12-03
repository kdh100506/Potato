import { useState, useId } from 'react'
import ErrorPage from '../components/ErrorPage.tsx'
import type { CSSProperties } from 'react'
import { categoryOf } from '../utils/categories.ts'
import { tagIcon } from '../utils/zoneOptions.ts'
import { facilityColor, facilityKind } from '../utils/facilities.ts'
import { fmtHours, fmtSchedule, opIcon, opLabel, opMessage } from '../utils/operation.ts'
import type { FormEvent, ReactNode } from 'react'
import { api } from '../services/api.ts'
import { useAuth } from '../hooks/useAuth.ts'
import { useLive } from '../hooks/useLive.ts'
import { fmtWait, fmtMin, isOpenStatus } from '../utils/format.ts'
import { go } from '../utils/navigation.ts'
import { requestNotifyPermission } from '../utils/notify.ts'
import CongestionBadge from '../components/CongestionBadge.tsx'
import ZoneMap from '../components/map/ZoneMap.tsx'
import { kakaoMapLink } from '../components/map/mapCore.ts'
import ReviewSection from '../components/ReviewSection.tsx'
import MoreMenu from '../components/MoreMenu.tsx'
import InquiryModal from '../components/InquiryModal.tsx'
import type { InquiryKind } from '../types/index.ts'
import { RatingLine } from '../components/StarRating.tsx'
import type { ZoneDetail } from '../types/index.ts'
import {
  Button, Callout, Card, Icon, Loading, Modal, Stepper, TextField, ModalActions,
} from '../components/ui/index.ts'

/** 사용자: 포토존 상세 · 현재 예약 현황 · 예약하기 */
export default function ZonePage({ id, focusReview, reviewId }: { id: string; focusReview?: boolean; reviewId?: string | null }) {
  const [helpOpen, setHelpOpen] = useState(false)
  const [inquiry, setInquiry] = useState<InquiryKind | null>(null)
  const { user } = useAuth()
  const { data: zone, error, failure, refresh } = useLive(() => api.zone(id), [id])
  // 문의 · 신고는 로그인한 계정만 (답변을 받아야 해서)
  const openInquiry = (kind: InquiryKind) => (user ? setInquiry(kind) : go(`/login?next=${encodeURIComponent(`/zone/${id}`)}`))

  if (error) return <ErrorPage failure={failure} onRetry={refresh} />
  if (!zone) return <Loading variant="zone" />

  const busyNow = zone.waitingCount > 0 || zone.nowServing !== null
  const cat = categoryOf(zone.category)

  return (
    <>
      <a className="top-back" href="#/">
        <Icon name="arrow_back_ios_new" size={18} />
        포토존 목록
      </a>

      {/* 포토존 소개: 사진과 정보를 한 카드로 */}
      <section className={`zone-hero${zone.banner ?? zone.photo ? ' has-photo' : ''}`}>
        {(zone.banner ?? zone.photo) && (
          <div className="zone-hero-media">
            <img src={(zone.banner ?? zone.photo)!} alt={`${zone.name} 사진`} fetchPriority="high" decoding="async" />
          </div>
        )}
        <div className="zone-hero-body">
          {/* 문의 · 신고: 카드 오른쪽 위 */}
          <div className="zone-hero-more">
            <MoreMenu
              label="문의·신고"
              items={[
                { label: '문의하기', icon: 'chat', onClick: () => openInquiry('inquiry') },
                { label: '신고하기', icon: 'report', danger: true, onClick: () => openInquiry('report') },
              ]}
            />
          </div>
          {/* 머리: 왼쪽은 이름·정보, 오른쪽은 번호표 받기 (휴대폰은 아래로) */}
          <div className="zone-hero-head">
            <div className="zone-hero-headinfo">
              <div className="zone-hero-meta">
                <span className="zone-cat" style={{ '--cat': cat.color } as CSSProperties}>
                  <Icon name={cat.icon} size={16} filled />
                  {cat.label}
                </span>
                <span className="zone-hero-place">{zone.placeName}</span>
              </div>
              <div className="zone-hero-title">
                <h1>{zone.name}</h1>
              </div>
              <div className="zone-hero-sub">
                <span>
                  <Icon name="location_on" size={16} />
                  {zone.address}
                </span>
                {zone.rating !== null && (
                  <a className="zone-hero-rating" href={`#/zone/${zone.id}?review=1`} aria-label={`별점 ${zone.rating.toFixed(1)}점, 후기 ${zone.reviewCount}개`}>
                    <RatingLine rating={zone.rating} count={zone.reviewCount} size={18} />
                  </a>
                )}
              </div>
              {zone.description && <p className="zone-hero-desc">{zone.description}</p>}
            </div>
          </div>

          {/* 시설 안내 */}
          {(zone.tags.length > 0 || zone.hours || zone.closedDays.length > 0) && (
            <ul className="zone-hero-notes">
              {(zone.hours || zone.closedDays.length > 0) && (
                <li>
                  <Icon name="schedule" size={18} />
                  {fmtSchedule(zone)}
                </li>
              )}
              {zone.tags.map((t) => (
                <li key={t}>
                  <Icon name={tagIcon(t)} size={18} />
                  {t}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {inquiry && <InquiryModal target="zone" zoneId={zone.id} zoneName={zone.name} initialKind={inquiry} onClose={() => setInquiry(null)} />}

      {helpOpen && (
        <Modal title="이렇게 이용해요" onClose={() => setHelpOpen(false)}>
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
        </Modal>
      )}

      <div className="zone-body">
        <Card
          title={
            <span className="title-with-help">
              지금 예약 현황
              <button type="button" className="help-btn" aria-label="이용 방법 보기" onClick={() => setHelpOpen(true)}>
                <Icon name="help" size={18} />
              </button>
            </span>
          }
          right={<CongestionBadge zone={zone} large />}
        >
          {/* 한 문장으로 지금 상태 + 작은 숫자 세 개 */}
          {zone.status !== 'open' ? (
            <div className={`queue-now op-${zone.status}`}>
              <span className="queue-now-icon">
                <Icon name={opIcon[zone.status]} filled />
              </span>
              <div>
                <b>
                  {zone.status === 'maintenance'
                    ? '지금은 점검 중이에요'
                    : zone.status === 'holiday'
                      ? zone.manual
                        ? '지금은 휴무예요'
                        : '오늘은 정기 휴무일이에요'
                      : '지금은 운영 시간이 아니에요'}
                </b>
                <span>
                  {zone.status === 'maintenance'
                    ? zone.maintenanceNote || '점검이 끝나면 다시 번호표를 받을 수 있어요.'
                    : zone.status === 'holiday'
                      ? zone.maintenanceNote || (zone.manual ? '다시 열면 번호표를 받을 수 있어요.' : `${fmtSchedule(zone)}이에요.`)
                      : `운영 시간은 ${fmtHours(zone.hours)}이에요. 운영 시간에 번호표를 받을 수 있어요.`}
                </span>
              </div>
            </div>
          ) : (
            <div className={`queue-now${busyNow ? '' : ' free'}`}>
              <span className="queue-now-icon">
                <Icon name={busyNow ? 'schedule' : 'bolt'} filled />
              </span>
              <div>
                <b>{busyNow ? `${fmtWait(zone.estWaitSec)} 기다려요` : '지금 바로 찍을 수 있어요'}</b>
                <span>{busyNow ? '번호표를 받고 주변을 구경하다 오세요.' : '기다리는 팀이 없어요. 지금 받으면 바로 차례예요.'}</span>
              </div>
            </div>
          )}
          <dl className="queue-numbers">
            <div>
              <dt>기다리는 팀</dt>
              <dd>{zone.waitingCount}팀</dd>
            </div>
            <div>
              <dt>지금 순서</dt>
              <dd>{zone.nowServing ? `${zone.nowServing.number}번` : '없음'}</dd>
            </div>
            <div>
              <dt>팀당 촬영</dt>
              <dd>{fmtMin(zone.maxShootSec)}</dd>
            </div>
            <div>
              <dt>QR 인증</dt>
              <dd>차례 후 {fmtMin(zone.callGraceSec)}</dd>
            </div>
          </dl>
          {zone.queue.length > 0 && (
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
          )}
        </Card>

        {(zone.location || zone.placeLocation) && (
          <Card title="위치" className="location-card">
            <div className="map-wrap">
              <ZoneMap zones={[zone]} focus height={320} facilities={zone.facilities} />
              <a
                className="map-icon-btn"
                href={kakaoMapLink(zone.name, (zone.location ?? zone.placeLocation)!)}
                target="_blank"
                rel="noreferrer"
                aria-label="카카오맵에서 보기"
                title="카카오맵에서 보기"
              >
                <Icon name="map" size={20} />
              </a>
            </div>
            <p className="muted small-text">
              {zone.address}
              {!zone.location && ' · 관광지 위치예요 (포토존 자리는 아직 등록 전)'}
            </p>
            {zone.facilities.length > 0 && (
              <div className="facility-list" aria-label="관광지 시설">
                {zone.facilities.map((f) => {
                  const k = facilityKind(f.kind)
                  return (
                    <span
                      key={f.id}
                      className={`facility-chip${f.status !== 'open' ? ` is-${f.status}` : ''}`}
                      style={{ '--pin': facilityColor(f.kind) } as CSSProperties}
                      title={[k.label, fmtSchedule(f), opMessage(f), f.description].filter(Boolean).join(' · ')}
                    >
                      <Icon name={k.icon} size={16} filled />
                      {f.name}
                      {f.status !== 'open' && <em>{opLabel[f.status]}</em>}
                    </span>
                  )
                })}
              </div>
            )}
          </Card>
        )}

        <ReviewSection zoneId={zone.id} focus={focusReview} highlight={reviewId ?? undefined} />
      </div>


      <BookingBar zone={zone} />
    </>
  )
}

/** 번호표 받기: 소개 카드 안 한 줄 (+ 안 보이면 작은 알약 버튼) → 누르면 모달에서 이름·인원 정하고 받기 */
function BookingBar({ zone }: { zone: ZoneDetail }) {
  const formId = useId()
  const { user } = useAuth()
  const { data: mine } = useLive(api.myTickets, [zone.id, user?.id])
  const [open, setOpen] = useState(false)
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

  // 버튼 하나만 (지금 상태는 아래 "지금 예약 현황"에서 보여요)
  const action: ReactNode = myOpen ? (
    <Button block href={`#/ticket/${myOpen.id}`}>
      내 번호표 보기 · {myOpen.number}번
    </Button>
  ) : zone.status !== 'open' ? (
    <Button block disabled>
      {zone.status === 'maintenance' ? '점검 중이라 번호표를 받을 수 없어요' : zone.status === 'holiday' ? '휴무라 번호표를 받을 수 없어요' : '운영 시간이 아니에요'}
    </Button>
  ) : !zone.accepting ? (
    <Button block disabled>
      지금은 예약을 잠시 멈췄어요
    </Button>
  ) : user ? (
    <Button block onClick={() => setOpen(true)}>
      번호표 받기
    </Button>
  ) : (
    <Button block href={`#/login?next=${next}`}>
      로그인하고 번호표 받기
    </Button>
  )

  return (
    <>
      {/* 번호표 받기: 화면 오른쪽 아래에 늘 떠 있는 알약 버튼 (맨 아래 내용이 가리지 않게 빈칸) */}
      <div className="booking-spacer" aria-hidden="true" />
      <div className="booking-pill" role="region" aria-label="번호표 받기">
        {action}
      </div>

      {open && (
        <Modal title="번호표 받기" onClose={() => setOpen(false)}>
          <form id={formId} className="form" onSubmit={submit}>
            {/* 예약 현황과 같은 모양: 선으로 나눈 숫자 둘 */}
            <dl className="queue-numbers booking-numbers">
              <div>
                <dt>지금 받으면</dt>
                <dd>{myOrder}번째</dd>
              </div>
              <div>
                <dt>예상 대기</dt>
                <dd className={busyNow ? '' : 'good'}>{busyNow ? fmtWait(zone.estWaitSec) : '바로 가능'}</dd>
              </div>
            </dl>
            <TextField
              label="예약자 이름"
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
            <ModalActions>
              <Button type="submit" form={formId} block loading={busy}>
                {zone.name} 번호표 받기
              </Button>
            </ModalActions>
          </form>
        </Modal>
      )}
    </>
  )
}
