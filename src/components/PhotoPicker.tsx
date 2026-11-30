import { useRef, useState } from 'react'
import ImageCropper from './ImageCropper.tsx'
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
  /** 자를 비율 (가로 ÷ 세로). 사용자 화면에도 이 비율 그대로 보여요. 기본 16:9 (목록 사진) */
  aspect?: number
  /** 저장할 가로 픽셀 */
  outWidth?: number
  /** 빈 칸 안내 */
  emptyLabel?: string
}

/** 포토존 대표 사진 고르기: 누르면 파일 선택, 고르면 크기를 줄여서 넘겨줌 */
export default function PhotoPicker({ photo, icon, seed, onPick, onRemove, aspect = 16 / 9, outWidth = 1280, emptyLabel = '대표 사진 올리기' }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cropping, setCropping] = useState<File | null>(null)

  // 파일을 고르면 먼저 자르기 창
  function handleFile(file: File | undefined) {
    if (inputRef.current) inputRef.current.value = '' // 같은 파일을 다시 골라도 동작하게
    if (!file) return
    setError(null)
    setCropping(file)
  }

  async function upload(image: Blob) {
    setCropping(null)
    setBusy(true)
    try {
      await onPick(image)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="photo-picker">
      <button type="button" className="photo-picker-area" onClick={() => inputRef.current?.click()} disabled={busy}>
        <ZoneThumb photo={photo} icon={icon} seed={seed} alt="사진 미리보기" style={{ aspectRatio: String(aspect) }}>
          <span className="photo-picker-overlay">
            <Icon name={busy ? 'progress_activity' : photo ? 'photo_camera' : 'add_photo_alternate'} className={busy ? 'spin' : ''} />
            {busy ? '올리는 중…' : photo ? '사진 바꾸기' : emptyLabel}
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
        <span className="hint">고른 뒤 보일 부분을 잘라서 올려요. 자른 모습 그대로 사용자에게 보여요.</span>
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
      {cropping && <ImageCropper file={cropping} aspect={aspect} outWidth={outWidth} onDone={upload} onCancel={() => setCropping(null)} />}
    </div>
  )
}
