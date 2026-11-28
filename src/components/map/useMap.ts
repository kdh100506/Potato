import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import type { LatLng } from '../../types/index.ts'
import { createMapHandle } from './mapCore.ts'
import type { MapHandle } from './mapCore.ts'

/** 지도 손잡이 만들기 (처음 한 번). 엔진을 비동기로 불러와서 준비되면 handle 이 생겨요. */
export function useMap(elRef: RefObject<HTMLDivElement | null>, center: LatLng, zoom: number) {
  const [handle, setHandle] = useState<MapHandle | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let dead = false
    let h: MapHandle | null = null
    createMapHandle(elRef.current!, center, zoom)
      .then((m) => {
        if (dead) m.destroy()
        else {
          h = m
          setHandle(m)
        }
      })
      .catch(() => !dead && setFailed(true))
    return () => {
      dead = true
      h?.destroy()
    }
    // 처음 위치로만 만들고, 이후 이동은 handle 로
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { map: handle, failed }
}
