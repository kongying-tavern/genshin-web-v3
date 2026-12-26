<script setup lang="ts">
import { extraActions } from 'src/shared/extraActions'
import { useAuthStore } from 'src/stores/authStore'
import { useSaveStore } from 'src/stores/saveStore'
import { computed } from 'vue'
import { useExtraActions } from '../hooks/useExtraActions'
import { useGiteeAuth } from '../hooks/useGiteeAuth'

const authStore = useAuthStore()
const saveStore = useSaveStore()
const { checkLogState } = useGiteeAuth()
const { showUa, legacySyncAction } = useExtraActions()
const visibleActions = computed(() => legacySyncAction.value
  ? [...extraActions, legacySyncAction.value]
  : extraActions)
</script>

<template>
  <div>
    <!-- 横向布局 -->
    <div class="extra_btn row">
      <div
        v-for="action in visibleActions"
        :key="action.id"
        class="btn"
        :class="action.buttonClass"
        @click="action.execute"
      >
        <q-avatar
          v-if="action.icon"
          square
          size="64rem"
          font-size="64rem"
          text-color="white"
          :icon="action.icon"
        />
        <q-tooltip>{{ action.label }}</q-tooltip>
      </div>
      <div class="btn" @click.alt.ctrl="showUa" @click.exact="checkLogState">
        <q-avatar
          square
          size="64rem"
          font-size="64rem"
          text-color="white"
          :icon="authStore.isLogged ? 'mdi-content-save' : 'mdi-account-outline'"
        >
          <q-badge v-if="saveStore.changeMark" color="red" rounded floating />
        </q-avatar>
        <q-tooltip v-if="!authStore.isLogged">
          登录
        </q-tooltip>
        <q-tooltip v-else-if="!saveStore.changeMark">
          存档
        </q-tooltip>
        <q-tooltip v-else>
          存档(有改动尚未保存)
        </q-tooltip>
      </div>
    </div>
  </div>
</template>
