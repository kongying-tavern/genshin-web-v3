import type { IconRecord, ItemRecord } from 'src/types'
import { defineStore } from 'pinia'
import { defaultIconUrl } from 'src/shared/imageUrls'

interface MapState {
  selectedItemList: ItemRecord[]
  teleportList: ItemRecord[]
  iconList: IconRecord[]
  iconFallbacks: Record<string | number, string>
  changeMark: boolean
  layerCount: Map<number, number>
}

export const useMapStore = defineStore('map', {
  state: (): MapState => ({
    selectedItemList: [],
    teleportList: [],
    iconList: [],
    iconFallbacks: {},
    changeMark: false,
    layerCount: new Map<number, number>(),
  }),
  getters: {
    // 图标查找的唯一来源：加载失败的图标由覆盖表兜底为默认图
    iconUrlOf: state => (iconId: string | number | undefined) => {
      const fallback = state.iconFallbacks[iconId as string | number]
      if (fallback) {
        return fallback
      }
      const icon = state.iconList.find(item => item.id == iconId)
      return icon?.url ?? defaultIconUrl
    },
  },
  actions: {
    markIconFallback(iconId: string | number | undefined) {
      if (iconId == null) {
        return
      }
      this.iconFallbacks[iconId] = defaultIconUrl
    },
  },
})
