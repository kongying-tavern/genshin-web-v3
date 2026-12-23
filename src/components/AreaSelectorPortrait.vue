<!-- 竖屏地区选择器 -->
<script setup lang="ts">
import type { AreaItem } from 'src/types'
import { useAreaStore } from 'src/stores/areaStore'
import { ref, watch } from 'vue'
import { useClientNotice } from '../hooks/useClientNotice'
import { getCssCode } from '../utils/area'

const areaStore = useAreaStore()
const { showNotice } = useClientNotice()
const baseUrl = import.meta.env.BASE_URL
const childSelectorShow = ref(false)

// 地区数据就绪后展开子地区列表
watch(() => areaStore.areaList.length, (len) => {
  if (len > 0) {
    childSelectorShow.value = true
  }
}, { immediate: true })

function changeArea(item: Partial<AreaItem>) {
  const resetChild = areaStore.changeTopArea(item)
  childSelectorShow.value = resetChild
  showNotice()
}

function changeChildArea(child: Partial<AreaItem>) {
  areaStore.changeChildArea(child)
  childSelectorShow.value = false
  showNotice()
}
</script>

<template>
  <div class="area_selector_unfold orientation-portrait">
    <div class="parent_selector">
      <div
        v-for="(item, index) in areaStore.areaListTop"
        :key="index"
        class="area_button"
        :class="{ on: areaStore.selectedTopArea.id == item.id }"
        @click.stop="changeArea(item)"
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
          :class="{ on: childSelectorShow, off: !childSelectorShow }"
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
