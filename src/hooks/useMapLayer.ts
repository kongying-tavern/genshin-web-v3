import type { ChangeItem, ItemRecord } from 'src/types'
import type { TypedMarker } from 'src/utils/mapLayer'
import * as L from 'leaflet'
import { queryItemLayerInfoList } from 'src/service/baseRequest'
import { clusterIconUrl, defaultIconUrl } from 'src/shared/imageUrls'
import { map, mapLayerMap } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useMapStore } from 'src/stores/mapStore'
import { useMapViewStore } from 'src/stores/mapViewStore'
import { useMarkStore } from 'src/stores/markStore'
import { usePopupStore } from 'src/stores/popupStore'
import {
  layerGroupRegister,
  layerMark,
  layerRegister,
  subGroupRegister,
} from 'src/utils/mapLayer'
import { setMapOpacity, setUndergroundOpacity } from 'src/utils/mapPane'
import { notifyRequestError } from 'src/utils/notify'
import { usePopupLayer } from './usePopupLayer'

function createMapLayer() {
  const mapStore = useMapStore()
  const areaStore = useAreaStore()
  const markStore = useMarkStore()
  const popupStore = usePopupStore()
  const popupLayer = usePopupLayer()
  const mapViewStore = useMapViewStore()

  // 非响应式运行时对象
  let teleportGroup: L.LayerGroup | undefined
  const teleportMap = new Map<string, L.LayerGroup>()
  let chestGroup: L.LayerGroup | undefined
  // 当前真正挂载到地图上的图层组，避免重复增删导致聚合插件内部状态错乱
  const attachedGroups = new Set<L.Layer>()

  // 传送点缓存按地区 code 索引，避免名称重名或地区未就绪时撞键
  function teleportAreaKey() {
    return areaStore.selectedChildArea.code || ''
  }

  // 按请求目标分别维护序号：并发勾选多个物品时，
  // 只丢弃同一目标上的旧响应，不误伤其他物品先发后到的合法响应
  const requestSeqByKey = new Map<string, number>()

  function beginRequest(key: string) {
    const seq = (requestSeqByKey.get(key) ?? 0) + 1
    requestSeqByKey.set(key, seq)
    mapViewStore.beginTask()
    return seq
  }

  function endRequest(key: string, seq: number, active: boolean) {
    mapViewStore.endTask()
    return active && requestSeqByKey.get(key) === seq
  }

  // 使所有在途点位请求失效，避免已取消的选中项在响应到达后才挂载
  function invalidateRequests() {
    for (const key of requestSeqByKey.keys()) {
      requestSeqByKey.set(key, (requestSeqByKey.get(key) ?? 0) + 1)
    }
  }

  function attachLayerGroup(layerGroup: L.Layer | undefined) {
    if (!layerGroup || attachedGroups.has(layerGroup) || !map.value) {
      return
    }
    map.value.addLayer(layerGroup)
    attachedGroups.add(layerGroup)
  }

  function detachLayerGroup(layerGroup: L.Layer | undefined) {
    if (!layerGroup || !attachedGroups.delete(layerGroup)) {
      return
    }
    map.value?.removeLayer(layerGroup)
  }

  // 按当前标记态复位并着色点位组的每个点位
  function applyMarkedStyle(layerGroup: L.LayerGroup) {
    layerGroup.eachLayer((layer) => {
      const marker = layer as TypedMarker
      layerMark(marker, 'on')
      const layerId = marker.options.data?.id
      if (layerId != null && markStore.isMarked(layerId)) {
        layerMark(marker)
      }
    })
  }

  // 激活点位组：按标记态着色并挂到地图，已挂载时只更新着色
  function activateLayerGroup(layerGroup: L.LayerGroup) {
    applyMarkedStyle(layerGroup)
    attachLayerGroup(layerGroup)
  }

  // 为点位组的每个点位绑定弹窗并按标记态着色
  function bindPopupAndMarks(layerGroup: L.LayerGroup) {
    layerGroup.eachLayer((layer) => {
      const marker = layer as TypedMarker
      marker.bindPopup(popupLayer.popupWindowDom as HTMLElement, {
        offset: L.point(0, -35),
      })
      marker.on({
        popupopen: (e) => {
          popupStore.openPopup(e)
        },
      })
    })
    applyMarkedStyle(layerGroup)
  }

  // 物品点位组的唯一加载出口：命中缓存直接激活，否则请求并注册
  async function loadItemLayerGroup(item: ItemRecord): Promise<L.LayerGroup | undefined> {
    const cached = mapLayerMap.value.get(item.id)
    if (cached) {
      activateLayerGroup(cached as L.LayerGroup)
      return cached as L.LayerGroup
    }
    const typeIds = item.typeIdList ?? []
    const isChest = typeIds.includes(10) || typeIds.includes(11)
    const requestKey = `item:${item.id}`
    const seq = beginRequest(requestKey)
    let res: Awaited<ReturnType<typeof queryItemLayerInfoList>>
    try {
      res = await queryItemLayerInfoList({
        typeIdList: [],
        areaIdList: [],
        itemIdList: [item.id],
        getBeta: 0,
      })
    }
    catch {
      endRequest(requestKey, seq, false)
      return undefined
    }
    const stillSelected = mapStore.selectedItemList.some(selected => selected.id == item.id)
    if (!endRequest(requestKey, seq, stillSelected)) {
      return undefined
    }
    const iconUrl = mapStore.iconUrlOf(item.iconId)
    let layerGroup: L.LayerGroup
    if (isChest) {
      if (!chestGroup) {
        return undefined
      }
      layerGroup = subGroupRegister(chestGroup, res.data.data, iconUrl)
    }
    else {
      layerGroup = layerGroupRegister(true, res.data.data, iconUrl)
    }
    bindPopupAndMarks(layerGroup)
    // subGroup 需 addTo(map) 才会把子点位注入聚合父组，宝箱与非宝箱一致处理
    attachLayerGroup(layerGroup)
    mapLayerMap.value.set(item.id, layerGroup)
    return layerGroup
  }

  // 切换点位的显隐
  function switchLayerGroup(value: ChangeItem) {
    const requestKey = `item:${value.item.id}`
    if (value.type == 1) {
      void loadItemLayerGroup(value.item).catch(notifyRequestError)
    }
    else {
      requestSeqByKey.set(requestKey, (requestSeqByKey.get(requestKey) ?? 0) + 1)
      detachLayerGroup(mapLayerMap.value.get(value.item.id) as unknown as L.Layer | undefined)
    }
  }

  // 清空已选点位图层并使在途请求失效
  function closeAll() {
    invalidateRequests()
    for (const layerGroup of mapLayerMap.value.values()) {
      detachLayerGroup(layerGroup as unknown as L.Layer)
    }
  }

  // 底图重建后重置旧地图上的图层缓存与在途请求
  function resetAfterMapRedraw() {
    invalidateRequests()
    attachedGroups.clear()
    mapLayerMap.value.clear()
    teleportMap.clear()
    teleportGroup = undefined
    chestGroup = undefined
  }

  // 刷新点位的状态
  function refreshLayerGroup() {
    for (const [itemId, layerGroup] of mapLayerMap.value) {
      if (mapStore.selectedItemList.some(item => item.id == itemId)) {
        activateLayerGroup(layerGroup as L.LayerGroup)
      }
    }
  }

  // 查询并生成该地区的传送点
  function teleportLayerInit() {
    detachLayerGroup(teleportGroup)
    const areaKey = teleportAreaKey()
    if (
      !teleportMap.has(areaKey)
    ) {
      // 若无缓存，则从传送点位列表中找到所有传送点位类，由于传送点位有不同的类型（锚点/秘境），需要为不同的点位类型建立不同的对象
      // 请求序号按地区隔离，避免切换地区时并发请求互相误杀
      const requestKey = `teleport:${areaKey}`
      const seq = beginRequest(requestKey)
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
        if (!endRequest(requestKey, seq, true)) {
          return
        }
        for (const i of res.data.data) {
          const iconUrl = defaultIconUrl
          const iconName = 'off'
          for (const x of i.itemList) {
            const iconItem = iconItemList.find(item => item.itemId == x.itemId)
            if (iconItem) {
              const marker = layerRegister(i, iconItem.iconUrl, iconItem.itemName)
              layerGroup.addLayer(marker)
            }
            else if (i.itemList.length == 1) {
              const marker = layerRegister(i, iconUrl, iconName)
              layerGroup.addLayer(marker)
            }
          }
        }
        layerGroup.eachLayer((layer) => {
          const marker = layer as TypedMarker
          marker.bindPopup(popupLayer.popupWindowDom as HTMLElement, {
            offset: L.point(0, 7),
          })
          marker.on({
            popupopen: (e) => {
              popupStore.openPopup(e)
            },
          })
        })
        teleportMap.set(areaKey, layerGroup)
        // 地区已切换或传送点已关闭时只写缓存，不覆盖当前挂载的图层
        if (teleportAreaKey() === areaKey && mapViewStore.teleportState) {
          teleportGroup = layerGroup
          attachLayerGroup(teleportGroup)
        }
      }, () => {
        endRequest(requestKey, seq, false)
      }).catch(notifyRequestError)
    }
    else {
      teleportGroup = teleportMap.get(areaKey)
      attachLayerGroup(teleportGroup)
    }
  }

  // 切换传送点位显隐
  function teleportSwitch() {
    mapViewStore.teleportState = !mapViewStore.teleportState
    if (mapViewStore.teleportState) {
      teleportLayerInit()
    }
    else {
      detachLayerGroup(teleportGroup)
    }
  }

  // 切换点位的显隐状态
  function opacitySwitch() {
    mapViewStore.opacityState = !mapViewStore.opacityState
    setMapOpacity(mapViewStore.opacityState)
  }

  // 切换分层点位的显隐状态
  function undergroundOpacitySwitch() {
    mapViewStore.undergroundOpacity = !mapViewStore.undergroundOpacity
    setUndergroundOpacity(mapViewStore.undergroundOpacity)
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

  return {
    loadItemLayerGroup,
    switchLayerGroup,
    closeAll,
    resetAfterMapRedraw,
    refreshLayerGroup,
    teleportLayerInit,
    teleportSwitch,
    opacitySwitch,
    undergroundOpacitySwitch,
    initChestGroup,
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
