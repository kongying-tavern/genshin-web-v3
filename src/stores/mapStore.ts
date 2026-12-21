import type { IconRecord, ItemRecord } from 'src/types'
import { defineStore } from 'pinia'
import { defaultIconUrl } from 'src/shared/imageUrls'
import { computed, ref } from 'vue'

export const useMapStore = defineStore('map', () => {
  const selectedItemList = ref<ItemRecord[]>([])
  const teleportList = ref<ItemRecord[]>([])
  const iconList = ref<IconRecord[]>([])
  const iconFallbacks = ref<Record<string | number, string>>({})
  const changeMark = ref(false)
  const layerCount = ref(new Map<number, number>())

  // 图标查找的唯一来源：加载失败的图标由覆盖表兜底为默认图
  const iconUrlOf = computed(() => (iconId: string | number | undefined) => {
    const fallback = iconFallbacks.value[iconId as string | number]
    if (fallback) {
      return fallback
    }
    const icon = iconList.value.find(item => item.id == iconId)
    return icon?.url ?? defaultIconUrl
  })

  function markIconFallback(iconId: string | number | undefined) {
    if (iconId == null) {
      return
    }
    iconFallbacks.value[iconId] = defaultIconUrl
  }

  return {
    selectedItemList,
    teleportList,
    iconList,
    iconFallbacks,
    changeMark,
    layerCount,
    iconUrlOf,
    markIconFallback,
  }
})
