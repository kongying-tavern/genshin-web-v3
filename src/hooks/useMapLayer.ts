import type { Ref } from 'vue'
import type { useMapPopup } from './useMapPopup'
import * as L from 'leaflet'
import {
  queryItemLayerById,
  queryItemLayerInfoList,
} from 'src/service/baseRequest'
import { clusterIconUrl, defaultIconUrl } from 'src/shared/imageUrls'
import { map, mapLayerMap } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useMapStore } from 'src/stores/mapStore'
import {
  layerGroupRegister,
  layerMark,
  layerRegister,
  subGroupRegister,
} from 'src/utils/mapLayer'
import { isMarkedLayer } from 'src/utils/storage'
import { ref, watch } from 'vue'
import { markedCountKey, markedLayersKey } from '../shared/storageKeys'

/** 地图点位组的增删、缓存复用、标记着色、计数与显示开关。 */
export function useMapLayer(options: {
  popup: ReturnType<typeof useMapPopup>
  windowRef: Ref<HTMLElement | null>
}) {
  const { popup, windowRef } = options
  const mapStore = useMapStore()
  const areaStore = useAreaStore()

  const loading = ref(false)
  const teleportState = ref(false)
  const opacityState = ref(true)
  const undergroundOpacity = ref(false)
  const undergroundShow = ref(false)

  // 非响应式运行时对象
  let teleportGroup: any = null
  const teleportMap = new Map<string, any>()
  let chestGroup: any

  function getItemIcon(value: any) {
    const icon = mapStore.iconList.find(item => item.id == value.iconId)
    if (icon != undefined) {
      return icon.url
    }
    return defaultIconUrl
  }

  // 切换点位的显隐
  function switchLayerGroup(value: any) {
    // 添加点位组
    if (value.type == 1) {
      // 如果没有点位缓存，则请求点位信息
      if (!mapLayerMap.value?.has(value.item.id)) {
        loading.value = true
        queryItemLayerInfoList({
          typeIdList: [],
          areaIdList: [],
          itemIdList: [value.item.id],
          getBeta: 0,
        }).then((res) => {
          const iconUrl = getItemIcon(value.item)
          let layerGroup
          if (
            value.item.typeIdList.includes(10)
            || value.item.typeIdList.includes(11)
          ) {
            layerGroup = subGroupRegister(chestGroup, res.data.data, iconUrl)
          }
          else {
            layerGroup = layerGroupRegister(true, res.data.data, iconUrl)
          }
          // 为每个点位绑定点击时弹出弹窗函数
          layerGroup.eachLayer((layer) => {
            layer.bindPopup(windowRef.value, {
              offset: L.point(0, -35),
            })
            layer.on({
              popupopen: (e) => {
                popup.openPopup(e, layerGroup)
              },
            })
            // 检测点位是否已被标记，若标记则为该点位着色
            const layerId = layer.options.data.id
            if (isMarkedLayer(layerId)) {
              layerMark(layer)
            }
          })
          map.value?.addLayer(layerGroup)
          mapLayerMap.value?.set(value.item.id, layerGroup)
          loading.value = false
        })
        // 否则使用缓存，直接从点位组 map 对象中调取对应的点位组
      }
      else {
        const layerGroup = mapLayerMap.value?.get(value.item.id)
        layerGroup.eachLayer((layer) => {
          layerMark(layer, 'on')
          const layerId = layer.options.data.id
          if (isMarkedLayer(layerId)) {
            layerMark(layer)
          }
        })
        map.value?.addLayer(layerGroup)
      }
      // 移除点位组
    }
    else {
      const layerGroup = mapLayerMap.value?.get(value.item.id)
      map.value?.removeLayer(layerGroup)
    }
  }

  // 刷新点位的状态
  function refreshLayerGroup() {
    loading.value = true
    for (const i of mapLayerMap.value?.keys()) {
      if (
        mapStore.selectedItemList.find(item => item.id == i)
        != undefined
      ) {
        const layerGroup = mapLayerMap.value?.get(i)
        layerGroup.eachLayer((layer) => {
          layerMark(layer, 'on')
          const layerId = layer.options.data.id
          if (isMarkedLayer(layerId)) {
            layerMark(layer)
          }
        })
        map.value?.addLayer(mapLayerMap.value?.get(i))
      }
    }
    loading.value = false
  }

  // 点位的计数功能
  function markCount() {
    if (localStorage.getItem(markedLayersKey) != null) {
      const arr = JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
      queryItemLayerById({
        markerIdList: arr || [],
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

  // 标记图层的着色、计数、存储与聚合点更新
  function applyMarkerToggle(toggle: NonNullable<typeof mapStore.markerToggled>) {
    const markLayer = popup.handleLayerGroup.value.getLayer(toggle.leafletId)
    layerMark(markLayer)
    const arr = JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
    const index = arr.findIndex((item: unknown) => item == toggle.layerId)
    if (index == -1) {
      arr.push(toggle.layerId)
    }
    else {
      arr.splice(index, 1)
    }
    localStorage.setItem(markedLayersKey, JSON.stringify(arr))

    for (const i of toggle.itemList) {
      const current = mapStore.layerCount.get(i.itemId) || 0
      mapStore.layerCount.set(
        i.itemId,
        toggle.marked
          ? current + i.count
          : current - i.count,
      )
    }
    localStorage.setItem(markedCountKey, JSON.stringify([...mapStore.layerCount]))
    updateClusterByMarker(markLayer)
  }

  watch(() => mapStore.markerToggled, (toggle) => {
    if (toggle) {
      applyMarkerToggle(toggle)
    }
  })

  // 更新父级聚合点 cluster 信息
  function updateClusterByMarker(marker: any) {
    let parent = marker.__parent
    while (parent) {
      const updateForCluster = parent.silentlyUpdate
      updateForCluster && updateForCluster()
      parent = parent.__parent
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
      const itemList = []
      const iconItemList: any[] = []
      for (const i of mapStore.teleportList) {
        itemList.push(i.id)
        iconItemList.push({
          itemId: i.id,
          itemName: i.name,
          iconUrl: getItemIcon(i),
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
          layer.bindPopup(windowRef.value, {
            offset: L.point(0, 7),
          })
          layer.on({
            popupopen: (e) => {
              popup.openPopup(e, layerGroup)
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
      map.value?.removeLayer(teleportGroup)
      teleportGroup = teleportMap.get(
        `${areaStore.selectedChildArea.name}`,
      )
      map.value?.addLayer(teleportGroup)
    }
  }

  // 切换传送点位显隐
  function teleportSwitch() {
    teleportState.value = !teleportState.value
    if (teleportState.value) {
      teleportLayerInit()
    }
    else {
      map.value?.removeLayer(teleportGroup)
    }
  }

  // 应用读档数据：合并标记点位、刷新图层与计数
  function applySaveData(data: any) {
    localStorage.setItem(markedLayersKey, JSON.stringify([]))
    const localData = new Set(
      JSON.parse(localStorage.getItem(markedLayersKey) || '[]'),
    )
    let saveData = JSON.parse(data.files.Data_KYJG.content)
    for (const i in saveData) {
      saveData[i] = parseInt(saveData[i])
    }
    saveData = new Set(saveData)
    const newData = Array.from(new Set([
      ...localData,
      ...saveData,
    ]))
    localStorage.setItem(markedLayersKey, JSON.stringify(newData))
    refreshLayerGroup()
    localStorage.setItem(markedCountKey, JSON.stringify([]))
    mapStore.layerCount = new Map()
    markCount()
  }

  watch(() => mapStore.pendingSave, (data) => {
    if (data) {
      applySaveData(data)
    }
  })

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
    }).addTo(map.value)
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
    getItemIcon,
    switchLayerGroup,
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
