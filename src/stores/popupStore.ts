import type { PopupLayerEvent } from 'src/types'
import { defineStore } from 'pinia'
import { ref } from 'vue'

/** 点位弹窗：当前点位事件，全应用共享同一份弹窗状态。 */
export const usePopupStore = defineStore('popup', () => {
  const handleLayer = ref<PopupLayerEvent | null>(null)

  function openPopup(layer: PopupLayerEvent) {
    handleLayer.value = layer
  }

  function closePopup() {
    handleLayer.value = null
  }

  return {
    handleLayer,
    openPopup,
    closePopup,
  }
})
