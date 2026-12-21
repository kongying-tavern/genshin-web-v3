<!-- 物品选择器 -->
<script setup lang="ts">
import { useMapStore } from 'src/stores/mapStore'
import { useTemplateRef, watch } from 'vue'
import { useAreaMount } from '../hooks/areaMount'
import { useItemFilter } from '../hooks/useItemFilter'

const emit = defineEmits<{
  refresh: []
}>()

const mapStore = useMapStore()

// useTemplateRef 绑定本组件的挂载节点，再同步给跨组件共享的 ref
const mountEl = useTemplateRef<HTMLElement>('areaMount')
const areaMountRef = useAreaMount()
watch(mountEl, (el) => {
  areaMountRef.value = el
}, { immediate: true })

const baseUrl = import.meta.env.BASE_URL

const {
  selectedItemList,
  selectorType,
  typeList,
  chestType,
  itemLoading,
  itemList,
  getItemFold,
  switchItemFold,
  insertSelectedItem,
  closeAll,
  handleItemIconError,
  checkItemLength,
  countLayer,
} = useItemFilter(emit)
</script>

<template>
  <div class="item_selector" :class="{ off: selectorType }">
    <div class="item_selector_main">
      <!-- 折叠按钮 -->
      <div class="fold_btn" @click="selectorType = !selectorType">
        <div class="fold_btn_arrow" :class="{ on: selectorType }" />
      </div>
      <!-- 选择器的背景 -->
      <div class="item_selector_container">
        <div class="item_selector_header" />
        <div class="item_selector_body" />
        <div class="item_selector_footer" />
      </div>
      <!-- 选择器的内容 -->
      <div class="item_selector_list_container_background" />
      <div class="item_selector_list_container">
        <q-scroll-area
          style="height: 100%; width: 100%"
          :thumb-style="{
            width: '2rem',
            right: '4rem',
          }"
          :bar-style="{
            borderRadius: '1rem',
            backgroundColor: '#DDD8D3',
          }"
        >
          <div
            v-for="(item, index) in typeList"
            v-show="checkItemLength(item)"
            :key="index"
            class="item_selector_item"
          >
            <!-- 标题项 -->
            <div
              class="item_header row items-center justify-between"
              @click="switchItemFold(item)"
            >
              <div class="row items-center">
                <q-img
                  :src="`${baseUrl}imgs/itemicon_${item.name}.png`"
                  style="width: 32rem; height: 32rem; margin-left: 12rem"
                />
                <span class="item_name">{{ item.name }}</span>
              </div>
              <div
                class="item_fold_btn"
                :class="{ on: getItemFold(item) }"
              />
            </div>
            <!-- 下拉项 -->
            <q-slide-transition>
              <div v-if="getItemFold(item)" class="item_body row">
                <div v-if="item.name == '宝箱'" class="col-12 q-pa-sm">
                  <q-btn-toggle
                    v-model="chestType"
                    dense
                    padding="8rem"
                    color="toggle_btn_color"
                    toggle-color="toggle_btn_toggle_color"
                    text-color="toggle_btn_text_color"
                    unelevated
                    style="font-family: HYWH"
                    :options="[
                      { label: '宝箱品质', value: 10 },
                      { label: '宝箱形式', value: 11 },
                    ]"
                  />
                </div>
                <div
                  v-for="(i, index) in itemList[
                    item.id == 9 ? chestType : item.id
                  ]"
                  :key="index"
                  class="item_option row"
                  :class="{
                    on:
                      selectedItemList.find((item) => item.id == i.id)
                      != undefined,
                  }"
                  @click="insertSelectedItem(i)"
                >
                  <div class="item_option_avatar">
                    <q-img
                      :src="mapStore.iconUrlOf(i.iconId)"
                      style="
                        width: 40rem;
                        height: 40rem;
                        vertical-align: initial;
                      "
                      referrerpolicy="no-referrer"
                      @error="handleItemIconError(i)"
                    />
                  </div>
                  <div class="col" style="height: 100%; position: relative">
                    <span class="item_option_title ellipsis">
                      {{ i.name }}
                    </span>
                    <span class="item_option_count ellipsis">
                      {{ countLayer(i) }}/{{ i.count }}
                    </span>
                    <span class="item_option_progress">
                      <span
                        class="item_option_progress_bar"
                        :style="{
                          width: `${(countLayer(i) / (i.count || 1)) * 100}%`,
                        }"
                      />
                    </span>
                  </div>
                </div>
              </div>
            </q-slide-transition>
          </div>
        </q-scroll-area>
        <q-inner-loading :showing="itemLoading">
          <q-spinner-gears size="50rem" color="primary" />
        </q-inner-loading>
      </div>
      <div class="item_selected_wrapper">
        <!-- 已选项 -->
        <div v-if="selectedItemList.length !== 0" class="item_selected_bar">
          <div class="close-all" @click="closeAll">
            <q-tooltip
              anchor="center left"
              self="center right"
              :offset="[10, 10]"
              transition-show="jump-left"
              transition-hide="jump-right"
            >
              清除所有
            </q-tooltip>
          </div>
          <div class="item_list">
            <q-scroll-area
              style="height: 100%; width: 100%"
              :thumb-style="{ background: 'none' }"
            >
              <div
                v-for="(item, index) in selectedItemList"
                :key="index"
                class="item"
                @click="insertSelectedItem(item)"
              >
                <div class="item_close" />
                <q-img
                  :src="mapStore.iconUrlOf(item.iconId)"
                  style="width: 48rem; height: 48rem; margin: 1rem"
                  referrerpolicy="no-referrer"
                  @error="handleItemIconError(item)"
                />
                <q-tooltip
                  anchor="center left"
                  self="center right"
                  :offset="[10, 10]"
                  transition-show="jump-left"
                  transition-hide="jump-right"
                >
                  {{ item.area }}-{{ item.name }}
                </q-tooltip>
              </div>
            </q-scroll-area>
          </div>
        </div>
        <!-- 地区选择器（远程挂载） -->
        <div ref="areaMount" class="area_selector_foreign" />
      </div>
    </div>
  </div>
</template>
