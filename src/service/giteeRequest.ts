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
    params = {
      grant_type: 'authorization_code',
      code: getStorage(giteeUserCodeKey),
      client_id: clientList[getStorage(giteeClientIdKey)][0],
      redirect_uri: loginRedirectUrl,
      client_secret:
        clientList[getStorage(giteeClientIdKey)][1],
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
  getGiteeGist,
  getGiteeToken,
  refreshGiteeToken,
}
