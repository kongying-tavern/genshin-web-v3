import type { Map as LeafletMap } from 'leaflet'
import type { PluginConfig } from 'src/types'
import type { ShallowRef } from 'vue'
import { ensureVisitorToken } from 'src/service/visitorRequest'
import { map } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useConfigStore } from 'src/stores/configStore'
import { useMapStore } from 'src/stores/mapStore'
import { useMapViewStore } from 'src/stores/mapViewStore'
import { useMarkStore } from 'src/stores/markStore'
import { drawMap } from 'src/utils/mapRenderer'
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useMapLayer } from './useMapLayer'
import { useUrlTarget } from './useUrlTarget'

/** 地图页的启动编排：URL 定位、建图、游客态续期与跨 store 联动。 */
export function useMapBootstrap(mapDom: Readonly<ShallowRef<HTMLElement | null>>) {
  const route = useRoute()
  const mapLayer = useMapLayer()
  const mapStore = useMapStore()
  const areaStore = useAreaStore()
  const configStore = useConfigStore()
  const markStore = useMarkStore()
  const mapViewStore = useMapViewStore()
  let visitorTokenTimer: ReturnType<typeof setInterval> | undefined

  // 在 router.push("/") 清掉 query 之前把参数交给定位控制器
  const urlTarget = useUrlTarget()

  // 按当前地区刷新底图与插件配置，调用前须保证配置已就绪
  function updateAreaMap() {
    const areaCode = areaStore.selectedChildArea?.code || ''
    const pluginConfig = configStore.plugins[areaCode]
    const pluginExtra = (pluginConfig as PluginConfig | undefined)?.extra || []
    mapViewStore.undergroundShow = pluginExtra.includes('underground')

    const { redrawMap } = drawMap(
      configStore.tiles,
      mapDom.value as HTMLElement,
      areaCode,
    )
    if (redrawMap) {
      // 底图切换后旧图层缓存失效，清空已选物品（由地图页编排，utils 不耦合 store）
      mapStore.selectedItemList = []
    }
    const chestGroup = mapLayer.getChestGroup()
    if (redrawMap && chestGroup && map.value) {
      chestGroup.addTo(map.value as LeafletMap)
    }

    if (mapViewStore.undergroundOpacity) {
      mapLayer.undergroundOpacitySwitch()
    }
    // 底图就绪后处理 URL 定位参数（内部保证只执行一次）
    urlTarget.apply()
  }

  onMounted(() => {
    urlTarget.apply(route.query)
    void Promise.all([
      configStore.load(),
      areaStore.loadAreas(),
    ]).then(() => {
      const areaCode = areaStore.selectedChildArea?.code || ''
      drawMap(configStore.tiles, mapDom.value as HTMLElement, areaCode)
      // 配置缺失时无法建图，后续地区切换会在配置就绪后重试
      if (!map.value) {
        return
      }
      mapLayer.initChestGroup()
      markStore.initStorage()
      mapLayer.opacitySwitch()
      void markStore.refreshLayerCount()
      updateAreaMap()
    }).catch(() => {})

    visitorTokenTimer = setInterval(() => {
      void ensureVisitorToken().catch(() => {})
    }, 300e3)
  })

  onUnmounted(() => {
    if (visitorTokenTimer !== undefined) {
      clearInterval(visitorTokenTimer)
    }
  })

  watch(() => areaStore.selectedChildArea, () => {
    if (configStore.loaded && map.value) {
      updateAreaMap()
    }
  })

  watch(() => mapStore.teleportList, () => {
    if (mapViewStore.teleportState) {
      mapLayer.teleportLayerInit()
    }
  })
}
