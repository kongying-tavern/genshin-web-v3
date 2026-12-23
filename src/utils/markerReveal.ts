import type { Map as LeafletMap } from 'leaflet'
import type { ClusterMarker } from 'src/types/leafletPlugins'

const settleMaxTries = 80
const settleMinTicks = 6
const settleInterval = 100

/**
 * 展开目标点位所在的最外层可见聚合簇。
 * 本项目改造过的 markercluster 把 clusterShow 置为空实现，spiderfy 后
 * clusterHide 设置的 opacity 0 不会恢复，需手动恢复子点位透明度。
 */
export function revealClusterMarker(marker: ClusterMarker): void {
  if (marker._icon) {
    return
  }

  let cluster = marker.__parent
  while (cluster && !cluster._icon && cluster.__parent) {
    cluster = cluster.__parent
  }
  if (cluster && typeof cluster.spiderfy === 'function') {
    cluster.spiderfy()
    const children
      = typeof cluster.getAllChildMarkers === 'function'
        ? cluster.getAllChildMarkers()
        : []
    children.forEach((child) => {
      if (typeof child.setOpacity === 'function') {
        child.setOpacity(1)
      }
    })
  }
}

/**
 * 等待 flyTo 动画结束后再展开聚合并弹出弹窗。
 * 返回取消函数，供调用方在作用域销毁时清理定时器。
 */
export function revealMarkerWhenSettled(
  getMap: () => LeafletMap | undefined,
  marker: ClusterMarker,
  latLng: [number, number],
  targetZoom: number,
): () => void {
  let tries = 0
  let settledTicks = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let cancelled = false

  function cancel() {
    cancelled = true
    if (timer !== undefined) {
      clearTimeout(timer)
    }
  }

  function reveal() {
    const map = getMap()
    if (!map || marker._popup?.isOpen()) {
      return
    }
    revealClusterMarker(marker)
    marker.openPopup()
  }

  function waitSettle() {
    if (cancelled) {
      return
    }
    const map = getMap()
    if (!map || marker._popup?.isOpen()) {
      return
    }
    const center = map.getCenter()
    const zoom = map.getZoom()
    const settled
      = Math.abs(center.lat - latLng[0]) < 2
        && Math.abs(center.lng - latLng[1]) < 2
        && Math.abs(zoom - targetZoom) < 0.05
    // 地图静止后 markercluster 仍会在动画结束时重新聚合一次，
    // 需再多等一小段稳定时间，否则刚展开的簇会被重置、弹窗被关。
    settledTicks = settled
      ? settledTicks + 1
      : 0
    if (settledTicks >= settleMinTicks || tries >= settleMaxTries) {
      reveal()
      return
    }
    tries += 1
    timer = setTimeout(waitSettle, settleInterval)
  }

  timer = setTimeout(waitSettle, settleInterval)
  return cancel
}
