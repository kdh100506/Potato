// 앱 안의 확인·알림 모달 (브라우저 기본 confirm / alert 대신)
//   if (!(await confirmDialog({ title: '예약을 취소할까요?', danger: true }))) return
//   await alertDialog('삭제하지 못했어요.')

export type DialogRequest = {
  id: number
  kind: 'confirm' | 'alert'
  title: string
  message?: string
  confirmText: string
  cancelText: string
  /** 되돌릴 수 없는 동작이면 빨간 버튼 */
  danger: boolean
  icon?: string
  resolve: (ok: boolean) => void
}

type Options = {
  title: string
  message?: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
  icon?: string
}

let current: DialogRequest | null = null
let seq = 0
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function subscribeDialog(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export const getDialog = () => current

function open(kind: DialogRequest['kind'], opts: Options): Promise<boolean> {
  // 이미 떠 있는 모달이 있으면 취소로 닫고 새로 띄움
  current?.resolve(false)
  return new Promise<boolean>((resolve) => {
    current = {
      id: ++seq,
      kind,
      title: opts.title,
      message: opts.message,
      confirmText: opts.confirmText ?? '확인',
      cancelText: opts.cancelText ?? '취소',
      danger: opts.danger ?? false,
      icon: opts.icon,
      resolve: (ok) => {
        current = null
        emit()
        resolve(ok)
      },
    }
    emit()
  })
}

/** 확인 모달: 확인이면 true */
export const confirmDialog = (opts: Options) => open('confirm', opts)

/** 알림 모달: 확인 버튼 하나 */
export const alertDialog = (title: string, message?: string) =>
  open('alert', { title, message, icon: 'error' }).then(() => undefined)
