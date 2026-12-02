import type { ReactNode } from 'react'
import { useAuth } from '../hooks/useAuth.ts'
import { Button, Card, EmptyState, Narrow } from './ui/index.ts'

/** 로그인해야 볼 수 있는 화면을 감싼다. 로그인 안 했으면 로그인·회원가입 안내를 보여줌 (계정은 하나) */
export default function RequireLogin({ message, children }: { message?: string; children: ReactNode }) {
  const { ready, user } = useAuth()
  // 로그인 확인은 금방 끝나요. 그동안 가짜 화면을 그리지 않아요.
  if (!ready) return null
  if (user) return <>{children}</>

  const next = encodeURIComponent(location.hash.slice(1) || '/')
  return (
    <Narrow>
      <Card>
        <EmptyState
          icon="lock"
          title="로그인이 필요해요"
          description={message ?? '로그인하면 이어서 볼 수 있어요.'}
          action={
            <div className="btn-row" style={{ width: '100%', maxWidth: 320 }}>
              <Button variant="grey" size="md" href={`#/signup?next=${next}`}>
                회원가입
              </Button>
              <Button size="md" href={`#/login?next=${next}`}>
                로그인
              </Button>
            </div>
          }
        />
      </Card>
    </Narrow>
  )
}
