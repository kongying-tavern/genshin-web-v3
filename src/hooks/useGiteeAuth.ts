import { useQuasar } from 'quasar'
import { getGiteeGist, getGiteeToken, refreshGiteeToken } from 'src/service/userRequest'
import { clientList } from 'src/shared/clientKeys'
import { devClientId, devRedirectUrl, giteeAuthorizeUrl, loginRedirectUrl } from 'src/shared/giteeAuth'
import { useMapStore } from 'src/stores/mapStore'
import { createNotify } from 'src/utils/notify'
import { getCookies, getStorage, setCookies, setStorage } from 'src/utils/storage'
import { toTimestampString } from 'src/utils/time'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { giteeAccessExpiresKey, giteeAccessTokenKey, giteeClientIdKey, giteeRefreshTokenKey, giteeUserCodeKey, saveIdKey, saveTimeKey } from '../shared/storageKeys'

/** Gitee 授权、令牌刷新与存档读写。 */
export function useGiteeAuth(emit: {
  (event: 'load', value: any): void
}) {
  const $q = useQuasar()
  const route = useRoute()
  const router = useRouter()
  const mapStore = useMapStore()

  const saveWindow = ref(false)
  const saveId = ref<string | null>(null)
  const saveData = ref<any[]>([])
  const loading = ref(false)
  const saveMarked = ref(false)

  const isLogged = computed(() => getStorage(giteeUserCodeKey) != undefined)

  onMounted(() => {
    // 回调时记录用户的 code
    if (route.query.code != undefined) {
      setStorage(giteeUserCodeKey, route.query.code)
      router.push('/')
    }
    saveId.value = localStorage.getItem(saveIdKey)
    if (
      getStorage(giteeUserCodeKey) != undefined
      && getStorage(giteeAccessTokenKey) == null
    ) {
      getGiteeToken().then((res) => {
        setStorage(giteeAccessTokenKey, res.data.access_token)
        setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
        setStorage(giteeRefreshTokenKey, res.data.refresh_token)
        saveWindow.value = true
      })
    }
  })

  // 检查登录状态：无 code 请求 code，有 code 检查 token，有 token 检查是否过期
  function checkLogState() {
    if (isLogged.value) {
      if (getStorage(giteeAccessTokenKey) != undefined) {
        if (getCookies(giteeAccessExpiresKey) == null) {
          refreshGiteeToken().then((res) => {
            setStorage(giteeAccessTokenKey, res.data.access_token)
            setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
            setStorage(giteeRefreshTokenKey, res.data.refresh_token)
            saveWindow.value = true
          })
        }
        else {
          saveWindow.value = true
        }
      }
      else {
        getGiteeToken().then((res) => {
          setStorage(giteeAccessTokenKey, res.data.access_token)
          setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
          setStorage(giteeRefreshTokenKey, res.data.refresh_token)
          saveWindow.value = true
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
        if (process.env.DEV) {
          window.location.href
            = `${giteeAuthorizeUrl}?client_id=${devClientId}&redirect_uri=${devRedirectUrl}&response_type=code`
        }
        else {
          const randomNum = Math.floor(Math.random() * 200)
          const clientId = clientList[randomNum][0]
          localStorage.setItem(giteeClientIdKey, String(randomNum))
          window.location.href = `${giteeAuthorizeUrl}?client_id=${clientId}&redirect_uri=${loginRedirectUrl}&response_type=code`
        }
      })
  }

  // 读取存档
  function loadSave(data: any) {
    if (saveMarked.value) {
      if (
        !confirm(
          '本地有未保存的改动，读取存档会覆盖本地改动，建议您在读取存档之前，保存当前存档',
        )
      ) {
        return
      }
    }
    loading.value = true
    getGiteeGist().then((res) => {
      localStorage.setItem(saveIdKey, data.data.id)
      const cloudData = res.data.find((item: any) => item.id == data.data.id)
      localStorage.setItem(
        saveTimeKey,
        toTimestampString(cloudData.updated_at),
      )
      emit('load', cloudData)
      createNotify('读取成功')
      loading.value = false
      saveWindow.value = false
    })
  }

  // 自动保存
  function autoSave() {
    setInterval(() => {
      loading.value = true
      getGiteeGist().then((res) => {
        saveData.value = []
        loading.value = false
        for (const i of res.data) {
          if (i.files.Data_KYJG != undefined) {
            saveData.value.push(i)
          }
        }
        if (saveMarked.value) {
          createNotify('自动存档中，请稍后', 'ongoing')
          // 原代码在此调用 update_save()，但该方法未定义，保持原样
        }
        else {
          createNotify('同步数据中，请稍后', 'ongoing')
          const matchedSave = saveData.value.find(
            item => item.id == saveId.value,
          )
          loadSave(matchedSave)
        }
      })
    }, 300000)
  }

  watch(() => mapStore.changeMark, (val) => {
    saveMarked.value = val
  })

  return {
    isLogged,
    saveWindow,
    loading,
    saveMarked,
    checkLogState,
    loadSave,
    autoSave,
  }
}
