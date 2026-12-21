<script setup lang="ts">
import type { AreaItem } from 'src/types'
import { useOverlay } from 'src/hooks/useOverlay'

const props = withDefaults(defineProps<{ area?: Partial<AreaItem> }>(), {
  area: () => ({}),
})

const {
  overlayVisible,
  overlayIcon,
  overlayIconColor,
  overlaySelectionConfig,
  overlayCardVisible,
  overlayAreaTab,
  overlaySelections,
  overlaySelectionCounts,
  overlayInitGroup,
} = useOverlay(() => props.area)
</script>

<template>
  <div v-if="overlayVisible" class="levelSwitch">
    <q-btn
      v-if="!overlayCardVisible"
      round
      color="white"
      :icon="overlayIcon"
      size="25rem"
      class="switchButton"
      :style="{ color: `${overlayIconColor} !important` }"
      @click.stop="overlayCardVisible = true"
    >
      <q-tooltip anchor="center right" self="center left">
        选择分层层级
      </q-tooltip>
    </q-btn>
    <div v-if="overlayCardVisible" class="switchCard">
      <q-btn
        dense
        flat
        color="white"
        text-color="black"
        icon="mdi-close"
        class="absolute-top-right"
        style="z-index: 100; right: 20rem"
        @click.stop="overlayCardVisible = false"
      />
      <q-card class="q-pa-md q-pt-lg switchWrapper">
        <q-tabs v-model="overlayAreaTab" dense align="justify">
          <q-tab
            v-for="(area, areaIndex) in overlaySelectionConfig"
            :key="areaIndex"
            :name="area?.area?.code"
          >
            <template #default>
              <div>
                <span>{{ area?.area?.name }}</span>
                <span
                  v-if="overlaySelectionCounts[area?.area?.code || '']"
                  class="countBadge bg-blue-8 text-white text-bold"
                >
                  {{ overlaySelectionCounts[area?.area?.code || ''] || 0 }}
                </span>
              </div>
            </template>
          </q-tab>
        </q-tabs>

        <q-tab-panels v-model="overlayAreaTab" animated>
          <q-tab-panel
            v-for="(area, areaIndex) in overlaySelectionConfig"
            :key="areaIndex"
            :name="area?.area?.code"
            class="q-mt-sm switchScroll"
            style="padding: 0"
          >
            <div
              v-for="(group, groupIndex) in area.overlays"
              :key="groupIndex"
              class="q-pb-sm"
            >
              <span style="font-weight: bold">{{ group.label }}</span>
              <q-btn
                v-if="group.multiple"
                class="q-ml-sm"
                flat
                dense
                bg-color="grey-6"
                size="sm"
                icon="mdi-close"
                @click.stop="overlayInitGroup(area?.area?.code, groupIndex)"
              />
              <q-option-group
                v-model="overlaySelections[area?.area?.code || ''][groupIndex]"
                :options="group.children"
                :type="group.multiple ? 'checkbox' : 'radio'"
                size="sm"
                inline
              />
            </div>
          </q-tab-panel>
        </q-tab-panels>
      </q-card>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use 'sass:math';
$button-height: 80rem;

.levelSwitch {
  position: fixed;
  left: 32rem;
  bottom: 290rem;
  overflow: visible;
}

.switchButton {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 20;
}

.switchCard {
  position: absolute;
  left: 0;
  bottom: -$button-height + 20rem;
  z-index: 10;
  overflow: hidden;
}

.switchWrapper {
  width: 500rem;
}

.switchScroll {
  overflow-y: auto;
  max-height: 350rem;
}

.countBadge {
  $badge-line-height: 13rem;
  $badge-padding: 3rem;
  $badge-size: $badge-line-height + 2 * $badge-padding;

  display: inline-block;
  font-size: $badge-line-height;
  line-height: $badge-line-height;
  border-radius: math.div($badge-size, 2);
  padding: $badge-padding;
  min-width: $badge-size;
  margin-left: 5rem;
}
</style>
