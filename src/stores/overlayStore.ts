import type { OverlaySection, OverlaySelectable } from 'src/utils/overlayConfig'
import _ from 'lodash'
import { defineStore } from 'pinia'
import { useAreaStore } from 'src/stores/areaStore'
import { toQuasarSelectionConfig } from 'src/utils/overlayConfig'
import { computed, ref } from 'vue'

type OverlaySelection = string | string[] | null

/** 分层遮罩的面板状态、选择结果与配置派生。 */
export const useOverlayStore = defineStore('overlay', () => {
  const areaStore = useAreaStore()

  const overlayCardVisible = ref(false)
  const overlayAreaTab = ref('')
  const overlaySelections = ref<Record<string, OverlaySelection[]>>({})
  const baseConfig = ref<OverlaySection[]>([])

  const overlaySelectionConfig = computed(() =>
    toQuasarSelectionConfig(baseConfig.value),
  )

  const overlaySelectionIds = computed(() => {
    const ids = new Set<string>()
    for (const selection of Object.values(overlaySelections.value)) {
      const flat = selection.flat(Infinity) as Array<string | null>
      for (const value of flat) {
        if (value) {
          ids.add(value)
        }
      }
    }
    return [...ids]
  })

  const overlaySelectionCounts = computed(() => {
    const counts: Record<string, number> = {}
    for (const [areaCode, selection] of Object.entries(overlaySelections.value)) {
      const ids = new Set<string>()
      for (const value of (selection.flat(Infinity) as Array<string | null>)) {
        if (value) {
          ids.add(value)
        }
      }
      counts[areaCode] = ids.size
    }
    return counts
  })

  const overlayConfigMap = computed(() => {
    const configMap: Record<string, OverlaySelectable> = {}
    for (const configSection of baseConfig.value) {
      const configOverlays = configSection?.overlays || []
      for (const configGroup of configOverlays) {
        const configGroupChildren = configGroup.children || []
        for (const configItem of configGroupChildren) {
          const configItemId = configItem.id || ''
          if (configItemId) {
            configMap[configItemId] = configItem
          }
        }
      }
    }

    return configMap
  })

  const overlayInitState = computed(() => {
    const overlayInitDataMap: Record<string, Array<string | string[] | null>> = {}

    for (const configSection of baseConfig.value) {
      const configAreaCode = configSection?.area?.code || ''
      const configOverlays = configSection?.overlays || []
      const overlayInitData = []

      for (const configGroup of configOverlays) {
        let overlayInitValue: string | string[] | null = null

        if (configGroup.multiple) {
          overlayInitValue = []
        }
        else {
          const configChildren = configGroup.children || []
          const configChildrenFirst = configChildren[0]

          if (configChildrenFirst && _.isPlainObject(configChildrenFirst)) {
            overlayInitValue = configChildrenFirst.id || ''
          }
        }

        overlayInitData.push(overlayInitValue)
      }

      overlayInitDataMap[configAreaCode] = overlayInitData
    }

    return overlayInitDataMap
  })

  const overlaySelectedItemCount = computed(() => {
    let itemCount = 0
    for (const overlayItemId of overlaySelectionIds.value) {
      const overlayItem = overlayConfigMap.value[overlayItemId]
      if (overlayItem && !['tile'].includes(overlayItem.role || '')) {
        itemCount += 1
      }
    }
    return itemCount
  })

  function init() {
    overlayAreaTab.value = areaStore.selectedChildArea?.code || ''
    overlaySelections.value = _.cloneDeep(overlayInitState.value)
  }

  function setBaseConfig(sections: OverlaySection[]) {
    baseConfig.value = sections
    init()
  }

  function initGroup(areaCode = '', groupIndex = -1) {
    if (
      overlaySelections.value[areaCode]
      && overlaySelections.value[areaCode][groupIndex]
    ) {
      overlaySelections.value[areaCode][groupIndex] = _.cloneDeep(
        (overlayInitState.value[areaCode] || {})[groupIndex],
      )
    }
  }

  return {
    overlayCardVisible,
    overlayAreaTab,
    overlaySelections,
    overlaySelectionConfig,
    overlaySelectionIds,
    overlaySelectionCounts,
    overlayConfigMap,
    overlaySelectedItemCount,
    init,
    setBaseConfig,
    initGroup,
  }
})
