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
