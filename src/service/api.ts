import axios from 'axios'
import { apiBase, isToyBuild } from 'src/shared/buildEnv'
import { userTokenKey } from 'src/shared/storageKeys'
import { createNotify } from '../utils/notify'
import { getCookies } from '../utils/storage'
import { getUserToken } from './visitorRequest'

const api = axios.create({
  baseURL: `${apiBase}/api`,
})

/** 凭证过期错误，由 UI 层订阅后统一提示与刷新。 */
export class TokenExpiredError extends Error {
  constructor() {
    super('用户凭证已过期')
  }
}

type TokenExpiredListener = () => void
const tokenExpiredListeners = new Set<TokenExpiredListener>()

/** 订阅凭证过期事件，返回取消订阅函数。 */
export function onTokenExpired(listener: TokenExpiredListener): () => void {
  tokenExpiredListeners.add(listener)
  return () => {
    tokenExpiredListeners.delete(listener)
  }
}

api.interceptors.request.use((config) => {
  const token = isToyBuild
    ? getUserToken()
    : getCookies(userTokenKey)
  if (token == null && !isToyBuild) {
    tokenExpiredListeners.forEach(listener => listener())
    return Promise.reject(new TokenExpiredError())
  }
  config.headers.Authorization = `Bearer ${token || ''}`
  return config
})

api.interceptors.response.use(
  (res) => {
    if (res.data?.errorStatus != null && res.data.errorStatus != 200) {
      createNotify(`${res.data.code} ${res.data.message}`, 'negative')
      return Promise.reject(new Error(`${res.data.message}`))
    }
    return res
  },
  (error) => {
    if (error instanceof TokenExpiredError) {
      return Promise.reject(error)
    }
    if (error.response) {
      createNotify(
        `${error.response.status} ${error.response.statusText}`,
        'negative',
      )
    }
    else if (error.request) {
      createNotify('链接失败，请稍后重试', 'negative')
    }
    else {
      createNotify(error.message, 'negative')
    }
    return Promise.reject(error)
  },
)

export { api }
