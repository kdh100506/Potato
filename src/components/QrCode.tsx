import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** 문자열을 QR 이미지로 보여준다. */
export default function QrCode({ value, size = 220 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: 'M' })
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
