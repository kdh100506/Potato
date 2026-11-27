import { useEffect, useRef } from 'react'
import { api } from '../services/api.ts'
import { useLive } from '../hooks/useLive.ts'
import { notify } from '../utils/notify.ts'
import { go } from '../utils/navigation.ts'

/** 어느 화면에 있든 내 예약을 지켜보다가 차례가 다가오면 알리고, 호출되면 상단 배너를 띄운다. */
export default function CallBanner({ path }: { path: string }) {
  const { data: tickets } = useLive(api.myTickets, [path])
  const notified = useRef(new Set<string>())

  useEffect(() => {
    for (const t of tickets ?? []) {
      if (t.status === 'waiting' && t.peopleAhead <= 2 && !notified.current.has(`${t.id}:soon`)) {
        notified.current.add(`${t.id}:soon`)
        notify('🥔 곧 내 차례예요', `${t.zone.name} · 앞에 ${t.peopleAhead}팀 남았어요. 포토존 쪽으로 이동해 주세요.`)
      }
      if (t.status === 'called' && !notified.current.has(`${t.id}:called`)) {
        notified.current.add(`${t.id}:called`)
        notify('📣 지금 내 차례예요!', `${t.zone.name}에서 ${t.number}번을 호출했어요.`)
      }
    }
  }, [tickets])

  const called = (tickets ?? []).find((t) => t.status === 'called')
  if (!called || path === `/ticket/${called.id}`) return null
  return (
    <button className="call-banner" onClick={() => go(`/ticket/${called.id}`)}>
      📣 <b>{called.zone.name}</b> {called.number}번, 지금 내 차례예요! 눌러서 확인 →
    </button>
  )
}
