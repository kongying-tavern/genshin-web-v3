import type { ImageOverlay, LatLngBoundsExpression, Layer, PolylineOptions } from 'leaflet'
import _ from 'lodash'
import { map, mapBounds, mapOptions } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useConfigStore } from 'src/stores/configStore'
import { useOverlayStore } from 'src/stores/overlayStore'
import {
  addMapOverlay,
  addMapPolygon,
  getMapPluginConfig,
} from 'src/utils/mapFactory'
import { layerGroupRegister } from 'src/utils/mapLayer'
import { buildOverlayBaseConfig } from 'src/utils/overlayConfig'
import { computed, onScopeDispose, ref, watch } from 'vue'

/** 分层遮罩的启用、配置派生与 Leaflet 图层同步。 */
export function useOverlayControl() {
  const areaStore = useAreaStore()
  const configStore = useConfigStore()
  const overlayStore = useOverlayStore()
  const area = computed(() => areaStore.selectedChildArea || {})

  const overlayConfig = computed(() =>
    getMapPluginConfig(configStore.plugins, area.value.code || ''),
  )
  const overlayVisible = computed(() => Boolean(overlayConfig.value.overlay))
  const overlayOptions = computed(() => overlayConfig.value.overlayConfig || {})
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
    if (maskOnSelected && overlayStore.overlaySelectedItemCount <= 0) {
      return 1
    }

    return overlayOptions.value?.overlayMaskOpacity ?? overlayMaskOpacityDefault
  })

  const overlayBaseConfig = computed(() => buildOverlayBaseConfig({
    plugins: configStore.plugins,
    tiles: configStore.tiles,
    areaMapCode: areaStore.areaMapCode,
    overlayCode: mapOptions.value?.code || '',
  }))

  watch(overlayBaseConfig, (config) => {
    overlayStore.setBaseConfig(config)
  }, { immediate: true })

  const overlayLayerHandle = ref(layerGroupRegister())
  const tileLayerHandle = ref(layerGroupRegister())
  const maskLayerHandle = ref(layerGroupRegister())

  function overlayRefresh() {
    overlayLayerHandle.value?.clearLayers()
    tileLayerHandle.value?.clearLayers()
    maskLayerHandle.value?.clearLayers()

    const matchedChunks = new Set<string>()
    const imageChunks: { overlay: ImageOverlay[], tile: ImageOverlay[] } = {
      overlay: [],
      tile: [],
    }

    // 添加新层
    for (const overlaySelectionId of overlayStore.overlaySelectionIds) {
      const overlayLayerConfig = overlayStore.overlayConfigMap[overlaySelectionId]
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

  watch(() => overlayStore.overlaySelectionIds, overlayRefresh)

  onScopeDispose(() => {
    for (const handle of [
      tileLayerHandle.value,
      maskLayerHandle.value,
      overlayLayerHandle.value,
    ]) {
      handle.clearLayers()
      map.value?.removeLayer(handle as unknown as Layer)
    }
  })

  return {
    overlayVisible,
    overlayIcon,
    overlayIconColor,
  }
}
