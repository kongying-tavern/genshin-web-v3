import type { MarkedLayerId } from 'src/utils/storage'
import { defineStore } from 'pinia'
import { queryItemLayerById } from 'src/service/baseRequest'
import {
  getMarkedCount,
  getMarkedLayers,
  initMarkedStorage,
  setMarkedCount,
  setMarkedLayers,
} from 'src/utils/storage'
import { ref } from 'vue'

/** 标记点位、物品计数与本地读写在此唯一收敛。 */
export const useMarkStore = defineStore('mark', () => {
  const markedIds = ref<MarkedLayerId[]>(getMarkedLayers())
  const layerCount = ref(new Map<number, number>(getMarkedCount()))

  function initStorage() {
    initMarkedStorage()
    markedIds.value = getMarkedLayers()
    layerCount.value = new Map(getMarkedCount())
  }

  function isMarked(id: MarkedLayerId): boolean {
    return markedIds.value.includes(id)
  }

  /** 切换标记并同步本地存储，返回切换后是否处于已标记态。 */
  function toggleMark(id: MarkedLayerId): boolean {
    const index = markedIds.value.findIndex(item => item == id)
    const nowMarked = index == -1
    if (nowMarked) {
      markedIds.value.push(id)
    }
    else {
      markedIds.value.splice(index, 1)
    }
    setMarkedLayers(markedIds.value)
    return nowMarked
  }

  /** 读档覆盖本地标记，云端存档的 id 统一归一化为数值。 */
  function applySaveContent(content: string) {
    const parsed = JSON.parse(content) as unknown[]
    markedIds.value = Array.from(
      new Set(parsed.map(id => Number.parseInt(String(id), 10))),
    )
    setMarkedLayers(markedIds.value)
  }

  /** 上传存档使用字符串形式的标记 id。 */
  function getMarkedIdStrings(): string[] {
    return markedIds.value.map(id => id.toString())
  }

  function persistLayerCount() {
    setMarkedCount([...layerCount.value])
  }

  /** 按标记增减物品计数并同步本地存储。 */
  function adjustLayerCount(
    itemList: Array<{ itemId: number, count: number }>,
    nowMarked: boolean,
  ) {
    for (const item of itemList) {
      const current = layerCount.value.get(item.itemId) || 0
      layerCount.value.set(
        item.itemId,
        nowMarked
          ? current + item.count
          : current - item.count,
      )
    }
    persistLayerCount()
  }

  function resetLayerCount() {
    layerCount.value = new Map()
    persistLayerCount()
  }

  // 计数重算序号，并发调用只应用最后一次结果
  let countRefreshSeq = 0

  /** 按当前标记点位全量重算物品计数并持久化。 */
  async function refreshLayerCount() {
    const seq = ++countRefreshSeq
    const res = await queryItemLayerById({
      markerIdList: markedIds.value,
    })
    if (seq !== countRefreshSeq) {
      return
    }
    const counts = new Map<number, number>()
    for (const marker of res.data.data) {
      for (const item of marker.itemList) {
        if (item.count == 1) {
          counts.set(item.itemId, (counts.get(item.itemId) || 0) + 1)
        }
      }
    }
    layerCount.value = counts
    persistLayerCount()
  }

  return {
    markedIds,
    layerCount,
    initStorage,
    isMarked,
    toggleMark,
    applySaveContent,
    getMarkedIdStrings,
    adjustLayerCount,
    resetLayerCount,
    refreshLayerCount,
  }
})
