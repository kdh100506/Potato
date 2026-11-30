import { useEffect, useRef } from 'react'
import type { LatLng } from '../../types/index.ts'
import { categoryOf } from '../../utils/categories.ts'
import { useMap } from './useMap.ts'

/** 보기 전용 작은 지도: 관광지 핀 하나 */
export default function PlaceMiniMap({ value, category, name, height = 180 }: { value: LatLng; category: string; name: string; height?: number }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { map, sizeKey } = useMap(boxRef, value, 15)
  const cat = categoryOf(category)

  useEffect(() => {
    if (!map) return
    map.setPins([{ id: 'place', position: value, kind: 'place', icon: cat.icon, color: cat.color, label: name }])
    map.setView(value, 15)
  }, [map, value, cat.icon, cat.color, name, sizeKey])

  return <div ref={boxRef} className="map-box" style={{ height }} role="img" aria-label={`${name} 위치 지도`} />
}
