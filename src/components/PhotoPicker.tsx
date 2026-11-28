import { useRef, useState } from 'react'
import { resizeImage } from '../utils/image.ts'
import ZoneThumb from './ZoneThumb.tsx'
import { Button, Callout, Icon } from './ui/index.ts'

type Props = {
  /** 지금 사진 (주소 또는 미리보기 URL) */
  photo: string | null
  icon: string
  seed: string
  /** 새 사진을 골랐을 때 (크기를 줄인 이미지) */
  onPick: (image: Blob) => Promise<unknown> | void
  /** 사진 빼기 */
  onRemove?: () => Promise<unknown> | void
}

/** 포토존 대표 사진 고르기: 누르면 파일 선택, 고르면 크기를 줄여서 넘겨줌 */
export default function PhotoPicker({ photo, icon, seed, onPick, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      await onPick(await resizeImage(file))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = '' // 같은 파일을 다시 골라도 동작하게
    }
  }

  return (
    <div className="photo-picker">
      <button type="button" className="photo-picker-area" onClick={() => inputRef.current?.click()} disabled={busy}>
        <ZoneThumb photo={photo} icon={icon} seed={seed} alt="대표 사진 미리보기">
          <span className="photo-picker-overlay">
            <Icon name={busy ? 'progress_activity' : photo ? 'photo_camera' : 'add_photo_alternate'} className={busy ? 'spin' : ''} />
            {busy ? '올리는 중…' : photo ? '사진 바꾸기' : '대표 사진 올리기'}
          </span>
        </ZoneThumb>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic"
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <div className="photo-picker-foot">
        <span className="hint">가로 사진이 잘 어울려요 (16:9). 큰 사진은 자동으로 줄여서 올려요.</span>
        {photo && onRemove && (
          <Button
            variant="text"
            size="sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await Promise.resolve(onRemove()).finally(() => setBusy(false))
            }}
          >
            사진 빼기
          </Button>
        )}
      </div>
      {error && <Callout tone="error">{error}</Callout>}
    </div>
  )
}
