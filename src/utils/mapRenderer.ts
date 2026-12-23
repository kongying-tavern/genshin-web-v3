import type { Layer, MapOptions as LeafletMapOptions } from 'leaflet'
import type { TilesConfig } from 'src/types'
import {
  map,
  mapBounds,
  mapLayerMap,
  mapOptions,
} from 'src/shared/mapState'
import { createMap, createMapTiles } from './mapFactory'

/** 按地区绘制/重绘地图，返回是否需要重建图层。 */
export function drawMap(
  tilesConfigMap: Record<string, TilesConfig>,
  container: HTMLElement,
  areaCode = '提瓦特-base0',
) {
  const mapConfig = createMapTiles(tilesConfigMap, areaCode)
  // 配置尚未加载完成时 createMapTiles 返回 undefined，此时不能继续解引用，
  // 否则会抛 "Cannot read properties of undefined (reading 'tiles')" 中断初始化。
  if (!mapConfig) {
    return { redrawMap: false }
  }
  const tiles = mapConfig.tiles
  const tilesConfig = mapConfig.tilesConfig || {}
  const mapSettings = mapConfig.mapSettings || {}
  const mapMaxBounds = mapConfig.mapBounds || [
    [0, 0],
    [0, 0],
  ]
  const currentMapCode = mapOptions.value?.code || ''
  const newMapCode = tilesConfig.code || ''

  let redrawMap = false
  if (currentMapCode === newMapCode) {
    // 同一张底图，只需要切换视图
    const center = tilesConfig.settings?.center
    const zoom = tilesConfig.settings?.zoom
    if (Array.isArray(center) && center.length === 2) {
      map.value?.flyTo(center as [number, number], typeof zoom === 'number'
        ? zoom
        : undefined)
      mapBounds.value = mapMaxBounds
    }
    redrawMap = false
  }
  else {
    // 不同底图，需要重绘地图
    clearLayers()
    removeMap()
    const { map: mapInstance } = createMap(
      container,
      mapSettings as unknown as LeafletMapOptions,
      tiles,
    )
    map.value = mapInstance
    mapBounds.value = mapMaxBounds
    redrawMap = true
  }

  mapOptions.value = tilesConfig
  return { redrawMap }
}

/** 销毁当前地图实例。 */
export function removeMap() {
  map.value?.remove()
}

/** 移除所有已挂载的图层。 */
export function clearLayers() {
  for (const i of mapLayerMap.value.values()) {
    map.value?.removeLayer(i as unknown as Layer)
  }
}
