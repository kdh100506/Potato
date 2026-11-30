import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { Inquiry } from '../types/index.ts'
import { Button, Callout, TextArea } from './ui/index.ts'

/** 답변 쓰기 (답변이 있으면 '답변 고치기'로 열어요) */
export default function AnswerForm({ i, send }: { i: Inquiry; send: (id: string, answer: string) => Promise<unknown> }) {
  const formId = useId()
  const [editing, setEditing] = useState(!i.answer)
  const [answer, setAnswer] = useState(i.answer ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await send(i.id, answer)
      setEditing(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!editing) {
    return (
      <Button variant="grey" size="md" onClick={() => setEditing(true)}>
        답변 고치기
      </Button>
    )
  }
  return (
    <form id={formId} className="form" onSubmit={submit}>
      <TextArea
        label={i.kind === 'report' ? '확인 결과' : '답변'}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        maxLength={500}
        placeholder={i.kind === 'report' ? '어떻게 확인하고 조치했는지 알려 주세요.' : '보낸 분에게 보여요.'}
        required
        minLength={2}
      />
      {error && <Callout tone="error">{error}</Callout>}
      <div className="btn-row">
        {i.answer && (
          <Button variant="grey" size="md" onClick={() => setEditing(false)}>
            취소
          </Button>
        )}
        <Button type="submit" size="md" loading={busy}>
          {i.answer ? '답변 고치기' : '답변 보내기'}
        </Button>
      </div>
    </form>
  )
}
