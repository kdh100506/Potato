import type { Inquiry } from '../types/index.ts'
import { fmtAgo, fmtDate } from '../utils/format.ts'
import { inquiryStatusLabel, inquiryStatusTone, reasonLabel, inquiryTitle } from '../utils/reports.ts'
import { Badge, Icon } from './ui/index.ts'

export const InquiryBadge = ({ i }: { i: Inquiry }) => <Badge tone={inquiryStatusTone[i.status]}>{inquiryStatusLabel[i.status]}</Badge>

/** 답변 전 안내: 포테이토 서비스 문의만 운영팀, 나머지(포토존·후기)는 그 관광지 */
const handler = (i: Inquiry) => (i.target === 'service' ? '포테이토 운영팀이' : `${i.placeName || '관광지'}에서`)

/**
 * 문의 · 신고 상세
 *  구분 · 대상 · 사유(종류) · 내용 · 보낸 사람 · 보낸 날 → 신고한 후기 → 답변(답변한 곳 · 사람 · 시각)
 */
export function InquiryBody({ i, showAuthor }: { i: Inquiry; showAuthor?: boolean }) {
  const isReport = i.kind === 'report'
  return (
    <div className="inq">
      <dl className="kv">
        <dt>구분</dt>
        <dd>{inquiryTitle(i)}</dd>
        {/* 신고 대상: 후기 신고는 후기를 쓴 사람, 포토존 신고는 그 포토존 */}
        {i.target === 'review' && i.reviewAuthor && (
          <>
            <dt>신고 대상</dt>
            <dd>
              {/* 누르면 그 후기로 이동 (지워졌으면 이름만) */}
              {i.reviewExists ? (
                <a href={`#/zone/${i.zoneId}?rid=${i.reviewId}`}>
                  {i.reviewAuthor.name}
                  {i.reviewAuthor.username && ` (@${i.reviewAuthor.username})`}님의 후기
                </a>
              ) : (
                <>
                  {i.reviewAuthor.name}
                  {i.reviewAuthor.username && ` (@${i.reviewAuthor.username})`}님의 후기
                </>
              )}
            </dd>
          </>
        )}
        {/* 후기 신고는 위 '신고 대상'과 아래 신고한 후기로 충분해서 포토존 줄은 빼요 */}
        {i.target === 'zone' && (
          <>
            <dt>{i.kind === 'report' ? '신고 대상' : '포토존'}</dt>
            <dd>
              <a href={`#/zone/${i.zoneId}`}>{i.zoneName}</a>
              {i.placeName && <span className="muted"> · {i.placeName}</span>}
            </dd>
          </>
        )}
        <dt>{isReport ? '신고 사유' : '문의 종류'}</dt>
        <dd>{reasonLabel(i)}</dd>
        <dt>{isReport ? '신고 내용' : '문의 내용'}</dt>
        <dd className="inq-content">{i.content || <span className="muted">(내용 없음)</span>}</dd>
        {showAuthor && i.author && (
          <>
            <dt>보낸 사람</dt>
            <dd>
              {i.author.name}
              {i.author.username && ` (@${i.author.username})`}
            </dd>
          </>
        )}
        <dt>보낸 날</dt>
        <dd>{fmtDate(i.createdAt)}</dd>
      </dl>

      {i.target === 'review' && (
        <section className="inq-box">
          <h5>
            신고한 후기{!i.reviewExists && <span className="inq-tag">삭제됨</span>}
          </h5>
          <p className={i.reviewExists ? '' : 'is-deleted'}>{i.reviewText}</p>
        </section>
      )}

      {i.answer && i.answerer ? (
        <div className="inq-reply">
          <span className={`inq-avatar ${i.answerer.role}`} aria-hidden="true">
            <Icon name={i.answerer.role === 'master' ? 'support_agent' : 'apartment'} size={20} />
          </span>
          <div className="inq-reply-main">
            <div className="inq-reply-head">
              <b>{i.answerer.org}</b>
              {i.answerer.name && i.answerer.name !== i.answerer.org && <span>{i.answerer.name}</span>}
              {i.answeredAt && <time title={fmtDate(i.answeredAt)}>{fmtAgo(i.answeredAt)}</time>}
              {isReport && i.status === 'resolved' && <span className="inq-reply-tag">처리 결과</span>}
            </div>
            <p>{i.answer}</p>
          </div>
        </div>
      ) : (
        <p className="inq-wait">
          <Icon name="hourglass_top" size={18} />
          {handler(i)} 확인하고 있어요. 답변이 오면 여기에 보여요.
        </p>
      )}
    </div>
  )
}
