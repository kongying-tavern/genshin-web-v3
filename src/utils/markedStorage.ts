import { markedLayersKey } from '../shared/storageKeys'
/** 已完成（标记）点位的本地存储读取。 */

export function getMarkedLayers(): unknown[] {
  return JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
}

export function isMarkedLayer(id: unknown): boolean {
  return getMarkedLayers().includes(id)
}
