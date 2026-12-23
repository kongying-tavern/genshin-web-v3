import type { PopupLayerData } from 'src/types'
import { useAuthStore } from 'src/stores/authStore'
import { useMarkStore } from 'src/stores/markStore'
import { usePopupStore } from 'src/stores/popupStore'
import {
  layerMark,
  updateClusterByMarker,
} from 'src/utils/mapLayer'
import { ref, watch } from 'vue'

/** 点位弹窗的数据派生、标记状态与大图弹窗。 */
export function usePopupLayer() {
  const authStore = useAuthStore()
  const markStore = useMarkStore()
  const popupStore = usePopupStore()

  const layerData = ref<PopupLayerData>({
    markerTitle: '',
    id: 0,
    content: '',
    picture: '',
    videoPath: '',
  })
  const fullImgWindow = ref(false)
  const marked = ref(false)
  const teleportType = ref<boolean | undefined>(false)

  watch(() => popupStore.handleLayer, (val) => {
    if (!val) {
      return
    }
    layerData.value = val.target.options.data
    teleportType.value = val.target.options.icon.options.teleport
    const layerId = val.target.options.data.id
    marked.value = markStore.isMarked(layerId)
  }, { immediate: true })

  // 标记动作在此内聚：切换本地态、着色、更新计数与存储、刷新聚合点
  function markLayer() {
    const target = popupStore.handleLayer?.target
    if (!target) {
      return
    }
    const data = target.options.data
    const nowMarked = markStore.toggleMark(data.id)
    marked.value = nowMarked
    const itemList = (data.itemList || []) as Array<{ itemId: number, count: number }>
    markStore.adjustLayerCount(itemList, nowMarked)

    layerMark(target as unknown as Parameters<typeof layerMark>[0])
    updateClusterByMarker(target as unknown as Parameters<typeof updateClusterByMarker>[0])
    authStore.changeMark = true
  }

  return {
    layerData,
    fullImgWindow,
    marked,
    teleportType,
    markLayer,
  }
}
