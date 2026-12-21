import type { Ref } from 'vue'
import type { useMapPopup } from './useMapPopup'
import * as L from 'leaflet'
import {
  queryItemLayerById,
  queryItemLayerInfoList,
} from 'src/service/baseRequest'
import { map, mapLayerMap } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useMapStore } from 'src/stores/mapStore'
import {
  layerGroupRegister,
  layerMark,
  layerRegister,
  subGroupRegister,
} from 'src/utils/mapLayer'
import { isMarkedLayer } from 'src/utils/markedStorage'
import { ref } from 'vue'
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
  const iconList = ref<any[]>([])
  const teleportState = ref(false)
  const opacityState = ref(true)
  const undergroundOpacity = ref(false)
  const undergroundShow = ref(false)

  // 非响应式运行时对象
  let teleportGroup: any = null
  const teleportMap = new Map<string, any>()
  let chestGroup: any

  // 接收物品选择器回传的图标列表
  function setIconList(value: any[]) {
    iconList.value = value
  }

  function getItemIcon(value: any) {
    const icon = iconList.value.find(item => item.id == value.iconId)
    if (icon != undefined) {
      return icon.url
    }
    return 'https://assets.yuanshen.site/icons/-1.png'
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

  // 弹窗的标记功能
  function popupCallback(data: any[]) {
    const markLayer = popup.handleLayerGroup.value.getLayer(
      data[0].target._leaflet_id,
    )
    layerMark(markLayer)
    const layerId = data[0].target.options.data.id
    const arr = JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
    const index = arr.findIndex((item: unknown) => item == layerId)
    if (index == -1) {
      arr.push(layerId)
      localStorage.setItem(markedLayersKey, JSON.stringify(arr))
    }
    else {
      arr.splice(index, 1)
      localStorage.setItem(markedLayersKey, JSON.stringify(arr))
    }
    // 物品选择器的计数
    if (data[1]) {
      for (const i of data[0].target.options.data.itemList) {
        if (mapStore.layerCount.get(i.itemId)) {
          mapStore.layerCount.set(
            i.itemId,
            mapStore.layerCount.get(i.itemId)! + i.count,
          )
        }
        else {
          mapStore.layerCount.set(i.itemId, i.count)
        }
      }
    }
    else {
      for (const i of data[0].target.options.data.itemList) {
        mapStore.layerCount.set(
          i.itemId,
          mapStore.layerCount.get(i.itemId)! - i.count,
        )
      }
    }
    const count = JSON.stringify([...mapStore.layerCount])
    localStorage.setItem(markedCountKey, count)
    // 使用标记功能后，更新此节点的父级聚合点 cluster 信息
    updateClusterByMarker(data[0].target)
  }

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
          let iconUrl = 'https://assets.yuanshen.site/icons/-1.png'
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

  // 读取存档数据
  function loadSaveData(data: any) {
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

  // 切换地图的加载状态
  function toggleLoading() {
    loading.value = !loading.value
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
      iconUrl: 'https://assets.yuanshen.site/icons/26.png',
    }).addTo(map.value)
  }

  function getChestGroup() {
    return chestGroup
  }

  return {
    loading,
    iconList,
    teleportState,
    opacityState,
    undergroundOpacity,
    undergroundShow,
    setIconList,
    getItemIcon,
    switchLayerGroup,
    refreshLayerGroup,
    markCount,
    popupCallback,
    updateClusterByMarker,
    teleportLayerInit,
    teleportSwitch,
    loadSaveData,
    toggleLoading,
    opacitySwitch,
    undergroundOpacitySwitch,
    initChestGroup,
    getChestGroup,
  }
}
