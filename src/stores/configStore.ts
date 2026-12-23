import type { PluginConfig, TilesConfig, WebAppConfig, WebMapConfig } from 'src/types'
import { defineStore } from 'pinia'
import { fetchConfig } from 'src/service/configRequest'
import { ref } from 'vue'

/** 地图配置：webapp.json 的加载与分发，全应用共享同一份配置与加载 promise。 */
export const useConfigStore = defineStore('config', () => {
  const webMap = ref<WebMapConfig>({})
  const tiles = ref<Record<string, TilesConfig>>({})
  const plugins = ref<Record<string, PluginConfig>>({})
  const loaded = ref(false)

  // 只加载一次，所有调用方共享同一个 promise；放 store 闭包内，不暴露给外部
  let loadPromise: Promise<void> | null = null

  function load() {
    if (!loadPromise) {
      loadPromise = fetchConfig()
        .then((config: WebAppConfig) => {
          webMap.value = config?.webMap || {}
          tiles.value = config?.tiles || {}
          plugins.value = config?.plugins || {}
          loaded.value = true
        })
        .catch((error) => {
          loadPromise = null
          throw error
        })
    }
    return loadPromise
  }

  return { webMap, tiles, plugins, loaded, load }
})
