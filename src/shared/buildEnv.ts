/** 构建与运行环境标志。 */
export const isToyBuild = process.env.TOY_BUILD === 'true'
export const isDev = import.meta.env.DEV
export const apiBase = process.env.VITE_API_BASE
function siteHost(value?: string) {
  return (value || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase() || undefined
}

export const legacySite = siteHost(import.meta.env.VITE_LEGACY_SITE)
export const newSite = siteHost(import.meta.env.VITE_NEW_SITE)
export const newSiteUrl = newSite
  ? `https://${newSite}`
  : undefined
export const maintenanceEnd = (import.meta.env.VITE_MAINTENANCE_END || '').trim() || undefined

/** 是否为官方客户端环境（FusionWeb 内核视为非官方）。 */
export const isOfficialClient = (() => {
  const ua = (window?.navigator?.userAgent || '').trim()
  if (!ua) {
    return false
  }
  return !/FusionWeb/iu.test(ua)
})()
