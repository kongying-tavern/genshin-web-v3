<!-- 横屏布局：组合宽屏地区选择器、物品栏与完整功能按钮 -->
<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import ExtraBtn from '../components/ExtraBtn.vue'
import ItemSelector from '../components/ItemSelector.vue'
import LevelSwitch from '../components/LevelSwitch.vue'
import MapSwitchBar from '../components/MapSwitchBar.vue'

const AreaSelector = defineAsyncComponent(
  () => import('../components/AreaSelector.vue'),
)
</script>

<template>
  <AreaSelector />
  <ItemSelector />
  <MapSwitchBar />
  <ExtraBtn />
  <div class="area_components">
    <LevelSwitch />
  </div>
</template>
