import { Cookies } from 'quasar'
import { cookieDomain } from 'src/shared/buildEnv'
import {
  markedCountKey,
  markedLayersKey,
  markedTimeLayersKey,
} from '../shared/storageKeys'

/** 本地存储与 Cookie 读写。 */
export function setStorage(name: string, value: string): void {
  localStorage.setItem(name, value)
}

export function getStorage(name: string): string | null {
  return localStorage.getItem(name)
}

export function removeStorage(name: string): void {
  localStorage.removeItem(name)
}

export function setCookies(name: string, value: string | boolean, expires: number, domain?: string): void {
  const options: { expires: string, domain?: string } = { expires: `${expires}s` }
  if (domain) {
    options.domain = domain
  }
  Cookies.set(name, String(value), options)
}

export function getCookies(name: string): string | null {
  return Cookies.get(name)
}

/** 官网中转页与地图站共享 Cookie 的域，仅当前主机属于共享域时返回。 */
export function sharedCookieDomain(): string | undefined {
  const host = window.location.hostname
  return host === cookieDomain || host.endsWith(`.${cookieDomain}`)
    ? `.${cookieDomain}`
    : undefined
}

/** 删除 Cookie，支持传入与写入时一致的 domain。 */
export function removeCookies(name: string, domain?: string): void {
  const options: { expires: number, path: string, domain?: string } = { expires: -1, path: '/' }
  if (domain) {
    options.domain = domain
  }
  Cookies.remove(name, options)
}

export type MarkedLayerId = number | string
export type MarkedCountEntry = [number, number]

function readJson<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key)
  if (raw == null) {
    return fallback
  }
  try {
    return JSON.parse(raw) as T
  }
  catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value))
}

/** 标记点位存储键的初始化，保证三个键在首次读取前都有合法默认值。 */
export function initMarkedStorage(): void {
  if (localStorage.getItem(markedLayersKey) == null) {
    writeJson(markedLayersKey, [])
  }
  if (localStorage.getItem(markedTimeLayersKey) == null) {
    writeJson(markedTimeLayersKey, {})
  }
  if (localStorage.getItem(markedCountKey) == null) {
    writeJson(markedCountKey, [])
  }
}

/** 已完成（标记）点位的本地存储读取。 */
export function getMarkedLayers(): MarkedLayerId[] {
  const value = readJson<unknown>(markedLayersKey, [])
  return Array.isArray(value)
    ? value as MarkedLayerId[]
    : []
}

export function setMarkedLayers(ids: MarkedLayerId[]): void {
  writeJson(markedLayersKey, ids)
}

/** 合并点位 id 到本地标记集合，保留已有标记并返回新增数量。 */
export function mergeMarkedLayers(incoming: MarkedLayerId[]): number {
  const merged = getMarkedLayers().slice()
  let added = 0
  for (const id of incoming) {
    if (!merged.some(item => item == id)) {
      merged.push(id)
      added += 1
    }
  }
  if (added > 0) {
    setMarkedLayers(merged)
  }
  return added
}

/** 标记时间层的原始内容，供云端存档上传时原样序列化。 */
export function getMarkedTimeLayers(): unknown {
  return readJson(markedTimeLayersKey, {})
}

export function setMarkedTimeLayers(value: unknown): void {
  writeJson(markedTimeLayersKey, value)
}

/** 合并标记时间层，仅补齐缺失的键，不覆盖已有时间记录。 */
export function mergeMarkedTimeLayers(incoming: Record<string, unknown>): boolean {
  const current = getMarkedTimeLayers()
  let base: Record<string, unknown> = {}
  if (current && typeof current === 'object' && !Array.isArray(current)) {
    base = current as Record<string, unknown>
  }
  let changed = false
  for (const [key, value] of Object.entries(incoming)) {
    if (!(key in base)) {
      base[key] = value
      changed = true
    }
  }
  if (changed) {
    setMarkedTimeLayers(base)
  }
  return changed
}

export function getMarkedCount(): MarkedCountEntry[] {
  const value = readJson<unknown>(markedCountKey, [])
  return Array.isArray(value)
    ? value as MarkedCountEntry[]
    : []
}

export function setMarkedCount(entries: MarkedCountEntry[]): void {
  writeJson(markedCountKey, entries)
}
