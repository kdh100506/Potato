import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import type { LatLng } from '../../types/index.ts'
import { createMapHandle } from './mapCore.ts'
import type { MapHandle } from './mapCore.ts'

/** 지도 손잡이 만들기 (처음 한 번). 엔진을 비동기로 불러와서 준비되면 handle 이 생겨요. */
export function useMap(elRef: RefObject<HTMLDivElement | null>, center: LatLng, zoom: number) {
  const [handle, setHandle] = useState<MapHandle | null>(null)
  const [failed, setFailed] = useState(false)
  /** 상자 크기가 바뀐 횟수 (바뀌면 핀이 다 보이게 다시 맞추는 데 써요) */
  const [sizeKey, setSizeKey] = useState(0)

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
    // 상자 크기가 바뀌면 (목록↔지도 전환, 레이아웃이 자리 잡을 때 등) 지도를 다시 맞춰요
    // 카카오맵은 만들 때 크기를 한 번만 재서, 안 하면 타일이 어긋나고 핀이 화면 밖으로 가요
    let last = ''
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      const key = `${Math.round(width)}x${Math.round(height)}`
      if (key === last || !width || !height) return
      last = key
      h?.relayout()
      setSizeKey((n) => n + 1)
    })
    ro.observe(elRef.current!)
    return () => {
      dead = true
      ro.disconnect()
      h?.destroy()
    }
    // 처음 위치로만 만들고, 이후 이동은 handle 로
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { map: handle, failed, sizeKey }
}
