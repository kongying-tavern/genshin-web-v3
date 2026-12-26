import { defineStore } from 'pinia'
import { getCookies, getStorage, removeCookies, removeStorage, setCookies, setStorage, sharedCookieDomain } from 'src/utils/storage'
import { ref } from 'vue'
import { giteeAccessExpiresKey, giteeAccessTokenKey, giteeLoginSessionKey, giteeRefreshTokenKey, giteeSharedAuthKey, giteeUserCodeKey } from '../shared/storageKeys'

/** 登录态清理回调，供存档域同步清理激活存档。 */
const logoutHandlers = new Set<() => void>()

/** Gitee 登录态，全应用共享同一份。 */
export const useAuthStore = defineStore('auth', () => {
  const isLogged = ref(getStorage(giteeUserCodeKey) != undefined
    || getStorage(giteeAccessTokenKey) != undefined)

  function onLogout(handler: () => void) {
    logoutHandlers.add(handler)
  }

  /** 登录成功后写入共享会话标记，共享域下所有子域据此联动登出。 */
  function ensureLoginSession() {
    const domain = sharedCookieDomain()
    if (!domain) {
      return
    }
    const existing = getCookies(giteeLoginSessionKey)
    const value = existing || `${Date.now()}-${Math.random().toString(36).slice(2)}`
    setCookies(giteeLoginSessionKey, value, 86400, domain)
    setStorage(giteeLoginSessionKey, value)
  }

  /** 校验共享会话标记；标记消失或变更即清本地登录态，返回是否仍保持登录。 */
  function checkLoginSession(): boolean {
    if (!isLogged.value) {
      return false
    }
    const cookie = getCookies(giteeLoginSessionKey)
    const stored = getStorage(giteeLoginSessionKey)
    if (cookie == null) {
      // 兼容升级前已登录的站点：本地与共享标记均无记录时补发
      if (stored == null) {
        ensureLoginSession()
        return true
      }
      clearLogin()
      return false
    }
    if (stored != null && stored !== cookie) {
      clearLogin()
      return false
    }
    if (stored == null) {
      setStorage(giteeLoginSessionKey, cookie)
    }
    return true
  }

  /** 清理登录态及共享凭证 Cookie，确认与刷新由 UI 层负责。 */
  function clearLogin() {
    removeStorage(giteeUserCodeKey)
    removeStorage(giteeAccessTokenKey)
    removeStorage(giteeRefreshTokenKey)
    removeStorage(giteeLoginSessionKey)
    removeCookies(giteeAccessExpiresKey)
    removeCookies(giteeSharedAuthKey, sharedCookieDomain())
    removeCookies(giteeLoginSessionKey, sharedCookieDomain())
    isLogged.value = false
    for (const handler of logoutHandlers) {
      handler()
    }
  }

  return {
    isLogged,
    onLogout,
    ensureLoginSession,
    checkLoginSession,
    clearLogin,
  }
})
