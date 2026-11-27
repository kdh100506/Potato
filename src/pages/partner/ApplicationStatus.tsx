import { partnerApi } from '../../services/api.ts'
import { useLive } from '../../hooks/useLive.ts'
import { applicationStatusLabel, fmtDate } from '../../utils/format.ts'

export default function ApplicationStatus({ id }: { id: string }) {
  const { data: a, error } = useLive(() => partnerApi.application(id), [id])

  if (error) return <p className="error">{error}</p>
  if (!a) return <p className="muted">불러오는 중…</p>

  return (
    <>
      <a className="back" href="#/partner">
        ← 파트너 홈
      </a>
      <section className="card center">
        <span className={`pill big ${a.status}`}>{applicationStatusLabel[a.status]}</span>
        <h1 className="page-title">{a.zoneName}</h1>
        <p className="muted">
          {a.placeName} · {a.region} · {fmtDate(a.createdAt)} 신청
        </p>
      </section>

      {a.status === 'pending' && (
        <section className="card">
          <h2>⏳ 심사 중이에요</h2>
          <p>포테이토 운영팀이 포토존 정보를 확인하고 있어요. 이 화면은 결과가 나오면 자동으로 바뀌어요.</p>
        </section>
      )}

      {a.status === 'approved' && (
        <section className="card highlight">
          <h2>🎉 제휴가 승인됐어요!</h2>
          <p>아래 파트너 코드와, 신청할 때 정한 PIN으로 로그인하세요. 포토존은 이미 앱에 공개됐어요.</p>
          <div className="code-box">{a.partnerCode}</div>
          <a className="btn primary" href="#/partner">
            로그인하러 가기
          </a>
        </section>
      )}

      {a.status === 'rejected' && (
        <section className="card">
          <h2>제휴 신청이 반려됐어요</h2>
          <p className="notice">사유: {a.rejectReason}</p>
          <a className="btn primary" href="#/partner/apply">
            내용 고쳐서 다시 신청
          </a>
        </section>
      )}
    </>
  )
}
