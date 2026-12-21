import { fetchConfig } from 'src/service/configRequest'
import {
  mapPluginConfig,
  mapTilesConfig,
  mapWebConfig,
} from 'src/shared/mapConfig'

let configPromise: Promise<unknown> | null = null

/** 加载地图配置（只加载一次，所有调用方共享同一个 promise）。 */
export function loadMapConfig() {
  // 首次启动时 queryArea 可能早于配置返回，地区 watcher 会复用这里的
  // promise 等待配置就绪，避免在 mapTilesConfig 为空时创建地图。
  if (!configPromise) {
    configPromise = fetchConfig().then((config) => {
      mapWebConfig.value = config?.webMap || {}
      mapTilesConfig.value = config?.tiles || {}
      mapPluginConfig.value = config?.plugins || {}
    })
  }
  return configPromise
}
