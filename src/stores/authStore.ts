import { defineStore } from 'pinia'
import { getStorage, removeStorage } from 'src/utils/storage'
import { ref } from 'vue'
import { giteeAccessTokenKey, giteeRefreshTokenKey, giteeUserCodeKey } from '../shared/storageKeys'

/** Gitee 登录态，全应用共享同一份。 */
export const useAuthStore = defineStore('auth', () => {
  const isLogged = ref(getStorage(giteeUserCodeKey) != undefined
    || getStorage(giteeAccessTokenKey) != undefined)

  /** 清理登录态，确认与刷新由 UI 层负责。 */
  function clearLogin() {
    removeStorage(giteeUserCodeKey)
    removeStorage(giteeAccessTokenKey)
    removeStorage(giteeRefreshTokenKey)
    isLogged.value = false
  }

  return {
    isLogged,
    clearLogin,
  }
})
