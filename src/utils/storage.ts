import { Cookies } from 'quasar'
import { markedLayersKey } from '../shared/storageKeys'

/** 本地存储与 Cookie 读写。 */
export function setStorage(name, value) {
  localStorage.setItem(name, value)
}

export function getStorage(name) {
  return localStorage.getItem(name)
}

export function setCookies(name, value, expires) {
  Cookies.set(name, value, {
    expires: `${expires}s`,
  })
}

export function getCookies(name) {
  return Cookies.get(name)
}

/** 已完成（标记）点位的本地存储读取。 */
export function getMarkedLayers(): unknown[] {
  return JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
}

export function setMarkedLayers(ids: unknown[]): void {
  localStorage.setItem(markedLayersKey, JSON.stringify(ids))
}

export function isMarkedLayer(id: unknown): boolean {
  return getMarkedLayers().includes(id)
}
