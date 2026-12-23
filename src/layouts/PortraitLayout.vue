<!-- 竖屏布局：地区选择器组合进物品栏，功能入口收为菜单 -->
<script setup lang="ts">
import AreaSelectorPortrait from '../components/AreaSelectorPortrait.vue'
import ExtraBtnPortrait from '../components/ExtraBtnPortrait.vue'
import ItemSelector from '../components/ItemSelector.vue'
import LevelSwitch from '../components/LevelSwitch.vue'
import { useMapLayer } from '../hooks/useMapLayer'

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
  <ItemSelector>
    <template #area-selector>
      <AreaSelectorPortrait />
    </template>
  </ItemSelector>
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
  <ExtraBtnPortrait />
  <div class="area_components">
    <LevelSwitch />
  </div>
</template>
