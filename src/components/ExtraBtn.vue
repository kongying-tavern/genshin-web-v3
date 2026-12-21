<script setup lang="ts">
import { openURL } from 'quasar'
import { useExtraActions } from '../hooks/useExtraActions'
import { useGiteeAuth } from '../hooks/useGiteeAuth'
import SaveDialog from './SaveDialogs.vue'

const emit = defineEmits<{
  load: [value: any]
}>()

const {
  isLogged,
  saveWindow,
  saveMarked,
  checkLogState,
  logOut,
} = useGiteeAuth()
const { showUa, showBottomSheet } = useExtraActions({
  isLogged,
  saveMarked,
  checkLogState,
})

function handleLoad(data: any) {
  saveWindow.value = false
  emit('load', data)
}
</script>

<template>
  <div>
    <!-- 横向布局 -->
    <div class="extra_btn row orientation-landscape">
      <div
        class="btn feedback"
        @click="openURL('https://yuanshen.site/docs/community.html')"
      >
        <q-tooltip> 加入讨论组 </q-tooltip>
      </div>
      <div
        class="btn discuss"
        @click="openURL('https://yuanshen.site/docs/feedback/#ALL')"
      >
        <q-tooltip> 反馈/建议 </q-tooltip>
      </div>
      <div
        class="btn desktop-only"
        @click="openURL('https://yuanshen.site/docs/download-client.html')"
      >
        <q-avatar
          square
          size="64rem"
          font-size="64rem"
          text-color="white"
          icon="laptop"
        />
        <q-tooltip> 下载客户端 </q-tooltip>
      </div>
      <div class="btn" @click.alt.ctrl="showUa" @click.exact="checkLogState">
        <q-avatar
          square
          size="64rem"
          font-size="64rem"
          text-color="white"
          :icon="isLogged ? 'mdi-content-save' : 'mdi-account-outline'"
        >
          <q-badge v-if="saveMarked" color="red" rounded floating />
        </q-avatar>
        <q-tooltip v-if="!isLogged">
          登录
        </q-tooltip>
        <q-tooltip v-else-if="!saveMarked">
          存档
        </q-tooltip>
        <q-tooltip v-else>
          存档(有改动尚未保存)
        </q-tooltip>
      </div>
    </div>
    <!-- 纵向布局 -->
    <div class="extra_btn row orientation-portrait">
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

    <q-dialog v-model="saveWindow">
      <div style="max-width: 100vw; max-height: 80vh">
        <SaveDialog @load="handleLoad" @logout="logOut" />
      </div>
    </q-dialog>
  </div>
  <!-- 功能按钮 -->
</template>

<style scoped></style>
