<!-- 地图主页 -->
<script setup lang="ts">
import { isOfficialClient } from 'src/shared/buildEnv'
import { mapDom } from 'src/shared/mapState'
import { defineAsyncComponent, provide, ref } from 'vue'
import { useRoute } from 'vue-router'
import ExtraBtn from '../components/ExtraBtn.vue'
import ItemSelector from '../components/ItemSelector.vue'
import LevelSwitch from '../components/LevelSwitch.vue'
import PopupWindow from '../components/PopupWindow.vue'
import { areaMountKey } from '../hooks/areaMount'
import { mapCommandsKey } from '../hooks/mapCommands'
import { useMapBootstrap } from '../hooks/useMapBootstrap'
import { useMapLayer } from '../hooks/useMapLayer'
import { useMapPopup } from '../hooks/useMapPopup'
import { useAreaStore } from '../stores/areaStore'

const AreaSelector = defineAsyncComponent(
  () => import('../components/AreaSelector.vue'),
)

const route = useRoute()
const areaStore = useAreaStore()
const windowRef = ref<HTMLElement | null>(null)
const areaMountRef = ref<HTMLElement | null>(null)

const popup = useMapPopup()
const {
  popupWindowShow,
  handleLayer,
  closePopup,
} = popup
const mapLayer = useMapLayer({ popup, windowRef })
const {
  loading,
  teleportState,
  opacityState,
  undergroundOpacity,
  undergroundShow,
  refreshLayerGroup,
  teleportSwitch,
  opacitySwitch,
  undergroundOpacitySwitch,
} = mapLayer

provide(mapCommandsKey, {
  switchLayerGroup: mapLayer.switchLayerGroup,
  applySaveData: mapLayer.applySaveData,
})
provide(areaMountKey, areaMountRef)

useMapBootstrap({
  mapLayer,
  popup,
  windowRef,
  route,
})
</script>

<template>
  <q-layout class="main">
    <!-- 地图容器 -->
    <div class="map_overlay" />
    <div class="map_containor">
      <div class="stars" />
      <div class="twinkling" />
      <div
        id="map"
        ref="mapDom"
        :class="!isOfficialClient ? 'non-official' : ''"
      />
    </div>
    <!-- 地区选择器 -->
    <AreaSelector />
    <!-- 物品筛选器 -->
    <ItemSelector @refresh="refreshLayerGroup" />
    <!-- 地图上点位的弹窗 -->
    <div v-show="popupWindowShow" id="popup_window" ref="windowRef">
      <PopupWindow
        v-if="handleLayer"
        :layer="handleLayer"
        @close="closePopup"
      />
    </div>
    <!-- 左下侧各种开关 -->
    <div class="switch_list">
      <div class="switch row items-center">
        <div
          class="switch_btn"
          :class="{ on: teleportState }"
          @click="teleportSwitch"
        />
        <div class="text">
          传送点位
        </div>
      </div>
      <div class="switch row items-center">
        <div
          class="switch_btn"
          :class="{ on: opacityState }"
          @click="opacitySwitch"
        />
        <div class="text">
          标记点位
        </div>
      </div>
      <div v-if="undergroundShow" class="underground_toggle">
        <div class="switch row items-center">
          <div
            class="switch_btn"
            :class="{ on: undergroundOpacity }"
            @click="undergroundOpacitySwitch"
          />
          <div class="text">
            仅显示分层点位
          </div>
        </div>
      </div>
    </div>
    <!-- 左上侧存档入口 -->
    <ExtraBtn />
    <div class="area_components">
      <LevelSwitch :area="areaStore.selectedChildArea || {}" />
    </div>
    <q-inner-loading :showing="loading" style="z-index: 2000">
      <q-spinner-gears size="50rem" color="primary" />
    </q-inner-loading>
  </q-layout>
</template>

<style lang="scss">
@use "../assets/css/mapCanvas.scss" as *;
@use "../assets/css/popupWindow.scss" as *;
@use "../assets/css/mapControls.scss" as *;
@use "../assets/css/areaSelector.scss" as *;
@use "../assets/css/itemSelector.scss" as *;
@use "../assets/css/areaComponent.scss" as *;
.map_containor {
  position: relative;
}
</style>
