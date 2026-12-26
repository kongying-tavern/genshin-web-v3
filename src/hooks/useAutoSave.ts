import { giteeAccessTokenKey } from 'src/shared/storageKeys'
import { useAuthStore } from 'src/stores/authStore'
import { useMarkStore } from 'src/stores/markStore'
import { useSaveStore } from 'src/stores/saveStore'
import { getStorage } from 'src/utils/storage'
import { onScopeDispose } from 'vue'
import { useMapLayer } from './useMapLayer'

const autoSaveInterval = 5 * 60 * 1000

/** 每 5 分钟同步一次存档：本地有变动则上传，无变动则拉取云端。 */
export function useAutoSave() {
  const authStore = useAuthStore()
  const markStore = useMarkStore()
  const saveStore = useSaveStore()
  const mapLayer = useMapLayer()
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
      if (saveStore.hasLocalChange()) {
        await saveStore.updateSave()
      }
      else if (await saveStore.pullActiveSave()) {
        mapLayer.refreshLayerGroup()
        void markStore.refreshLayerCount()
      }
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
