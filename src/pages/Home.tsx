import { useState } from 'react'
import ErrorPage from '../components/ErrorPage.tsx'
import { api } from '../services/api.ts'
import { useLive } from '../hooks/useLive.ts'
import { REGIONS } from '../utils/format.ts'
import { CATEGORIES, categoryOf } from '../utils/categories.ts'
import CategoryFilter from '../components/CategoryFilter.tsx'
import ZoneTile from '../components/ZoneTile.tsx'
import ZoneMap from '../components/map/ZoneMap.tsx'
import SearchBox from '../components/SearchBox.tsx'
import { EmptyState, Loading, SelectField, Tabs, Top } from '../components/ui/index.ts'

type View = 'list' | 'map'

function readView(): View {
  try {
    return localStorage.getItem('potato.homeView') === 'map' ? 'map' : 'list'
  } catch {
    return 'list'
  }
}

/** 사용자: 포토존 목록 */
export default function Home() {
  const { data: zones, error, failure, refresh } = useLive(api.zones, [])
  const [region, setRegion] = useState('전체')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [view, setViewState] = useState<View>(readView)
  const setView = (v: View) => {
    setViewState(v)
    try {
      localStorage.setItem('potato.homeView', v)
    } catch {
      /* 저장 못 해도 괜찮음 */
    }
  }

  // 17개 시·도 모두 보여주고, 옆에 포토존 수
  const regions = ['전체', ...REGIONS]
  const counts: Record<string, number> = { 전체: zones?.length ?? 0 }
  for (const r of REGIONS) counts[r] = (zones ?? []).filter((z) => z.region === r).length
  const q = query.trim().toLowerCase()
  const inRegion = (zones ?? []).filter((z) => region === '전체' || z.region === region)
  const shown = inRegion.filter(
    (z) =>
      (category === 'all' || z.category === category) &&
      (z.name + z.placeName + z.region + z.address + categoryOf(z.category).label).toLowerCase().includes(q),
  )
  // 지금 지역에서 종류별 포토존 수
  const catCounts: Record<string, number> = { all: inRegion.length }
  for (const c of CATEGORIES) catCounts[c.key] = inRegion.filter((z) => z.category === c.key).length

  return (
    <>
      <Top
        upper={<span className="brand">포테이토</span>}
        title={'포토존 줄,\n이제 폰으로 서세요'}
        subtitle="번호표를 받고 주변을 구경하다가, 차례가 되면 QR로 인증하세요."
      />

      {/* 검색 + 지역 선택 (17개 시·도는 칩으로 늘어놓으면 너무 많아서 선택칸으로) */}
      <div className="home-filter">
        <SearchBox zones={zones} value={query} onChange={setQuery} />
        <div className="region-select">
          <SelectField
            value={region}
            options={regions.map((r) => ({
              value: r,
              label: r === '전체' ? '전체 지역' : r,
              description: zones ? (counts[r] ? `포토존 ${counts[r]}곳` : '아직 포토존이 없어요') : undefined,
            }))}
            onChange={setRegion}
            sheetTitle="지역 고르기"
          />
        </div>
      </div>

      {zones && <CategoryFilter value={category} counts={catCounts} onChange={setCategory} />}

      {error && <ErrorPage failure={failure} onRetry={refresh} />}
      {!zones && !error && <Loading variant="zones" />}

      {zones && (
        <>
          <div className="section-bar">
            <h2 className="section-head">포토존 {shown.length}곳</h2>
            <div className="view-toggle">
              <Tabs<View>
                items={[
                  { key: 'list', label: '목록' },
                  { key: 'map', label: '지도' },
                ]}
                value={view}
                onChange={setView}
              />
            </div>
          </div>
          {shown.length === 0 ? (
            // 결과가 없을 때는 카드 배경 없이 문구만
            <EmptyState
              icon={q ? 'search_off' : 'map'}
              title={q ? '찾는 포토존이 없어요' : `${region === '전체' ? '' : `${region} 지역 `}${category === 'all' ? '' : `${categoryOf(category).label} `}포토존이 아직 없어요`.trim()}
              description={q ? '다른 지역이나 검색어로 찾아보세요.' : category !== 'all' ? '다른 종류나 지역을 골라 보세요.' : '제휴 관광지가 늘어나면 이곳에도 포토존이 생겨요.'}
            />
          ) : view === 'map' ? (
            <>
              <ZoneMap zones={shown} height={560} />
            </>
          ) : (
            <div className="zone-tile-grid">
              {shown.map((z) => (
                <ZoneTile key={z.id} zone={z} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}
