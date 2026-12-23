import { defineStore } from 'pinia'
import { getStorage, removeStorage } from 'src/utils/storage'
import { ref } from 'vue'
import { giteeUserCodeKey } from '../shared/storageKeys'

/** Gitee 登录态与存档入口状态，全应用共享同一份。 */
export const useAuthStore = defineStore('auth', () => {
  const isLogged = ref(getStorage(giteeUserCodeKey) != undefined)
  const saveWindow = ref(false)
  const changeMark = ref(false)

  /** 清理登录态，确认与刷新由 UI 层负责。 */
  function clearLogin() {
    removeStorage(giteeUserCodeKey)
    isLogged.value = false
  }

  return {
    isLogged,
    saveWindow,
    changeMark,
    clearLogin,
  }
})
