import type { SaveGist } from 'src/types'
import { defineStore } from 'pinia'
import {
  addGiteeGist,
  deleteGiteeGist,
  editGiteeGist,
  getGiteeGist,
} from 'src/service/giteeRequest'
import { isArchiveSyncFrame } from 'src/shared/buildEnv'
import {
  giteeAccessTokenKey,
  saveBaseKey,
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

/** 云端存档内容格式非法时抛出，读档失败不应改动本地激活态。 */
export class SaveContentError extends Error {}

export interface SaveConflict {
  local: { data: SaveGist, ts: number | null }
  cloud: { data: SaveGist, ts: number | null }
}

/** 同步结果：pulled 表示云端内容已覆盖本地，调用方需刷新地图图层。 */
export type SyncResult = 'matched' | 'uploaded' | 'pulled' | 'conflict' | 'failed'

interface SaveContent {
  data: string
  time: string
}

/** 上次与云端达成一致的内容基线，用于三方比对，避免依赖秒级 updated_at。 */
interface SyncBase extends SaveContent {
  id: string
}

function readSyncBase(): SyncBase | null {
  const raw = getStorage(saveBaseKey)
  if (!raw) {
    return null
  }
  try {
    const parsed = JSON.parse(raw) as Partial<SyncBase>
    return typeof parsed.id === 'string'
      && typeof parsed.data === 'string'
      && typeof parsed.time === 'string'
      ? parsed as SyncBase
      : null
  }
  catch {
    return null
  }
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

/** 稳定序列化，消除对象键顺序差异。 */
function stableStringify(value: unknown): string {
  if (value == null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`).join(',')}}`
}

/** 归一化为可比对的点位与时间层内容，格式非法时返回 null。 */
function normalizeSaveFiles(files: SaveGist['files'] | undefined): SaveContent | null {
  const rawData = files?.Data_KYJG?.content
  if (rawData == null) {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(rawData)
  }
  catch {
    return null
  }
  if (!Array.isArray(parsed)) {
    return null
  }
  const data = stableStringify(Array.from(new Set(parsed.map(item => String(item)))).sort())
  const rawTime = files?.Time_KYJG?.content
  let time: unknown = {}
  if (rawTime != null) {
    try {
      time = JSON.parse(rawTime)
    }
    catch {
      time = {}
    }
  }
  return {
    data,
    time: stableStringify(time),
  }
}

/** 云端存档列表、当前激活存档、弹窗与冲突态的领域仓储。 */
export const useSaveStore = defineStore('save', () => {
  const markStore = useMarkStore()
  const authStore = useAuthStore()

  const saveId = ref<string | null>(getStorage(saveIdKey))
  const saveData = ref<SaveGist[]>([])
  const saveWindow = ref(false)
  const syncBase = ref<SyncBase | null>(readSyncBase())
  const listLoading = ref(false)
  const actionLoading = ref(false)
  const loading = computed(() => listLoading.value || actionLoading.value)
  const conflict = ref<SaveConflict | null>(null)

  // 任何登录态清理路径（含跨子域联动登出）都同步清除激活存档
  authStore.onLogout(() => clearActiveSave())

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

  function setSyncBase(id: string, content: SaveContent) {
    const base: SyncBase = { id, ...content }
    syncBase.value = base
    setStorage(saveBaseKey, JSON.stringify(base))
  }

  function resetSyncBase() {
    syncBase.value = null
    removeStorage(saveBaseKey)
  }

  /** 当前本地内容与上次同步基线的差异，即是否存在未同步改动。 */
  const changeMark = computed(() => {
    // 时间层等非响应式本地存储变化通过 localRevision 触发重算
    void markStore.localRevision
    if (saveId.value == null) {
      return markStore.markedIds.length > 0
    }
    const base = syncBase.value
    if (base == null || base.id !== saveId.value) {
      return false
    }
    const current = normalizeSaveFiles(markFiles())
    return current != null
      && (current.data !== base.data || current.time !== base.time)
  })

  const hasLocalUnsynced = computed(
    () => saveId.value == null && markStore.markedIds.length > 0,
  )

  function applyGistList(gists: SaveGist[]) {
    saveData.value = pickSaveRows(gists)
  }

  // 云端读写串行化，保证自动同步与手动操作不会并发互相覆盖
  let cloudQueue: Promise<unknown> = Promise.resolve()
  function runExclusive<T>(task: () => Promise<T>): Promise<T> {
    const result = cloudQueue.then(task, task)
    cloudQueue = result.catch(() => {})
    return result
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

  let addPromise: Promise<void> | null = null
  /** 新建存档并写入当前本地点位，创建后立即激活该存档；并发调用共享同一次创建。 */
  function addSave(): Promise<void> {
    if (addPromise) {
      return addPromise
    }
    addPromise = runExclusive(async () => {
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
        const content = normalizeSaveFiles(markFiles())
        if (content) {
          setSyncBase(created.data.id, content)
        }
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
    }).finally(() => {
      addPromise = null
    })
    return addPromise
  }

  /** 上传当前本地标记到激活存档，返回是否保存成功。 */
  function submitData(): Promise<boolean> {
    return runExclusive(submitDataUnlocked)
  }

  async function submitDataUnlocked(): Promise<boolean> {
    if (saveId.value == null) {
      return false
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
        const content = normalizeSaveFiles(markFiles())
        if (content) {
          setSyncBase(saveId.value, content)
        }
        void loadSaves(true).catch(() => {
          emitAppNotice('存档列表刷新失败，请稍后重试', 'negative')
        })
        return true
      }
      return false
    }
    catch (error) {
      emitAppNotice(`保存失败！${errorMessage(error, '请稍后重试')}`, 'negative')
      return false
    }
    finally {
      actionLoading.value = false
    }
  }

  /** 手动保存复用自动同步的内容比对，避免覆盖云端较新改动。 */
  function updateSave(): Promise<void> {
    return runExclusive(async () => {
      if (saveId.value == null) {
        throw new SaveNotFoundError('请先新建或读取一个云端存档')
      }
      const result = await syncWithCloudUnlocked()
      if (result === 'conflict') {
        return
      }
      if (result === 'failed') {
        throw new SaveNotFoundError('未查询到该存档在服务器上的信息，请刷新后重试')
      }
      if (result === 'matched') {
        emitAppNotice('当前存档已是最新')
      }
    })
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

  function renameSave(id: string, description: string): Promise<void> {
    return runExclusive(async () => {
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
    })
  }

  // 读档：写保存锚点并把云端标记内容交给 markStore 应用
  function loadSave(data: SaveGist): Promise<void> {
    return runExclusive(async () => {
      actionLoading.value = true
      try {
        const res = await getGiteeGist()
        const targetId = data.id
        const cloudData = (res.data as SaveGist[])
          .find(item => item.id == targetId)
        if (!cloudData?.files?.Data_KYJG) {
          throw new SaveNotFoundError('未查询到该存档在服务器上的信息，请刷新后重试')
        }
        const cloudContent = normalizeSaveFiles(cloudData.files)
        if (cloudContent == null) {
          throw new SaveContentError('该存档内容格式不正确，无法读取，请选择其他存档或新建存档')
        }
        setStorage(saveIdKey, targetId)
        saveId.value = targetId
        const ts = toTimestampString(cloudData.updated_at)
        if (ts) {
          setStorage(saveTimeKey, ts)
        }
        markStore.applySaveContent(
          cloudData.files.Data_KYJG.content,
          cloudData.files.Time_KYJG?.content,
        )
        setSyncBase(targetId, cloudContent)
        markStore.resetLayerCount()
        saveWindow.value = false
        emitAppNotice('读取成功')
        void markStore.refreshLayerCount()
      }
      finally {
        actionLoading.value = false
      }
    })
  }

  function deleteSave(data: SaveGist): Promise<void> {
    return runExclusive(async () => {
      actionLoading.value = true
      try {
        const res = await deleteGiteeGist(data)
        if (res.status == 204) {
          emitAppNotice('删除成功！')
          if (data.id == saveId.value) {
            clearActiveSave()
          }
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
    })
  }

  /** 清空最后一个云端存档的内容，并同步清空本地标记、时间层与计数。 */
  function clearSaveContent(data: SaveGist): Promise<boolean> {
    return runExclusive(async () => {
      actionLoading.value = true
      try {
        const res = await editGiteeGist({
          id: data.id,
          files: {
            Data_KYJG: { content: '[]' },
            Time_KYJG: { content: '{}' },
          },
        })
        if (res.status != 200) {
          emitAppNotice('清空失败！请稍后重试', 'negative')
          return false
        }
        const ts = toTimestampString(res.data?.updated_at)
        if (ts) {
          setStorage(saveTimeKey, ts)
        }
        else {
          removeStorage(saveTimeKey)
        }
        saveId.value = data.id
        setStorage(saveIdKey, data.id)
        markStore.applySaveContent('[]', '{}')
        markStore.resetLayerCount()
        setSyncBase(data.id, { data: '[]', time: '{}' })
        conflict.value = null
        emitAppNotice('已清空存档内容和本地点位')
        await loadSaves(true).catch(() => {
          emitAppNotice('存档列表刷新失败，请稍后重试', 'negative')
        })
        return true
      }
      catch (error) {
        emitAppNotice(`清空失败！${errorMessage(error, '请稍后重试')}`, 'negative')
        return false
      }
      finally {
        actionLoading.value = false
      }
    })
  }

  /** 清除激活存档，不改动本地标记，供登录后让用户自行选择新建或读档。 */
  function clearActiveSave() {
    saveId.value = null
    removeStorage(saveIdKey)
    removeStorage(saveTimeKey)
    resetSyncBase()
    conflict.value = null
  }

  /** 已登录且云端没有任何存档时，新建一份包含当前点位的存档并激活。 */
  function ensureInitialSave(): Promise<void> {
    if (isArchiveSyncFrame || !authStore.isLogged || getStorage(giteeAccessTokenKey) == null) {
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

  /** 仅云端变动时拉取云端内容覆盖本地，并刷新同步基线。 */
  function applyCloudContent(cloudData: SaveGist, content: SaveContent) {
    markStore.applySaveContent(
      cloudData.files.Data_KYJG.content,
      cloudData.files.Time_KYJG?.content,
    )
    markStore.resetLayerCount()
    void markStore.refreshLayerCount()
    const ts = toTimestampString(cloudData.updated_at)
    if (ts) {
      setStorage(saveTimeKey, ts)
    }
    else {
      removeStorage(saveTimeKey)
    }
    setSyncBase(cloudData.id, content)
    emitAppNotice('已同步云端存档')
  }

  /** 三方内容比对：一致仅刷新锚点，仅本地变动则上传，仅云端变动则拉取，两端都变动则冲突。 */
  async function syncWithCloudUnlocked(): Promise<SyncResult> {
    if (saveId.value == null || conflict.value != null) {
      return 'failed'
    }
    const activeId = saveId.value
    const res = await getGiteeGist()
    applyGistList(res.data)
    const cloudData = saveData.value.find(item => item.id == activeId)
    const cloudContent = normalizeSaveFiles(cloudData?.files)
    const localContent = normalizeSaveFiles(markFiles())
    if (!cloudData || !cloudContent || !localContent) {
      if (!cloudData && res.data.length < 50) {
        clearActiveSave()
        emitAppNotice('当前激活存档已不存在，请选择新建或读取存档', 'negative')
      }
      return 'failed'
    }
    const cloudTs = toUnixSeconds(cloudData.updated_at)
    const localTs = toUnixSeconds(getStorage(saveTimeKey))
    if (localContent.data === cloudContent.data && localContent.time === cloudContent.time) {
      if (cloudTs != null) {
        setStorage(saveTimeKey, String(cloudTs))
      }
      setSyncBase(activeId, cloudContent)
      return 'matched'
    }
    let base: SyncBase | null = null
    if (syncBase.value?.id === activeId) {
      base = syncBase.value
    }
    if (base) {
      const localMatchesBase = localContent.data === base.data && localContent.time === base.time
      const cloudMatchesBase = cloudContent.data === base.data && cloudContent.time === base.time
      if (localMatchesBase && !cloudMatchesBase) {
        applyCloudContent(cloudData, cloudContent)
        return 'pulled'
      }
      if (cloudMatchesBase && !localMatchesBase) {
        const uploaded = await submitDataUnlocked()
        return uploaded ? 'uploaded' : 'failed'
      }
    }
    // 双端都变动或基线缺失导致无法判定，交由冲突弹窗，绝不静默覆盖
    conflict.value = {
      local: { data: cloudData, ts: localTs },
      cloud: { data: cloudData, ts: cloudTs },
    }
    return 'conflict'
  }

  function syncWithCloud(): Promise<SyncResult> {
    return runExclusive(syncWithCloudUnlocked)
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
    clearSaveContent,
    clearActiveSave,
    ensureInitialSave,
    syncWithCloud,
    prepareSaveWindow,
  }
})
