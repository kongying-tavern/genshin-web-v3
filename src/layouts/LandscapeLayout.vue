<!-- 横屏布局：组合宽屏地区选择器、物品栏与完整功能按钮 -->
<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import ExtraBtn from '../components/ExtraBtn.vue'
import ItemSelector from '../components/ItemSelector.vue'
import LevelSwitch from '../components/LevelSwitch.vue'
import { useMapLayer } from '../hooks/useMapLayer'

const AreaSelector = defineAsyncComponent(
  () => import('../components/AreaSelector.vue'),
)

const {
  teleportState,
  opacityState,
  undergroundOpacity,
  undergroundShow,
  teleportSwitch,
  opacitySwitch,
  undergroundOpacitySwitch,
} = useMapLayer()
</script>

<template>
  <AreaSelector />
  <ItemSelector />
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
  <ExtraBtn />
  <div class="area_components">
    <LevelSwitch />
  </div>
</template>
