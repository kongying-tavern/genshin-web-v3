import axios from 'axios'
import { Cookies } from 'quasar'
import { clientList } from '../shared/clientKeys'
import { giteeAccessTokenKey, giteeClientIdKey, giteeRefreshTokenKey, giteeUserCodeKey, tokenExpireKey, userTokenKey } from '../shared/storageKeys'
import { createNotify, getStorage } from '../utils/common'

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

// gitee请求access_token
function getGiteeToken() {
  let params = {}
  if (process.env.DEV) {
    params = {
      grant_type: 'authorization_code',
      code: getStorage(giteeUserCodeKey),
      client_id:
        '277ea02bae5fce96d432b7609ba03266482c00ef2d99639c71f5d3389ff01228',
      redirect_uri: 'http://localhost:9000/',
      client_secret:
        'bf49d65a1a9e66878a29ff71756d599243206959d24cc1dc623de3d8dfcfb049',
    }
  }
  else {
    params = {
      grant_type: 'authorization_code',
      code: getStorage(giteeUserCodeKey),
      client_id: clientList[localStorage.getItem(giteeClientIdKey)][0],
      redirect_uri: 'https://yuanshen.site/login.html',
      client_secret:
        clientList[localStorage.getItem(giteeClientIdKey)][1],
    }
  }
  return axios({
    method: 'post',
    url: 'https://gitee.com/oauth/token',
    params,
  })
}
// 刷新token
function refreshGiteeToken() {
  return axios({
    method: 'post',
    url: 'https://gitee.com/oauth/token',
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
    url: 'https://gitee.com/api/v5/gists',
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
    url: 'https://gitee.com/api/v5/gists',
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
    url: `https://gitee.com/api/v5/gists/${data.id}`,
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
    url: `https://gitee.com/api/v5/gists/${data.id}`,
    params: {
      access_token: getStorage(giteeAccessTokenKey),
    },
  })
}

export {
  addGiteeGist,
  deleteGiteeGist,
  editGiteeGist,
  getGiteeGist,
  getGiteeToken,
  getUserToken,
  isVisitorExpired,
  questRequest,
  refreshGiteeToken,
  setUserData,
}
