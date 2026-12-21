import { Notify } from 'quasar'

type NotifyPosition = 'top' | 'bottom' | 'center' | 'left' | 'right'
  | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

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
