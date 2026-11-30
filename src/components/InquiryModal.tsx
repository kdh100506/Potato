import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../services/api.ts'
import { alertDialog } from '../services/dialog.ts'
import { INQUIRY_TOPICS, REVIEW_REASONS, SERVICE_TOPICS, ZONE_REASONS } from '../utils/reports.ts'
import type { Inquiry, InquiryKind } from '../types/index.ts'
import { Button, Callout, Modal, ModalActions, SelectField, TextArea } from './ui/index.ts'

type Props =
  | { target: 'zone'; zoneId: string; zoneName: string; initialKind?: InquiryKind; onClose: () => void }
  | { target: 'review'; reviewId: string; onClose: () => void }
  | { target: 'service'; onClose: () => void }
  /** 보낸 문의 · 신고 고치기 (답변 전까지) */
  | { target: 'edit'; inquiry: Inquiry; onClose: () => void }

/** 포토존 문의 · 신고 / 후기 신고 / 포테이토 서비스 문의 */
export default function InquiryModal(props: Props) {
  const formId = useId()
  const editing = props.target === 'edit' ? props.inquiry : null
  const isReview = props.target === 'review' || editing?.target === 'review'
  const [kind] = useState<InquiryKind>(editing ? editing.kind : isReview ? 'report' : props.target === 'zone' ? (props.initialKind ?? 'inquiry') : 'inquiry')
  const isService = props.target === 'service' || editing?.target === 'service'
  const maxLen = isReview ? 300 : isService ? 1000 : 500
  const [reason, setReason] = useState(editing?.reason ?? '')
  const [content, setContent] = useState(editing?.content ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isReport = kind === 'report'
  const reasons = isReview ? REVIEW_REASONS : isReport ? ZONE_REASONS : isService ? SERVICE_TOPICS : INQUIRY_TOPICS

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!reason) return setError(isReport ? '신고 사유를 골라 주세요.' : '문의 종류를 골라 주세요.')
    setBusy(true)
    setError(null)
    try {
      if (props.target === 'edit') {
        await api.updateInquiry(props.inquiry.id, reason, content)
        props.onClose()
        return
      }
      if (props.target === 'review') await api.reportReview(props.reviewId, reason, content)
      else if (props.target === 'service') await api.askService(reason, content)
      else await api.sendInquiry(props.zoneId, kind, content, reason)
      props.onClose()
      await alertDialog(isReport ? '신고를 보냈어요' : '문의를 보냈어요', '마이 › 문의·신고 내역에서 처리 결과와 답변을 볼 수 있어요.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={
        props.target === 'edit'
          ? isReport
            ? '신고 고치기'
            : '문의 고치기'
          : props.target === 'review'
            ? '후기 신고'
            : props.target === 'service'
              ? '포테이토에 문의하기'
              : `${props.zoneName} ${isReport ? '신고' : '문의'}`
      }
      onClose={props.onClose}
    >
      <form id={formId} className="form inquiry-form" onSubmit={submit}>
        <SelectField
          label={isReport ? '신고 사유' : '문의 종류'}
          value={reason}
          options={reasons.map((r) => ({ value: r.key, label: r.label }))}
          onChange={(v) => setReason(v)}
          placeholder={isReport ? '사유를 골라 주세요' : '무엇에 대한 문의인가요?'}
          required
        />

        <TextArea
          label={isReport ? (isReview ? '자세한 내용 (선택)' : '자세한 내용') : '문의 내용'}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={maxLen}
          placeholder={
            isReport
              ? '어떤 점이 문제인지 알려 주세요.'
              : isService
                ? '서비스를 쓰면서 궁금하거나 불편한 점을 적어 주세요. 포테이토가 답변해 드려요.'
                : '운영 시간, 주차, 촬영 방법 등 궁금한 점을 적어 주세요. 관광지에서 답변해 드려요.'
          }
          help={`${content.length}/${maxLen}`}
          required={!isReview}
          minLength={isReview ? undefined : 5}
        />
        {error && <Callout tone="error">{error}</Callout>}
      </form>
      <ModalActions>
        <Button variant="grey" onClick={props.onClose}>
          취소
        </Button>
        <Button type="submit" form={formId} loading={busy} variant={isReport && !editing ? 'danger' : 'primary'}>
          {editing ? '저장' : isReport ? '신고하기' : '문의 보내기'}
        </Button>
      </ModalActions>
    </Modal>
  )
}
