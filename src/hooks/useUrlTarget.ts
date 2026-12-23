/**
 * URL 参数定位
 *
 * 进入方式：
 *   ?id=123            按点位 ID 定位，加载对应物品图层并打开弹窗
 *   ?x=...&y=...&z=...  按坐标定位（z 为缩放级别，可省略）
 */

import type { Map as LeafletMap } from 'leaflet'
import type { PopupLayerEvent } from 'src/types'
import type { ClusterMarker } from 'src/types/leafletPlugins'
import * as L from 'leaflet'
import {
  queryItemLayerById,
  queryItemLayerInfoList,
} from 'src/service/baseRequest'
import { map, mapLayerMap } from 'src/shared/mapState'
import { useMapStore } from 'src/stores/mapStore'
import { useMapViewStore } from 'src/stores/mapViewStore'
import { useMarkStore } from 'src/stores/markStore'
import { usePopupStore } from 'src/stores/popupStore'
import { layerGroupRegister, layerMark } from 'src/utils/mapLayer'
import { revealClusterMarker, revealMarkerWhenSettled } from 'src/utils/markerReveal'
import { onScopeDispose } from 'vue'
import { usePopupLayer } from './usePopupLayer'

// 等待底图就绪的重试策略
const maxMapRetry = 50
const mapRetryInterval = 100

/** 路由/URL 解析出的定位参数。 */
type TargetQuery = Record<string, string | null | undefined>

/** 解析 URL query，返回定位目标。id 优先于 x/y/z。 */
export function parseUrlTarget(query: TargetQuery | null | undefined) {
  if (!query)
    return null

  const hasId = query.id != null && query.id !== ''
  const hasXY = query.x != null && query.x !== '' && query.y != null && query.y !== ''

  if (hasId) {
    return { type: 'id' as const, value: query.id as string }
  }
  if (hasXY) {
    return {
      type: 'position' as const,
      x: query.x as string,
      y: query.y as string,
      z: query.z ?? undefined,
    }
  }
  return null
}

interface MarkerItem {
  itemId: number
  iconId?: number
}
interface MarkerInfo {
  itemList: MarkerItem[]
}

/** URL 参数定位：解析 query、加载目标图层、定位并打开弹窗。 */
export function useUrlTarget() {
  const mapViewStore = useMapViewStore()
  const mapStore = useMapStore()
  const markStore = useMarkStore()
  const popupStore = usePopupStore()
  const popupLayer = usePopupLayer()
  let pendingQuery: TargetQuery | null = null
  let applied = false
  let retry = 0
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let cancelReveal: (() => void) | undefined

  function clearRetryTimer() {
    if (retryTimer !== undefined) {
      clearTimeout(retryTimer)
      retryTimer = undefined
    }
  }

  onScopeDispose(() => {
    clearRetryTimer()
    cancelReveal?.()
  })

  const setLoading = (value: boolean) => {
    mapViewStore.loading = value
  }

  // 按坐标定位
  function focusByPosition(x: string, y: string, z?: string) {
    const lat = Number(x)
    const lng = Number(y)
    if (!Number.isFinite(lat) || !Number.isFinite(lng))
      return
    const zoom
      = z !== undefined && z !== '' && Number.isFinite(Number(z))
        ? Number(z)
        : 0
    map.value?.flyTo([lat, lng], zoom)
  }

  // 按点位 ID 定位：先查询点位信息
  function focusById(id: string) {
    const markerId = Number(id)
    if (!Number.isFinite(markerId))
      return
    setLoading(true)
    queryItemLayerById({
      markerIdList: [markerId],
    })
      .then((res) => {
        const marker = res?.data?.data?.[0] as MarkerInfo | undefined
        if (!marker) {
          setLoading(false)
          return
        }
        loadMarkerAndFocus(marker, markerId)
      })
      .catch(() => setLoading(false))
  }

  // 加载点位所属物品图层，定位到目标点位并打开弹窗
  function loadMarkerAndFocus(marker: MarkerInfo, focusId: number) {
    const itemInfo: MarkerItem = (marker.itemList || [])[0] ?? { itemId: 0 }
    const itemId = itemInfo.itemId
    // iconId 是图标记录 id，不是图片编号，必须和正常点选链路一样经
    // icon_list 映射成真实 url，否则会取到别的物品图标。
    const iconUrl = mapStore.iconUrlOf(itemInfo.iconId)

    queryItemLayerInfoList({
      typeIdList: [],
      areaIdList: [],
      itemIdList: [itemId],
      getBeta: 0,
    })
      .then((res) => {
        const data = res?.data?.data || []
        const layerGroup = layerGroupRegister(true, data, iconUrl)

        layerGroup.eachLayer((layer) => {
          const marker = layer as unknown as ClusterMarker
          const popupDom = popupLayer.popupWindowDom
          if (popupDom) {
            marker.bindPopup(popupDom, {
              offset: L.point(0, -35),
            })
          }
          marker.on({
            popupopen: (e) => {
              popupStore.openPopup(e as PopupLayerEvent)
            },
          })
          const markerId = marker.options.data?.id
          if (markerId != null && markStore.isMarked(markerId)) {
            layerMark(marker as unknown as Parameters<typeof layerMark>[0])
          }
        })

        map.value?.addLayer(layerGroup)
        if (itemId != null) {
          mapLayerMap.value.set(itemId, layerGroup)
        }
        setLoading(false)

        const matched: ClusterMarker[] = []
        layerGroup.eachLayer((layer) => {
          const marker = layer as unknown as ClusterMarker
          if (String(marker.options.data?.id) === String(focusId)) {
            matched.push(marker)
          }
        })
        const target = matched[0]
        if (target) {
          const pos = String(target.options.data?.position || '')
            .split(',')
            .map(Number)
          const latLng: [number, number] = [pos[0] ?? 0, pos[1] ?? 0]

          // 聚合状态下 marker 未真正挂到地图上，openPopup 不触发 popupopen，
          // 详情面板就一直隐藏。这里不依赖 zoomToShowLayer 的回调——在本项目
          // 改造过的 markercluster 上它不会触发——而是等 flyTo 静止后展开聚合簇。
          function reveal() {
            if (!map.value || target._popup?.isOpen()) {
              return
            }
            revealClusterMarker(target)
            target.openPopup()
          }

          if (pos.length === 2 && pos.every(Number.isFinite)) {
            const targetZoom = Math.max(map.value?.getZoom() ?? 0, 1)
            map.value?.flyTo(latLng, targetZoom)
            cancelReveal = revealMarkerWhenSettled(
              () => (map.value as LeafletMap | null) ?? undefined,
              target,
              latLng,
              targetZoom,
            )
          }
          else {
            reveal()
          }
        }
      })
      .catch(() => setLoading(false))
  }

  /**
   * 合并路由 query 与 URL hash 中的参数。
   * Toy 构建用 hash 路由，正确格式是 #/?id=10；但 dev/网页版用 history 路由，
   * 此时 `?id=10` 必须放在 `#` 之前。为了让同一个链接在两种模式下都能用，
   * 当路由 query 为空时，从 location.hash 的 `?` 之后兜底解析（hash 已进入的值优先）。
   */
  function resolveQuery(query: unknown): TargetQuery {
    const resolved: TargetQuery = query && typeof query === 'object'
      ? Object.fromEntries(
          Object.entries(query).map(([key, value]) => [
            key,
            Array.isArray(value)
              ? value[0]
              : value,
          ]),
        )
      : {}
    try {
      const hash = window.location.hash || ''
      const qIndex = hash.indexOf('?')
      if (qIndex >= 0) {
        const params = new URLSearchParams(hash.slice(qIndex + 1))
        for (const [key, value] of params) {
          if (
            resolved[key] === undefined
            || resolved[key] === null
            || resolved[key] === ''
          ) {
            resolved[key] = value
          }
        }
      }
    }
    catch (e) {
      // location 不可用时保持路由解析结果
    }
    return resolved
  }

  /** 等待底图就绪的链式重试，外部新一次 apply 会重置计数与计时器。 */
  function retryApply() {
    if (applied || !pendingQuery)
      return
    clearRetryTimer()

    if (!map.value) {
      retry += 1
      if (retry < maxMapRetry) {
        retryTimer = setTimeout(retryApply, mapRetryInterval)
      }
      return
    }

    const target = parseUrlTarget(pendingQuery)
    if (!target)
      return
    applied = true
    retry = 0
    clearRetryTimer()

    if (target.type === 'id') {
      focusById(target.value)
    }
    else {
      focusByPosition(target.x, target.y, target.z)
    }
  }

  /**
   * 应用定位。首次调用传入 query；底图就绪前的重试无需重复传参。
   * 内部保证只真正执行一次，且不会累积多条重试链。
   */
  function apply(query?: unknown) {
    if (query !== undefined)
      pendingQuery = resolveQuery(query)
    if (applied || !pendingQuery)
      return
    retry = 0
    retryApply()
  }

  return { apply }
}
