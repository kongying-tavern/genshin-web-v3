import axios from 'axios'
import { Cookies } from 'quasar'
import { devClientId, devClientSecret, devRedirectUrl, giteeGistApiUrl, giteeTokenUrl, loginRedirectUrl } from 'src/shared/giteeAuth'
import { clientList } from '../shared/clientKeys'
import { giteeAccessTokenKey, giteeClientIdKey, giteeRefreshTokenKey, giteeUserCodeKey, tokenExpireKey, userTokenKey } from '../shared/storageKeys'
import { createNotify } from '../utils/notify'
import { getStorage } from '../utils/storage'

const isToyBuild = process.env.TOY_BUILD === 'true'

interface UserData {
  access_token?: string
  expires_in?: number | string
}

function setUserData(data: UserData = {}) {
  const accessToken = data.access_token || ''
  const expiresIn = Number(data.expires_in) || 0

  Cookies.set(userTokenKey, accessToken, {
    expires: `${expiresIn}s`,
  })
  // Toy 运行在第三方 iframe 中，浏览器会限制 cookie，token 同时落到 localStorage
  if (isToyBuild) {
    localStorage.setItem(userTokenKey, accessToken)
  }
  localStorage.setItem(
    tokenExpireKey,
    String(Date.now() + expiresIn * 1e3 - 360e3),
  )
}

function getUserToken() {
  if (isToyBuild)
    return localStorage.getItem(userTokenKey)
  return Cookies.get(userTokenKey)
}

// 游客权限认证
function questRequest() {
  return axios({
    method: 'post',
    url: `${process.env.VITE_API_BASE}/oauth/token`,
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
  })
}

function isVisitorExpired() {
  // Toy 下凭证存在 localStorage，token 丢失时视为失效，触发重新获取
  if (isToyBuild && getUserToken() == null)
    return true
  const expireTime = Number(localStorage.getItem(tokenExpireKey))
  return Date.now() > expireTime
}

// 确保游客态凭证有效，过期时重新申请并写入本地会话
function ensureVisitorToken() {
  if (!isVisitorExpired()) {
    return Promise.resolve()
  }
  return questRequest().then((res) => {
    const response = res as { data?: UserData } | undefined
    setUserData(response?.data || {})
  })
}

// gitee请求access_token
function getGiteeToken() {
  let params = {}
  if (process.env.DEV) {
    params = {
      grant_type: 'authorization_code',
      code: getStorage(giteeUserCodeKey),
      client_id:
        devClientId,
      redirect_uri: devRedirectUrl,
      client_secret:
        devClientSecret,
    }
  }
  else {
    params = {
      grant_type: 'authorization_code',
      code: getStorage(giteeUserCodeKey),
      client_id: clientList[localStorage.getItem(giteeClientIdKey)][0],
      redirect_uri: loginRedirectUrl,
      client_secret:
        clientList[localStorage.getItem(giteeClientIdKey)][1],
    }
  }
  return axios({
    method: 'post',
    url: giteeTokenUrl,
    params,
  })
}
// 刷新token
function refreshGiteeToken() {
  return axios({
    method: 'post',
    url: giteeTokenUrl,
    params: {
      grant_type: 'refresh_token',
      refresh_token: getStorage(giteeRefreshTokenKey),
    },
  })
}

// gitee相关操作，详情请见 https://gitee.com/api/v5/swagger#/
// 获取存档信息
function getGiteeGist() {
  return axios({
    method: 'get',
    url: giteeGistApiUrl,
    params: {
      access_token: getStorage(giteeAccessTokenKey),
      page: 1,
      per_page: 50,
    },
  })
}
// 新增存档信息
function addGiteeGist(data) {
  return axios({
    method: 'post',
    url: giteeGistApiUrl,
    headers: {
      'Content-Type': 'application/json',
    },
    data: {
      ...data,
      access_token: getStorage(giteeAccessTokenKey),
    },
  })
}
// 编辑存档信息
function editGiteeGist(data) {
  return axios({
    method: 'patch',
    url: `${giteeGistApiUrl}/${data.id}`,
    headers: {
      'Content-Type': 'application/json',
    },
    data: {
      ...data,
      access_token: getStorage(giteeAccessTokenKey),
    },
  })
}
// 删除存档
function deleteGiteeGist(data) {
  return axios({
    method: 'delete',
    url: `${giteeGistApiUrl}/${data.id}`,
    params: {
      access_token: getStorage(giteeAccessTokenKey),
    },
  })
}

export {
  addGiteeGist,
  deleteGiteeGist,
  editGiteeGist,
  ensureVisitorToken,
  getGiteeGist,
  getGiteeToken,
  getUserToken,
  refreshGiteeToken,
}
