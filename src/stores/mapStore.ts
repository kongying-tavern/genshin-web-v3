import type { ChangeItem, IconRecord, ItemRecord } from 'src/types'
import { defineStore } from 'pinia'

interface MapState {
  changeItem: ChangeItem | null
  selectedItemList: ItemRecord[]
  teleportList: ItemRecord[]
  iconList: IconRecord[]
  pendingSave: any | null
  changeMark: boolean
  layerCount: Map<number, number>
  markerToggled: {
    leafletId: number
    layerId: number
    marked: boolean
    itemList: Array<{ itemId: number, count: number }>
  } | null
}

export const useMapStore = defineStore('map', {
  state: (): MapState => ({
    changeItem: null,
    selectedItemList: [],
    teleportList: [],
    iconList: [],
    pendingSave: null,
    changeMark: false,
    layerCount: new Map<number, number>(),
    markerToggled: null,
  }),
})
