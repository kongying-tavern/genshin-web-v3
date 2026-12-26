import { Dialog } from 'quasar'

/** Quasar 模态提示，替代原生 alert。 */
export function alertDialog(message: string, title = '提示') {
  return Dialog.create({
    title,
    message,
    ok: { label: '确定', flat: true, color: 'primary' },
  })
}

/** Quasar 模态确认，替代原生 confirm；返回用户是否确认。 */
export function confirmDialog(message: string, title = '提示'): Promise<boolean> {
  return new Promise((resolve) => {
    Dialog.create({
      title,
      message,
      cancel: { label: '取消', flat: true, color: 'grey' },
      ok: { label: '确定', flat: true, color: 'primary' },
      persistent: true,
    })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false))
      .onDismiss(() => resolve(false))
  })
}
