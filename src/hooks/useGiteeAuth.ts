import { useQuasar } from 'quasar'
import { getGiteeToken, refreshGiteeToken } from 'src/service/giteeRequest'
import { cookieDomain, isDev } from 'src/shared/buildEnv'
import { clientList } from 'src/shared/clientKeys'
import { devClientId, devRedirectUrl, giteeAuthorizeUrl, loginRedirectUrl } from 'src/shared/giteeAuth'
import { useAuthStore } from 'src/stores/authStore'
import { useSaveStore } from 'src/stores/saveStore'
import { confirmDialog } from 'src/utils/dialog'
import { emitAppNotice, notifyRequestError } from 'src/utils/notify'
import { getCookies, getStorage, setCookies, setStorage, sharedCookieDomain } from 'src/utils/storage'
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { giteeAccessExpiresKey, giteeAccessTokenKey, giteeClientIdKey, giteeCookieDomainKey, giteeCurrentClientKey, giteeRefreshTokenKey, giteeReturnOriginKey, giteeReturnPathKey, giteeSharedAuthKey, giteeUserCodeKey } from '../shared/storageKeys'
import { syncSaveWithCloud } from './useAutoSave'

let instance: ReturnType<typeof createGiteeAuth> | null = null

interface GiteeTokenResponse {
  data: {
    access_token: string
    expires_in: number
    refresh_token: string
  }
}

/** Gitee 授权流程与令牌刷新，注册在常驻层，布局与按钮共享同一实例。 */
export function useGiteeAuth() {
  if (!instance) {
    instance = createGiteeAuth()
  }
  return instance
}

/** 读取并清理发起授权前保存的站内返回地址。 */
function consumeReturnPath(): string | null {
  const raw = sessionStorage.getItem(giteeReturnPathKey)
  sessionStorage.removeItem(giteeReturnPathKey)
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return null
  }
  return raw
}

function createGiteeAuth() {
  const $q = useQuasar()
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()
  const saveStore = useSaveStore()

  /** 读取中转页写入的短时共享凭证，供一分钟内新开页面与嵌入 iframe 自动登录。 */
  function consumeSharedAuth(): boolean {
    const raw = getCookies(giteeSharedAuthKey)
    if (!raw) {
      return false
    }
    const parts = raw.split(',')
    const expiresIn = Number(parts[2])
    if (parts.length !== 3 || !parts[0] || !parts[1] || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      return false
    }
    // 未登录页面通过共享凭证首次登录时，不沿用可能残留的激活存档
    if (!authStore.isLogged) {
      saveStore.clearActiveSave()
    }
    setStorage(giteeAccessTokenKey, parts[0])
    setCookies(giteeAccessExpiresKey, true, expiresIn)
    setStorage(giteeRefreshTokenKey, parts[1])
    authStore.isLogged = true
    authStore.ensureLoginSession()
    return true
  }

  function persistToken(res: GiteeTokenResponse, resetActiveSave = false) {
    setStorage(giteeAccessTokenKey, res.data.access_token)
    setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
    setStorage(giteeRefreshTokenKey, res.data.refresh_token)
    authStore.ensureLoginSession()
    if (resetActiveSave) {
      saveStore.clearActiveSave()
    }
    saveStore.saveWindow = true
    void saveStore.ensureInitialSave()
      .then(() => syncSaveWithCloud())
      .catch(() => {
        // 列表请求失败由存档弹窗统一提示，避免登录回调重复报错
      })
  }

  /** 清理失效的登录态与共享凭证，避免残留 code 或凭证让登录反复失败。 */
  function clearStaleLogin() {
    authStore.clearLogin()
  }

  function obtainToken(request: ReturnType<typeof getGiteeToken>, resetActiveSave = false) {
    void request.then(res => persistToken(res, resetActiveSave), () => {
      clearStaleLogin()
      emitAppNotice('登录凭证获取失败，请稍后重试', 'negative')
    }).catch(notifyRequestError)
  }

  onMounted(() => {
    if (route.query.login_error != undefined) {
      clearStaleLogin()
      emitAppNotice('登录授权失败，请重试', 'negative')
      router.replace(consumeReturnPath() ?? '/')
      return
    }
    const sharedAuthLoaded = consumeSharedAuth()
    // 回调时记录用户的 code
    const code = route.query.code
    if (typeof code === 'string') {
      setStorage(giteeUserCodeKey, code)
      authStore.isLogged = true
      router.replace(consumeReturnPath() ?? '/')
    }
    else if (sharedAuthLoaded) {
      router.replace(consumeReturnPath() ?? '/')
    }
    else {
      sessionStorage.removeItem(giteeReturnPathKey)
    }
    if (authStore.isLogged && getStorage(giteeAccessTokenKey) == null) {
      if (typeof code === 'string') {
        obtainToken(getGiteeToken(), true)
      }
      else {
        clearStaleLogin()
      }
    }
    authStore.checkLoginSession()
    if (authStore.isLogged && getStorage(giteeAccessTokenKey) != null) {
      void saveStore.ensureInitialSave().catch(() => {
        // 列表请求失败由存档弹窗统一提示
      })
    }
  })

  // 检查登录状态：无 code 请求 code，有 code 检查 token，有 token 检查是否过期
  function checkLogState() {
    authStore.checkLoginSession()
    if (authStore.isLogged) {
      if (getStorage(giteeAccessTokenKey) != undefined) {
        if (getCookies(giteeAccessExpiresKey) == null) {
          obtainToken(refreshGiteeToken())
        }
        else {
          saveStore.saveWindow = true
        }
      }
      else {
        obtainToken(getGiteeToken(), true)
      }
    }
    else {
      logToGitee()
    }
  }

  // 发起 Gitee 登录授权
  function logToGitee() {
    $q
      .dialog({
        title: '登录提示',
        html: true,
        message: `
            <div class="text-bold">你即将前往 Gitee 进行登录授权</div>
            <div class="text-red text-bold">空荧酒馆所属产品不会以 *任何理由* 要求用户使用米哈游通行证登录或授权，也无法以 *任何方式* 获取您的米哈游通行证的用户信息，敬请知晓</div>
          `,
        cancel: true,
        persistent: true,
      })
      .onOk(() => {
        sessionStorage.setItem(giteeReturnPathKey, route.fullPath)
        if (isDev) {
          window.location.href
            = `${giteeAuthorizeUrl}?client_id=${devClientId}&redirect_uri=${devRedirectUrl}&response_type=code`
        }
        else {
          const randomNum = Math.floor(Math.random() * clientList.length)
          const [clientId, clientSecret] = clientList[randomNum]
          const sharedDomain = sharedCookieDomain()
          setStorage(giteeClientIdKey, String(randomNum))
          if (sharedDomain) {
            setCookies(giteeReturnOriginKey, window.location.origin, 86400, sharedDomain)
            setCookies(giteeCurrentClientKey, `${clientId},${clientSecret}`, 86400, sharedDomain)
            setCookies(giteeCookieDomainKey, cookieDomain, 86400, sharedDomain)
          }
          window.location.href = `${giteeAuthorizeUrl}?client_id=${clientId}&redirect_uri=${loginRedirectUrl}&response_type=code`
        }
      })
  }

  // 登出确认与刷新属于 UI 流程，登录态清理回调会同步清除激活存档
  async function logout() {
    if (await confirmDialog('你确定要登出吗？')) {
      authStore.clearLogin()
      window.location.reload()
    }
  }

  return { checkLogState, logout }
}
