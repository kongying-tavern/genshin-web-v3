import { useQuasar } from 'quasar'
import { extraActions } from 'src/shared/extraActions'
import { useAuthStore } from 'src/stores/authStore'
import { useSaveStore } from 'src/stores/saveStore'
import { useGiteeAuth } from './useGiteeAuth'

/** 功能菜单、UA 调试与设备形态判断。 */
export function useExtraActions() {
  const $q = useQuasar()
  const authStore = useAuthStore()
  const saveStore = useSaveStore()
  const { checkLogState } = useGiteeAuth()
  // 设备形态在会话内不变，探测一次即可，无需响应式
  const isDesk = !!$q.platform.is.desktop

  function showUa() {
    $q.dialog({
      title: '调试',
      html: true,
      message: `<div>UA: ${window.navigator?.userAgent}</div>`,
    })
  }

  function showBottomSheet() {
    const saveLabel = !authStore.isLogged
      ? '登录'
      : !saveStore.changeMark
          ? '存档'
          : '存档(有改动尚未保存)'
    const optionsList = [
      ...extraActions.map(action => ({
        label: action.label,
        img: action.img,
        icon: action.icon,
        id: action.id,
        desktopOnly: action.desktopOnly,
        executor: action.execute,
      })),
      {
        label: saveLabel,
        icon: authStore.isLogged ? 'mdi-content-save' : 'mdi-account-outline',
        id: 'save',
        desktopOnly: false,
        executor: () => checkLogState(),
      },
    ].filter(v => !(v.desktopOnly && !isDesk))

    $q
      .bottomSheet({
        message: '功能菜单',
        class: 'q-pb-lg',
        dark: true,
        grid: true,
        actions: optionsList as unknown as NonNullable<Parameters<typeof $q.bottomSheet>[0]>['actions'],
      })
      .onOk((action) => {
        if (typeof action?.executor === 'function') {
          action.executor()
        }
      })
  }

  return {
    showUa,
    showBottomSheet,
  }
}
