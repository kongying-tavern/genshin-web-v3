import { map } from 'src/shared/mapState'
import { ref } from 'vue'

/** 地图点位弹窗的显隐与当前点位状态。 */
export function useMapPopup() {
  const popupWindowShow = ref(false)
  const handleLayer = ref<any>(null)
  const handleLayerGroup = ref<any>(null)

  // 弹窗打开时记录当前点位与点位组，供弹窗内容与标记功能使用
  function openPopup(layer: any, layerGroup: any) {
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
