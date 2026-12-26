import { isArchiveSyncFrame } from 'src/shared/buildEnv'
import { giteeAccessTokenKey } from 'src/shared/storageKeys'
import { useAuthStore } from 'src/stores/authStore'
import { useSaveStore } from 'src/stores/saveStore'
import { getStorage } from 'src/utils/storage'
import { onMounted, onScopeDispose } from 'vue'
import { useMapLayer } from './useMapLayer'

const autoSaveInterval = 5 * 60 * 1000
let running = false

/** 执行一次自动同步，供进入页面与定时器共用。 */
export async function syncSaveWithCloud() {
  const authStore = useAuthStore()
  const saveStore = useSaveStore()
  if (isArchiveSyncFrame
    || running
    || !authStore.isLogged
    || getStorage(giteeAccessTokenKey) == null
    || saveStore.saveId == null
    || saveStore.conflict != null) {
    return
  }
  running = true
  try {
    const result = await saveStore.syncWithCloud()
    if (result === 'pulled') {
      useMapLayer().refreshLayerGroup()
    }
  }
  catch {
    // 自动同步失败不打断页面，错误提示由请求层或下次同步处理
  }
  finally {
    running = false
  }
}

/** 进入页面同步一次，其后每 5 分钟同步一次。 */
export function useAutoSave() {
  const timer = setInterval(() => {
    void syncSaveWithCloud()
  }, autoSaveInterval)
  onMounted(() => {
    // 推迟到同批次 onMounted 全部执行完，再等待登录态校正与初始存档就绪
    void Promise.resolve()
      .then(() => {
        useAuthStore().checkLoginSession()
        return useSaveStore().ensureInitialSave()
      })
      .then(() => syncSaveWithCloud())
      .catch(() => {
        // 列表请求失败由存档弹窗统一提示
      })
  })
  onScopeDispose(() => clearInterval(timer))
}
