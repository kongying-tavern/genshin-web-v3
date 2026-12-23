import type { AreaItem } from 'src/types'
import _ from 'lodash'
import { defineStore } from 'pinia'
import { queryArea } from 'src/service/baseRequest'
import { useConfigStore } from 'src/stores/configStore'
import { computed, ref } from 'vue'

export const useAreaStore = defineStore('area', () => {
  const configStore = useConfigStore()
  const areaList = ref<AreaItem[]>([])
  const selectedArea = ref('')
  const selectedTopArea = ref<Partial<AreaItem>>({})
  const selectedChildArea = ref<Partial<AreaItem>>({})
  const easterEggMode = ref(false)

  const areasReady = computed(() => areaList.value.length > 0)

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

  // 地区列表只加载一次，所有调用方共享同一个 promise
  let loadPromise: Promise<void> | null = null

  function loadAreas() {
    if (!loadPromise) {
      loadPromise = queryArea({
        isTraverse: true,
        parentId: -1,
      }).then((res) => {
        areaList.value = res.data.data || []
        selectedTopArea.value = areaFirstTop.value
        selectedArea.value = selectedTopArea.value.name ?? ''
        selectedChildArea.value = areaFirstChild.value
      }).catch((error) => {
        loadPromise = null
        throw error
      })
    }
    return loadPromise
  }

  /** 切换主地区，返回是否重置了子地区。 */
  function changeTopArea(area: Partial<AreaItem>): boolean {
    let resetChild = true
    if (
      selectedChildArea.value?.code
      && selectedTopArea.value.code === area.code
    ) {
      resetChild = false
    }
    selectedTopArea.value = area
    selectedArea.value = area.name ?? ''
    if (resetChild) {
      selectedChildArea.value = areaFirstChild.value
    }
    return resetChild
  }

  function changeChildArea(area: Partial<AreaItem>) {
    selectedChildArea.value = area
  }

  return {
    areaList,
    selectedArea,
    selectedTopArea,
    selectedChildArea,
    easterEggMode,
    areasReady,
    areaMapCode,
    areaGroup,
    areaListTopFull,
    areaListTop,
    areaFirstTop,
    areaListChildFull,
    areaListChild,
    areaFirstChild,
    loadAreas,
    changeTopArea,
    changeChildArea,
  }
})
