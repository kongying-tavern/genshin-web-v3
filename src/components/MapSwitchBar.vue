<!-- 地图左下侧开关组，横竖屏布局共用 -->
<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useMapLayer } from '../hooks/useMapLayer'
import { useMapViewStore } from '../stores/mapViewStore'

const {
  teleportState,
  opacityState,
  undergroundOpacity,
  undergroundShow,
} = storeToRefs(useMapViewStore())
const {
  teleportSwitch,
  opacitySwitch,
  undergroundOpacitySwitch,
} = useMapLayer()
</script>

<template>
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
</template>
