import type { AreaItem } from 'src/types'
import type { Ref } from 'vue'
import { useEasterEgg } from 'src/hooks/useEasterEgg'
import { queryArea } from 'src/service/baseRequest'
import { useAreaStore } from 'src/stores/areaStore'
import { onMounted, ref } from 'vue'
import { useClientNotice } from './useClientNotice'

/** 地区与子地区的选择、显隐切换。 */
export function useAreaSelection(motionDom: Ref<HTMLElement | null>) {
  const areaStore = useAreaStore()
  const { showNotice } = useClientNotice()

  const areaSelectorShow = ref(false)
  const childAreaShow = ref(true)
  const childAreaHide = ref(false)

  const { easterEggMotionClass } = useEasterEgg(motionDom)

  onMounted(() => {
    // 查询地区信息
    queryArea({
      isTraverse: true,
      parentId: -1,
    }).then((res) => {
      areaStore.areaList = res.data.data || []
      areaStore.selectedTopArea = areaStore.areaFirstTop
      changeArea(areaStore.selectedTopArea)
      areaSelectorShow.value = true
    })
  })

  // 切换地区选择器的显隐
  function switchAreaShow() {
    areaSelectorShow.value = !areaSelectorShow.value
    childAreaShow.value = false
    childAreaHide.value = false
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
    childAreaHide.value = false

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
    childAreaHide.value = !e
  }

  function getCssCode(code = '') {
    code = code || ''
    return code.replace(/:/gu, '_')
  }

  return {
    areaSelectorShow,
    childAreaShow,
    childAreaHide,
    easterEggMotionClass,
    switchAreaShow,
    changeArea,
    changeChildArea,
    checkChildArea,
    getCssCode,
  }
}
