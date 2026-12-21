import type { AreaItem } from 'src/types'
import _ from 'lodash'
import { defineStore } from 'pinia'
import { easterEggMode } from 'src/shared/easterEggState'
import { mapWebConfig } from 'src/shared/mapConfig'

interface AreaState {
  areaList: AreaItem[]
  selectedArea: string
  selectedTopArea: Partial<AreaItem>
  selectedChildArea: Partial<AreaItem>
  areaSelectorDom: unknown
}

export const useAreaStore = defineStore('area', {
  state: (): AreaState => ({
    areaList: [],
    selectedArea: '',
    selectedTopArea: {},
    selectedChildArea: {},
    areaSelectorDom: null,
  }),
  getters: {
    areaMapCode(state) {
      return _.keyBy(state.areaList, 'code')
    },
    areaGroup(state) {
      return _.chain(state.areaList)
        .filter((v) => {
          const blockAreas = mapWebConfig.value?.blockArea || []
          return !blockAreas.includes(v.code)
        })
        .groupBy('parentId')
        .mapValues(v => _.sortBy(v, area => -area.sortIndex))
        .value()
    },
    areaListTopFull(): Partial<AreaItem>[] {
      return (this.areaGroup as Record<string, Partial<AreaItem>[]>)['-1'] || []
    },
    areaListTop(): Partial<AreaItem>[] {
      return easterEggMode.value
        ? this.areaListTopFull
        : _.filter(this.areaListTopFull, v => v.hiddenFlag !== 3)
    },
    areaFirstTop(): Partial<AreaItem> {
      return this.areaListTop[0] || {}
    },
    areaListChildFull(): Partial<AreaItem>[] {
      return (this.areaGroup as Record<string, Partial<AreaItem>[]>)[this.selectedTopArea.id as number] || []
    },
    areaListChild(): Partial<AreaItem>[] {
      return easterEggMode.value
        ? this.areaListChildFull
        : _.filter(this.areaListChildFull, v => v.hiddenFlag !== 3)
    },
    areaFirstChild(): Partial<AreaItem> {
      return this.areaListChild[0] || {}
    },
  },
})
