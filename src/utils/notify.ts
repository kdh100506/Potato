/** 진동 + 브라우저 알림 (권한이 있을 때만) */
export function notify(title: string, body: string) {
  try {
    navigator.vibrate?.([200, 100, 200])
    if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body })
  } catch {
    /* 알림을 지원하지 않는 환경 */
  }
}

export async function requestNotifyPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    await Notification.requestPermission().catch(() => {})
  }
}
