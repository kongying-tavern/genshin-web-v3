import type { ExtraAction } from 'src/shared/extraActions'
import { useQuasar } from 'quasar'
import { extraActions } from 'src/shared/extraActions'
import { useAuthStore } from 'src/stores/authStore'
import { useSaveStore } from 'src/stores/saveStore'
import { useSyncStore } from 'src/stores/syncStore'
import { computed } from 'vue'
import { useArchiveSync } from './useArchiveSync'
import { useGiteeAuth } from './useGiteeAuth'

/** 功能菜单、UA 调试与设备形态判断。 */
export function useExtraActions() {
  const $q = useQuasar()
  const authStore = useAuthStore()
  const saveStore = useSaveStore()
  const syncStore = useSyncStore()
  const { checkLogState } = useGiteeAuth()
  const { syncFromLegacy, syncing } = useArchiveSync()
  // 设备形态在会话内不变，探测一次即可，无需响应式
  const isDesk = !!$q.platform.is.desktop

  // 接收端常驻入口：仅合并本地标记，不依赖登录态或云端存档
  const legacySyncAction = computed<ExtraAction | null>(() => syncStore.isReceiver
    ? {
        id: 'legacy-sync',
        label: syncing.value ? '正在同步旧站点点位' : '同步旧站点点位',
        buttonClass: '',
        icon: 'mdi-cloud-download-outline',
        execute: () => syncFromLegacy(),
      }
    : null)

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
    const menuActions = legacySyncAction.value
      ? [...extraActions, legacySyncAction.value]
      : extraActions
    const optionsList = [
      ...menuActions.map(action => ({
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
    legacySyncAction,
  }
}
