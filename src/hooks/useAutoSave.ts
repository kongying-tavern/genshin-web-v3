import { giteeAccessTokenKey } from 'src/shared/storageKeys'
import { useAuthStore } from 'src/stores/authStore'
import { useSaveStore } from 'src/stores/saveStore'
import { getStorage } from 'src/utils/storage'
import { onScopeDispose } from 'vue'

const autoSaveInterval = 5 * 60 * 1000

/** 每 5 分钟比对本地与云端存档内容并同步。 */
export function useAutoSave() {
  const authStore = useAuthStore()
  const saveStore = useSaveStore()
  let running = false

  async function sync() {
    if (running
      || !authStore.isLogged
      || getStorage(giteeAccessTokenKey) == null
      || saveStore.saveId == null
      || saveStore.conflict != null) {
      return
    }
    running = true
    try {
      await saveStore.syncWithCloud()
    }
    catch {
      // 自动同步失败不打断页面，错误提示由请求层或下次同步处理
    }
    finally {
      running = false
    }
  }

  const timer = setInterval(() => {
    void sync()
  }, autoSaveInterval)
  onScopeDispose(() => clearInterval(timer))
}
