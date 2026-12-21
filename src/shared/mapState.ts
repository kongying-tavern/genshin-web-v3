import type { ItemRecord, MapOptions } from 'src/types'
import { ref } from 'vue'

/** 地图实例 */
export const map = ref(null)

/** 地图容器 DOM */
export const mapDom = ref(null)

/** 瓦片图层实例 */
export const mapTiles = ref(null)

/** 当前地图配置 */
export const mapOptions = ref<MapOptions>({})

/** 地图边界 */
export const mapBounds = ref([
  [0, 0],
  [0, 0],
])

/** 图层映射 */
export const mapLayerMap = ref(new Map())

/** 已选择的物品 */
export const mapSelectedItems = ref<ItemRecord[]>([])
