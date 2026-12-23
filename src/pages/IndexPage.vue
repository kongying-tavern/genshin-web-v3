<!-- 地图主页 -->
<script setup lang="ts">
import { useQuasar } from 'quasar'
import { isOfficialClient } from 'src/shared/buildEnv'
import { useAreaStore } from 'src/stores/areaStore'
import { useAuthStore } from 'src/stores/authStore'
import { useMapViewStore } from 'src/stores/mapViewStore'
import { usePopupStore } from 'src/stores/popupStore'
import { computed, onScopeDispose, useTemplateRef, watch } from 'vue'
import PopupWindow from '../components/PopupWindow.vue'
import SaveDialog from '../components/SaveDialogs.vue'
import { useEasterEgg } from '../hooks/useEasterEgg'
import { useGiteeAuth } from '../hooks/useGiteeAuth'
import { useMapBootstrap } from '../hooks/useMapBootstrap'
import { usePopupLayer } from '../hooks/usePopupLayer'
import LandscapeLayout from '../layouts/LandscapeLayout.vue'
import PortraitLayout from '../layouts/PortraitLayout.vue'
import { onTokenExpired } from '../service/api'
import { createNotify, onAppNotice } from '../utils/notify'

const $q = useQuasar()
const areaStore = useAreaStore()
const authStore = useAuthStore()
const popupStore = usePopupStore()
const mapDom = useTemplateRef<HTMLElement>('mapDom')
const popupWindowRef = useTemplateRef<HTMLElement>('popupWindowDom')
const isLandscape = computed(() => $q.screen.width > 850)

// 常驻层只触发一次加载与事件注册，布局切换不重复执行
void areaStore.loadAreas().catch(() => {})
useEasterEgg()
useGiteeAuth()
const popupLayer = usePopupLayer()
useMapBootstrap(mapDom)

// 弹窗 DOM 由页面持有，同步给弹窗 hook 供 Leaflet 绑定
watch(popupWindowRef, (el) => {
  popupLayer.popupWindowDom = el
}, { immediate: true })

const { loading } = useMapViewStore()

// 凭证过期与业务提示都由 UI 层统一展示，store 与请求层只发出信号
onScopeDispose(onTokenExpired(() => {
  createNotify('用户凭证已过期，请刷新页面', 'negative')
  window.location.reload()
}))
onScopeDispose(onAppNotice(({ message, type, position }) => {
  createNotify(message, type, position)
}))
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
    <LandscapeLayout v-if="isLandscape" />
    <PortraitLayout v-else />
    <!-- 地图上点位的弹窗 -->
    <div v-show="popupStore.windowShow" id="popup_window" ref="popupWindowDom">
      <PopupWindow v-if="popupStore.handleLayer" />
    </div>
    <!-- 存档弹窗 -->
    <q-dialog v-model="authStore.saveWindow">
      <div style="max-width: 100vw; max-height: 80vh">
        <SaveDialog />
      </div>
    </q-dialog>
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
