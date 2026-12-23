import { Notify } from 'quasar'

type NotifyPosition = 'top' | 'bottom' | 'center' | 'left' | 'right'
  | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export interface AppNotice {
  message: string
  type?: string
  position?: NotifyPosition
}

type NoticeListener = (notice: AppNotice) => void
const noticeListeners = new Set<NoticeListener>()

/** 订阅业务与请求提示信号，由 UI 层统一展示。 */
export function onAppNotice(listener: NoticeListener): () => void {
  noticeListeners.add(listener)
  return () => {
    noticeListeners.delete(listener)
  }
}

/** 发出提示信号；没有 UI 订阅者时静默忽略。 */
export function emitAppNotice(
  message: string,
  type = 'positive',
  position?: NotifyPosition,
): void {
  const notice: AppNotice = { message, type, position }
  noticeListeners.forEach(listener => listener(notice))
}

/** 把 axios 请求错误转成统一提示信号。 */
export function notifyRequestError(error: unknown): void {
  if ((error as { noticeShown?: boolean } | null)?.noticeShown) {
    return
  }
  const err = error as {
    response?: { status?: number, statusText?: string }
    request?: unknown
    message?: string
  }
  if (err?.response) {
    emitAppNotice(`${err.response.status} ${err.response.statusText}`, 'negative')
  }
  else if (err?.request) {
    emitAppNotice('链接失败，请稍后重试', 'negative')
  }
  else {
    emitAppNotice(err?.message || '请求失败，请稍后重试', 'negative')
  }
}

/** Quasar 通知提示封装。 */
export function createNotify(
  msg: string,
  type = 'positive',
  position: NotifyPosition = 'top',
) {
  Notify.create({
    type,
    message: msg,
    position,
    timeout: 1000,
  })
}
