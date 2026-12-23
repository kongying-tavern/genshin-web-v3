<!-- 竖屏功能菜单入口 -->
<script setup lang="ts">
import { useExtraActions } from '../hooks/useExtraActions'

const { showBottomSheet } = useExtraActions()
</script>

<template>
  <div class="extra_btn row">
    <div class="btn" @click="showBottomSheet">
      <q-avatar
        square
        size="64rem"
        font-size="64rem"
        text-color="white"
        icon="mdi-dots-horizontal-circle"
      />
      <q-tooltip anchor="center right" self="center left">
        功能菜单
      </q-tooltip>
    </div>
  </div>
</template>
