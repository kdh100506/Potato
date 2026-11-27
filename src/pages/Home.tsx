import { useState } from 'react'
import { api } from '../services/api.ts'
import { useLive } from '../hooks/useLive.ts'
import ZoneCard from '../components/ZoneCard.tsx'

export default function Home() {
  const { data: zones, error } = useLive(api.zones, [])
  const [region, setRegion] = useState('전체')
  const [query, setQuery] = useState('')

  const regions = ['전체', ...new Set((zones ?? []).map((z) => z.region))]
  const shown = (zones ?? []).filter(
    (z) =>
      (region === '전체' || z.region === region) &&
      (z.name + z.region + z.address).toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <>
      <header className="hero">
        <div className="logo">🥔 포테이토</div>
        <h1>포토존 줄, 이제 폰으로 서세요</h1>
        <p>원격으로 번호표를 받고, 기다리는 동안 다른 곳을 구경하세요. 차례가 다가오면 알려드려요.</p>
      </header>

      <input
        className="search"
        placeholder="포토존·지역 검색"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="chips">
        {regions.map((r) => (
          <button key={r} className={r === region ? 'chip on' : 'chip'} onClick={() => setRegion(r)}>
            {r}
          </button>
        ))}
      </div>

      {error && <p className="error">서버에 연결할 수 없어요: {error}</p>}
      {!zones && !error && <p className="muted">불러오는 중…</p>}

      <ul className="zone-list">
        {shown.map((z) => (
          <li key={z.id}>
            <ZoneCard zone={z} />
          </li>
        ))}
      </ul>
      {zones && shown.length === 0 && <p className="muted center">검색 결과가 없어요.</p>}
    </>
  )
}
