import type { LayerGroup } from 'leaflet'
import type { PopupLayerEvent } from 'src/types'
import { defineStore } from 'pinia'
import { map } from 'src/shared/mapState'
import { ref } from 'vue'

/** 点位弹窗：显隐、当前点位与点位组，全应用共享同一份弹窗状态。 */
export const usePopupStore = defineStore('popup', () => {
  const windowShow = ref(false)
  const handleLayer = ref<PopupLayerEvent | null>(null)
  const handleLayerGroup = ref<LayerGroup | null>(null)
  // 弹窗内容 DOM，供 Leaflet bindPopup 挂载；由页面模板 ref 写入
  const windowDom = ref<HTMLElement | null>(null)

  function openPopup(layer: PopupLayerEvent, layerGroup: LayerGroup) {
    handleLayer.value = layer
    windowShow.value = true
    handleLayerGroup.value = layerGroup
  }

  function closePopup() {
    map.value?.closePopup()
  }

  return {
    windowShow,
    handleLayer,
    handleLayerGroup,
    windowDom,
    openPopup,
    closePopup,
  }
})
