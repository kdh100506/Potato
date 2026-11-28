import { useEffect, useRef, useSyncExternalStore } from 'react'
import { getDialog, subscribeDialog } from '../services/dialog.ts'
import { Button, Icon } from './ui/index.ts'

/** confirmDialog / alertDialog 로 띄운 모달을 그리는 곳 (MainLayout 에 하나만) */
export default function DialogHost() {
  const d = useSyncExternalStore(subscribeDialog, getDialog)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!d) return
    confirmRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') d.resolve(false)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [d])

  if (!d) return null
  const icon = d.icon ?? (d.danger ? 'warning' : 'help')

  return (
    <div className="dialog-backdrop" onClick={() => d.resolve(false)}>
      <div
        key={d.id}
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby={d.message ? 'dialog-message' : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <span className={`dialog-icon${d.danger ? ' danger' : ''}`}>
          <Icon name={icon} filled />
        </span>
        <h2 id="dialog-title">{d.title}</h2>
        {d.message && <p id="dialog-message">{d.message}</p>}
        <div className="btn-row">
          {d.kind === 'confirm' && (
            <Button variant="grey" size="md" onClick={() => d.resolve(false)}>
              {d.cancelText}
            </Button>
          )}
          <button
            ref={confirmRef}
            type="button"
            className={`btn btn-md ${d.danger ? 'btn-danger-solid' : 'btn-primary'}`}
            onClick={() => d.resolve(true)}
          >
            <span className="btn-label">{d.confirmText}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
