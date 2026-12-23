import type { ImageOverlay, LatLngBoundsExpression, Layer, PolylineOptions } from 'leaflet'
import _ from 'lodash'
import { map, mapBounds } from 'src/shared/mapState'
import { useOverlayStore } from 'src/stores/overlayStore'
import { addMapOverlay, addMapPolygon } from 'src/utils/mapFactory'
import { layerGroupRegister } from 'src/utils/mapLayer'
import { onScopeDispose, ref, watch } from 'vue'

/** 分层遮罩的 Leaflet 图层同步，注册在常驻层，布局切换不重建图层。 */
export function useOverlayControl() {
  const overlayStore = useOverlayStore()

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
        stroke: false,
        fillOpacity: 1 - overlayStore.overlayMaskOpacity,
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

  watch(
    [
      () => overlayStore.overlaySelectionIds,
      () => overlayStore.overlayMaskOpacity,
      mapBounds,
    ],
    overlayRefresh,
    { immediate: true },
  )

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
}
