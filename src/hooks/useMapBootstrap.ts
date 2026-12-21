import type { Ref } from 'vue'
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router'
import { isVisitorExpired, questRequest, setUserData } from 'src/service/userRequest'
import { mapPluginConfig } from 'src/shared/mapConfig'
import { map } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useMapStore } from 'src/stores/mapStore'
import { loadMapConfig } from 'src/utils/mapConfigLoader'
import { drawMap } from 'src/utils/mapRenderer'
import { setStorage } from 'src/utils/storage'
import { createUrlTargetController } from 'src/utils/urlTarget'
import { onMounted, watch } from 'vue'
import { giteeUserCodeKey, markedCountKey, markedLayersKey, markedTimeLayersKey, selectedAreaKey } from '../shared/storageKeys'

interface MapLayer {
  loading: Ref<boolean>
  undergroundOpacity: Ref<boolean>
  undergroundShow: Ref<boolean>
  getItemIcon: (item: any) => string
  switchLayerGroup: (val: any) => void
  markCount: () => void
  teleportLayerInit: () => void
  teleportState: Ref<boolean>
  opacitySwitch: () => void
  undergroundOpacitySwitch: () => void
  initChestGroup: () => void
  getChestGroup: () => any
}

interface Popup {
  openPopup: (e: any, layerGroup: any) => void
}

/** 地图页的启动编排：URL 定位、建图、定时刷新与跨 store 联动。 */
export function useMapBootstrap(options: {
  mapLayer: MapLayer
  popup: Popup
  windowRef: Ref<HTMLElement | null>
  route: RouteLocationNormalizedLoaded
  router: Router
}) {
  const { mapLayer, popup, windowRef, route, router } = options
  const mapStore = useMapStore()
  const areaStore = useAreaStore()

  let urlTarget: ReturnType<typeof createUrlTargetController> | undefined

  onMounted(() => {
    // 在 router.push("/") 清掉 query 之前把参数交给定位控制器
    urlTarget = createUrlTargetController({
      getPopupDom: () => windowRef.value!,
      getItemIcon: item => mapLayer.getItemIcon(item),
      onPopupOpen: (e, layerGroup) => {
        popup.openPopup(e, layerGroup)
      },
      setLoading: (value) => {
        mapLayer.loading.value = value
      },
    })
    urlTarget.apply(route.query)
    loadMapConfig().then(() => {
      drawMap()
      mapLayer.initChestGroup()
      initMarkedStorage()
      // 回调时，记录用户的 code
      if (route.query.code != undefined) {
        setStorage(giteeUserCodeKey, route.query.code)
        router.push('/')
      }
      mapLayer.opacitySwitch()
      mapLayer.markCount()
    })

    setInterval(() => {
      if (isVisitorExpired()) {
        questRequest().then((res) => {
          const response = res as { data?: any } | undefined
          setUserData(response?.data || {})
        })
      }
    }, 300e3)
  })

  watch(() => areaStore.selectedArea, (val) => {
    sessionStorage.setItem(selectedAreaKey, val)
  })

  watch(() => areaStore.selectedChildArea, (val, oldval) => {
    // 首次启动时 queryArea 可能早于配置接口返回，此时 mapTilesConfig
    // 仍为空，直接 drawMap 会抛错。等配置就绪后再建图，并取最新地区。
    loadMapConfig().then(() => {
      const area = areaStore.selectedChildArea || val
      const pluginConfig = (mapPluginConfig.value || {})[area?.code]
      const pluginExtra = (pluginConfig as any)?.extra || []
      mapLayer.undergroundShow.value = pluginExtra.includes('underground')

      const { redrawMap } = drawMap(area?.code)
      const chestGroup = mapLayer.getChestGroup()
      if (redrawMap && chestGroup) {
        chestGroup.addTo(map.value)
      }

      if (mapLayer.undergroundOpacity.value) {
        mapLayer.undergroundOpacitySwitch()
      }
      // 底图就绪后处理 URL 定位参数（内部保证只执行一次）
      urlTarget?.apply()
    })
  })

  watch(() => mapStore.changeItem, (val) => {
    mapLayer.switchLayerGroup(val!)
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
