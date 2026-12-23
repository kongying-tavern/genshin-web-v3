import type { PopupLayerEvent } from 'src/types'
import { defineStore } from 'pinia'
import { ref } from 'vue'

/** 点位弹窗：显隐与当前点位数据，全应用共享同一份弹窗状态。 */
export const usePopupStore = defineStore('popup', () => {
  const windowShow = ref(false)
  const handleLayer = ref<PopupLayerEvent | null>(null)

  function openPopup(layer: PopupLayerEvent) {
    handleLayer.value = layer
    windowShow.value = true
  }

  return {
    windowShow,
    handleLayer,
    openPopup,
  }
})
