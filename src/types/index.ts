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
  [key: string]: any
}

/** 物品图标条目（来自 /icon 接口） */
export interface IconRecord {
  id: number
  url: string
  [key: string]: any
}

/** 已选项变更标记，供 IndexPage 侦听后同步图层 */
export interface ChangeItem {
  item: ItemRecord
  type: number
}

/** 地图插件配置（webapp.json 的 plugins 段，按地区 code 索引） */
export interface PluginConfig {
  overlay?: boolean
  overlayConfig?: Record<string, any> & {
    panelIcon?: string
    panelIconColor?: string
    overlayMask?: string
    overlayMaskOnSelected?: boolean
    overlayMaskOpacity?: number
  }
  extra?: string[]
  [key: string]: any
}

/** Leaflet popupopen 事件对象，opt 为点位携带的业务数据 */
export interface PopupLayerEvent {
  target: {
    options: {
      data: Record<string, any>
      icon: { options: { teleport?: boolean } }
    }
  }
}
