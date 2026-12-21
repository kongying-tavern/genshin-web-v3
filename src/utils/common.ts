// 一些常用的普通函数
import { Cookies, Notify } from 'quasar'
import { getGiteeToken, refreshGiteeToken } from '../service/userRequest'
import { giteeAccessExpiresKey, giteeAccessTokenKey, giteeRefreshTokenKey, giteeUserCodeKey } from '../shared/storageKeys'

type NotifyPosition = 'top' | 'bottom' | 'center' | 'left' | 'right'
  | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

// 提示框
function createNotify(
  msg: string,
  type = 'positive',
  position: NotifyPosition = 'top',
) {
  Notify.create({
    type,
    message: msg,
    position,
    timeout: 1000,
  })
}
// 设置cookies
function setCookies(tokenName, token, expires) {
  Cookies.set(tokenName, token, {
    expires: `${expires}s`,
  })
}
// 设置localstorage
function setStorage(name, value) {
  localStorage.setItem(name, value)
}
// 获取cookies
function getCookies(name) {
  return Cookies.get(name)
}
// 获取localstorage
function getStorage(name) {
  return localStorage.getItem(name)
}
// 检查gitee相关token状态
function checkGiteeTokens() {
  if (getStorage(giteeUserCodeKey) != undefined) {
    if (getStorage(giteeAccessTokenKey) != undefined) {
      if (getCookies(giteeAccessExpiresKey) == null) {
        refreshGiteeToken().then((res) => {
          setStorage(giteeAccessTokenKey, res.data.access_token)
          setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
          setStorage(giteeRefreshTokenKey, res.data.refresh_token)
        })
      }
      else {
      }
    }
    else {
      getGiteeToken().then((res) => {
        setStorage(giteeAccessTokenKey, res.data.access_token)
        setCookies(giteeAccessExpiresKey, true, res.data.expires_in)
        setStorage(giteeRefreshTokenKey, res.data.refresh_token)
      })
    }
  }
}

export {
  checkGiteeTokens,
  createNotify,
  getCookies,
  getStorage,
  setCookies,
  setStorage,
}
