interface RouteLocation {
  path: string
  fullPath: string
}

/** 百度统计页面埋点，hash 模式下以 /# 前缀记录完整路径。 */
export function trackPageview(to: RouteLocation) {
  if (window._hmt && to.path) {
    window._hmt.push(['_trackPageview', `/#${to.fullPath}`])
  }
}
