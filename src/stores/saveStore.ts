import type { SaveGist } from 'src/types'
import { defineStore } from 'pinia'
import {
  addGiteeGist,
  deleteGiteeGist,
  editGiteeGist,
  getGiteeGist,
} from 'src/service/giteeRequest'
import {
  giteeAccessTokenKey,
  saveIdKey,
  saveTimeKey,
} from 'src/shared/storageKeys'
import { useAuthStore } from 'src/stores/authStore'
import { useMarkStore } from 'src/stores/markStore'
import { useSyncStore } from 'src/stores/syncStore'
import { emitAppNotice } from 'src/utils/notify'
import { getMarkedTimeLayers, getStorage, removeStorage, setStorage } from 'src/utils/storage'
import { toTimestampString, toUnixSeconds } from 'src/utils/time'
import { computed, ref } from 'vue'

let ensurePromise: Promise<void> | null = null

/** 存档列表缺失或冲突数据不完整时抛出，由 UI 层提示。 */
export class SaveNotFoundError extends Error {}

export interface SaveConflict {
  local: { data: SaveGist, ts: number | null }
  cloud: { data: SaveGist, ts: number | null }
}

// 从 Gist 列表中筛选出存档条目并归一化时间字段，单一派生入口
function pickSaveRows(gists: SaveGist[]): SaveGist[] {
  return gists
    .filter(gist => gist.files.Data_KYJG != undefined)
    .map((gist) => {
      gist.created_at_ts = toUnixSeconds(gist.created_at) ?? undefined
      gist.updated_at_ts = toUnixSeconds(gist.updated_at) ?? undefined
      return gist
    })
}

function errorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: string } } })
    ?.response
    ?.data
    ?.message
  return message || fallback
}

/** 云端存档列表、当前激活存档、弹窗与冲突态的领域仓储。 */
export const useSaveStore = defineStore('save', () => {
  const markStore = useMarkStore()
  const authStore = useAuthStore()

  const saveId = ref<string | null>(getStorage(saveIdKey))
  const saveData = ref<SaveGist[]>([])
  const saveWindow = ref(false)
  const changeMark = ref(false)
  const listLoading = ref(false)
  const actionLoading = ref(false)
  const loading = computed(() => listLoading.value || actionLoading.value)
  const conflict = ref<SaveConflict | null>(null)

  /** 当前本地标记生成的存档文件内容。 */
  function markFiles() {
    return {
      Data_KYJG: {
        content: JSON.stringify(markStore.getMarkedIdStrings()),
      },
      Time_KYJG: {
        content: JSON.stringify(getMarkedTimeLayers()),
      },
    }
  }

  // 上次提交或拉取时的本地标记快照，作为自动同步判定变动的基准
  let lastSyncedContent = JSON.stringify(markFiles())

  function markSyncedSnapshot() {
    lastSyncedContent = JSON.stringify(markFiles())
  }

  /** 本地标记相对上次提交或拉取是否发生变动。 */
  function hasLocalChange() {
    return JSON.stringify(markFiles()) !== lastSyncedContent
  }

  const hasLocalUnsynced = computed(
    () => saveId.value == null && markStore.markedIds.length > 0,
  )

  function applyGistList(gists: SaveGist[]) {
    saveData.value = pickSaveRows(gists)
  }

  let loadPromise: Promise<void> | null = null
  let loadSeq = 0
  let listTasks = 0
  function loadSaves(force = false) {
    if (!force && loadPromise) {
      return loadPromise
    }
    const seq = ++loadSeq
    listTasks += 1
    listLoading.value = true
    saveData.value = []
    const request = getGiteeGist().then((res) => {
      if (seq !== loadSeq) {
        return
      }
      applyGistList(res.data)
    })
    const wrapped = request
      .catch((error) => {
        if (loadPromise === wrapped) {
          loadPromise = null
        }
        throw error
      })
      .finally(() => {
        listTasks = Math.max(0, listTasks - 1)
        listLoading.value = listTasks > 0
      })
    loadPromise = wrapped
    return wrapped
  }

  /** 新建存档并写入当前本地点位，创建后立即激活该存档。 */
  async function addSave() {
    actionLoading.value = true
    try {
      const created = await addGiteeGist({
        files: markFiles(),
        description: '新的存档',
      })
      if (created.status != 201) {
        emitAppNotice('新建存档失败！请稍后重试', 'negative')
        return
      }
      saveId.value = created.data.id
      setStorage(saveIdKey, created.data.id)
      const ts = toTimestampString(created.data?.updated_at)
      if (ts) {
        setStorage(saveTimeKey, ts)
      }
      changeMark.value = false
      markSyncedSnapshot()
      emitAppNotice('新存档创建成功！')
      await loadSaves(true).catch(() => {
        emitAppNotice('存档列表刷新失败，请稍后重试', 'negative')
      })
    }
    catch (error) {
      emitAppNotice(`新建存档失败！${errorMessage(error, '请稍后重试')}`, 'negative')
    }
    finally {
      actionLoading.value = false
    }
  }

  async function submitData() {
    if (saveId.value == null) {
      return
    }
    actionLoading.value = true
    try {
      const res = await editGiteeGist({
        id: saveId.value,
        files: markFiles(),
      })
      if (res.status == 200) {
        emitAppNotice('保存成功！')
        // 以服务端返回的最新 updated_at 刷新本地时间锚点（秒级）
        const ts = toTimestampString(res.data?.updated_at)
        if (ts) {
          setStorage(saveTimeKey, ts)
        }
        void loadSaves(true).catch(() => {
          emitAppNotice('存档列表刷新失败，请稍后重试', 'negative')
        })
        changeMark.value = false
        markSyncedSnapshot()
      }
    }
    catch (error) {
      emitAppNotice(`保存失败！${errorMessage(error, '请稍后重试')}`, 'negative')
    }
    finally {
      actionLoading.value = false
    }
  }

  /** 检测云端与本地存档时间是否冲突；无冲突时直接提交。 */
  async function updateSave() {
    if (saveId.value == null) {
      throw new SaveNotFoundError('请先新建或读取一个云端存档')
    }
    const res = await getGiteeGist()
    const localData = saveData.value.find(item => item.id == saveId.value)
    const cloudData = (res.data as SaveGist[])
      .find(item => item.id == saveId.value)
    if (!cloudData) {
      throw new SaveNotFoundError('未查询到该存档在服务器上的信息，请刷新后重试')
    }
    if (!localData) {
      throw new SaveNotFoundError('未查询到本地存档信息，请刷新后重试')
    }
    const cloudTs = toUnixSeconds(cloudData.updated_at)
    const localTs = toUnixSeconds(localData.updated_at)
    if (cloudTs !== localTs) {
      conflict.value = {
        local: {
          data: localData,
          ts: toUnixSeconds(getStorage(saveTimeKey)),
        },
        cloud: { data: cloudData, ts: cloudTs },
      }
      return
    }
    await submitData()
  }

  /** 冲突解决选择本地存档，刷新锚点与激活态后提交。 */
  function useLocalConflict() {
    const localData = conflict.value?.local.data
    if (localData) {
      setStorage(saveIdKey, localData.id)
      saveId.value = localData.id
    }
    const ts = conflict.value?.local.ts
    if (ts != null) {
      setStorage(saveTimeKey, String(ts))
    }
  }

  function clearConflict() {
    conflict.value = null
  }

  async function renameSave(id: string, description: string) {
    actionLoading.value = true
    try {
      const res = await editGiteeGist({ id, description })
      if (res.status == 200) {
        emitAppNotice('修改成功！')
      }
      await loadSaves(true).catch(() => {
        emitAppNotice('存档列表刷新失败，请稍后重试', 'negative')
      })
    }
    catch (error) {
      emitAppNotice(`修改失败！${errorMessage(error, '请稍后重试')}`, 'negative')
    }
    finally {
      actionLoading.value = false
    }
  }

  // 读档：写保存锚点并把云端标记内容交给 markStore 应用
  async function loadSave(data: SaveGist) {
    actionLoading.value = true
    try {
      const res = await getGiteeGist()
      const targetId = data.id
      const cloudData = (res.data as SaveGist[])
        .find(item => item.id == targetId)
      if (!cloudData?.files?.Data_KYJG) {
        throw new SaveNotFoundError('未查询到该存档在服务器上的信息，请刷新后重试')
      }
      setStorage(saveIdKey, targetId)
      saveId.value = targetId
      const ts = toTimestampString(cloudData.updated_at)
      if (ts) {
        setStorage(saveTimeKey, ts)
      }
      markStore.applySaveContent(cloudData.files.Data_KYJG.content)
      markStore.resetLayerCount()
      changeMark.value = false
      markSyncedSnapshot()
      saveWindow.value = false
      emitAppNotice('读取成功')
      void markStore.refreshLayerCount()
    }
    finally {
      actionLoading.value = false
    }
  }

  async function deleteSave(data: SaveGist) {
    actionLoading.value = true
    try {
      const res = await deleteGiteeGist(data)
      if (res.status == 204) {
        emitAppNotice('删除成功！')
        await loadSaves(true).catch(() => {
          emitAppNotice('存档列表刷新失败，请稍后重试', 'negative')
        })
      }
    }
    catch (error) {
      emitAppNotice(`删除失败！${errorMessage(error, '请稍后重试')}`, 'negative')
    }
    finally {
      actionLoading.value = false
    }
  }

  /** 清除激活存档，不改动本地标记，供登录后让用户自行选择新建或读档。 */
  function clearActiveSave() {
    saveId.value = null
    removeStorage(saveIdKey)
    removeStorage(saveTimeKey)
    markSyncedSnapshot()
  }

  /** 已登录且云端没有任何存档时，新建一份包含当前点位的存档并激活。 */
  function ensureInitialSave(): Promise<void> {
    if (!authStore.isLogged || getStorage(giteeAccessTokenKey) == null) {
      return Promise.resolve()
    }
    if (!ensurePromise) {
      ensurePromise = (async () => {
        const res = await getGiteeGist()
        applyGistList(res.data)
        if (saveData.value.length === 0) {
          await addSave()
        }
      })().finally(() => {
        ensurePromise = null
      })
    }
    return ensurePromise
  }

  /** 拉取当前激活存档并应用到本地，供自动同步在无本地变动时调用。 */
  async function pullActiveSave(): Promise<boolean> {
    if (saveId.value == null) {
      return false
    }
    const res = await getGiteeGist()
    applyGistList(res.data)
    const cloudData = saveData.value.find(item => item.id == saveId.value)
    if (!cloudData?.files?.Data_KYJG) {
      return false
    }
    const ts = toTimestampString(cloudData.updated_at)
    if (ts) {
      setStorage(saveTimeKey, ts)
    }
    markStore.applySaveContent(cloudData.files.Data_KYJG.content)
    markStore.resetLayerCount()
    changeMark.value = false
    markSyncedSnapshot()
    return true
  }

  /** 存档弹窗挂载时确保初始存档就绪，并提示接收端未激活存档的本地标记。 */
  async function prepareSaveWindow() {
    try {
      await ensureInitialSave()
    }
    catch {
      // 由下方 loadSaves 统一提示，不重复报错
    }
    await loadSaves().catch(() => {
      emitAppNotice('存档列表加载失败，请稍后重试', 'negative')
    })
    if (useSyncStore().isReceiver && hasLocalUnsynced.value) {
      emitAppNotice('检测到本地有未上传的点位标记，但当前没有激活的存档，请先新建或读取存档', 'negative')
    }
  }

  return {
    saveId,
    saveData,
    saveWindow,
    changeMark,
    loading,
    conflict,
    hasLocalUnsynced,
    loadSaves,
    addSave,
    submitData,
    updateSave,
    useLocalConflict,
    clearConflict,
    renameSave,
    loadSave,
    deleteSave,
    clearActiveSave,
    ensureInitialSave,
    pullActiveSave,
    hasLocalChange,
    prepareSaveWindow,
  }
})
