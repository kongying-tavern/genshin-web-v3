/** 地图 pane 的视觉开关，集中处理 Leaflet 容器上的 class 与透明度。 */
const paneSelectors = ['leaflet-shadow-pane', 'leaflet-marker-pane']

function setPaneClass(className: string, enabled: boolean): void {
  for (const selector of paneSelectors) {
    const pane = document.getElementsByClassName(selector)[0]
    if (pane) {
      pane.classList.toggle(className, enabled)
    }
  }
}

export function setMapOpacity(active: boolean): void {
  document.documentElement.style.setProperty('--opacity', String(active ? 1 : 0.3))
  setPaneClass('opacity_on', !active)
}

export function setUndergroundOpacity(active: boolean): void {
  setPaneClass('underground_on', active)
}
