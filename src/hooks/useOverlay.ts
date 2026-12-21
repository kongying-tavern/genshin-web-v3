import type { ImageOverlay, LatLngBoundsExpression, Layer, PolylineOptions } from 'leaflet'
import type { AreaItem } from 'src/types'
import _ from 'lodash'
import { map, mapBounds, mapOptions } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useConfigStore } from 'src/stores/configStore'
import {
  addMapOverlay,
  addMapPolygon,
  createMapConfig,
  getMapPluginConfig,
} from 'src/utils/mapFactory'
import { layerGroupRegister } from 'src/utils/mapLayer'
import { computed, ref, watch } from 'vue'

/** 分层遮罩中可被选中的最小条目（带角色用于计数过滤）。 */
interface OverlaySelectable {
  id?: string
  label?: string
  value?: string
  role?: string
  multiple?: boolean
  children?: OverlaySelectable[]
  chunks?: Array<{ label?: string, value?: string, role?: string, url?: string, bounds?: unknown }>
}

/** 分层遮罩的配置派生、选择与渲染。 */
export function useOverlay(getArea: () => Partial<AreaItem>) {
  const areaStore = useAreaStore()
  const configStore = useConfigStore()
  const area = computed(() => getArea())

  const lodashTemplateOptions = {
    interpolate: /\{\{([\s\S]+?)\}\}/g,
  }

  const overlayConfig = computed(() => {
    const areaCode = area.value.code || ''
    const config = getMapPluginConfig(configStore.plugins, areaCode)
    return config
  })

  const overlayVisible = computed(() => {
    const visible = Boolean(overlayConfig.value.overlay)
    return visible
  })

  const overlayOptions = computed(() => {
    const options = overlayConfig.value.overlayConfig || {}
    return options
  })

  const overlayCode = computed(() => mapOptions.value?.code || '')

  const overlayIcon = computed(() => overlayOptions.value?.panelIcon || '')

  const overlayIconColorDefault = '#9d9d9d'
  const overlayIconColor = computed(
    () => overlayOptions.value?.panelIconColor || overlayIconColorDefault,
  )

  const overlayMaskOpacityDefault = 0.55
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

  const overlayBaseConfig = computed(() => {
    const overlayConfigList: Array<{ area: Partial<AreaItem>, overlays: OverlaySelectable[] }> = []

    for (const configAreaCode in configStore.plugins) {
      const overlayList: OverlaySelectable[] = []

      const { tilesConfig } = createMapConfig(configStore.tiles, configAreaCode)
      const configTilesCode = tilesConfig.code || ''
      // 如果底图不一致则不添加数据
      if (configTilesCode !== overlayCode.value) {
        continue
      }

      const configAreaData = areaStore.areaMapCode[configAreaCode] || {}
      const configPluginConfig = getMapPluginConfig(configStore.plugins, configAreaCode)
      const configOverlay = Boolean(configPluginConfig.overlay)
      const configOptions = configOverlay
        ? configPluginConfig?.overlayConfig || {}
        : {}

      const globalUrlTemplate = configOptions.urlTemplate || ''
      const globalIdTemplate
        = configOptions.idTemplate || '{{groupValue}}#{{itemValue}}'
      const globalMultiple = configOptions.multiple
      const globalRole = configOptions.role || ''

      const configOverlayList = configOptions.overlays || []
      for (const configGroup of configOverlayList) {
        const groupLabel = configGroup.label || ''
        const groupValue = configGroup.value || ''
        const groupUrl = configGroup.url || ''
        const groupUrlTemplate = configGroup.urlTemplate || ''
        const groupBounds = configGroup.bounds
        const groupMultiple = configGroup.multiple
        const overlayMultiple = Boolean(groupMultiple ?? globalMultiple)
        const groupRole = configGroup.role || ''
        const overlayRole = groupRole || globalRole || ''

        const groupChildren = configGroup.children || []
        const overlayChildren: OverlaySelectable[] = []
        for (const configItem of groupChildren) {
          const itemLabel = configItem.label || ''
          const itemValue = configItem.value || ''
          const itemUrl = configItem.url || ''
          const itemUrlTemplate = configItem.urlTemplate || ''
          const itemChunks = configItem.chunks || [{}]
          const itemBounds = configItem.bounds

          // 叠层渲染数据
          const overlayDataPackItem = {
            groupLabel,
            groupValue,
            itemLabel,
            itemValue,
          }

          const overlayChunks: NonNullable<OverlaySelectable['chunks']> = []
          for (const configChunk of itemChunks) {
            const chunkLabel = configChunk.label || ''
            const chunkValue = configChunk.value || ''
            const chunkUrl = configChunk.url || ''
            const chunkBounds = configChunk.bounds

            // 叠层渲染数据
            const overlayDataPackChunk = {
              groupLabel,
              groupValue,
              itemLabel,
              itemValue,
              chunkLabel,
              chunkValue,
            }

            // 判断边界是否有效
            const overlayBounds = chunkBounds || itemBounds || groupBounds
            if (
              !overlayBounds
              || !_.isArray(overlayBounds)
              || overlayBounds.length !== 2
            ) {
              continue
            }

            // 判断地址是否存在
            let overlayUrl = chunkUrl || itemUrl || groupUrl
            if (!overlayUrl) {
              // 构造地图地址
              const overlayUrlTemplate
                = itemUrlTemplate || groupUrlTemplate || globalUrlTemplate || ''
              const overlayUrlRender = _.template(
                overlayUrlTemplate,
                lodashTemplateOptions,
              )
              overlayUrl = overlayUrlRender(overlayDataPackChunk)
            }

            if (!overlayUrl) {
              continue
            }

            overlayChunks.push({
              label: chunkLabel,
              value: chunkValue,
              role: overlayRole,
              url: overlayUrl,
              bounds: overlayBounds,
            })
          }

          // 判断是否有叠图配置
          if (!_.isArray(overlayChunks) || overlayChunks.length <= 0) {
            continue
          }

          // 自动生成 ID
          const overlayIdRender = _.template(
            globalIdTemplate,
            lodashTemplateOptions,
          )
          const overlayId = overlayIdRender(overlayDataPackItem)

          overlayChildren.push({
            id: overlayId,
            label: itemLabel,
            value: itemValue,
            role: overlayRole,
            chunks: overlayChunks,
          })
        }

        overlayList.push({
          label: groupLabel,
          value: groupValue,
          role: overlayRole,
          multiple: overlayMultiple,
          children: overlayChildren,
        })
      }

      // 如果为空则不加入数据
      if (!_.isEmpty(overlayList)) {
        overlayConfigList.push({
          area: configAreaData,
          overlays: overlayList,
        })
      }
    }

    return overlayConfigList
  })

  /** Quasar only */
  const overlaySelectionConfig = computed(() =>
    _.chain(overlayBaseConfig.value)
      .map((section) => {
        const sectionNew = _.cloneDeep(section)
        const sectionOverlays = _.chain(sectionNew.overlays)
          .map((group) => {
            const children = _.chain(group.children || [])
              .map((item) => {
                item.value = item.id || ''
                return item
              })
              .value()

            group.children = children
            return group
          })
          .value()

        sectionNew.overlays = sectionOverlays
        return sectionNew
      })
      .value(),
  )

  const overlayCardVisible = ref(false)

  const overlayAreaTab = ref('')

  // 结构：地区 code -> 分组下标 -> 选中值（单选为字符串，多选为字符串数组）
  type OverlaySelection = string | string[] | null
  const overlaySelections = ref<Record<string, OverlaySelection[]>>({})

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

  const overlaySelectedItemCount = computed(() => {
    let itemCount = 0
    for (const overlayItemId of overlaySelectionIds.value) {
      const overlayItem = overlayConfigMap.value[overlayItemId]
      if (overlayItem) {
        const overlayRole = overlayItem.role || ''
        if (!['tile'].includes(overlayRole)) {
          itemCount += 1
        }
      }
    }

    return itemCount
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
        let overlayInitValue = null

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

  const overlayLayerHandle = ref(layerGroupRegister())
  const tileLayerHandle = ref(layerGroupRegister())
  const maskLayerHandle = ref(layerGroupRegister())

  function overlayInit() {
    overlayAreaTab.value = area.value?.code || ''
    overlaySelections.value = _.cloneDeep(overlayInitState.value)
  }

  function overlayInitGroup(areaCode = '', groupIndex = -1) {
    if (
      overlaySelections.value[areaCode]
      && overlaySelections.value[areaCode][groupIndex]
    ) {
      overlaySelections.value[areaCode][groupIndex] = _.cloneDeep(
        (overlayInitState.value[areaCode] || {})[groupIndex],
      )
    }
  }

  function overlayRefresh() {
    tileLayerHandle.value?.clearLayers()
    overlayLayerHandle.value?.clearLayers()
    maskLayerHandle.value?.clearLayers()

    const matchedChunks = new Set<string>()
    const imageChunks: { overlay: ImageOverlay[], tile: ImageOverlay[] } = {
      overlay: [],
      tile: [],
    }

    // 添加新层
    for (const overlaySelectionId of overlaySelectionIds.value) {
      const overlayLayerConfig = overlayConfigMap.value[overlaySelectionId]
      if (overlayLayerConfig) {
        const overlayLayerId = overlayLayerConfig.id || ''
        const overlayLayerChunks = overlayLayerConfig.chunks || []
        if (
          _.isArray(overlayLayerChunks)
          && overlayLayerId
          && !matchedChunks.has(overlayLayerId)
        ) {
          matchedChunks.add(overlayLayerId)

          for (const overlayLayerChunk of overlayLayerChunks) {
            const overlayLayerUrl = overlayLayerChunk.url || ''
            const overlayLayerBounds = overlayLayerChunk.bounds
            const overlayLayerRole = overlayLayerChunk.role || ''

            if (overlayLayerUrl && overlayLayerBounds) {
              if (overlayLayerRole === 'tile') {
                const imageData = addMapOverlay(
                  overlayLayerUrl,
                  overlayLayerBounds as LatLngBoundsExpression,
                  { zIndex: 100 },
                )
                imageChunks.tile.push(imageData)
              }
              else {
                const imageData = addMapOverlay(
                  overlayLayerUrl,
                  overlayLayerBounds as LatLngBoundsExpression,
                  { zIndex: 300 },
                )
                imageChunks.overlay.push(imageData)
              }
            }
          }
        }
      }
    }

    // 添加叠层
    for (const tile of imageChunks.tile) {
      tileLayerHandle.value?.addLayer(tile)
    }

    const maskLayer = addMapPolygon(
      [
        [
          [mapBounds.value[0][0], mapBounds.value[0][1]],
          [mapBounds.value[1][0], mapBounds.value[0][1]],
          [mapBounds.value[1][0], mapBounds.value[1][1]],
          [mapBounds.value[0][1], mapBounds.value[1][1]],
        ],
      ],
      {
        fillColor: '#000',
        stoke: false,
        fillOpacity: 1 - overlayMaskOpacity.value,
        color: '#000',
        weight: 1,
        zIndex: 200,
      } as PolylineOptions,
    )
    maskLayerHandle.value?.addLayer(maskLayer)

    for (const overlay of imageChunks.overlay) {
      overlayLayerHandle.value?.addLayer(overlay)
    }

    map.value?.addLayer(tileLayerHandle.value as unknown as Layer)
    map.value?.addLayer(maskLayerHandle.value as unknown as Layer)
    map.value?.addLayer(overlayLayerHandle.value as unknown as Layer)
  }

  watch(() => overlayBaseConfig.value, overlayInit)

  watch(() => overlaySelectionIds.value, overlayRefresh)

  return {
    overlayVisible,
    overlayIcon,
    overlayIconColor,
    overlaySelectionConfig,
    overlayCardVisible,
    overlayAreaTab,
    overlaySelections,
    overlaySelectionCounts,
    overlayInitGroup,
  }
}
