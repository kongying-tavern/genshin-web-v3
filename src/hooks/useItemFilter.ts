import type { ItemRecord } from 'src/types'
import axios from 'axios'
import _ from 'lodash'
import {
  queryIconList,
  queryItemList,
  queryType,
} from 'src/service/baseRequest'
import { mapSelectedItems } from 'src/shared/mapState'
import { useAreaStore } from 'src/stores/areaStore'
import { useMapStore } from 'src/stores/mapStore'
import { showNonOfficialMsg } from 'src/utils/clientEnv'
import { clearLayers } from 'src/utils/mapRenderer'
import { onMounted, ref, watch } from 'vue'

/** 物品筛选：分类与图标加载、勾选、计数与已选管理。 */
export function useItemFilter(emit: {
  (event: 'callback', value: unknown[]): void
  (event: 'refresh'): void
}) {
  const mapStore = useMapStore()
  const areaStore = useAreaStore()

  const selectedItemList = mapSelectedItems
  const iconList = ref<Record<string, any>[]>([])
  const iconListMap = ref(new Map<string | number, string>())
  const selectorType = ref(false)
  const selectedType = ref(0)
  const typeList = ref<Record<string, any>[]>([])
  const typeListMap = ref(new Map<string, Record<string, any>>())
  const chestType = ref(10)
  const itemLoading = ref(false)
  const itemListMap = ref(new Map())
  const itemList = ref<Record<string | number, ItemRecord[]>>({})
  const teleportList = ref<ItemRecord[]>([])

  let typeListReady: Promise<unknown> | undefined

  onMounted(() => {
    itemLoading.value = true
    typeListReady = axios
      .all([
        // 查询所有物品图标
        queryIconList({
          iconIdList: [],
          typeIdList: [],
          current: 0,
          size: 9999,
        }),
        // 查询所有分类
        queryType(1, {
          current: 1,
          typeIdList: [],
          size: 9999,
        }),
      ])
      .then(
        axios.spread((res1, res2) => {
          iconList.value = res1.data.data.record
          emit('callback', iconList.value)
          for (const i of res2.data.data.record) {
            if (i.specialFlag != 1) {
              typeList.value.push(i)
              typeListMap.value.set(i.name, {
                ...i,
                fold: false,
              })
            }
          }
          itemLoading.value = false
          cacheIconList()
        }),
      )
  })

  // 切换下拉项的函数
  function getItemFold(item: Record<string, any>) {
    if (typeList.value.length != 0) {
      return typeListMap.value.get(item.name)?.fold
    }
  }

  // 切换下拉项的函数
  function switchItemFold(item: Record<string, any>) {
    const fold = typeListMap.value.get(item.name)?.fold
    const entry = typeListMap.value.get(item.name)
    if (entry) {
      entry.fold = !fold
    }
  }

  // 改变宝箱状态
  function changeChestType() {
    getItemList(areaStore.selectedChildArea.id)
  }

  // 查询类型下属的物品列表
  async function getItemList(areaId: number) {
    itemLoading.value = true
    await queryItemList({
      typeIdList: [],
      areaIdList: [areaId],
      current: 0,
      size: 9999,
      sort: ['sortIndex-'],
    }).then((res) => {
      teleportList.value = []
      itemLoading.value = false
      for (const i of typeList.value) {
        if (i.id != 9) {
          itemList.value[i.id] = []
        }
        else {
          itemList.value[10] = []
          itemList.value[11] = []
        }
      }
      for (const i of res.data.data.record) {
        for (const j of i.typeIdList) {
          if (i.specialFlag != 1) {
            itemList.value[j]?.push(i)
          }
        }
        if (i.specialFlag == 1) {
          teleportList.value.push(i)
        }
      }
      mapStore.teleportList = teleportList.value
    })
  }

  // 查询物品类型对应的图标
  function getItemIcon(value: Record<string, any>) {
    if (!iconListMap.value.has(value.iconId)) {
      iconListMap.value.set(
        value.iconId,
        'https://assets.yuanshen.site/icons/-1.png',
      )
    }
    return iconListMap.value.get(value.iconId)
  }

  // 添加物品选项
  function insertSelectedItem(value: ItemRecord) {
    // 宝箱的两种属性是互斥的，只能选择其中一种
    if (value.typeIdList.includes(10)) {
      const array = []
      for (const i of mapSelectedItems.value) {
        if (i.typeIdList.includes(11) == false) {
          array.push(i)
        }
      }
      mapSelectedItems.value = array
    }
    else if (value.typeIdList.includes(11)) {
      const array = []
      for (const i of mapSelectedItems.value) {
        if (i.typeIdList.includes(10) == false) {
          array.push(i)
        }
      }
      mapSelectedItems.value = array
    }
    // 将已选项添加进数组
    const index = mapSelectedItems.value.findIndex(
      item => item.id == value.id,
    )
    if (index == -1) {
      value.area = areaStore.selectedChildArea.name
      mapSelectedItems.value.push(value)
      mapStore.changeItem = {
        item: value,
        type: 1,
      }
    }
    else {
      mapStore.changeItem = {
        item: _.cloneDeep(mapSelectedItems.value[index]),
        type: 0,
      }
      mapSelectedItems.value.splice(index, 1)
    }
    mapStore.selectedItemList = mapSelectedItems.value
    if (value.typeIdList.includes(10) || value.typeIdList.includes(11)) {
      emit('refresh')
    }
    showNonOfficialMsg()
  }

  // 清除所有已选项
  function closeAll() {
    mapSelectedItems.value = []
    clearLayers()
    showNonOfficialMsg()
  }

  // 图片路径映射表
  function cacheIconList() {
    iconList.value.forEach(({ id, url }) => {
      iconListMap.value.set(id, url)
    })
  }

  // 图片加载异常处理
  function handleItemIconError(value: Record<string, any>) {
    iconListMap.value.set(
      value.iconId,
      'https://assets.yuanshen.site/icons/-1.png',
    )
  }

  // 隐藏无可选性的分类
  function checkItemLength(item: Record<string, any>) {
    if (item.id != 9) {
      if (
        itemList.value[item.id] == undefined
        || itemList.value[item.id].length == 0
      ) {
        return false
      }
    }
    return true
  }

  // 计算计数的点位数量，反映到物品选择器上
  function countLayer(item: Record<string, any>) {
    if (mapStore.layerCount.get(item.id)) {
      return mapStore.layerCount.get(item.id)
    }
    return 0
  }

  watch(() => areaStore.selectedChildArea, (val) => {
    // 首次启动时地区可能早于分类列表就绪，getItemList 依赖 typeList
    // 初始化 itemList，故等分类列表加载完成后再按地区查询物品
    if (typeListReady) {
      typeListReady.then(() => getItemList(val.id))
    }
    else {
      getItemList(val.id)
    }
  })

  return {
    selectedItemList,
    iconList,
    iconListMap,
    selectorType,
    selectedType,
    typeList,
    typeListMap,
    chestType,
    itemLoading,
    itemListMap,
    itemList,
    teleportList,
    getItemFold,
    switchItemFold,
    changeChestType,
    getItemList,
    getItemIcon,
    insertSelectedItem,
    closeAll,
    cacheIconList,
    handleItemIconError,
    checkItemLength,
    countLayer,
  }
}
