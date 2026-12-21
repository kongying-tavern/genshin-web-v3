import type { ComputedRef, Ref } from 'vue'
import _ from 'lodash'
import { openURL, useQuasar } from 'quasar'
import {
  communityUrl,
  downloadClientUrl,
  feedbackUrl,
} from 'src/shared/siteUrls'
import { computed } from 'vue'

interface ExtraActionsDeps {
  isLogged: ComputedRef<boolean>
  saveMarked: Ref<boolean>
  checkLogState: () => void
}

/** 功能菜单、UA 调试与设备形态判断。 */
export function useExtraActions(deps: ExtraActionsDeps) {
  const $q = useQuasar()
  const isDesk = computed(() => !!$q.platform.is.desktop)

  function showUa() {
    $q.dialog({
      title: '调试',
      html: true,
      message: `<div>UA: ${window.navigator?.userAgent}</div>`,
    })
  }

  function showBottomSheet() {
    let optionsList = [
      {
        label: '加入讨论组',
        img: `${import.meta.env.BASE_URL}imgs/icon_feedback.png`,
        id: 'discuss',
        executor: () => {
          openURL(communityUrl)
        },
      },
      {
        label: '反馈/建议',
        img: `${import.meta.env.BASE_URL}imgs/icon_fankui.png`,
        id: 'feedback',
        executor: () => {
          openURL(feedbackUrl)
        },
      },
      {
        label: '下载客户端',
        icon: 'laptop',
        id: 'download-client',
        desktopOnly: true,
        executor: () => {
          openURL(downloadClientUrl)
        },
      },
      {
        label: () => {
          if (!deps.isLogged.value) {
            return '登录'
          }
          else if (!deps.saveMarked.value) {
            return '存档'
          }
          else {
            return '存档(有改动尚未保存)'
          }
        },
        icon: () =>
          deps.isLogged.value ? 'mdi-content-save' : 'mdi-account-outline',
        id: 'save',
        executor: () => {
          deps.checkLogState()
        },
      },
    ]

    optionsList = _.chain(optionsList)
      .map((v) => {
        v.label = _.isFunction(v.label)
          ? v.label()
          : v.label
        v.icon = _.isFunction(v.icon)
          ? v.icon()
          : v.icon
        v.img = _.isFunction(v.img)
          ? v.img()
          : v.img

        if (v.desktopOnly && !isDesk.value) {
          return null
        }
        return v
      })
      .filter(v => v)
      .value() as typeof optionsList

    $q
      .bottomSheet({
        message: '功能菜单',
        class: 'q-pb-lg',
        dark: true,
        grid: true,
        actions: optionsList as unknown as NonNullable<Parameters<typeof $q.bottomSheet>[0]>['actions'],
      })
      .onOk((action) => {
        action = action || {}
        if (_.isFunction(action.executor)) {
          action.executor()
        }
      })
  }

  return {
    showUa,
    showBottomSheet,
  }
}
