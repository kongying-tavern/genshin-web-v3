import type { ItemRecord } from 'src/types'
import _ from 'lodash'
import { useAreaStore } from 'src/stores/areaStore'
import { useMapStore } from 'src/stores/mapStore'
import { useMarkStore } from 'src/stores/markStore'
import { onMounted, ref, watch } from 'vue'
import { useClientNotice } from './useClientNotice'
import { useMapLayer } from './useMapLayer'

/** 物品筛选：分类与图标加载、勾选、计数与已选管理。 */
export function useItemFilter() {
  const mapStore = useMapStore()
  const areaStore = useAreaStore()
  const markStore = useMarkStore()
  const mapLayer = useMapLayer()
  const { showNotice } = useClientNotice()

  const itemLoading = ref(false)
  let loadSeq = 0

  function trackLoad(task: Promise<void>) {
    const seq = ++loadSeq
    itemLoading.value = true
    const finish = () => {
      if (seq === loadSeq) {
        itemLoading.value = false
      }
    }
    void task.then(finish, finish)
  }

  onMounted(() => {
    trackLoad(mapStore.loadCatalog())
  })

  // 读取分类下拉的展开状态
  function getItemFold(item: ItemRecord) {
    return mapStore.typeList.find(i => i.id == item.id)?.fold
  }

  // 切换分类下拉的展开状态
  function switchItemFold(item: ItemRecord) {
    const entry = mapStore.typeList.find(i => i.id == item.id)
    if (entry) {
      entry.fold = !entry.fold
    }
  }

  // 添加物品选项
  function insertSelectedItem(value: ItemRecord) {
    const valueTypeIds = value.typeIdList ?? []
    // 宝箱的两种属性是互斥的，只能选择其中一种
    if (valueTypeIds.includes(10)) {
      const array = []
      for (const i of mapStore.selectedItemList) {
        if ((i.typeIdList ?? []).includes(11)) {
          mapLayer.switchLayerGroup({ item: i, type: 0 })
        }
        else {
          array.push(i)
        }
      }
      mapStore.selectedItemList = array
    }
    else if (valueTypeIds.includes(11)) {
      const array = []
      for (const i of mapStore.selectedItemList) {
        if ((i.typeIdList ?? []).includes(10)) {
          mapLayer.switchLayerGroup({ item: i, type: 0 })
        }
        else {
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
      mapStore.selectedItemList.push({
        ...value,
        area: areaStore.selectedChildArea.name,
      })
      mapLayer.switchLayerGroup({
        item: value,
        type: 1,
      })
    }
    else {
      mapLayer.switchLayerGroup({
        item: _.cloneDeep(mapStore.selectedItemList[index]),
        type: 0,
      })
      mapStore.selectedItemList.splice(index, 1)
    }
    if (valueTypeIds.includes(10) || valueTypeIds.includes(11)) {
      mapLayer.refreshLayerGroup()
    }
    showNotice()
  }

  // 清除所有已选项
  function closeAll() {
    mapStore.selectedItemList = []
    mapLayer.closeAll()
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
        mapStore.itemList[item.id] == undefined
        || mapStore.itemList[item.id].length == 0
      ) {
        return false
      }
    }
    return true
  }

  // 计算计数的点位数量，反映到物品选择器上
  function countLayer(item: ItemRecord) {
    return markStore.layerCount.get(item.id) ?? 0
  }

  watch(() => areaStore.selectedChildArea, (val) => {
    if (val.id == null) {
      return
    }
    trackLoad(mapStore.loadAreaItems(val.id as number))
  }, { immediate: true })

  return {
    itemLoading,
    getItemFold,
    switchItemFold,
    insertSelectedItem,
    closeAll,
    handleItemIconError,
    checkItemLength,
    countLayer,
  }
}
