import { useEffect, useRef, useState } from 'react'
import type { LatLng } from '../../types/index.ts'
import { categoryOf } from '../../utils/categories.ts'
import { Icon } from '../ui/index.ts'
import { geocode } from './mapCore.ts'
import { useMap } from './useMap.ts'

type Props = {
  address: string
  value: LatLng | null
  onChange: (p: LatLng | null) => void
  category: string
  name: string
}

/**
 * 관광지 위치: 주소를 고르면 자동으로 지도 위치를 찾아 핀을 꽂아요.
 * 입구 등 정확한 자리로 핀을 끌어서 옮길 수 있어요.
 */
export default function PlaceLocationField({ address, value, onChange, category, name }: Props) {
  const [status, setStatus] = useState<'idle' | 'finding' | 'notfound'>('idle')
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  // 주소가 바뀌면 (처음 열 때 제외) 위치 다시 찾기
  const lastAddress = useRef(address)
  useEffect(() => {
    const changed = lastAddress.current !== address
    lastAddress.current = address
    if (!address.trim() || (!changed && value)) return
    let dead = false
    const t = setTimeout(() => {
      setStatus('finding')
      geocode(address)
        .then((p) => {
          if (dead) return
          setStatus(p ? 'idle' : 'notfound')
          if (p) onChangeRef.current(p)
        })
        .catch(() => !dead && setStatus('notfound'))
    }, 400)
    return () => {
      dead = true
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address])

  return (
    <div className="field">
      <span className="field-label">지도 위치</span>
      {value ? (
        <PlaceMap value={value} onChange={onChange} category={category} name={name} />
      ) : (
        <div className="map-empty">
          <Icon name={status === 'finding' ? 'progress_activity' : 'map'} className={status === 'finding' ? 'spin' : ''} />
          {status === 'finding' ? '주소로 위치를 찾고 있어요…' : status === 'notfound' ? '주소로 위치를 찾지 못했어요. 주소를 다시 골라 주세요.' : '주소를 고르면 지도에 관광지 위치가 표시돼요.'}
        </div>
      )}
      <p className="field-help">
        {status === 'finding' ? '주소로 위치를 다시 찾고 있어요…' : '주소로 찾은 위치예요. 입구 등 정확한 자리로 핀을 끌어 옮길 수 있어요.'}
      </p>
    </div>
  )
}

function PlaceMap({ value, onChange, category, name }: { value: LatLng; onChange: (p: LatLng) => void; category: string; name: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { map } = useMap(boxRef, value, 15)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])
  const cat = categoryOf(category)

  useEffect(() => {
    if (!map) return
    map.setEditPin({ kind: 'place', icon: cat.icon, color: cat.color, label: name || undefined }, value, (p) => onChangeRef.current(p))
  }, [map, value, cat.icon, cat.color, name])

  // 주소로 위치가 바뀌면 그쪽으로 이동
  useEffect(() => {
    map?.setView(value, map.getZoom() < 14 ? 15 : map.getZoom())
  }, [map, value])

  return <div ref={boxRef} className="map-box" style={{ height: 220 }} role="application" aria-label="관광지 위치 지도" />
}
