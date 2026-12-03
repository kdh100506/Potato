import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { OperationForm, OpManual, OpStatus } from '../types/index.ts'
import { placeApi } from '../services/api.ts'
import { alertDialog } from '../services/dialog.ts'
import { DAY_LABEL, fmtClosedDays, fmtHours, fmtSchedule, opLabel, opTone } from '../utils/operation.ts'
import { Badge, Button, Card, Icon, IconBox, ListRow, Modal, ModalActions, SelectField, Tabs, TextField } from './ui/index.ts'

type Props = {
  target: 'zones' | 'facilities'
  id: string
  status: OpStatus
  manual: OpManual
  hours: { open: string; close: string } | null
  closedDays: number[]
  maintenanceNote: string | null
  /** 저장한 뒤 다시 불러오기 */
  onChange: () => void
  /** 같은 카드 맨 위에 넣을 스위치 (포토존: 예약 받기 · 사용자 앱에 공개) */
  children?: ReactNode
}

type Mode = 'auto' | 'holiday' | 'maintenance'

const MODE_LABEL: Record<Mode, string> = { auto: '자동', holiday: '휴무', maintenance: '점검 중' }

/**
 * 운영 카드 (포토존 · 시설 자세히 보기)
 *  - 상태: 누르면 모달 — 자동 · 휴무 · 점검 중을 고르고, 휴무 · 점검 중이면 안내(선택)도 함께
 *  - 운영 시간 · 정기 휴무: 누르면 모달. 자동일 때 시간 · 요일에 맞춰 바뀌어요
 */
export default function OperationCard({ target, id, status, manual, hours, closedDays, maintenanceNote, onChange, children }: Props) {
  const mode: Mode = manual ?? 'auto'
  const [modal, setModal] = useState<'status' | 'hours' | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(body: OperationForm) {
    setBusy(true)
    try {
      await placeApi.setOperation(target, id, body)
      setModal(null)
      onChange()
    } catch (e) {
      alertDialog('저장하지 못했어요', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      flush
      title="운영"
      right={
        <Badge tone={opTone[status]} large>
          {opLabel[status]}
        </Badge>
      }
    >
      {children && <div className="settings-switches">{children}</div>}
      <ListRow
        left={<IconBox icon={mode === 'maintenance' ? 'construction' : mode === 'holiday' ? 'event_busy' : 'toggle_on'} grey={mode === 'auto'} />}
        title={`상태 · ${MODE_LABEL[mode]}`}
        description={mode === 'auto' ? `운영 시간 · 정기 휴무에 맞춰 바뀌어요 (지금 ${opLabel[status]})` : maintenanceNote || '안내 없음 · 자동으로 바꿀 때까지 그대로예요'}
        onClick={() => setModal('status')}
      />
      <ListRow left={<IconBox icon="schedule" grey />} title="운영 시간 · 정기 휴무" description={fmtSchedule({ hours, closedDays })} onClick={() => setModal('hours')} />

      {modal === 'status' && (
        <StatusModal
          mode={mode}
          note={maintenanceNote ?? ''}
          busy={busy}
          isZone={target === 'zones'}
          onClose={() => setModal(null)}
          onSave={(m, note) => save(m === 'auto' ? { manual: 'auto' } : { manual: m, maintenanceNote: note })}
        />
      )}
      {modal === 'hours' && (
        <ScheduleModal hours={hours} closedDays={closedDays} busy={busy} onClose={() => setModal(null)} onSave={(h, days) => save({ hours: h, closedDays: days })} />
      )}
    </Card>
  )
}

/** 상태 바꾸기: 드롭다운으로 고르고, 휴무 · 점검 중이면 안내(선택) */
function StatusModal({
  mode: initialMode,
  note: initialNote,
  busy,
  isZone,
  onClose,
  onSave,
}: {
  mode: Mode
  note: string
  busy: boolean
  isZone: boolean
  onClose: () => void
  onSave: (mode: Mode, note: string) => void
}) {
  const formId = useId()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [note, setNote] = useState(initialNote)
  return (
    <Modal title="상태 바꾸기" onClose={onClose}>
      <form
        id={formId}
        className="form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          onSave(mode, note.trim())
        }}
      >
        <SelectField<Mode>
          label="상태"
          value={mode}
          options={[
            { value: 'auto', label: '자동', description: '운영 시간 · 정기 휴무에 맞춰 바뀌어요' },
            { value: 'holiday', label: '휴무', description: '자동으로 바꿀 때까지 휴무예요' },
            { value: 'maintenance', label: '점검 중', description: '자동으로 바꿀 때까지 점검 중이에요' },
          ]}
          onChange={setMode}
        />
        {mode !== 'auto' && (
          <>
            <TextField
              label="안내"
              optional
              value={note}
              maxLength={60}
              placeholder={mode === 'holiday' ? '예: 설 연휴 · 2월 1일부터 다시 열어요' : '예: 조명 교체 중 · 15시 재개 예정'}
              help="사용자에게 그대로 보여요."
              onChange={(e) => setNote(e.target.value)}
            />
            <p className="op-hint">
              <Icon name="info" size={18} />
              <span>
              운영 시간과 상관없이 {mode === 'holiday' ? '휴무로' : '점검 중으로'} 보여요.{isZone ? ' 그동안 새 번호표를 받을 수 없고, 이미 받은 번호표는 그대로예요.' : ''}
              </span>
            </p>
          </>
        )}
      </form>
      <ModalActions>
        <Button type="button" variant="grey" onClick={onClose}>
          취소
        </Button>
        <Button
          type="submit"
          form={formId}
          loading={busy}
          disabled={mode === initialMode && (mode === 'auto' || note.trim() === initialNote)}
        >
          {mode !== 'auto' && mode !== initialMode ? `${MODE_LABEL[mode]}${mode === 'holiday' ? '로' : '으로'} 바꾸기` : '저장'}
        </Button>
      </ModalActions>
    </Modal>
  )
}

const PRESETS = [
  { label: '09:00~18:00', open: '09:00', close: '18:00' },
  { label: '10:00~20:00', open: '10:00', close: '20:00' },
  { label: '10:00~22:00', open: '10:00', close: '22:00' },
]

/** 운영 시간 · 정기 휴무: 항상 운영 / 시간 정하기 + 쉬는 요일 */
function ScheduleModal({
  hours,
  closedDays: initialDays,
  busy,
  onClose,
  onSave,
}: {
  hours: { open: string; close: string } | null
  closedDays: number[]
  busy: boolean
  onClose: () => void
  onSave: (h: { open: string; close: string } | null, days: number[]) => void
}) {
  const formId = useId()
  const [kind, setKind] = useState<'always' | 'hours'>(hours ? 'hours' : 'always')
  const [open, setOpen] = useState(hours?.open ?? '09:00')
  const [close, setClose] = useState(hours?.close ?? '18:00')
  const [days, setDays] = useState<number[]>(initialDays)
  const toggleDay = (d: number) => setDays((v) => (v.includes(d) ? v.filter((x) => x !== d) : [...v, d].sort()))
  const h = kind === 'hours' ? { open, close } : null

  return (
    <Modal title="운영 시간 · 정기 휴무" onClose={onClose}>
      <form
        id={formId}
        className="form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          onSave(h, days)
        }}
      >
        <div className="field">
          <span className="field-label">운영 시간</span>
          <Tabs<'always' | 'hours'>
            items={[
              { key: 'always', label: '항상 운영' },
              { key: 'hours', label: '시간 정하기' },
            ]}
            value={kind}
            onChange={setKind}
          />
        </div>
        {kind === 'hours' && (
          <>
            <div className="op-times">
              <TextField label="여는 시간" type="time" value={open} required onChange={(e) => setOpen(e.target.value)} />
              <span className="op-tilde">~</span>
              <TextField label="닫는 시간" type="time" value={close} required onChange={(e) => setClose(e.target.value)} />
            </div>
            <div className="op-chips" role="group" aria-label="자주 쓰는 시간">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`op-chip${open === p.open && close === p.close ? ' on' : ''}`}
                  onClick={() => {
                    setOpen(p.open)
                    setClose(p.close)
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="field">
          <span className="field-label">
            정기 휴무 <span className="field-optional">(선택)</span>
          </span>
          <div className="op-days" role="group" aria-label="쉬는 요일">
            {DAY_LABEL.map((label, d) => (
              <button
                key={d}
                type="button"
                className={`op-day${days.includes(d) ? ' on' : ''}${d === 0 ? ' sun' : d === 6 ? ' sat' : ''}`}
                aria-pressed={days.includes(d)}
                onClick={() => toggleDay(d)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="op-summary">
          {h ? `매일 ${fmtHours(h)}${close < open ? '(다음 날까지)' : ''} 운영` : '항상 운영'}
          {days.length ? ` · ${fmtClosedDays(days)}` : ''}
        </p>
      </form>
      <ModalActions>
        <Button type="button" variant="grey" onClick={onClose}>
          취소
        </Button>
        <Button type="submit" form={formId} loading={busy} disabled={days.length === 7}>
          저장
        </Button>
      </ModalActions>
    </Modal>
  )
}
