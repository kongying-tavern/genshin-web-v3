import { useQuasar } from 'quasar'
import { getGiteeToken, refreshGiteeToken } from 'src/service/giteeRequest'
import { isDev } from 'src/shared/buildEnv'
import { clientList } from 'src/shared/clientKeys'
import { devClientId, devRedirectUrl, giteeAuthorizeUrl, loginRedirectUrl } from 'src/shared/giteeAuth'
import { useAuthStore } from 'src/stores/authStore'
import { getCookies, getStorage, setCookies, setStorage } from 'src/utils/storage'
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { giteeAccessExpiresKey, giteeAccessTokenKey, giteeClientIdKey, giteeRefreshTokenKey, giteeUserCodeKey } from '../shared/storageKeys'

let instance: ReturnType<typeof createGiteeAuth> | null = null

/** Gitee 授权流程与令牌刷新，注册在常驻层，布局与按钮共享同一实例。 */
export function useGiteeAuth() {
  if (!instance) {
    instance = createGiteeAuth()
  }
  return instance
}

function createGiteeAuth() {
  const $q = useQuasar()
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  onMounted(() => {
    // 回调时记录用户的 code
    const code = route.query.code
    if (typeof code === 'string') {
      setStorage(giteeUserCodeKey, code)
      authStore.isLogged = true
      router.push('/')
    }
    if (
      authStore.isLogged
      && getStorage(giteeAccessTokenKey) == null
    ) {
      getGiteeToken().then((res) => {
        setStorage(giteeAccessTokenKey, res.data.access_token)
        setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
        setStorage(giteeRefreshTokenKey, res.data.refresh_token)
        authStore.saveWindow = true
      })
    }
  })

  // 检查登录状态：无 code 请求 code，有 code 检查 token，有 token 检查是否过期
  function checkLogState() {
    if (authStore.isLogged) {
      if (getStorage(giteeAccessTokenKey) != undefined) {
        if (getCookies(giteeAccessExpiresKey) == null) {
          refreshGiteeToken().then((res) => {
            setStorage(giteeAccessTokenKey, res.data.access_token)
            setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
            setStorage(giteeRefreshTokenKey, res.data.refresh_token)
            authStore.saveWindow = true
          })
        }
        else {
          authStore.saveWindow = true
        }
      }
      else {
        getGiteeToken().then((res) => {
          setStorage(giteeAccessTokenKey, res.data.access_token)
          setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
          setStorage(giteeRefreshTokenKey, res.data.refresh_token)
          authStore.saveWindow = true
        })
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
        title: '跳转提示',
        html: true,
        message: `
            <div class="text-bold">你即将跳转至 Gitee 进行登录授权</div>
            <div class="text-red text-bold">空荧酒馆所属产品不会以 *任何理由* 要求用户使用米哈游通行证登录或授权，也无法以 *任何方式* 获取您的米哈游通行证的用户信息，敬请知晓</div>
          `,
        cancel: true,
        persistent: true,
      })
      .onOk(() => {
        if (isDev) {
          window.location.href
            = `${giteeAuthorizeUrl}?client_id=${devClientId}&redirect_uri=${devRedirectUrl}&response_type=code`
        }
        else {
          const randomNum = Math.floor(Math.random() * clientList.length)
          const clientId = clientList[randomNum][0]
          localStorage.setItem(giteeClientIdKey, String(randomNum))
          window.location.href = `${giteeAuthorizeUrl}?client_id=${clientId}&redirect_uri=${loginRedirectUrl}&response_type=code`
        }
      })
  }

  return { checkLogState }
}
