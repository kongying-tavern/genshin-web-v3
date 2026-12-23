import axios from 'axios'
import { apiBase, isToyBuild } from 'src/shared/buildEnv'
import { tokenExpireKey, userTokenKey } from '../shared/storageKeys'
import { createNotify } from '../utils/notify'
import {
  getCookies,
  getStorage,
  setCookies,
  setStorage,
} from '../utils/storage'

interface VisitorData {
  access_token?: string
  expires_in?: number | string
}

function setUserData(data: VisitorData = {}) {
  const accessToken = data.access_token || ''
  const expiresIn = Number(data.expires_in) || 0

  setCookies(userTokenKey, accessToken, expiresIn)
  // Toy 运行在第三方 iframe 中，浏览器会限制 cookie，token 同时落到 localStorage
  if (isToyBuild) {
    setStorage(userTokenKey, accessToken)
  }
  setStorage(
    tokenExpireKey,
    String(Date.now() + expiresIn * 1e3 - 360e3),
  )
}

function getUserToken() {
  return isToyBuild
    ? getStorage(userTokenKey)
    : getCookies(userTokenKey)
}

// 游客权限认证
function questRequest() {
  return axios({
    method: 'post',
    url: `${apiBase}/oauth/token`,
    params: {
      refresh_token: 'all',
      grant_type: 'client_credentials',
    },
    headers: {
      Authorization: `Basic Y2xpZW50OnNlY3JldA==`,
    },
  }).catch((error) => {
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
  })
}

function isVisitorExpired() {
  // Toy 下凭证存在 localStorage，token 丢失时视为失效，触发重新获取
  if (isToyBuild && getUserToken() == null)
    return true
  const expireTime = Number(getStorage(tokenExpireKey))
  return Date.now() > expireTime
}

/** 确保游客态凭证有效，过期时重新申请并写入本地会话。 */
function ensureVisitorToken() {
  if (!isVisitorExpired()) {
    return Promise.resolve()
  }
  return questRequest().then((res) => {
    const response = res as { data?: VisitorData } | undefined
    setUserData(response?.data || {})
  })
}

export {
  ensureVisitorToken,
  getUserToken,
}
