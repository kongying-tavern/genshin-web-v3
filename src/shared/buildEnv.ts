/** 构建与运行环境标志。 */
export const isToyBuild = process.env.TOY_BUILD === 'true'
export const isDev = import.meta.env.DEV
export const apiBase = process.env.VITE_API_BASE
export const legacySite = import.meta.env.VITE_LEGACY_SITE

/** 是否为官方客户端环境（FusionWeb 内核视为非官方）。 */
export const isOfficialClient = (() => {
  const ua = (window?.navigator?.userAgent || '').trim()
  if (!ua) {
    return false
  }
  return !/FusionWeb/iu.test(ua)
})()
