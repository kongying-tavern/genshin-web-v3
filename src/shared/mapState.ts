import type { LayerGroup, Map as LeafletMap } from 'leaflet'
import type { MapOptions } from 'src/types'
import { ref } from 'vue'

/** 地图实例与运行时共享状态，供纯地图工具与编排 hook 共同读写。 */
export const map = ref<LeafletMap | null>(null)

/** 当前地图配置 */
export const mapOptions = ref<MapOptions>({})

/** 地图边界 */
export const mapBounds = ref<number[][]>([
  [0, 0],
  [0, 0],
])

/** 图层映射 */
export const mapLayerMap = ref(new Map<number, LayerGroup>())
