import type { PopupLayerEvent } from 'src/types'
import { useMapStore } from 'src/stores/mapStore'
import { isMarkedLayer } from 'src/utils/storage'
import { ref, watch } from 'vue'

/** 点位弹窗的数据派生、标记状态与大图弹窗。 */
export function usePopupLayer(
  layer: () => PopupLayerEvent,
  emit: {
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
    const target = layer().target
    mapStore.markerToggled = {
      leafletId: (target as any)._leaflet_id,
      layerId: target.options.data.id,
      marked: marked.value,
      itemList: target.options.data.itemList || [],
    }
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
