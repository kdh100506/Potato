/** 해시 주소로 화면 이동 (예: go('/ticket/abc')) */
export function go(path: string) {
  location.hash = path
}
