import type { ChangeItem, SavePayload } from 'src/types'
import type { TypedMarker } from 'src/utils/mapLayer'
import * as L from 'leaflet'
import {
  queryItemLayerById,
  queryItemLayerInfoList,
} from 'src/service/baseRequest'
import { clusterIconUrl, defaultIconUrl } from 'src/shared/imageUrls'
import { map, mapLayerMap } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useMapStore } from 'src/stores/mapStore'
import { usePopupStore } from 'src/stores/popupStore'
import {
  layerGroupRegister,
  layerMark,
  layerRegister,
  subGroupRegister,
} from 'src/utils/mapLayer'
import {
  getMarkedLayers,
  isMarkedLayer,
  setMarkedLayers,
} from 'src/utils/storage'
import { ref } from 'vue'
import { markedCountKey, markedLayersKey } from '../shared/storageKeys'

function createMapLayer() {
  const mapStore = useMapStore()
  const areaStore = useAreaStore()
  const popupStore = usePopupStore()

  const loading = ref(false)
  const teleportState = ref(false)
  const opacityState = ref(true)
  const undergroundOpacity = ref(false)
  const undergroundShow = ref(false)

  // 非响应式运行时对象
  let teleportGroup: L.LayerGroup | undefined
  const teleportMap = new Map<string, L.LayerGroup>()
  let chestGroup: L.LayerGroup

  // 切换点位的显隐
  function switchLayerGroup(value: ChangeItem) {
    const typeIds = value.item.typeIdList ?? []
    // 添加点位组
    if (value.type == 1) {
      // 如果没有点位缓存，则请求点位信息
      if (!mapLayerMap.value.has(value.item.id)) {
        loading.value = true
        queryItemLayerInfoList({
          typeIdList: [],
          areaIdList: [],
          itemIdList: [value.item.id],
          getBeta: 0,
        }).then((res) => {
          const iconUrl = mapStore.iconUrlOf(value.item.iconId)
          let layerGroup: L.LayerGroup
          if (typeIds.includes(10) || typeIds.includes(11)) {
            layerGroup = subGroupRegister(chestGroup, res.data.data, iconUrl)
          }
          else {
            layerGroup = layerGroupRegister(true, res.data.data, iconUrl)
          }
          // 为每个点位绑定点击时弹出弹窗函数
          layerGroup.eachLayer((layer) => {
            const marker = layer as TypedMarker
            marker.bindPopup(popupStore.windowDom as HTMLElement, {
              offset: L.point(0, -35),
            })
            marker.on({
              popupopen: (e) => {
                popupStore.openPopup(e, layerGroup)
              },
            })
            // 检测点位是否已被标记，若标记则为该点位着色
            const layerId = marker.options.data?.id
            if (layerId != null && isMarkedLayer(layerId)) {
              layerMark(marker)
            }
          })
          map.value?.addLayer(layerGroup)
          mapLayerMap.value.set(value.item.id, layerGroup as L.LayerGroup)
          loading.value = false
        })
        // 否则使用缓存，直接从点位组 map 对象中调取对应的点位组
      }
      else {
        const layerGroup = mapLayerMap.value.get(value.item.id)
        layerGroup?.eachLayer((layer) => {
          const marker = layer as TypedMarker
          layerMark(marker, 'on')
          const layerId = marker.options.data?.id
          if (layerId != null && isMarkedLayer(layerId)) {
            layerMark(marker)
          }
        })
        if (layerGroup) {
          map.value?.addLayer(layerGroup as unknown as L.Layer)
        }
      }
      // 移除点位组
    }
    else {
      const layerGroup = mapLayerMap.value.get(value.item.id)
      if (layerGroup) {
        map.value?.removeLayer(layerGroup as unknown as L.Layer)
      }
    }
  }

  // 刷新点位的状态
  function refreshLayerGroup() {
    loading.value = true
    for (const i of mapLayerMap.value.keys()) {
      if (
        mapStore.selectedItemList.find(item => item.id == i)
        != undefined
      ) {
        const layerGroup = mapLayerMap.value.get(i)
        layerGroup?.eachLayer((layer) => {
          const marker = layer as TypedMarker
          layerMark(marker, 'on')
          const layerId = marker.options.data?.id
          if (layerId != null && isMarkedLayer(layerId)) {
            layerMark(marker)
          }
        })
        if (layerGroup) {
          map.value?.addLayer(layerGroup as unknown as L.Layer)
        }
      }
    }
    loading.value = false
  }

  // 点位的计数功能
  function markCount() {
    if (localStorage.getItem(markedLayersKey) != null) {
      const arr = getMarkedLayers()
      queryItemLayerById({
        markerIdList: arr,
      }).then((res) => {
        for (const i of res.data.data) {
          for (const j of i.itemList) {
            if (j.count == 1) {
              if (!mapStore.layerCount.get(j.itemId)) {
                mapStore.layerCount.set(j.itemId, 1)
              }
              else {
                mapStore.layerCount.set(
                  j.itemId,
                  mapStore.layerCount.get(j.itemId)! + 1,
                )
              }
            }
          }
        }
        const count = JSON.stringify([...mapStore.layerCount])
        localStorage.setItem(markedCountKey, count)
      })
    }
  }

  // 查询并生成该地区的传送点
  function teleportLayerInit() {
    if (teleportGroup != null) {
      map.value?.removeLayer(teleportGroup)
    }
    if (
      !teleportMap.has(`${areaStore.selectedChildArea.name}`)
    ) {
      // 若无缓存，则从传送点位列表中找到所有传送点位类，由于传送点位有不同的类型（锚点/秘境），需要为不同的点位类型建立不同的对象
      loading.value = true
      const itemList: number[] = []
      const iconItemList: Array<{ itemId: number, itemName: string, iconUrl: string }> = []
      for (const i of mapStore.teleportList) {
        itemList.push(i.id)
        iconItemList.push({
          itemId: i.id,
          itemName: i.name,
          iconUrl: mapStore.iconUrlOf(i.iconId),
        })
      }
      const layerGroup = layerGroupRegister(false)
      // 生成传送点位列表
      queryItemLayerInfoList({
        typeIdList: [],
        areaIdList: [],
        itemIdList: itemList,
        getBeta: 0,
      }).then((res) => {
        for (const i of res.data.data) {
          let iconUrl = defaultIconUrl
          let iconName = 'off'
          for (const x of i.itemList) {
            const iconItem = iconItemList.find(item => item.itemId == x.itemId)
            if (iconItem) {
              iconUrl = iconItemList.find(
                item => item.itemId == x.itemId,
              )!.iconUrl
              iconName = iconItemList.find(
                item => item.itemId == x.itemId,
              )!.itemName
              const marker = layerRegister(i, iconUrl, iconName)
              layerGroup.addLayer(marker)
            }
            else if (!iconItem && i.itemList.length == 1) {
              const marker = layerRegister(i, iconUrl, iconName)
              layerGroup.addLayer(marker)
            }
          }
        }
        layerGroup.eachLayer((layer) => {
          const marker = layer as TypedMarker
          marker.bindPopup(popupStore.windowDom as HTMLElement, {
            offset: L.point(0, 7),
          })
          marker.on({
            popupopen: (e) => {
              popupStore.openPopup(e, layerGroup)
            },
          })
        })
        teleportMap.set(
          `${areaStore.selectedChildArea.name}`,
          layerGroup,
        )
        teleportGroup = layerGroup
        map.value?.addLayer(teleportGroup)
        loading.value = false
      })
    }
    else {
      if (teleportGroup) {
        map.value?.removeLayer(teleportGroup)
      }
      teleportGroup = teleportMap.get(
        `${areaStore.selectedChildArea.name}`,
      )
      if (teleportGroup) {
        map.value?.addLayer(teleportGroup)
      }
    }
  }

  // 切换传送点位显隐
  function teleportSwitch() {
    teleportState.value = !teleportState.value
    if (teleportState.value) {
      teleportLayerInit()
    }
    else if (teleportGroup) {
      map.value?.removeLayer(teleportGroup)
    }
  }

  // 应用读档数据：合并标记点位、刷新图层与计数
  function applySaveData(data: SavePayload) {
    setMarkedLayers([])
    const localData = new Set(getMarkedLayers())
    let saveData = JSON.parse(data.files.Data_KYJG.content)
    for (const i in saveData) {
      saveData[i] = parseInt(saveData[i])
    }
    saveData = new Set(saveData)
    const newData = Array.from(new Set([
      ...localData,
      ...saveData,
    ]))
    setMarkedLayers(newData)
    refreshLayerGroup()
    localStorage.setItem(markedCountKey, JSON.stringify([]))
    mapStore.layerCount = new Map()
    markCount()
  }

  // 切换点位的显隐状态
  function opacitySwitch() {
    opacityState.value = !opacityState.value
    document.documentElement.style.setProperty(
      '--opacity',
      String(opacityState.value ? 1 : 0.3),
    )
    const layers = document.getElementsByClassName('leaflet-shadow-pane')
    const imgs = document.getElementsByClassName('leaflet-marker-pane')
    if (!opacityState.value) {
      layers[0].className = `${layers[0].className} opacity_on`
      imgs[0].className = `${imgs[0].className} opacity_on`
    }
    else {
      layers[0].className = layers[0].className.replace(/opacity_on/g, '')
      imgs[0].className = imgs[0].className.replace(/opacity_on/g, '')
    }
  }

  // 切换分层点位的显隐状态
  function undergroundOpacitySwitch() {
    undergroundOpacity.value = !undergroundOpacity.value
    const layers = document.getElementsByClassName('leaflet-shadow-pane')
    const imgs = document.getElementsByClassName('leaflet-marker-pane')
    if (undergroundOpacity.value) {
      layers[0].className = `${layers[0].className} underground_on`
      imgs[0].className = `${imgs[0].className} underground_on`
    }
    else {
      layers[0].className = layers[0].className.replace(
        /underground_on/g,
        '',
      )
      imgs[0].className = imgs[0].className.replace(/underground_on/g, '')
    }
  }

  // 创建点位聚合组
  function initChestGroup() {
    chestGroup = L.markerClusterGroup({
      maxClusterRadius(e) {
        let radius = 5
        const radiusMap = new Map([
          [0, 100],
          [-1, 80],
          [-2, 55],
          [-3, 25],
          [-4, 15],
        ])
        if (radiusMap.has(e)) {
          radius = radiusMap.get(e)!
          return radius
        }
        return radius
      },
      iconUrl: clusterIconUrl,
    }).addTo(map.value as L.Map)
  }

  function getChestGroup() {
    return chestGroup
  }

  return {
    loading,
    teleportState,
    opacityState,
    undergroundOpacity,
    undergroundShow,
    switchLayerGroup,
    applySaveData,
    refreshLayerGroup,
    markCount,
    teleportLayerInit,
    teleportSwitch,
    opacitySwitch,
    undergroundOpacitySwitch,
    initChestGroup,
    getChestGroup,
  }
}

/** 地图层实例的类型，供各编排与组件 hook 复用。 */
export type MapLayerInstance = ReturnType<typeof createMapLayer>

// 单页单地图，实例只创建一次；首次调用须在 setup 中以保证 pinia 已激活
let sharedMapLayer: MapLayerInstance | null = null

/** 地图点位组的增删、缓存复用、标记着色、计数与显示开关。 */
export function useMapLayer(): MapLayerInstance {
  if (!sharedMapLayer) {
    sharedMapLayer = createMapLayer()
  }
  return sharedMapLayer
}
