import { useAuth } from '../hooks/useAuth.ts'
import { Icon } from './ui/index.ts'

function activeTab(path: string) {
  if (path.startsWith('/ticket')) return 'tickets'
  if (path.startsWith('/place') || path.startsWith('/master')) return 'place'
  if (path === '/me' || path.startsWith('/login') || path.startsWith('/signup')) return 'me'
  return 'home'
}

export default function TabBar({ path }: { path: string }) {
  const { user } = useAuth()
  const active = activeTab(path)
  const tabs = [
    { key: 'home', href: '#/', icon: 'location_on', label: '포토존' },
    { key: 'tickets', href: '#/tickets', icon: 'confirmation_number', label: '내 예약' },
    { key: 'place', href: '#/place', icon: 'apartment', label: '관광지 관리' },
    user
      ? { key: 'me', href: '#/me', icon: 'account_circle', label: '마이' }
      : {
          key: 'me',
          // 로그인·회원가입 화면에서는 next 를 다시 붙이지 않음
          href: path.startsWith('/login') || path.startsWith('/signup') ? `#${path}` : `#/login?next=${encodeURIComponent(path)}`,
          icon: 'login',
          label: '로그인',
        },
  ]

  return (
    // 휴대폰: 화면 아래 탭바 / 태블릿·PC: 화면 위 메뉴 (CSS에서 위치를 바꿈)
    <nav className="tabbar">
      <a className="tabbar-brand" href="#/">
        <Icon name="photo_camera" filled />
        포테이토
      </a>
      {tabs.map((t) => (
        <a key={t.key} href={t.href} className={t.key === active ? 'active' : ''}>
          <Icon name={t.icon} filled={t.key === active} />
          {t.label}
        </a>
      ))}
    </nav>
  )
}
