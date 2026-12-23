<!-- 竖屏布局：地区选择器组合进物品栏，功能入口收为菜单 -->
<script setup lang="ts">
import AreaSelectorPortrait from '../components/AreaSelectorPortrait.vue'
import ExtraBtnPortrait from '../components/ExtraBtnPortrait.vue'
import ItemSelector from '../components/ItemSelector.vue'
import LevelSwitch from '../components/LevelSwitch.vue'
import MapSwitchBar from '../components/MapSwitchBar.vue'
</script>

<template>
  <ItemSelector>
    <template #area-selector>
      <AreaSelectorPortrait />
    </template>
  </ItemSelector>
  <MapSwitchBar />
  <ExtraBtnPortrait />
  <div class="area_components">
    <LevelSwitch />
  </div>
</template>
