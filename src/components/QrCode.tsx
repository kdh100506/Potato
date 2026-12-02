import { useEffect, useState } from 'react'

/** 문자열을 QR 이미지로 보여준다. */
export default function QrCode({ value, size = 220 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    // QR 만드는 코드는 QR이 필요할 때만 불러와요 (첫 화면을 가볍게)
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: 'M' }))
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc(null))
    return () => {
      alive = false
    }
  }, [value, size])

  return (
    <div className="qr" style={{ width: size, height: size }}>
      {src ? <img src={src} width={size} height={size} alt="예약 인증 QR" /> : <span className="muted small">QR 만드는 중…</span>}
    </div>
  )
}
