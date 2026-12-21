// 地图的构建函数

// 地图初始化
import type { LatLng, Point } from 'leaflet'
import type { PluginConfig, TilesConfig } from 'src/types'
import * as L from 'leaflet'
import _ from 'lodash'
import { tileUrlPrefix } from 'src/shared/mapEndpoints'
import { mapDom } from 'src/shared/mapState'
import {
  beianUrl,
  changelogUrl,
  disclaimerUrl,
  githubUrl,
  joinUrl,
} from 'src/shared/siteUrls'
import 'leaflet/dist/leaflet.css'

// 初始化地图中心和地图尺寸
function getMapPluginConfig(plugins: Record<string, PluginConfig>, areaCode = '') {
  return plugins[areaCode] || {}
}

/** createMapConfig 归一后必定带值的瓦片配置。 */
interface ResolvedTilesConfig {
  code?: string
  center: [number, number]
  size: [number, number]
  tilesOffset: [number, number]
  extension: string
  extend?: string
  settings?: Record<string, unknown>
  [key: string]: unknown
}

// 地图别名：twt31 大世界，qd28 梦想群岛，yxg2 渊下宫/三界路飨祭，qd 群岛1，qd2 群岛2
function createMapLayer(
  areaIdx: string,
  mapCenter: [number, number],
  mapSize: [number, number],
  mapTilesOffset: [number, number] = [0, 0],
  extension = 'png',
) {
  const tilesPreUrl = tileUrlPrefix

  L.TileLayer.T = L.TileLayer.extend({
    getTileUrl(coords: L.Coords) {
      const { x } = coords
      const { y } = coords
      const z = coords.z + 13
      return `${tilesPreUrl}${areaIdx}/${z}/${x}_${y}.${extension}`
    },
    // 如果此项为true，在平移后不可见的切片被放入一个队列中，在新的切片开始可见时他们会被取回（而不是动态地创建一个新的）。这理论上可以降低内存使用率并可以去除在需要新的切片时预留内存。
    reuseTiles: true,
  }) as unknown as typeof L.TileLayer
  const tiles = new L.TileLayer.T('', {
    maxZoom: 10,
    minZoom: -6,
    maxNativeZoom: 0,
    minNativeZoom: -3,
    bounds: L.latLngBounds(
      L.latLng(
        -mapCenter[0] + mapTilesOffset[0],
        -mapCenter[1] + mapTilesOffset[1],
      ),
      L.latLng(
        mapSize[0] - mapCenter[0] + mapTilesOffset[0],
        mapSize[1] - mapCenter[1] + mapTilesOffset[1],
      ),
    ),
  })
  return tiles
}

function createMapConfig(tilesConfigMap: Record<string, TilesConfig>, areaConfigCode = '') {
  const tilesConfigDefault = {
    center: [3568, 6286],
    size: [12288, 15360],
    tilesOffset: [0, 0],
    extension: 'png',
  }

  // 获取基础配置
  let tilesKey = ''
  if (tilesConfigMap[areaConfigCode]) {
    tilesKey = areaConfigCode
  }
  else if (tilesConfigMap['提瓦特-base0']) {
    tilesKey = '提瓦特-base0'
  }
  const tilesConfig = tilesConfigMap[tilesKey] || {}

  // 继承配置
  const tilesExtendName = tilesConfig.extend || ''
  const resolvedConfig = _.defaultsDeep(
    {},
    tilesConfig,
    tilesConfigMap[tilesExtendName] || {},
    tilesConfigDefault,
  ) as ResolvedTilesConfig

  return {
    tilesKey,
    tilesConfig: resolvedConfig,
    areaCode: areaConfigCode,
  }
}

function createMapTiles(tilesConfigMap: Record<string, TilesConfig>, areaConfigCode = '') {
  const { tilesConfig } = createMapConfig(tilesConfigMap, areaConfigCode)

  const areaCode = tilesConfig.code
  if (!areaCode) {
    return
  }

  const { settings } = tilesConfig
  const mapCenter = tilesConfig.center
  const mapSize = tilesConfig.size
  const mapTilesOffset = tilesConfig.tilesOffset
  const extension = tilesConfig.extension

  // 设置地图要使用的坐标参考系（CRS），本地图使用simple类型CRS，将经度和纬度直接映射到x和y。
  const mapCRS = L.Util.extend({}, L.CRS.Simple, {
    // 用给定的系数表示变换对象。
    transformation: new L.Transformation(1, 0, 1, 0),
    projection: {
      // 将地理坐标投影为CRS所接受的单位坐标
      project(latlng: LatLng) {
        return new L.Point(
          latlng.lat + mapCenter[0],
          latlng.lng + mapCenter[1],
        )
      },
      // 给定CRS坐标，反向投影为地理坐标
      unproject(point: Point) {
        return new L.LatLng(point.x - mapCenter[0], point.y - mapCenter[1])
      },
    },
    // 以像素坐标表示矩形区域
    bounds: L.bounds(L.point(0, 0), L.point(mapSize[0], mapSize[1])),
  })
  const mapBounds = [
    [
      -mapCenter[0] + mapTilesOffset[0] - 10000,
      -mapCenter[1] + mapTilesOffset[1] - 10000,
    ],
    [
      mapSize[0] - mapCenter[0] + mapTilesOffset[0] + 10000,
      mapSize[1] - mapCenter[1] + mapTilesOffset[1] + 10000,
    ],
  ]
  const mapSettings = {
    crs: mapCRS,
    center: [2576, 1742],
    zoomDelta: 0,
    zoomSnap: 0.5,
    maxZoom: 2,
    minZoom: -4,
    zoom: -4,
    tap: false,
    maxBounds: L.latLngBounds(
      L.latLng(mapBounds[0][0], mapBounds[0][1]),
      L.latLng(mapBounds[1][0], mapBounds[1][1]),
    ),
    attributionControl: false,
    zoomControl: false,
    ...settings,
  }

  const tiles = createMapLayer(
    areaCode,
    mapCenter,
    mapSize,
    mapTilesOffset,
    extension,
  )

  return {
    tilesConfig,
    tiles,
    mapSettings,
    mapBounds,
  }
}

function createMap(settings: L.MapOptions = {}, tiles: L.TileLayer) {
  const map = L.map(mapDom.value as HTMLElement, settings).addLayer(tiles)

  L.control
    .attribution({
      prefix: `
  <footer role='contentinfo' class='footer'>
      <a href='${disclaimerUrl}' target='_blank' title='空荧酒馆免责声明'>免责声明</a>
      <a href='${joinUrl}' target='_blank' title='加入我们'>招募</a>
      <a href='${changelogUrl}' target='_blank' rel='noopener noreferrer' title='空荧酒馆原神地图更新日志'>更新日志</a>
      <a href='${githubUrl}' target='_blank' rel='noopener noreferrer' title='GitHub'>GitHub</a>
      <a href='${beianUrl}' target='_blank' rel='noopener noreferrer' title='工业和信息化部域名信息备案管理系统'>蜀ICP备2020028219号-1</a>
  </footer>
      `,
      position: 'bottomright',
    })
    .addTo(map)

  return { tiles, map }
}

function addMapOverlay(imageUrl: string, imageBounds: L.LatLngBoundsExpression, opts: L.ImageOverlayOptions = {}) {
  return L.imageOverlay(imageUrl, imageBounds, opts)
}

function addMapPolygon(polygon: L.LatLngExpression[] | L.LatLngExpression[][] = [], opts: L.PolylineOptions = {}) {
  return L.polygon(polygon, opts)
}

export {
  addMapOverlay,
  addMapPolygon,
  createMap,
  createMapConfig,
  createMapLayer,
  createMapTiles,
  getMapPluginConfig,
}
