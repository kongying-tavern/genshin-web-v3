import { Cookies } from 'quasar'
import { markedLayersKey } from '../shared/storageKeys'

/** 本地存储与 Cookie 读写。 */
export function setStorage(name: string, value: string): void {
  localStorage.setItem(name, value)
}

export function getStorage(name: string): string | null {
  return localStorage.getItem(name)
}

export function setCookies(name: string, value: string | boolean, expires: number): void {
  Cookies.set(name, String(value), {
    expires: `${expires}s`,
  })
}

export function getCookies(name: string): string | null {
  return Cookies.get(name)
}

type MarkedLayerId = number | string

/** 已完成（标记）点位的本地存储读取。 */
export function getMarkedLayers(): MarkedLayerId[] {
  return JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
}

export function setMarkedLayers(ids: MarkedLayerId[]): void {
  localStorage.setItem(markedLayersKey, JSON.stringify(ids))
}

export function isMarkedLayer(id: MarkedLayerId): boolean {
  return getMarkedLayers().includes(id)
}
