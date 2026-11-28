import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import jsQR from 'jsqr'

/**
 * 카메라로 QR 읽기 (뒤쪽 카메라, 태블릿이면 앞쪽도 괜찮아요)
 *  on 이 true 인 동안 프레임마다 QR을 찾고, 찾으면 onFound 를 부르고 멈춰요.
 *  다시 읽으려면 on 을 껐다 켜거나 resumeKey 를 바꿔요.
 */
export function useQrCamera(
  videoRef: RefObject<HTMLVideoElement | null>,
  on: boolean,
  onFound: (text: string) => void,
  opts: { facingMode?: 'environment' | 'user'; resumeKey?: unknown } = {},
) {
  const [error, setError] = useState<string | null>(null)
  const onFoundRef = useRef(onFound)
  useEffect(() => {
    onFoundRef.current = onFound
  }, [onFound])

  useEffect(() => {
    if (!on) return
    let stream: MediaStream | null = null
    let frame = 0
    let stopped = false
    const canvas = document.createElement('canvas')

    function tick() {
      if (stopped) return
      const video = videoRef.current
      if (video && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(video, 0, 0)
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const found = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })
        if (found?.data) {
          navigator.vibrate?.(100)
          onFoundRef.current(found.data)
          return
        }
      }
      frame = requestAnimationFrame(tick)
    }

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: opts.facingMode ?? 'environment' }, audio: false })
        if (stopped) return stream.getTracks().forEach((t) => t.stop())
        const video = videoRef.current!
        video.srcObject = stream
        await video.play()
        setError(null)
        tick()
      } catch {
        if (!stopped) setError('카메라를 켤 수 없어요.')
      }
    }

    start()
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, opts.facingMode, opts.resumeKey])

  return { error }
}
