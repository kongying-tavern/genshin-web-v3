import { defineStore } from 'pinia'
import { getStorage } from 'src/utils/storage'
import { ref } from 'vue'
import { giteeUserCodeKey } from '../shared/storageKeys'

/** Gitee 登录态与存档入口状态，全应用共享同一份。 */
export const useAuthStore = defineStore('auth', () => {
  const isLogged = ref(getStorage(giteeUserCodeKey) != undefined)
  const saveWindow = ref(false)
  const changeMark = ref(false)

  function logout() {
    if (confirm('你确定要登出吗？')) {
      localStorage.removeItem(giteeUserCodeKey)
      isLogged.value = false
      window.location.reload()
    }
  }

  return {
    isLogged,
    saveWindow,
    changeMark,
    logout,
  }
})
