import { defineStore } from 'pinia'
import { getStorage, removeCookies, removeStorage, sharedCookieDomain } from 'src/utils/storage'
import { ref } from 'vue'
import { giteeAccessExpiresKey, giteeAccessTokenKey, giteeRefreshTokenKey, giteeSharedAuthKey, giteeUserCodeKey } from '../shared/storageKeys'

/** Gitee 登录态，全应用共享同一份。 */
export const useAuthStore = defineStore('auth', () => {
  const isLogged = ref(getStorage(giteeUserCodeKey) != undefined
    || getStorage(giteeAccessTokenKey) != undefined)

  /** 清理登录态及共享凭证 Cookie，确认与刷新由 UI 层负责。 */
  function clearLogin() {
    removeStorage(giteeUserCodeKey)
    removeStorage(giteeAccessTokenKey)
    removeStorage(giteeRefreshTokenKey)
    removeCookies(giteeAccessExpiresKey)
    removeCookies(giteeSharedAuthKey, sharedCookieDomain())
    isLogged.value = false
  }

  return {
    isLogged,
    clearLogin,
  }
})
