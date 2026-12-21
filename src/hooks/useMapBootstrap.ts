import type { LayerGroup, Map as LeafletMap } from 'leaflet'
import type { ChangeItem, PluginConfig, PopupLayerEvent } from 'src/types'
import type { Ref } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { ensureVisitorToken } from 'src/service/visitorRequest'
import { map } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useConfigStore } from 'src/stores/configStore'
import { useMapStore } from 'src/stores/mapStore'
import { drawMap } from 'src/utils/mapRenderer'
import { onMounted, watch } from 'vue'
import { markedCountKey, markedLayersKey, markedTimeLayersKey, selectedAreaKey } from '../shared/storageKeys'
import { useUrlTarget } from './useUrlTarget'

interface MapLayer {
  loading: Ref<boolean>
  undergroundOpacity: Ref<boolean>
  undergroundShow: Ref<boolean>
  getItemIcon: (item: { iconId?: number }) => string
  switchLayerGroup: (val: ChangeItem) => void
  markCount: () => void
  teleportLayerInit: () => void
  teleportState: Ref<boolean>
  opacitySwitch: () => void
  undergroundOpacitySwitch: () => void
  initChestGroup: () => void
  getChestGroup: () => LayerGroup
}

interface Popup {
  openPopup: (e: PopupLayerEvent, layerGroup: LayerGroup) => void
}

/** 地图页的启动编排：URL 定位、建图、游客态续期与跨 store 联动。 */
export function useMapBootstrap(options: {
  mapLayer: MapLayer
  popup: Popup
  windowRef: Ref<HTMLElement | null>
  route: RouteLocationNormalizedLoaded
}) {
  const { mapLayer, popup, windowRef, route } = options
  const mapStore = useMapStore()
  const areaStore = useAreaStore()
  const configStore = useConfigStore()

  // 在 router.push("/") 清掉 query 之前把参数交给定位控制器
  const urlTarget = useUrlTarget({
    popupDomRef: windowRef,
    openPopup: popup.openPopup,
    loading: mapLayer.loading,
  })

  onMounted(() => {
    urlTarget.apply(route.query)
    configStore.load().then(() => {
      drawMap(configStore.tiles)
      mapLayer.initChestGroup()
      initMarkedStorage()
      mapLayer.opacitySwitch()
      mapLayer.markCount()
    })

    setInterval(ensureVisitorToken, 300e3)
  })

  watch(() => areaStore.selectedArea, (val) => {
    sessionStorage.setItem(selectedAreaKey, val)
  })

  watch(() => areaStore.selectedChildArea, (val, oldval) => {
    // 首次启动时 queryArea 可能早于配置接口返回，此时 tiles 配置
    // 仍为空，直接 drawMap 会抛错。等配置就绪后再建图，并取最新地区。
    configStore.load().then(() => {
      const area = areaStore.selectedChildArea || val
      const areaCode = area?.code || ''
      const pluginConfig = configStore.plugins[areaCode]
      const pluginExtra = (pluginConfig as PluginConfig | undefined)?.extra || []
      mapLayer.undergroundShow.value = pluginExtra.includes('underground')

      const { redrawMap } = drawMap(configStore.tiles, areaCode)
      if (redrawMap) {
        // 底图切换后旧图层缓存失效，清空已选物品（由地图页编排，utils 不耦合 store）
        mapStore.selectedItemList = []
      }
      const chestGroup = mapLayer.getChestGroup()
      if (redrawMap && chestGroup && map.value) {
        chestGroup.addTo(map.value as LeafletMap)
      }

      if (mapLayer.undergroundOpacity.value) {
        mapLayer.undergroundOpacitySwitch()
      }
      // 底图就绪后处理 URL 定位参数（内部保证只执行一次）
      urlTarget.apply()
    })
  })

  watch(() => mapStore.teleportList, () => {
    if (mapLayer.teleportState.value) {
      mapLayer.teleportLayerInit()
    }
  })
}

function initMarkedStorage() {
  if (localStorage.getItem(markedLayersKey) == null) {
    localStorage.setItem(markedLayersKey, JSON.stringify([]))
  }
  if (localStorage.getItem(markedTimeLayersKey) == null) {
    localStorage.setItem(markedTimeLayersKey, JSON.stringify({}))
  }
  if (localStorage.getItem(markedCountKey) == null) {
    localStorage.setItem(markedCountKey, JSON.stringify([]))
  }
}
