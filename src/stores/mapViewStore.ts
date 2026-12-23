import { defineStore } from 'pinia'
import { ref } from 'vue'

/** 地图显示开关与加载态，跨布局与编排 hook 共享。 */
export const useMapViewStore = defineStore('mapView', () => {
  const loading = ref(false)
  const teleportState = ref(false)
  const opacityState = ref(true)
  const undergroundOpacity = ref(false)
  const undergroundShow = ref(false)

  return {
    loading,
    teleportState,
    opacityState,
    undergroundOpacity,
    undergroundShow,
  }
})
