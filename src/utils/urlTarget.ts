/**
 * URL 参数定位
 *
 * 进入方式：
 *   ?id=123            按点位 ID 定位，加载对应物品图层并打开弹窗
 *   ?x=...&y=...&z=...  按坐标定位（z 为缩放级别，可省略）
 *
 * 与页面解耦：页面通过 hooks 注入自身依赖（弹窗 DOM、弹窗打开回调、loading 状态）。
 */

import type { ClusterMarker } from 'src/types/leafletPlugins'
import * as L from 'leaflet'
import {
  queryItemLayerById,
  queryItemLayerInfoList,
} from 'src/service/baseRequest'
import { defaultIconUrl } from 'src/shared/imageUrls'
import { map, mapLayerMap } from 'src/shared/mapState'
import { markedLayersKey } from '../shared/storageKeys'
import { layerGroupRegister, layerMark } from './mapLayer'

// 等待底图就绪的重试策略
const maxMapRetry = 50
const mapRetryInterval = 100

/**
 * 解析 URL query，返回定位目标。id 优先于 x/y/z。
 * @param {object} query
 * @returns {{type:'id', value:*} | {type:'position', x:*, y:*, z:*} | null}
 */
export function parseUrlTarget(query) {
  if (!query)
    return null

  const hasId = query.id !== undefined && query.id !== null && query.id !== ''
  const hasXY
    = query.x !== undefined
      && query.y !== undefined
      && query.x !== ''
      && query.y !== ''

  if (hasId)
    return { type: 'id', value: query.id }
  if (hasXY) {
    return {
      type: 'position',
      x: query.x,
      y: query.y,
      z: query.z,
    }
  }
  return null
}

/**
 * 创建 URL 定位控制器。
 * @param {object} hooks
 * @param {Function} hooks.getPopupDom    返回弹窗容器 DOM，用于 bindPopup
 * @param {Function} hooks.onPopupOpen    弹窗打开时回调，签名 (e, layerGroup)
 * @param {Function} hooks.setLoading     设置页面 loading 状态，签名 (boolean)
 * @param {Function} hooks.getItemIcon    按 item 信息取图标 URL，签名 (item) => string
 */
export interface UrlTargetHooks {
  getPopupDom?: () => HTMLElement
  onPopupOpen?: (e: unknown, layerGroup: L.LayerGroup) => void
  setLoading?: (value: boolean) => void
  getItemIcon?: (item: Record<string, unknown>) => string
}

export function createUrlTargetController(hooks: UrlTargetHooks = {}) {
  let pendingQuery = null
  let applied = false
  let retry = 0

  const setLoading = (value) => {
    if (typeof hooks.setLoading === 'function')
      hooks.setLoading(value)
  }

  // 按坐标定位
  function focusByPosition(x, y, z) {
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
  function focusById(id) {
    const markerId = Number(id)
    if (!Number.isFinite(markerId))
      return
    setLoading(true)
    queryItemLayerById({
      markerIdList: [markerId],
    })
      .then((res) => {
        const marker = res?.data?.data?.[0]
        if (!marker) {
          setLoading(false)
          return
        }
        loadMarkerAndFocus(marker, markerId)
      })
      .catch(() => setLoading(false))
  }

  // 加载点位所属物品图层，定位到目标点位并打开弹窗
  function loadMarkerAndFocus(marker, focusId) {
    const itemInfo = (marker.itemList || [])[0] || {}
    const itemId = itemInfo.itemId
    // iconId 是图标记录 id，不是图片编号，必须和正常点选链路一样经
    // icon_list 映射成真实 url，否则会取到别的物品图标。
    const iconUrl
      = hooks.getItemIcon?.(itemInfo)
        ?? defaultIconUrl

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
          marker.bindPopup(hooks.getPopupDom?.(), {
            offset: L.point(0, -35),
          })
          marker.on({
            popupopen: (e) => {
              if (typeof hooks.onPopupOpen === 'function') {
                hooks.onPopupOpen(e, layerGroup)
              }
            },
          })
          const arr = JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
          if (arr.includes(marker.options.data.id)) {
            layerMark(marker as never)
          }
        })

        map.value?.addLayer(layerGroup)
        if (itemId != null) {
          mapLayerMap.value?.set(itemId, layerGroup)
        }
        setLoading(false)

        let target: ClusterMarker | null = null
        layerGroup.eachLayer((layer) => {
          const marker = layer as unknown as ClusterMarker
          if (String(marker.options.data.id) === String(focusId)) {
            target = marker
          }
        })
        if (target) {
          const pos = String(target.options.data.position || '')
            .split(',')
            .map(Number)

          // 聚合状态下 marker 未真正挂到地图上，openPopup 不触发 popupopen，
          // 详情面板就一直隐藏。这里不依赖 zoomToShowLayer 的回调——在本项目
          // 改造过的 markercluster 上它不会触发——而是直接展开最外层可见的
          // 父聚合簇（spiderfy）后再 openPopup，真机验证过这样能稳定弹窗。
          const reveal = () => {
            if (!map.value || target._popup?.isOpen())
              return
            // 仅在目标点位确实被聚合隐藏（没有独立图标）时才展开聚合簇。
            // 地图在 zoom 1 已禁用聚合，此时目标本就独立显示，再 spiderfy 反而
            // 会把它藏起来。
            if (!target._icon) {
              let cluster = target.__parent
              while (cluster && !cluster._icon && cluster.__parent) {
                cluster = cluster.__parent
              }
              if (cluster && typeof cluster.spiderfy === 'function') {
                cluster.spiderfy()
                // 本项目的 markercluster 副本把 clusterShow 置为空实现，
                // spiderfy 时 clusterHide 设置的 opacity 0 不会被恢复，
                // 子点位会不可见，这里手动恢复。
                const children
                  = typeof cluster.getAllChildMarkers === 'function'
                    ? cluster.getAllChildMarkers()
                    : []
                children.forEach((m) => {
                  if (typeof m.setOpacity === 'function')
                    m.setOpacity(1)
                })
              }
            }
            target.openPopup()
          }
          if (pos.length === 2 && pos.every(Number.isFinite)) {
            const targetZoom = Math.max(map.value.getZoom(), 1)
            map.value?.flyTo(pos, targetZoom)
            // flyTo 动画时长随距离变化（实际可达 2s），固定延时会在动画途中
            // 提前展开聚合，动画结束后 markercluster 重新聚合又把目标收回簇中，
            // 弹窗随之关闭、点位消失。这里轮询等待地图真正静止后再展开。
            let tries = 0
            let settledTicks = 0
            const waitSettle = () => {
              if (!map.value || target._popup?.isOpen())
                return
              const center = map.value.getCenter()
              const zoom = map.value.getZoom()
              const settled
                = Math.abs(center.lat - pos[0]) < 2
                  && Math.abs(center.lng - pos[1]) < 2
                  && Math.abs(zoom - targetZoom) < 0.05
              // 地图静止后 markercluster 仍会在动画结束时重新聚合一次，
              // 需再多等一小段稳定时间，否则刚展开的簇会被重置、弹窗被关。
              settledTicks = settled
                ? settledTicks + 1
                : 0
              if (settledTicks >= 6 || tries >= 80) {
                reveal()
                return
              }
              tries += 1
              setTimeout(waitSettle, 100)
            }
            setTimeout(waitSettle, 100)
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
  function resolveQuery(query) {
    const resolved = query && typeof query === 'object'
      ? { ...query }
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

  /**
   * 应用定位。首次调用传入 query；底图就绪前的重试无需重复传参。
   * 内部保证只真正执行一次。
   */
  function apply(query?: unknown) {
    if (query !== undefined)
      pendingQuery = resolveQuery(query)
    if (applied || !pendingQuery)
      return

    // 底图尚未就绪，稍后重试
    if (!map.value) {
      retry += 1
      if (retry < maxMapRetry) {
        setTimeout(apply, mapRetryInterval)
      }
      return
    }

    const target = parseUrlTarget(pendingQuery)
    if (!target)
      return
    applied = true

    if (target.type === 'id') {
      focusById(target.value)
    }
    else {
      focusByPosition(target.x, target.y, target.z)
    }
  }

  return { apply }
}
