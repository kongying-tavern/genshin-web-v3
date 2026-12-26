<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useSaveStore } from 'src/stores/saveStore'
import { formatTimestamp } from 'src/utils/time'
import { syncSaveWithCloud } from '../hooks/useAutoSave'
import { useSaveData } from '../hooks/useSaveData'

const saveStore = useSaveStore()
const { conflict } = storeToRefs(saveStore)
const dateFormat = formatTimestamp
const { saveCompareWindow, localSave, cloudSave, saveCompare } = useSaveData()

function onDialogUpdate(value: boolean) {
  if (value) {
    return
  }
  saveStore.clearConflict()
  void syncSaveWithCloud()
}
</script>

<template>
  <q-dialog :model-value="saveCompareWindow" @update:model-value="onDialogUpdate">
    <q-card style="min-width: 500px">
      <q-card-section>
        <div class="text-bold" style="font-size: 24px">
          解决存档冲突
        </div>
        <div style="font-size: 16px; margin-top: 5px">
          您的本地存档和云文档之间有所冲突，请选择您要使用的存档
        </div>
      </q-card-section>
      <q-card-section style="padding-top: 0">
        <div
          class="local_saves row items-center cursor-pointer"
          @click="saveCompare(1)"
        >
          <div>
            <q-icon name="mdi-laptop" color="purple" size="48px" />
          </div>
          <div style="margin-left: 20px; font-size: 16px">
            <div class="text-bold">
              本地存档
            </div>
            <div>最后修改时间：{{ dateFormat(localSave.ts) }}</div>
          </div>
        </div>
      </q-card-section>
      <q-separator color="black" inset />
      <q-card-section>
        <div
          class="cloud_saves row items-center cursor-pointer"
          @click="saveCompare(2)"
        >
          <div>
            <q-icon name="mdi-cloud-outline" color="primary" size="48px" />
          </div>
          <div style="margin-left: 20px; font-size: 16px">
            <div class="text-bold">
              云端存档
            </div>
            <div>最后修改时间：{{ dateFormat(cloudSave.ts) }}</div>
          </div>
        </div>
      </q-card-section>
      <q-card-actions vertical align="right" style="padding-top: 0">
        <q-btn v-close-popup color="primary" flat>
          关闭
        </q-btn>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
