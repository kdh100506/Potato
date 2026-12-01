import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Button, Icon } from './ui/index.ts'
import type { LoadFailure } from '../hooks/useLive.ts'

type Kind = 'notfound' | 'network' | 'forbidden' | 'error' | 'crash'

const TEXT: Record<Kind, { icon: string; title: string; desc: string }> = {
  notfound: { icon: 'search_off', title: '페이지를 찾을 수 없어요', desc: '주소가 바뀌었거나 사라진 페이지예요.' },
  network: { icon: 'wifi_off', title: '서버에 연결할 수 없어요', desc: '인터넷 연결을 확인하고 다시 시도해 주세요.' },
  forbidden: { icon: 'lock', title: '볼 수 없는 페이지예요', desc: '이 페이지를 볼 권한이 없어요.' },
  error: { icon: 'error', title: '문제가 생겼어요', desc: '잠시 후 다시 시도해 주세요.' },
  crash: { icon: 'error', title: '화면을 보여주지 못했어요', desc: '새로고침하면 대부분 해결돼요.' },
}

/** 불러오기 실패 → 어떤 오류 화면인지 */
function kindOf(f: LoadFailure | null | undefined): Kind {
  if (!f) return 'error'
  if (f.status === 0) return 'network'
  if (f.status === 404) return 'notfound'
  if (f.status === 403) return 'forbidden'
  return 'error'
}

/** 오류 화면 (없는 주소 · 연결 실패 · 권한 없음 · 화면 오류) */
export default function ErrorPage({
  kind = 'error',
  failure,
  message,
  onRetry,
}: {
  kind?: Kind
  failure?: LoadFailure | null
  /** 서버가 알려준 사유 (없으면 기본 문구) */
  message?: string | null
  onRetry?: () => void
}) {
  const k = failure ? kindOf(failure) : kind
  const t = TEXT[k]
  const desc = k === 'network' ? t.desc : (message ?? failure?.message ?? t.desc)
  const retry = k === 'network' || k === 'error' || k === 'crash'
  return (
    <div className="error-page" role="alert">
      <div className="error-page-icon">
        <Icon name={t.icon} />
      </div>
      <h1 className="error-page-title">{t.title}</h1>
      <p className="error-page-desc">{desc}</p>
      <div className="error-page-actions">
        <Button variant="grey" href="#/">
          홈으로
        </Button>
        {retry && <Button onClick={onRetry ?? (() => location.reload())}>다시 시도</Button>}
      </div>
    </div>
  )
}

/** 화면을 그리다 오류가 나도 앱 전체가 하얗게 멈추지 않게 */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean; resetKey: string }> {
  state = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: { failed: boolean; resetKey: string }) {
    // 다른 화면으로 옮기면 다시 그려 봐요
    return props.resetKey !== state.resetKey ? { failed: false, resetKey: props.resetKey } : null
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    return this.state.failed ? <ErrorPage kind="crash" /> : this.props.children
  }
}
