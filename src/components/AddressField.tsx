import { useEffect, useRef, useState } from 'react'
import { formatAddress, loadPostcode, toRegion } from '../utils/postcode.ts'
import { Callout, Icon, TextField } from './ui/index.ts'
import { useInvalid } from '../utils/validation.ts'

type Props = {
  label?: string
  /** 전체 주소 (검색한 주소 + 상세 주소) */
  value: string
  onChange: (address: string) => void
  /** 검색한 주소의 시·도 (예: '전남') — 지역 선택칸 자동 채우기용 */
  onRegion?: (region: string) => void
  required?: boolean
  /** 주소로 정해진 지역 (있으면 아래에 작게 보여줘요) */
  region?: string
}

/** 주소 입력: [주소 검색]으로 고르고, 상세 주소(동·호수, 건물 안 위치 등)는 직접 입력 */
export default function AddressField({ label = '주소', value, onChange, onRegion, required, region }: Props) {
  const invalid = useInvalid('주소를 검색해서 골라 주세요.')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [base, setBase] = useState(value)
  const [detail, setDetail] = useState('')
  const [open, setOpen] = useState(false)

  const update = (nextBase: string, nextDetail: string) => {
    setBase(nextBase)
    if (nextBase) invalid.clear()
    setDetail(nextDetail)
    onChange([nextBase, nextDetail.trim()].filter(Boolean).join(' '))
  }

  return (
    <div className={`field${invalid.message ? ' field-error' : ''}`}>
      <span className="field-label">{label}</span>
      <button ref={triggerRef} type="button" className={`address-display${base ? '' : ' is-empty'}`} onClick={() => setOpen(true)}>
        <Icon name={base ? 'location_on' : 'search'} />
        <span className="address-text">{base || '도로명, 건물명, 지번으로 검색'}</span>
        <span className="address-action">
          {base && '변경'}
          <Icon name="chevron_right" size={20} />
        </span>
      </button>
      {/* 검색 안 하고 제출하는 것을 막기 위한 숨은 칸 */}
      {required && (
        <input
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          value={base}
          onChange={() => {}}
          onInvalid={(e) => invalid.onInvalid(e, triggerRef.current)}
          required
        />
      )}
      {base && (
        <TextField
          aria-label="상세 주소"
          placeholder="상세 주소 (선택) 예) 2층, 정문 옆"
          value={detail}
          maxLength={40}
          onChange={(e) => update(base, e.target.value)}
        />
      )}
      {invalid.message && <p className="field-help">{invalid.message}</p>}
      {!invalid.message && base && region && (
        <p className="field-help address-region">
          <Icon name="map" size={16} /> 지역 · <b>{region}</b> (주소로 자동 지정)
        </p>
      )}
      {open && (
        <AddressSearchModal
          onClose={() => setOpen(false)}
          onSelect={(address, region) => {
            update(address, '')
            if (region) onRegion?.(region)
            setOpen(false)
          }}
        />
      )}
    </div>
  )
}

function AddressSearchModal({ onClose, onSelect }: { onClose: () => void; onSelect: (address: string, region: string) => void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const onSelectRef = useRef(onSelect)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  // 검색창 띄우기
  useEffect(() => {
    let alive = true
    loadPostcode()
      .then(() => {
        if (!alive || !boxRef.current || !window.daum) return
        new window.daum.Postcode({
          width: '100%',
          height: '100%',
          oncomplete: (data) => onSelectRef.current(formatAddress(data), toRegion(data.sido)),
        }).embed(boxRef.current)
      })
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [])

  // Esc 로 닫기 + 뒤 화면 스크롤 막기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="주소 검색" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>주소 검색</h2>
          <button type="button" className="modal-close" aria-label="닫기" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {error ? (
          <div style={{ padding: 20 }}>
            <Callout tone="error">{error}</Callout>
          </div>
        ) : (
          <div ref={boxRef} className="modal-body postcode-box" />
        )}
      </div>
    </div>
  )
}
