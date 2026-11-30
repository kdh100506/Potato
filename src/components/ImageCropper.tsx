import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { Button, Icon, Modal, ModalActions } from './ui/index.ts'

type Props = {
  file: File
  /** 가로 ÷ 세로 (목록 16/9, 배너 3) — 사용자 화면에도 이 비율 그대로 보여요 */
  aspect: number
  /** 저장할 가로 픽셀 */
  outWidth: number
  title?: string
  onDone: (image: Blob) => void
  onCancel: () => void
}

/**
 * 사진 자르기: 정해진 비율의 틀 안에서 사진을 끌어 옮기고 확대해서 고르면,
 * 틀에 보이는 부분 그대로 잘라서 넘겨줘요. (사용자 화면에도 이 모습 그대로 떠요)
 */
export default function ImageCropper({ file, aspect, outWidth, title = '사진 자르기', onDone, onCancel }: Props) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [frameW, setFrameW] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 }) // 사진 왼쪽 위 (틀 기준, px)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 파일 → 이미지
  const notImage = !file.type.startsWith('image/')
  useEffect(() => {
    if (notImage) return
    let dead = false // 개발 모드에서 두 번 실행될 때 앞의 것은 무시
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => !dead && setImg(image)
    image.onerror = () => !dead && setError('사진을 열지 못했어요. 다른 사진을 골라 주세요.')
    image.src = url
    return () => {
      dead = true
      URL.revokeObjectURL(url)
    }
  }, [file, notImage])

  // 틀 너비 재기
  useLayoutEffect(() => {
    const el = frameRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setFrameW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const frameH = frameW / aspect
  const base = img && frameW ? Math.max(frameW / img.naturalWidth, frameH / img.naturalHeight) : 1
  const scale = base * zoom
  const dispW = img ? img.naturalWidth * scale : 0
  const dispH = img ? img.naturalHeight * scale : 0

  // 사진이 틀을 늘 다 덮도록 위치 제한
  const clamp = (p: { x: number; y: number }, w = dispW, h = dispH) => ({
    x: Math.min(0, Math.max(frameW - w, p.x)),
    y: Math.min(0, Math.max(frameH - h, p.y)),
  })

  // 처음엔 가운데
  const centered = useRef(false)
  useEffect(() => {
    if (!img || !frameW || centered.current) return
    centered.current = true
    setPos({ x: (frameW - dispW) / 2, y: (frameH - dispH) / 2 })
  }, [img, frameW, frameH, dispW, dispH])

  // 확대할 때 가운데를 기준으로
  function changeZoom(next: number) {
    if (!img) return
    const cx = (frameW / 2 - pos.x) / scale
    const cy = (frameH / 2 - pos.y) / scale
    const s = base * next
    const w = img.naturalWidth * s
    const h = img.naturalHeight * s
    setZoom(next)
    setPos(clamp({ x: frameW / 2 - cx * s, y: frameH / 2 - cy * s }, w, h))
  }

  // 끌어서 옮기기
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  function onDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y }
  }
  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    setPos(clamp({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }))
  }
  const onUp = () => (drag.current = null)

  async function done() {
    if (!img) return
    setBusy(true)
    try {
      const outH = Math.round(outWidth / aspect)
      const canvas = document.createElement('canvas')
      canvas.width = outWidth
      canvas.height = outH
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      // 틀에 보이는 부분 = 원본에서 (−x/s, −y/s) 부터 (틀/s) 크기
      ctx.drawImage(img, -pos.x / scale, -pos.y / scale, frameW / scale, frameH / scale, 0, 0, outWidth, outH)
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('사진을 처리하지 못했어요.'))), 'image/jpeg', 0.88),
      )
      onDone(blob)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={onCancel} size="lg">
      <div className="cropper">
        <p className="muted">사진을 끌어서 옮기고, 아래 막대로 확대해 보이는 부분을 골라 주세요. 이 모습 그대로 사용자에게 보여요.</p>
        <div
          ref={frameRef}
          className="cropper-frame"
          style={{ aspectRatio: String(aspect) }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          {img && (
            <img
              src={img.src}
              alt=""
              draggable={false}
              style={{ width: dispW, height: dispH, transform: `translate(${pos.x}px, ${pos.y}px)` }}
            />
          )}
          <div className="cropper-grid" aria-hidden="true" />
        </div>
        <label className="cropper-zoom">
          <Icon name="zoom_out" size={20} />
          <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} aria-label="확대" />
          <Icon name="zoom_in" size={20} />
        </label>
        {(error || notImage) && <p className="field-help cropper-error">{error ?? '사진 파일만 올릴 수 있어요.'}</p>}
        <ModalActions>
          <Button variant="grey" onClick={onCancel}>
            취소
          </Button>
          <Button onClick={done} loading={busy} disabled={!img}>
            이대로 쓰기
          </Button>
        </ModalActions>
      </div>
    </Modal>
  )
}
