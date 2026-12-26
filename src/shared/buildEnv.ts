import { siteUrl } from './siteUrls'

/** 构建与运行环境标志。 */
export const isToyBuild = process.env.TOY_BUILD === 'true'
export const isDev = import.meta.env.DEV
export const apiBase = process.env.VITE_API_BASE
/** 站点配置需带协议，统一归一化为浏览器 origin（协议 + 主机 + 端口）。 */
function siteOrigin(value?: string) {
  const text = (value || '').trim()
  if (!text) {
    return undefined
  }
  try {
    const url = new URL(text)
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.origin
      : undefined
  }
  catch {
    return undefined
  }
}

export const legacySite = siteOrigin(import.meta.env.VITE_LEGACY_SITE)
export const newSite = siteOrigin(import.meta.env.VITE_NEW_SITE)
export const newSiteUrl = newSite
export const maintenanceEnd = (import.meta.env.VITE_MAINTENANCE_END || '').trim() || undefined

/** 接收端手动同步挂载的隐藏旧站点 iframe 标记，该 iframe 只推送本地点位，不参与云端同步。 */
export const archiveSyncFrameParam = 'kyjgArchiveSyncFrame'
export const isArchiveSyncFrame = new URLSearchParams(window.location.search)
  .get(archiveSyncFrameParam) === '1'

/** 共享 Cookie 域，不带协议；未配置时回退官网主域。 */
function cookieDomainName(value?: string): string | undefined {
  const text = (value || '').trim().replace(/^\.+/, '').toLowerCase()
  return /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(text)
    ? text
    : undefined
}

export const cookieDomain = cookieDomainName(import.meta.env.VITE_COOKIE_DOMAIN)
  ?? new URL(siteUrl).hostname

/** 是否为官方客户端环境（FusionWeb 内核视为非官方）。 */
export const isOfficialClient = (() => {
  const ua = (window?.navigator?.userAgent || '').trim()
  if (!ua) {
    return false
  }
  return !/FusionWeb/iu.test(ua)
})()
