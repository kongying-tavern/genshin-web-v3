import type { AreaItem } from 'src/types'
import _ from 'lodash'
import { defineStore } from 'pinia'
import { useConfigStore } from 'src/stores/configStore'
import { computed, ref } from 'vue'

export const useAreaStore = defineStore('area', () => {
  const configStore = useConfigStore()
  const areaList = ref<AreaItem[]>([])
  const selectedArea = ref('')
  const selectedTopArea = ref<Partial<AreaItem>>({})
  const selectedChildArea = ref<Partial<AreaItem>>({})
  const easterEggMode = ref(false)

  const areaMapCode = computed(() => _.keyBy(areaList.value, 'code'))

  const areaGroup = computed(() =>
    _.chain(areaList.value)
      .filter((v) => {
        const blockAreas = configStore.webMap.blockArea || []
        return !blockAreas.includes(v.code)
      })
      .groupBy('parentId')
      .mapValues(v => _.sortBy(v, area => -area.sortIndex))
      .value(),
  )

  const areaListTopFull = computed<Partial<AreaItem>[]>(
    () => (areaGroup.value as Record<string, Partial<AreaItem>[]>)['-1'] || [],
  )

  const areaListTop = computed<Partial<AreaItem>[]>(() =>
    easterEggMode.value
      ? areaListTopFull.value
      : _.filter(areaListTopFull.value, v => v.hiddenFlag !== 3),
  )

  const areaFirstTop = computed<Partial<AreaItem>>(
    () => areaListTop.value[0] || {},
  )

  const areaListChildFull = computed<Partial<AreaItem>[]>(
    () => (areaGroup.value as Record<string, Partial<AreaItem>[]>)[selectedTopArea.value.id as number] || [],
  )

  const areaListChild = computed<Partial<AreaItem>[]>(() =>
    easterEggMode.value
      ? areaListChildFull.value
      : _.filter(areaListChildFull.value, v => v.hiddenFlag !== 3),
  )

  const areaFirstChild = computed<Partial<AreaItem>>(
    () => areaListChild.value[0] || {},
  )

  return {
    areaList,
    selectedArea,
    selectedTopArea,
    selectedChildArea,
    easterEggMode,
    areaMapCode,
    areaGroup,
    areaListTopFull,
    areaListTop,
    areaFirstTop,
    areaListChildFull,
    areaListChild,
    areaFirstChild,
  }
})
