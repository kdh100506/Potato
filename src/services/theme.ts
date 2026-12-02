// 화면 모드: 시스템(기기 설정 따름) · 라이트 · 다크. 이 기기에만 저장돼요.
export type ThemeMode = 'system' | 'light' | 'dark'

const KEY = 'potato.theme'
const DARK = '(prefers-color-scheme: dark)'

export function getThemeMode(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function syncThemeColor() {
  const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia(DARK).matches)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#18181b' : '#ffffff')
}

/** 지금 다크 모드로 보이는지 (저장값이 없으면 기기 설정) */
export function isDarkNow() {
  const m = getThemeMode()
  return m === 'dark' || (m === 'system' && matchMedia(DARK).matches)
}

export function setThemeMode(mode: ThemeMode) {
  try {
    if (mode === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, mode)
  } catch {
    /* 저장 불가 환경은 이번만 적용 */
  }
  applyThemeMode(mode)
}

export function applyThemeMode(mode = getThemeMode()) {
  if (mode === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = mode
  syncThemeColor()
}

/** 앱 시작: 저장된 모드 적용 + 기기 설정이 바뀌면 상단 색도 맞춤 */
export function startTheme() {
  applyThemeMode()
  matchMedia(DARK).addEventListener('change', syncThemeColor)
}
