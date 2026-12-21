import { useMapStore } from 'src/stores/mapStore'
import { isMarkedLayer } from 'src/utils/markedStorage'
import { ref, watch } from 'vue'

/** Leaflet popupopen 事件对象，opt: 点位携带的业务数据 */
interface PopupLayerEvent {
  target: {
    options: {
      data: Record<string, any>
      icon: { options: { teleport?: boolean } }
    }
  }
}

/** 点位弹窗的数据派生、标记状态与大图弹窗。 */
export function usePopupLayer(
  layer: () => PopupLayerEvent,
  emit: {
    (event: 'callback', value: [PopupLayerEvent, boolean]): void
    (event: 'close'): void
  },
) {
  const mapStore = useMapStore()

  const layerData = ref<Record<string, any>>({})
  const fullImgWindow = ref(false)
  const marked = ref(false)
  const teleportType = ref<boolean | undefined>(false)

  watch(layer, (val) => {
    layerData.value = val.target.options.data
    teleportType.value = val.target.options.icon.options.teleport
    const layerId = val.target.options.data.id
    marked.value = isMarkedLayer(layerId)
  })

  function markLayer() {
    marked.value = !marked.value
    emit('callback', [
      layer(),
      marked.value,
    ])
    mapStore.changeMark = true
  }

  function closeLayer() {
    emit('close')
  }

  return {
    layerData,
    fullImgWindow,
    marked,
    teleportType,
    markLayer,
    closeLayer,
  }
}
