import { openURL } from 'quasar'
import { communityUrl, downloadClientUrl, feedbackUrl } from './siteUrls'

export interface ExtraAction {
  id: string
  label: string
  buttonClass: string
  icon?: string
  img?: string
  desktopOnly?: boolean
  execute: () => void
}

/** 横屏按钮与竖屏功能菜单共用的入口定义。 */
export const extraActions: ExtraAction[] = [
  {
    id: 'discuss',
    label: '加入讨论组',
    buttonClass: 'feedback',
    img: `${import.meta.env.BASE_URL}imgs/icon_feedback.png`,
    execute: () => openURL(communityUrl),
  },
  {
    id: 'feedback',
    label: '反馈/建议',
    buttonClass: 'discuss',
    img: `${import.meta.env.BASE_URL}imgs/icon_fankui.png`,
    execute: () => openURL(feedbackUrl),
  },
  {
    id: 'download-client',
    label: '下载客户端',
    buttonClass: 'desktop-only',
    icon: 'laptop',
    desktopOnly: true,
    execute: () => openURL(downloadClientUrl),
  },
]
