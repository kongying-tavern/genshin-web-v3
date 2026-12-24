import type { IconRecord, ItemRecord } from 'src/types'
import axios from 'axios'
import { defineStore } from 'pinia'
import {
  queryIconList,
  queryItemList,
  queryType,
} from 'src/service/baseRequest'
import { defaultIconUrl } from 'src/shared/imageUrls'
import { computed, ref } from 'vue'

export type MapTypeItem = ItemRecord & { fold: boolean }

export const useMapStore = defineStore('map', () => {
  const selectorType = ref(false)
  const chestType = ref(10)
  const selectedItemList = ref<ItemRecord[]>([])
  const teleportList = ref<ItemRecord[]>([])
  const iconList = ref<IconRecord[]>([])
  const typeList = ref<MapTypeItem[]>([])
  const itemList = ref<Record<string | number, ItemRecord[]>>({})
  const iconFallbacks = ref<Record<string | number, string>>({})

  // 图标查找的唯一来源：加载失败的图标由覆盖表兜底为默认图
  const iconUrlOf = computed(() => (iconId: string | number | undefined) => {
    const fallback = iconFallbacks.value[iconId as string | number]
    if (fallback) {
      return fallback
    }
    const icon = iconList.value.find(item => item.id == iconId)
    return icon?.url ?? defaultIconUrl
  })

  function markIconFallback(iconId: string | number | undefined) {
    if (iconId == null) {
      return
    }
    iconFallbacks.value[iconId] = defaultIconUrl
  }

  // 图标与分类只加载一次，布局切换不重复请求
  let catalogPromise: Promise<void> | null = null
  function loadCatalog() {
    if (!catalogPromise) {
      catalogPromise = axios
        .all([
          queryIconList({
            iconIdList: [],
            typeIdList: [],
            current: 0,
            size: 9999,
          }),
          queryType(1, {
            current: 1,
            typeIdList: [],
            size: 9999,
          }),
        ])
        .then(
          axios.spread((res1, res2) => {
            iconList.value = res1.data.data.record
            typeList.value = (res2.data.data.record as ItemRecord[])
              .filter(i => i.specialFlag != 1)
              .map(i => ({ ...i, fold: false }))
          }),
        )
        .catch((error) => {
          catalogPromise = null
          throw error
        })
    }
    return catalogPromise
  }

  // 按地区加载物品列表，依赖分类列表先就绪；同一地区复用同一个 promise
  let areaItemsPromise: Promise<void> | null = null
  let loadedAreaId: number | null = null
  let areaItemsSeq = 0
  function loadAreaItems(areaId: number) {
    if (areaItemsPromise && loadedAreaId === areaId) {
      return areaItemsPromise
    }
    // 快速切换地区时只允许最后一次请求写入，避免先发后到覆盖当前地区数据
    const seq = ++areaItemsSeq
    const request = loadCatalog().then(() =>
      queryItemList({
        typeIdList: [],
        areaIdList: [areaId],
        current: 0,
        size: 9999,
        sort: ['sortIndex-'],
      }).then((res) => {
        if (seq !== areaItemsSeq) {
          return
        }
        const teleports: ItemRecord[] = []
        for (const i of typeList.value) {
          if (i.id != 9) {
            itemList.value[i.id] = []
          }
          else {
            itemList.value[10] = []
            itemList.value[11] = []
          }
        }
        for (const i of res.data.data.record as ItemRecord[]) {
          for (const j of i.typeIdList ?? []) {
            if (i.specialFlag != 1) {
              itemList.value[j]?.push(i)
            }
          }
          if (i.specialFlag == 1) {
            teleports.push(i)
          }
        }
        teleportList.value = teleports
      }),
    )
    const wrapped = request.catch((error) => {
      // 仅清理当前缓存，避免并发切换地区时误清后一次请求
      if (seq === areaItemsSeq && areaItemsPromise === wrapped) {
        areaItemsPromise = null
        loadedAreaId = null
      }
      throw error
    })
    loadedAreaId = areaId
    areaItemsPromise = wrapped
    return wrapped
  }

  return {
    selectorType,
    chestType,
    selectedItemList,
    teleportList,
    iconList,
    typeList,
    itemList,
    iconFallbacks,
    iconUrlOf,
    markIconFallback,
    loadCatalog,
    loadAreaItems,
  }
})
