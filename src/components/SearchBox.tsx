import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import type { Zone } from '../types/index.ts'
import { go } from '../utils/navigation.ts'
import { Icon } from './ui/index.ts'

const RECENT_KEY = 'potato.recentSearches'
const MAX_RECENT = 8

function loadRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}
function saveRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)))
  } catch {
    /* 저장 못 해도 괜찮음 */
  }
}

/** 검색어와 같은 부분을 굵게 */
function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  )
}

type Item =
  | { kind: 'zone'; zone: Zone }
  | { kind: 'keyword'; text: string; icon: string; sub?: string }

/**
 * 포토존 검색창
 *  - 누르면: 최근 검색어 · 추천 포토존 · 인기 키워드
 *  - 입력하면: 이름·관광지·지역·태그가 맞는 포토존과 관광지를 바로 보여줌 (↑↓ · Enter · Esc)
 */
export default function SearchBox({ zones, value, onChange }: { zones: Zone[] | null; value: string; onChange: (q: string) => void }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [recent, setRecent] = useState(loadRecent)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const q = value.trim()
  const list = zones ?? []

  // 바깥을 누르면 닫기
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function remember(text: string) {
    const t = text.trim()
    if (!t) return
    const next = [t, ...recent.filter((r) => r !== t)].slice(0, MAX_RECENT)
    setRecent(next)
    saveRecent(next)
  }

  // ── 입력 중: 예상 검색어 ──
  const lower = q.toLowerCase()
  const zoneMatches = q
    ? list
        .filter((z) => [z.name, z.placeName, z.region, ...z.tags].some((t) => t.toLowerCase().includes(lower)))
        .sort((a, b) => Number(!a.name.toLowerCase().includes(lower)) - Number(!b.name.toLowerCase().includes(lower)))
        .slice(0, 6)
    : []
  const placeMatches = q
    ? [...new Set(list.map((z) => z.placeName))].filter((p) => p.toLowerCase().includes(lower) && p !== q).slice(0, 3)
    : []
  const typedItems: Item[] = [
    ...zoneMatches.map((zone) => ({ kind: 'zone' as const, zone })),
    ...placeMatches.map((text) => ({
      kind: 'keyword' as const,
      text,
      icon: 'account_balance',
      sub: `관광지 · 포토존 ${list.filter((z) => z.placeName === text).length}곳`,
    })),
  ]

  // ── 비어 있을 때: 추천 ──
  const recommended = [...list]
    .filter((z) => z.accepting)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviewCount - a.reviewCount || a.waitingCount - b.waitingCount)
    .slice(0, 4)
  const tagCount = new Map<string, number>()
  for (const z of list) for (const t of z.tags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1)
  const regionCount = new Map<string, number>()
  for (const z of list) regionCount.set(z.region, (regionCount.get(z.region) ?? 0) + 1)
  const keywords = [
    ...[...tagCount.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t),
    ...[...regionCount.entries()].sort((a, b) => b[1] - a[1]).map(([r]) => r),
  ].slice(0, 8)
  const emptyItems: Item[] = recommended.map((zone) => ({ kind: 'zone' as const, zone }))

  const items = q ? typedItems : emptyItems

  function choose(item: Item) {
    if (item.kind === 'zone') {
      remember(q || item.zone.name)
      setOpen(false)
      go(`/zone/${item.zone.id}`)
    } else {
      onChange(item.text)
      remember(item.text)
      setOpen(false)
    }
  }

  function pickKeyword(text: string) {
    onChange(text)
    remember(text)
    setOpen(false)
    inputRef.current?.blur()
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(items.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(-1, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (open && active >= 0 && items[active]) choose(items[active])
      else {
        remember(q)
        setOpen(false)
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    }
  }

  const row = (item: Item, i: number): ReactNode => {
    const cls = `suggest-row${i === active ? ' active' : ''}`
    if (item.kind === 'zone') {
      const z = item.zone
      const busy = z.waitingCount > 0 || z.nowServing
      return (
        <li key={`z-${z.id}`} role="option" aria-selected={i === active} className={cls} onPointerEnter={() => setActive(i)} onClick={() => choose(item)}>
          <span className="suggest-icon">
            <Icon name={z.icon} size={20} />
          </span>
          <span className="suggest-text">
            <b>
              <Highlight text={z.name} q={q} />
            </b>
            <small>
              <Highlight text={`${z.placeName} · ${z.region}`} q={q} />
              {z.rating !== null && ` · ★ ${z.rating.toFixed(1)}`}
            </small>
          </span>
          <span className={`suggest-badge ${busy ? '' : 'free'}`}>{busy ? `대기 ${z.waitingCount}팀` : '바로 가능'}</span>
        </li>
      )
    }
    return (
      <li key={`k-${item.text}`} role="option" aria-selected={i === active} className={cls} onPointerEnter={() => setActive(i)} onClick={() => choose(item)}>
        <span className="suggest-icon grey">
          <Icon name={item.icon} size={20} />
        </span>
        <span className="suggest-text">
          <b>
            <Highlight text={item.text} q={q} />
          </b>
          {item.sub && <small>{item.sub}</small>}
        </span>
        <Icon name="north_west" size={18} className="suggest-fill" />
      </li>
    )
  }

  const showPanel = open && zones !== null && (q ? true : recent.length + emptyItems.length + keywords.length > 0)

  return (
    <div className={`search search-box${showPanel ? ' open' : ''}`} ref={rootRef}>
      <Icon name="search" />
      <input
        ref={inputRef}
        className="field-control"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls="search-suggest"
        aria-autocomplete="list"
        aria-label="포토존 검색"
        placeholder="포토존, 관광지, 지역 검색"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={onKeyDown}
      />
      {value && (
        <button type="button" className="search-clear" aria-label="검색어 지우기" onClick={() => { onChange(''); inputRef.current?.focus() }}>
          <Icon name="cancel" filled size={20} />
        </button>
      )}

      {showPanel && (
        <div className="suggest-panel" id="search-suggest">
          {q ? (
            typedItems.length > 0 ? (
              <ul className="suggest-list" role="listbox">
                {typedItems.map(row)}
              </ul>
            ) : (
              <p className="suggest-empty">'{q}'와(과) 맞는 포토존이 없어요</p>
            )
          ) : (
            <>
              {recent.length > 0 && (
                <section>
                  <div className="suggest-head">
                    <span>최근 검색어</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecent([])
                        saveRecent([])
                      }}
                    >
                      전체 삭제
                    </button>
                  </div>
                  <div className="suggest-chips">
                    {recent.map((r) => (
                      <span key={r} className="suggest-chip">
                        <button type="button" onClick={() => pickKeyword(r)}>
                          <Icon name="history" size={16} />
                          {r}
                        </button>
                        <button
                          type="button"
                          className="suggest-chip-x"
                          aria-label={`${r} 지우기`}
                          onClick={() => {
                            const next = recent.filter((x) => x !== r)
                            setRecent(next)
                            saveRecent(next)
                          }}
                        >
                          <Icon name="close" size={14} />
                        </button>
                      </span>
                    ))}
                  </div>
                </section>
              )}
              {keywords.length > 0 && (
                <section>
                  <div className="suggest-head">
                    <span>추천 검색어</span>
                  </div>
                  <div className="suggest-chips">
                    {keywords.map((k) => (
                      <button key={k} type="button" className="suggest-chip keyword" onClick={() => pickKeyword(k)}>
                        <Icon name="trending_up" size={16} />
                        {k}
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {emptyItems.length > 0 && (
                <section>
                  <div className="suggest-head">
                    <span>추천 포토존</span>
                  </div>
                  <ul className="suggest-list" role="listbox">
                    {emptyItems.map(row)}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
