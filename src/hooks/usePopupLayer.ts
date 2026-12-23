import type { PopupLayerData } from 'src/types'
import { map } from 'src/shared/mapState'
import { useAuthStore } from 'src/stores/authStore'
import { useMarkStore } from 'src/stores/markStore'
import { usePopupStore } from 'src/stores/popupStore'
import {
  layerMark,
  updateClusterByMarker,
} from 'src/utils/mapLayer'
import { computed, ref, shallowRef } from 'vue'

const emptyLayerData: PopupLayerData = {
  markerTitle: '',
  id: 0,
  content: '',
  picture: '',
  videoPath: '',
}

let instance: ReturnType<typeof createPopupLayer> | null = null

/** 点位弹窗的 DOM 句柄、派生数据、标记动作与关闭入口，常驻层与弹窗共享同一实例。 */
export function usePopupLayer() {
  if (!instance) {
    instance = createPopupLayer()
  }
  return instance
}

function createPopupLayer() {
  const authStore = useAuthStore()
  const markStore = useMarkStore()
  const popupStore = usePopupStore()

  // 弹窗内容 DOM，供 Leaflet bindPopup 挂载；由页面模板 ref 写入
  const popupWindowDom = shallowRef<HTMLElement | null>(null)
  const fullImgWindow = ref(false)

  const layerData = computed<PopupLayerData>(
    () => popupStore.handleLayer?.target.options.data ?? emptyLayerData,
  )
  const teleportType = computed(
    () => popupStore.handleLayer?.target.options.icon.options.teleport,
  )
  const marked = computed(() => markStore.isMarked(layerData.value.id))

  function closePopup() {
    map.value?.closePopup()
  }

  // 标记动作在此内聚：切换本地态、着色、更新计数与存储、刷新聚合点
  function markLayer() {
    const target = popupStore.handleLayer?.target
    if (!target) {
      return
    }
    const data = target.options.data
    const nowMarked = markStore.toggleMark(data.id)
    const itemList = (data.itemList || []) as Array<{ itemId: number, count: number }>
    markStore.adjustLayerCount(itemList, nowMarked)

    layerMark(target as unknown as Parameters<typeof layerMark>[0])
    updateClusterByMarker(target as unknown as Parameters<typeof updateClusterByMarker>[0])
    authStore.changeMark = true
  }

  return {
    get popupWindowDom() {
      return popupWindowDom.value
    },
    set popupWindowDom(el: HTMLElement | null) {
      popupWindowDom.value = el
    },
    layerData,
    fullImgWindow,
    marked,
    teleportType,
    markLayer,
    closePopup,
  }
}
