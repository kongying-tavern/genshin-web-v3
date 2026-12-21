import type { LayerGroup } from 'leaflet'
import type { PopupLayerEvent } from 'src/types'
import { map } from 'src/shared/mapState'
import { ref } from 'vue'

/** 地图点位弹窗的显隐与当前点位状态。 */
export function useMapPopup() {
  const popupWindowShow = ref(false)
  const handleLayer = ref<PopupLayerEvent | null>(null)
  const handleLayerGroup = ref<LayerGroup | null>(null)

  // 弹窗打开时记录当前点位与点位组，供弹窗内容与标记功能使用
  function openPopup(layer: PopupLayerEvent, layerGroup: LayerGroup) {
    handleLayer.value = layer
    popupWindowShow.value = true
    handleLayerGroup.value = layerGroup
  }

  // 关闭地图弹窗
  function closePopup() {
    map.value?.closePopup()
  }

  return {
    popupWindowShow,
    handleLayer,
    handleLayerGroup,
    openPopup,
    closePopup,
  }
}
