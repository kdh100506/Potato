import type { InquiryStatus } from '../types/index.ts'

/** 문의 종류 */
export const INQUIRY_TOPICS = [
  { key: 'howto', label: '이용 방법' },
  { key: 'hours', label: '운영 시간' },
  { key: 'booking', label: '예약·대기' },
  { key: 'facility', label: '시설·편의' },
  { key: 'etc', label: '기타' },
]

/** 포테이토 서비스 문의 종류 */
export const SERVICE_TOPICS = [
  { key: 'account', label: '계정·로그인' },
  { key: 'ticket', label: '예약·번호표' },
  { key: 'partner', label: '관광지 제휴' },
  { key: 'bug', label: '오류 신고' },
  { key: 'idea', label: '제안하기' },
  { key: 'etc', label: '기타' },
]

/** 포토존 신고 사유 */
export const ZONE_REASONS = [
  { key: 'wrong_info', label: '정보가 실제와 달라요' },
  { key: 'safety', label: '시설이 위험하거나 고장났어요' },
  { key: 'operation', label: '줄서기 운영이 불공정해요' },
  { key: 'etc', label: '기타' },
]

/** 후기 신고 사유 */
export const REVIEW_REASONS = [
  { key: 'abuse', label: '욕설·비방' },
  { key: 'spam', label: '광고·도배' },
  { key: 'unrelated', label: '포토존과 관련 없는 내용' },
  { key: 'privacy', label: '개인정보 노출' },
  { key: 'etc', label: '기타' },
]

/** 신고 사유 · 문의 종류 이름 */
export const reasonLabel = (i: { kind: string; target: string; reason: string | null }) =>
  (i.target === 'service' ? SERVICE_TOPICS : i.kind === 'inquiry' ? INQUIRY_TOPICS : i.target === 'review' ? REVIEW_REASONS : ZONE_REASONS).find((r) => r.key === i.reason)?.label ?? '기타'

export const inquiryStatusLabel: Record<InquiryStatus, string> = { open: '확인 중', answered: '답변 완료', resolved: '처리 완료' }
export const inquiryStatusTone: Record<InquiryStatus, 'orange' | 'green' | 'grey'> = { open: 'orange', answered: 'green', resolved: 'green' }

/** 문의 · 포토존 신고 · 후기 신고 */
export const inquiryTitle = (i: { kind: string; target: string }) => (i.target === 'service' ? '포테이토 문의' : i.kind === 'inquiry' ? '문의' : i.target === 'review' ? '후기 신고' : '포토존 신고')

/** 카드 제목: 'OO 신고 · 포토존 이름' (포테이토 문의는 '포테이토 문의') */
export const inquiryHeading = (i: { kind: string; target: string; zoneName: string }) => (i.target === 'service' ? inquiryTitle(i) : `${inquiryTitle(i)} · ${i.zoneName}`)
