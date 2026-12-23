import { defineStore } from 'pinia'
import { ref } from 'vue'

/** 地图显示开关与加载态，跨布局与编排 hook 共享。 */
export const useMapViewStore = defineStore('mapView', () => {
  const loading = ref(false)
  const teleportState = ref(false)
  const opacityState = ref(true)
  const undergroundOpacity = ref(false)
  const undergroundShow = ref(false)

  // 所有异步加载源统一经引用计数驱动 loading，避免互相覆盖
  let activeTasks = 0

  function beginTask() {
    activeTasks += 1
    loading.value = true
  }

  function endTask() {
    activeTasks = Math.max(0, activeTasks - 1)
    loading.value = activeTasks > 0
  }

  return {
    loading,
    teleportState,
    opacityState,
    undergroundOpacity,
    undergroundShow,
    beginTask,
    endTask,
  }
})
