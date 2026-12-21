/** 地区条目（来自 /area/get/list 及其派生计算） */
export interface AreaItem {
  id: number
  code: string
  name: string
  parentId: number
  sortIndex: number
  hiddenFlag: number
  blockArea?: boolean
  [key: string]: unknown
}

/** 地图页面配置（webapp.json 的 webMap 段） */
export interface WebMapConfig {
  blockArea?: string[]
  [key: string]: unknown
}

/** 地图配置接口返回的完整结构 */
export interface WebAppConfig {
  webMap?: WebMapConfig
  tiles?: Record<string, TilesConfig>
  plugins?: Record<string, PluginConfig>
  [key: string]: unknown
}

/** 地图瓦片配置（webapp.json 的 tiles 段） */
export interface TilesConfig {
  code?: string
  center?: [number, number]
  size?: [number, number]
  tilesOffset?: [number, number]
  extension?: string
  extend?: string
  settings?: Record<string, unknown>
  [key: string]: unknown
}

/** 当前地图选项（来自 tilesConfig） */
export interface MapOptions extends TilesConfig {}

/** 物品条目（来自 /item 系列接口，字段以运行时为准） */
export interface ItemRecord {
  id: number
  name: string
  iconId?: number
  typeIdList?: number[]
  count?: number
  area?: string
  specialFlag?: number
  [key: string]: unknown
}

/** 物品图标条目（来自 /icon 接口） */
export interface IconRecord {
  id: number
  url: string
  [key: string]: unknown
}

/** Gitee gist 形态的云端存档条目。 */
export interface SaveGist {
  id: string
  description?: string
  created_at: string
  updated_at: string
  created_at_ts?: number
  updated_at_ts?: number
  files: Record<string, { content: string }>
}

/** 分层遮罩的一级配置：分组。 */
export interface OverlayGroupConfig {
  label?: string
  value?: string
  url?: string
  urlTemplate?: string
  bounds?: unknown[]
  multiple?: boolean
  role?: string
  children?: OverlayItemConfig[]
  [key: string]: unknown
}

/** 分层遮罩的二级配置：条目。 */
export interface OverlayItemConfig {
  label?: string
  value?: string
  url?: string
  urlTemplate?: string
  bounds?: unknown[]
  chunks?: OverlayChunkConfig[]
  [key: string]: unknown
}

/** 分层遮罩的三级配置：切片。 */
export interface OverlayChunkConfig {
  label?: string
  value?: string
  url?: string
  bounds?: unknown[]
  [key: string]: unknown
}

/** 分层遮罩插件配置（webapp.json 的 overlayConfig 段）。 */
export interface OverlayConfig {
  panelIcon?: string
  panelIconColor?: string
  overlayMask?: string
  overlayMaskOnSelected?: boolean
  overlayMaskOpacity?: number
  urlTemplate?: string
  idTemplate?: string
  multiple?: boolean
  role?: string
  overlays?: OverlayGroupConfig[]
  [key: string]: unknown
}

/** 已选项变更标记，供 IndexPage 侦听后同步图层 */
export interface ChangeItem {
  item: ItemRecord
  type: number
}

/** 云端存档中用于恢复标记点位的载荷。 */
export interface SavePayload {
  files: {
    Data_KYJG: { content: string }
  }
  [key: string]: unknown
}

/** 地图插件配置（webapp.json 的 plugins 段，按地区 code 索引） */
export interface PluginConfig {
  overlay?: boolean
  overlayConfig?: OverlayConfig
  extra?: string[]
  [key: string]: unknown
}

/** 点位弹窗展示的业务数据。 */
export interface PopupLayerData {
  markerTitle: string
  id: number
  content: string
  picture: string
  videoPath: string
  [key: string]: unknown
}

/** Leaflet popupopen 事件对象，opt 为点位携带的业务数据 */
export interface PopupLayerEvent {
  target: {
    options: {
      data: PopupLayerData
      icon: { options: { teleport?: boolean } }
    }
  }
}
