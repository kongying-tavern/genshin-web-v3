import type { AreaItem } from 'src/types'
import { useAreaStore } from 'src/stores/areaStore'
import { computed, ref, watch } from 'vue'
import { useClientNotice } from './useClientNotice'

/** 地区与子地区的选择、显隐切换。 */
export function useAreaSelection() {
  const areaStore = useAreaStore()
  const { showNotice } = useClientNotice()

  const areaSelectorShow = ref(false)
  const childAreaShow = ref(true)
  const childAreaHide = computed(() => !childAreaShow.value)

  // 地区数据就绪后展开选择器，加载本身由 areaStore.loadAreas 幂等负责
  watch(() => areaStore.areaList.length, (len) => {
    if (len > 0) {
      areaSelectorShow.value = true
    }
  }, { immediate: true })

  // 切换地区选择器的显隐
  function switchAreaShow() {
    areaSelectorShow.value = !areaSelectorShow.value
    childAreaShow.value = false
    showNotice()
  }

  // 切换主地区的触发事件
  function changeArea(area: Partial<AreaItem>, autoCloseChild = false) {
    let resetChild = true
    if (
      areaStore.selectedChildArea?.code
      && areaStore.selectedTopArea.code === area.code
    ) {
      resetChild = false
    }
    areaStore.selectedTopArea = area
    areaStore.selectedArea = area.name ?? ''
    if (resetChild) {
      areaStore.selectedChildArea = areaStore.areaFirstChild
    }
    childAreaShow.value = true

    if (autoCloseChild && !resetChild) {
      switchAreaShow()
    }

    showNotice()
  }

  // 切换子地区的触发事件
  function changeChildArea(area: Partial<AreaItem>) {
    areaStore.selectedChildArea = area
    areaSelectorShow.value = false
    showNotice()
  }

  // 子地区的显示隐藏
  function checkChildArea(e: boolean) {
    childAreaShow.value = e
  }

  function getCssCode(code = '') {
    code = code || ''
    return code.replace(/:/gu, '_')
  }

  return {
    areaSelectorShow,
    childAreaShow,
    childAreaHide,
    switchAreaShow,
    changeArea,
    changeChildArea,
    checkChildArea,
    getCssCode,
  }
}
