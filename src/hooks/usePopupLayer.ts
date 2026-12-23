import type { PopupLayerData } from 'src/types'
import { markedCountKey } from 'src/shared/storageKeys'
import { useAuthStore } from 'src/stores/authStore'
import { useMapStore } from 'src/stores/mapStore'
import { usePopupStore } from 'src/stores/popupStore'
import {
  layerMark,
  updateClusterByMarker,
} from 'src/utils/mapLayer'
import {
  getMarkedLayers,
  isMarkedLayer,
  setMarkedLayers,
} from 'src/utils/storage'
import { ref, watch } from 'vue'

/** 点位弹窗的数据派生、标记状态与大图弹窗。 */
export function usePopupLayer() {
  const mapStore = useMapStore()
  const authStore = useAuthStore()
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
    marked.value = isMarkedLayer(layerId)
  }, { immediate: true })

  // 标记动作在此内聚：切换本地态、着色、更新计数与存储、刷新聚合点
  function markLayer() {
    const target = popupStore.handleLayer?.target
    if (!target) {
      return
    }
    marked.value = !marked.value
    const data = target.options.data
    const layerId = data.id
    const itemList = (data.itemList || []) as Array<{ itemId: number, count: number }>

    layerMark(target as unknown as Parameters<typeof layerMark>[0])
    const markedIds = getMarkedLayers()
    const index = markedIds.findIndex(id => id == layerId)
    if (index == -1) {
      markedIds.push(layerId)
    }
    else {
      markedIds.splice(index, 1)
    }
    setMarkedLayers(markedIds)

    for (const item of itemList) {
      const current = mapStore.layerCount.get(item.itemId) || 0
      mapStore.layerCount.set(
        item.itemId,
        marked.value
          ? current + item.count
          : current - item.count,
      )
    }
    localStorage.setItem(markedCountKey, JSON.stringify([...mapStore.layerCount]))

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
