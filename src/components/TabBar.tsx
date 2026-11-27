const tabs = [
  { key: 'home', href: '#/', icon: '📍', label: '포토존' },
  { key: 'tickets', href: '#/tickets', icon: '🎟️', label: '내 대기' },
  { key: 'admin', href: '#/admin', icon: '🧑‍💼', label: '현장 관리' },
]

function activeTab(path: string) {
  if (path.startsWith('/ticket')) return 'tickets'
  if (path === '/admin') return 'admin'
  return 'home'
}

export default function TabBar({ path }: { path: string }) {
  const active = activeTab(path)
  return (
    <nav className="tabbar">
      {tabs.map((t) => (
        <a key={t.key} href={t.href} className={t.key === active ? 'active' : ''}>
          <span>{t.icon}</span>
          {t.label}
        </a>
      ))}
    </nav>
  )
}
