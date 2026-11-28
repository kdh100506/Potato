import { useEffect, useRef } from 'react'
import { api } from '../services/api.ts'
import { useLive } from '../hooks/useLive.ts'
import { useNow } from '../hooks/useNow.ts'
import { notify } from '../utils/notify.ts'
import { fmtClock } from '../utils/format.ts'
import { go } from '../utils/navigation.ts'
import type { Ticket } from '../types/index.ts'
import { Icon } from './ui/index.ts'

/** 어느 화면에 있든 내 예약을 지켜보다가 차례가 다가오면 알리고, 호출되면 상단 알림 카드를 띄운다. */
export default function CallBanner({ path }: { path: string }) {
  const { data: tickets } = useLive(api.myTickets, [path])
  const notified = useRef(new Set<string>())

  useEffect(() => {
    for (const t of tickets ?? []) {
      if (t.status === 'waiting' && t.peopleAhead <= 2 && !notified.current.has(`${t.id}:soon`)) {
        notified.current.add(`${t.id}:soon`)
        notify('곧 내 차례예요', `${t.zone.name} · 앞에 ${t.peopleAhead}팀 남았어요. 포토존 쪽으로 이동해 주세요.`)
      }
      if (t.status === 'called' && !notified.current.has(`${t.id}:called`)) {
        notified.current.add(`${t.id}:called`)
        notify('지금 내 차례예요!', `${t.zone.name}에서 ${t.number}번을 불렀어요. QR을 보여주세요.`)
      }
    }
  }, [tickets])

  const called = (tickets ?? []).find((t) => t.status === 'called')
  if (!called || path === `/ticket/${called.id}`) return null
  return <CalledCard ticket={called} />
}

function CalledCard({ ticket: t }: { ticket: Ticket }) {
  const now = useNow()
  const left = t.deadline ? t.deadline - now : 0

  return (
    <div className="call-banner-wrap">
      <button className="call-banner" onClick={() => go(`/ticket/${t.id}`)}>
        <span className="call-banner-icon">
          <Icon name="notifications_active" filled />
        </span>
        <span className="call-banner-text">
          <b>지금 내 차례예요!</b>
          <span>
            {t.zone.name} {t.number}번 · {left > 0 ? `${fmtClock(left)} 안에 QR 인증` : '곧 순서가 넘어가요'}
          </span>
        </span>
        <span className="call-banner-cta">
          QR 보기
          <Icon name="chevron_right" size={18} />
        </span>
      </button>
    </div>
  )
}
