<script setup lang="ts">
import { openURL } from 'quasar'
import { communityUrl, downloadClientUrl, feedbackUrl } from 'src/shared/siteUrls'
import { useAuthStore } from 'src/stores/authStore'
import { useExtraActions } from '../hooks/useExtraActions'
import { useGiteeAuth } from '../hooks/useGiteeAuth'

const authStore = useAuthStore()
const { checkLogState } = useGiteeAuth()
const { showUa } = useExtraActions()
</script>

<template>
  <div>
    <!-- 横向布局 -->
    <div class="extra_btn row">
      <div
        class="btn feedback"
        @click="openURL(communityUrl)"
      >
        <q-tooltip> 加入讨论组 </q-tooltip>
      </div>
      <div
        class="btn discuss"
        @click="openURL(feedbackUrl)"
      >
        <q-tooltip> 反馈/建议 </q-tooltip>
      </div>
      <div
        class="btn desktop-only"
        @click="openURL(downloadClientUrl)"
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
          :icon="authStore.isLogged ? 'mdi-content-save' : 'mdi-account-outline'"
        >
          <q-badge v-if="authStore.changeMark" color="red" rounded floating />
        </q-avatar>
        <q-tooltip v-if="!authStore.isLogged">
          登录
        </q-tooltip>
        <q-tooltip v-else-if="!authStore.changeMark">
          存档
        </q-tooltip>
        <q-tooltip v-else>
          存档(有改动尚未保存)
        </q-tooltip>
      </div>
    </div>
  </div>
</template>
