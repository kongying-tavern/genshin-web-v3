import type { LayerGroup, Map as LeafletMap, TileLayer } from 'leaflet'
import type { MapOptions } from 'src/types'
import { ref } from 'vue'

/** 地图实例 */
export const map = ref<LeafletMap | null>(null)

/** 地图容器 DOM */
export const mapDom = ref<HTMLElement | null>(null)

/** 瓦片图层实例 */
export const mapTiles = ref<TileLayer | null>(null)

/** 当前地图配置 */
export const mapOptions = ref<MapOptions>({})

/** 地图边界 */
export const mapBounds = ref<number[][]>([
  [0, 0],
  [0, 0],
])

/** 图层映射 */
export const mapLayerMap = ref(new Map<number, LayerGroup>())
