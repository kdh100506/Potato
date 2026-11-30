// 카카오맵 JavaScript SDK 중 이 앱이 쓰는 부분만 적은 타입
declare namespace kakao.maps {
  function load(cb: () => void): void
  class LatLng {
    constructor(lat: number, lng: number)
    getLat(): number
    getLng(): number
  }
  class LatLngBounds {
    constructor()
    extend(p: LatLng): void
  }
  class Point {
    constructor(x: number, y: number)
  }
  class Map {
    constructor(el: HTMLElement, opts: { center: LatLng; level: number })
    setCenter(p: LatLng): void
    getCenter(): LatLng
    setMaxLevel(level: number): void
    panTo(p: LatLng): void
    setLevel(level: number): void
    getLevel(): number
    setBounds(b: LatLngBounds, top?: number, right?: number, bottom?: number, left?: number): void
    setDraggable(on: boolean): void
    addControl(c: ZoomControl, pos: number): void
    relayout(): void
    getProjection(): { coordsFromContainerPoint(p: Point): LatLng }
  }
  class ZoomControl {}
  const ControlPosition: { RIGHT: number; BOTTOMRIGHT: number }
  class CustomOverlay {
    constructor(opts: { position: LatLng; content: HTMLElement; xAnchor?: number; yAnchor?: number; zIndex?: number; clickable?: boolean; map?: Map })
    setMap(map: Map | null): void
    setPosition(p: LatLng): void
    setContent(el: HTMLElement): void
  }
  namespace event {
    function addListener(target: Map, type: string, cb: (e: { latLng: LatLng }) => void): void
  }
  namespace services {
    const Status: { OK: string }
    class Geocoder {
      addressSearch(q: string, cb: (result: { x: string; y: string }[], status: string) => void): void
    }
  }
}
