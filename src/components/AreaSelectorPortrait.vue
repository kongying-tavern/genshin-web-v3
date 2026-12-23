<!-- 竖屏地区选择器 -->
<script setup lang="ts">
import { useAreaStore } from 'src/stores/areaStore'
import { useAreaSelection } from '../hooks/useAreaSelection'
import { getCssCode } from '../utils/area'

const areaStore = useAreaStore()
const baseUrl = import.meta.env.BASE_URL

const {
  areaSelectorShow,
  changeArea,
  changeChildArea,
} = useAreaSelection()
</script>

<template>
  <div class="area_selector_unfold orientation-portrait">
    <div class="parent_selector">
      <div
        v-for="(item, index) in areaStore.areaListTop"
        :key="index"
        class="area_button"
        :class="{ on: areaStore.selectedTopArea.id == item.id }"
        @click.stop="changeArea(item, true)"
      >
        <div class="area_icon">
          <div :class="`bg area_${getCssCode(item.code)}`" />
          <q-img
            class="icon"
            :src="`${baseUrl}imgs/icons/${getCssCode(item.code)}_off.png`"
            no-spinner
          />
        </div>

        <div
          v-if="areaStore.selectedTopArea.id == item.id"
          class="child_selector"
          :class="{ on: areaSelectorShow, off: !areaSelectorShow }"
        >
          <div class="child_area_list">
            <div
              v-for="(child, index) in areaStore.areaListChild"
              :key="index"
              class="child_area"
              :class="{ on: areaStore.selectedChildArea.id == child.id }"
              @click.stop="changeChildArea(child)"
            >
              {{ child.name }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
