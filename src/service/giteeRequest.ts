import axios from 'axios'
import { isDev } from 'src/shared/buildEnv'
import {
  devClientId,
  devClientSecret,
  devRedirectUrl,
  giteeGistApiUrl,
  giteeTokenUrl,
  loginRedirectUrl,
} from 'src/shared/giteeAuth'
import { clientList } from '../shared/clientKeys'
import {
  giteeAccessTokenKey,
  giteeClientIdKey,
  giteeRefreshTokenKey,
  giteeUserCodeKey,
} from '../shared/storageKeys'
import { getStorage } from '../utils/storage'

/** 读取本地保存的 client 索引，越界或缺失时回退到第一个。 */
function readClientCredential(): string[] {
  const raw = getStorage(giteeClientIdKey)
  const index = raw == null
    ? Number.NaN
    : Number(raw)
  return clientList[Number.isInteger(index) && index >= 0 && index < clientList.length
    ? index
    : 0] as string[]
}

// gitee请求access_token
function getGiteeToken() {
  let params = {}
  if (isDev) {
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
    const credential = readClientCredential()
    params = {
      grant_type: 'authorization_code',
      code: getStorage(giteeUserCodeKey),
      client_id: credential[0],
      redirect_uri: loginRedirectUrl,
      client_secret: credential[1],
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
interface GistPayload {
  id?: string
  description?: string
  files?: Record<string, { content: string }>
}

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
function addGiteeGist(data: GistPayload) {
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
function editGiteeGist(data: GistPayload) {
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
function deleteGiteeGist(data: GistPayload) {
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
  getGiteeGist,
  getGiteeToken,
  refreshGiteeToken,
}
