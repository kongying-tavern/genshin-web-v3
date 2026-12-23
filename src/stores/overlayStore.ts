import type { OverlaySelectable } from 'src/utils/overlayConfig'
import _ from 'lodash'
import { defineStore } from 'pinia'
import { mapOptions } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useConfigStore } from 'src/stores/configStore'
import { getMapPluginConfig } from 'src/utils/mapFactory'
import {
  buildOverlayBaseConfig,
  toQuasarSelectionConfig,
} from 'src/utils/overlayConfig'
import { computed, ref, watch } from 'vue'

type OverlaySelection = string | string[] | null

/** 分层遮罩的面板状态、选择结果与配置派生。 */
export const useOverlayStore = defineStore('overlay', () => {
  const areaStore = useAreaStore()
  const configStore = useConfigStore()

  const overlayCardVisible = ref(false)
  const overlayAreaTab = ref('')
  const overlaySelections = ref<Record<string, OverlaySelection[]>>({})

  const overlayBaseConfig = computed(() => buildOverlayBaseConfig({
    plugins: configStore.plugins,
    tiles: configStore.tiles,
    areaMapCode: areaStore.areaMapCode,
    overlayCode: mapOptions.value?.code || '',
  }))

  // 分层遮罩的显示配置由插件配置派生，供面板与 Leaflet 图层同步共享
  const overlayPluginConfig = computed(() =>
    getMapPluginConfig(
      configStore.plugins,
      areaStore.selectedChildArea?.code || '',
    ),
  )
  const overlayOptions = computed(
    () => overlayPluginConfig.value.overlayConfig || {},
  )
  const overlayVisible = computed(
    () => Boolean(overlayPluginConfig.value.overlay),
  )
  const overlayIcon = computed(() => overlayOptions.value?.panelIcon || '')
  const overlayIconColorDefault = '#9d9d9d'
  const overlayIconColor = computed(
    () => overlayOptions.value?.panelIconColor || overlayIconColorDefault,
  )
  const overlayMaskOpacityDefault = 0.55

  const overlaySelectionConfig = computed(() =>
    toQuasarSelectionConfig(overlayBaseConfig.value),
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
    for (const configSection of overlayBaseConfig.value) {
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

    for (const configSection of overlayBaseConfig.value) {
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

  const overlayMaskOpacity = computed(() => {
    if (!overlayOptions.value?.overlayMask) {
      return 1
    }

    const maskOnSelected = overlayOptions.value?.overlayMaskOnSelected ?? true
    if (maskOnSelected && overlaySelectedItemCount.value <= 0) {
      return 1
    }

    return overlayOptions.value?.overlayMaskOpacity ?? overlayMaskOpacityDefault
  })

  function init() {
    overlayAreaTab.value = areaStore.selectedChildArea?.code || ''
    overlaySelections.value = _.cloneDeep(overlayInitState.value)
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

  // 底图或配置变化时重置选择态，避免保留失效的叠层 id
  watch(overlayBaseConfig, () => init(), { immediate: true })

  return {
    overlayCardVisible,
    overlayAreaTab,
    overlaySelections,
    overlayVisible,
    overlayIcon,
    overlayIconColor,
    overlayMaskOpacity,
    overlaySelectionConfig,
    overlaySelectionIds,
    overlaySelectionCounts,
    overlayConfigMap,
    overlaySelectedItemCount,
    initGroup,
  }
})
