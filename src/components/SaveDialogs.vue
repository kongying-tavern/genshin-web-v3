<script setup lang="ts">
import type { QTableProps } from 'quasar'
import { storeToRefs } from 'pinia'
import { useSaveStore } from 'src/stores/saveStore'
import { formatTimestamp } from 'src/utils/time'
import { useGiteeAuth } from '../hooks/useGiteeAuth'
import { useSaveData } from '../hooks/useSaveData'

const saveStore = useSaveStore()
const { saveId, saveData, loading } = storeToRefs(saveStore)
const { logout } = useGiteeAuth()
const dateFormat = formatTimestamp

// q-table 列配置属于视图关注点，留在组件内
const saveColumns: QTableProps['columns'] = [
  {
    name: 'state',
    align: 'center',
    label: '状态',
    field: 'state',
  },
  {
    name: 'description',
    align: 'center',
    label: '存档名称',
    field: 'description',
  },
  {
    name: 'created_at',
    align: 'center',
    label: '创建时间',
    field: 'created_at_ts',
    format: (val: unknown) => formatTimestamp(val),
  },
  {
    name: 'updated_at',
    align: 'center',
    label: '最后修改时间',
    field: 'updated_at_ts',
    format: (val: unknown) => formatTimestamp(val),
  },
  {
    name: 'handle',
    align: 'center',
    label: '操作',
    field: 'handle',
  },
]

const {
  saveCompareWindow,
  localSave,
  cloudSave,
  updateSave,
  saveCompare,
  editSaveName,
  loadSave,
  deleteSave,
} = useSaveData()
const { addSave } = saveStore
</script>

<template>
  <div class="saves">
    <div class="pc_saves desktop-only">
      <q-table
        title="存档列表"
        :rows="saveData"
        :columns="saveColumns"
        row-key="id"
        :rows-per-page-options="[0]"
        style="min-width: 70vh"
      >
        <!-- 表格头插槽 -->
        <template #top-right>
          <div class="row">
            <q-btn
              color="primary"
              label="新建存档"
              style="margin-right: 15rem"
              @click="addSave"
            />
            <q-btn
              color="primary"
              label="保存"
              style="margin-right: 15rem"
              @click="updateSave"
            />
            <q-btn color="red" label="注销" @click="logout" />
          </div>
        </template>
        <template #body-cell-state="props">
          <q-td class="text-center handles">
            <div v-if="saveId == props.row.id" class="text-red text-bold">
              激活中
            </div>
            <div v-else class="text-grey">
              未激活
            </div>
          </q-td>
        </template>
        <template #body-cell-handle="props">
          <q-td class="text-center handles">
            <a
              href="javascript:;"
              style="margin-right: 10px"
              @click="editSaveName(props.row)"
            >重命名</a>
            <a
              href="javascript:;"
              style="margin-right: 10px"
              @click="loadSave(props.row)"
            >读档</a>
            <a
              v-if="saveId != props.row.id"
              href="javascript:;"
              @click="deleteSave(props.row)"
            >删除存档</a>
          </q-td>
        </template>
      </q-table>
    </div>
    <div class="mobile-only">
      <q-card class="q-pa-sm mobile_saves scroll">
        <div class="title row items-center justify-between">
          <div class="text text-bold">
            存档列表
          </div>
          <div class="btns row items-center">
            <q-icon
              name="mdi-plus-circle"
              color="primary"
              size="28px"
              @click="addSave"
            />
            <q-icon
              name="mdi-arrow-up-bold-circle"
              style="margin-left: 5px"
              color="secondary"
              size="28px"
              @click="updateSave"
            />
            <q-icon
              name="mdi-minus-circle"
              style="margin-left: 5px"
              color="red"
              size="28px"
              @click="logout"
            />
            <q-icon
              v-close-popup
              name="mdi-close"
              style="margin-left: 5px"
              size="28px"
            />
          </div>
        </div>
        <div
          v-for="(i, index) in saveData"
          :key="index"
          class="mobile_save_container q-pa-sm"
          :class="{ on: saveId == i.id }"
        >
          <div
            class="row items-center justify-between"
            style="margin-bottom: 10px"
          >
            <div class="title text-bold" :class="{ on: saveId == i.id }">
              {{
                saveId == i.id ? `${i.description}(当前激活)` : i.description
              }}
            </div>
            <div class="btns row justify-end">
              <q-icon
                name="mdi-arrow-down-circle"
                color="primary"
                size="26px"
                @click="loadSave(i)"
              />
              <q-icon
                name="mdi-pencil-circle"
                color="secondary"
                size="26px"
                style="margin-left: 3px"
                @click="editSaveName(i)"
              />
              <q-icon
                v-if="saveId != i.id"
                name="mdi-delete"
                color="red"
                size="26px"
                style="margin-left: 3px"
                @click="deleteSave(i)"
              />
            </div>
          </div>
          <div class="date">
            创建时间：{{ dateFormat(i.created_at) }}
          </div>
          <div class="date">
            最后更新时间:{{ dateFormat(i.updated_at) }}
          </div>
        </div>
      </q-card>
    </div>
    <q-dialog v-model="saveCompareWindow">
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
    <q-inner-loading :showing="loading" style="z-index: 2000">
      <q-spinner-gears size="50rem" color="primary" />
    </q-inner-loading>
  </div>
</template>

<style lang="scss" scoped>
.mobile_saves {
  width: 85vw;
  height: 80vh;
  max-height: 80vh;
  .title {
    .text {
      font-size: 24px;
    }
  }
  .mobile_save_container {
    margin-top: 10px;
    width: 100%;
    height: 90px;
    border: 1px solid grey;
    border-radius: 1% 1%;
    .title {
      font-size: 14px;
    }
    .title.on {
      color: #1976d2;
    }
  }
  .mobile_save_container.on {
    border: 2px solid #1976d2;
  }
}
</style>
