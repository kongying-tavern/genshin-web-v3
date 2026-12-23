import axios from 'axios'
import { apiBase, isToyBuild } from 'src/shared/buildEnv'
import { userTokenKey } from 'src/shared/storageKeys'
import { emitAppNotice, notifyRequestError } from '../utils/notify'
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

/** 接口业务码错误，提示已在响应拦截器发出，避免下游重复提示。 */
export class ApiBusinessError extends Error {
  readonly noticeShown = true

  constructor(message: string) {
    super(message)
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
      emitAppNotice(`${res.data.code} ${res.data.message}`, 'negative')
      return Promise.reject(new ApiBusinessError(`${res.data.message}`))
    }
    return res
  },
  (error) => {
    if (error instanceof TokenExpiredError || error instanceof ApiBusinessError) {
      return Promise.reject(error)
    }
    notifyRequestError(error)
    return Promise.reject(error)
  },
)

export { api }
