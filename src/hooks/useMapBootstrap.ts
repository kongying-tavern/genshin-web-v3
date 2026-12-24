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
import { usePopupStore } from 'src/stores/popupStore'
import { setMapOpacity, setUndergroundOpacity } from 'src/utils/mapPane'
import { drawMap } from 'src/utils/mapRenderer'
import { emitAppNotice } from 'src/utils/notify'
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
  const popupStore = usePopupStore()
  const mapViewStore = useMapViewStore()
  let visitorTokenTimer: ReturnType<typeof setInterval> | undefined
  let disposed = false

  // 在 router.push("/") 清掉 query 之前把参数交给定位控制器
  const urlTarget = useUrlTarget()

  // 底图重绘后绑定一次弹窗关闭信号，清空弹窗 store 的当前点位
  function bindPopupClose() {
    map.value?.on('popupclose', () => popupStore.closePopup())
  }

  // 按当前地区同步底图视图与图层状态
  function syncAreaMap(redrawMap: boolean) {
    const areaCode = areaStore.selectedChildArea?.code || ''
    const pluginConfig = configStore.plugins[areaCode]
    const pluginExtra = (pluginConfig as PluginConfig | undefined)?.extra || []
    mapViewStore.undergroundShow = pluginExtra.includes('underground')

    if (redrawMap) {
      bindPopupClose()
      // 底图切换后旧图层缓存失效，清空已选物品（由地图页编排，utils 不耦合 store）
      mapStore.selectedItemList = []
      const chestGroup = mapLayer.getChestGroup()
      if (chestGroup && map.value) {
        chestGroup.addTo(map.value as LeafletMap)
      }
    }

    // 新底图会重建 pane，按当前开关态重新应用点位样式
    setMapOpacity(mapViewStore.opacityState)
    setUndergroundOpacity(mapViewStore.undergroundOpacity)
    // 底图就绪后处理 URL 定位参数（内部保证只执行一次）
    urlTarget.apply()
  }

  // 按当前地区绘制/重绘底图，调用前须保证配置已就绪
  function updateAreaMap() {
    const areaCode = areaStore.selectedChildArea?.code || ''
    const { redrawMap } = drawMap(
      configStore.tiles,
      mapDom.value as HTMLElement,
      areaCode,
    )
    syncAreaMap(redrawMap)
  }

  onMounted(() => {
    urlTarget.apply(route.query)
    void Promise.all([
      configStore.load(),
      areaStore.loadAreas(),
    ]).then(() => {
      if (disposed) {
        return
      }
      const areaCode = areaStore.selectedChildArea?.code || ''
      const { redrawMap } = drawMap(
        configStore.tiles,
        mapDom.value as HTMLElement,
        areaCode,
      )
      // 配置缺失时无法建图，后续地区切换会在配置就绪后重试
      if (!map.value) {
        emitAppNotice('地图初始化失败，请刷新页面重试', 'negative')
        return
      }
      mapLayer.initChestGroup()
      markStore.initStorage()
      mapLayer.opacitySwitch()
      void markStore.refreshLayerCount()
      syncAreaMap(redrawMap)
    }).catch(() => {
      emitAppNotice('地图初始化失败，请刷新页面重试', 'negative')
    })

    visitorTokenTimer = setInterval(() => {
      void ensureVisitorToken().catch(() => {})
    }, 300e3)
  })

  onUnmounted(() => {
    disposed = true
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
