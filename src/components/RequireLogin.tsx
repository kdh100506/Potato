import type { ReactNode } from 'react'
import { useAuth } from '../hooks/useAuth.ts'
import { Button, Card, EmptyState, Loading, Narrow } from './ui/index.ts'

/** 로그인해야 볼 수 있는 화면을 감싼다. 로그인 안 했으면 로그인·회원가입 안내를 보여줌 */
export default function RequireLogin({ message, kind = 'user', children }: { message?: string; kind?: 'user' | 'place'; children: ReactNode }) {
  const { ready, user } = useAuth()
  if (!ready) return <Loading />
  if (user) return <>{children}</>

  const next = encodeURIComponent(location.hash.slice(1) || '/')
  return (
    <Narrow>
      <Card>
        <EmptyState
          icon={kind === 'place' ? 'apartment' : 'lock'}
          title={kind === 'place' ? '기관 계정으로 로그인해 주세요' : '로그인이 필요해요'}
          description={message ?? '로그인하면 이어서 볼 수 있어요.'}
          action={
            <div className="btn-row" style={{ width: '100%', maxWidth: 320 }}>
              {kind === 'place' ? (
                <Button variant="grey" size="md" href="#/login">
                  일반 로그인
                </Button>
              ) : (
                <Button variant="grey" size="md" href={`#/signup?next=${next}`}>
                  회원가입
                </Button>
              )}
              <Button size="md" href={`#/login?${kind === 'place' ? 'kind=place&' : ''}next=${next}`}>
                {kind === 'place' ? '기관 로그인' : '로그인'}
              </Button>
            </div>
          }
        />
      </Card>
    </Narrow>
  )
}
