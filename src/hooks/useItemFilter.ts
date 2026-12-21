import type { ItemRecord } from 'src/types'
import axios from 'axios'
import _ from 'lodash'
import {
  queryIconList,
  queryItemList,
  queryType,
} from 'src/service/baseRequest'
import { useAreaStore } from 'src/stores/areaStore'
import { useMapStore } from 'src/stores/mapStore'
import { clearLayers } from 'src/utils/mapRenderer'
import { computed, onMounted, ref, watch } from 'vue'
import { useMapCommands } from './mapCommands'
import { useClientNotice } from './useClientNotice'

/** 物品筛选：分类与图标加载、勾选、计数与已选管理。 */
export function useItemFilter(emit: {
  (event: 'refresh'): void
}) {
  const mapStore = useMapStore()
  const areaStore = useAreaStore()
  const { switchLayerGroup } = useMapCommands()
  const { showNotice } = useClientNotice()

  const selectedItemList = computed(() => mapStore.selectedItemList)
  const selectorType = ref(false)
  const typeList = ref<Array<ItemRecord & { fold: boolean }>>([])
  const chestType = ref(10)
  const itemLoading = ref(false)
  const itemList = ref<Record<string | number, ItemRecord[]>>({})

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
          mapStore.iconList = res1.data.data.record
          typeList.value = (res2.data.data.record as ItemRecord[])
            .filter(i => i.specialFlag != 1)
            .map(i => ({ ...i, fold: false }))
          itemLoading.value = false
        }),
      )
  })

  // 读取分类下拉的展开状态
  function getItemFold(item: ItemRecord) {
    return typeList.value.find(i => i.name == item.name)?.fold
  }

  // 切换分类下拉的展开状态
  function switchItemFold(item: ItemRecord) {
    const entry = typeList.value.find(i => i.name == item.name)
    if (entry) {
      entry.fold = !entry.fold
    }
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
      const teleportList: ItemRecord[] = []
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
          teleportList.push(i)
        }
      }
      mapStore.teleportList = teleportList
    })
  }

  // 查询物品类型对应的图标
  function getItemIcon(value: { iconId?: number }) {
    return mapStore.iconUrlOf(value.iconId)
  }

  // 添加物品选项
  function insertSelectedItem(value: ItemRecord) {
    const valueTypeIds = value.typeIdList ?? []
    // 宝箱的两种属性是互斥的，只能选择其中一种
    if (valueTypeIds.includes(10)) {
      const array = []
      for (const i of mapStore.selectedItemList) {
        if (!(i.typeIdList ?? []).includes(11)) {
          array.push(i)
        }
      }
      mapStore.selectedItemList = array
    }
    else if (valueTypeIds.includes(11)) {
      const array = []
      for (const i of mapStore.selectedItemList) {
        if (!(i.typeIdList ?? []).includes(10)) {
          array.push(i)
        }
      }
      mapStore.selectedItemList = array
    }
    // 将已选项添加进数组
    const index = mapStore.selectedItemList.findIndex(
      item => item.id == value.id,
    )
    if (index == -1) {
      value.area = areaStore.selectedChildArea.name
      mapStore.selectedItemList.push(value)
      switchLayerGroup({
        item: value,
        type: 1,
      })
    }
    else {
      switchLayerGroup({
        item: _.cloneDeep(mapStore.selectedItemList[index]),
        type: 0,
      })
      mapStore.selectedItemList.splice(index, 1)
    }
    if (valueTypeIds.includes(10) || valueTypeIds.includes(11)) {
      emit('refresh')
    }
    showNotice()
  }

  // 清除所有已选项
  function closeAll() {
    mapStore.selectedItemList = []
    clearLayers()
    showNotice()
  }

  // 图片加载异常处理：记录兜底映射，由 store 的图标 getter 统一生效
  function handleItemIconError(value: { iconId?: number }) {
    mapStore.markIconFallback(value.iconId)
  }

  // 隐藏无可选性的分类
  function checkItemLength(item: ItemRecord) {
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
  function countLayer(item: ItemRecord) {
    return mapStore.layerCount.get(item.id) ?? 0
  }

  watch(() => areaStore.selectedChildArea, (val) => {
    if (val.id == null) {
      return
    }
    // 首次启动时地区可能早于分类列表就绪，getItemList 依赖 typeList
    // 初始化 itemList，故等分类列表加载完成后再按地区查询物品
    if (typeListReady) {
      typeListReady.then(() => getItemList(val.id as number))
    }
    else {
      getItemList(val.id)
    }
  })

  return {
    selectedItemList,
    selectorType,
    typeList,
    chestType,
    itemLoading,
    itemList,
    getItemFold,
    switchItemFold,
    getItemIcon,
    insertSelectedItem,
    closeAll,
    handleItemIconError,
    checkItemLength,
    countLayer,
  }
}
