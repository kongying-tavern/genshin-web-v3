import type { PluginConfig, TilesConfig, WebMapConfig } from 'src/types'
import { ref } from 'vue'

/** 地图页面配置 */
export const mapWebConfig = ref<WebMapConfig>({})

/** 地图瓦片配置 */
export const mapTilesConfig = ref<Record<string, TilesConfig>>({})

/** 地图插件配置 */
export const mapPluginConfig = ref<Record<string, PluginConfig>>({})
