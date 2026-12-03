import { useState } from 'react'
import { placeApi } from '../services/api.ts'
import { confirmDialog } from '../services/dialog.ts'
import { useLive } from '../hooks/useLive.ts'
import { formatInvite } from '../utils/format.ts'
import { Callout, Icon } from './ui/index.ts'

/** 관광지 관리자: 직원 가입용 기관 코드 보기 · 복사 · 다시 발급 */
export default function InviteCode() {
  const { data, error, refresh } = useLive(placeApi.invite, [])
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const code = data ? formatInvite(data.code) : null

  async function copy() {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* 복사가 막힌 브라우저면 직접 보고 적으면 돼요 */
    }
  }

  async function reset() {
    const ok = await confirmDialog({
      title: '기관 코드를 다시 발급할까요?',
      message: '지금 코드로는 더 이상 가입할 수 없어요. 이미 가입한 직원은 그대로예요.',
      confirmText: '다시 발급',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    await placeApi.resetInvite().finally(() => setBusy(false))
    refresh()
  }

  if (error) return <Callout tone="error">{error}</Callout>
  return (
    <div className="invite">
      <button type="button" className={`invite-code-box${copied ? ' copied' : ''}`} onClick={copy} disabled={!code} aria-label="기관 코드 복사">
        <span className="invite-code">{code ?? '····-····'}</span>
        <span className="invite-copy">
          <Icon name={copied ? 'check' : 'content_copy'} size={18} />
          {copied ? '복사했어요' : '복사'}
        </span>
      </button>
      <div className="invite-foot">
        <span>직원이 회원가입할 때 이 코드를 넣으면 바로 직원이 돼요.</span>
        <button type="button" className="invite-reset" onClick={reset} disabled={busy}>
          <Icon name="autorenew" size={16} />
          다시 발급
        </button>
      </div>
    </div>
  )
}
