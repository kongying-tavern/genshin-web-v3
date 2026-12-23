import type { AreaItem } from 'src/types'
import { useAreaStore } from 'src/stores/areaStore'
import { computed, ref, watch } from 'vue'
import { useClientNotice } from './useClientNotice'

/** 横屏地区选择器的面板显隐与悬停展开，地区切换动作由 areaStore 承担。 */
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
  function changeArea(area: Partial<AreaItem>) {
    areaStore.changeTopArea(area)
    childAreaShow.value = true
    showNotice()
  }

  // 切换子地区的触发事件
  function changeChildArea(area: Partial<AreaItem>) {
    areaStore.changeChildArea(area)
    areaSelectorShow.value = false
    showNotice()
  }

  // 子地区的显示隐藏
  function checkChildArea(e: boolean) {
    childAreaShow.value = e
  }

  return {
    areaSelectorShow,
    childAreaShow,
    childAreaHide,
    switchAreaShow,
    changeArea,
    changeChildArea,
    checkChildArea,
  }
}
