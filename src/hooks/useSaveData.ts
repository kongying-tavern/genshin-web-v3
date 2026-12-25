import type { SaveGist } from 'src/types'
import { useQuasar } from 'quasar'
import { SaveNotFoundError, useSaveStore } from 'src/stores/saveStore'
import { emitAppNotice, notifyRequestError } from 'src/utils/notify'
import { computed, onMounted } from 'vue'
import { useMapLayer } from './useMapLayer'

/** 存档弹窗的 UI 交互：确认提示、重命名输入与冲突弹窗联动。 */
export function useSaveData() {
  const $q = useQuasar()
  const saveStore = useSaveStore()
  const mapLayer = useMapLayer()

  const saveCompareWindow = computed(() => saveStore.conflict != null)
  const localSave = computed(() =>
    saveStore.conflict?.local ?? { data: null, ts: null },
  )
  const cloudSave = computed(() =>
    saveStore.conflict?.cloud ?? { data: null, ts: null },
  )

  function updateSave() {
    void saveStore.updateSave().catch((error: unknown) => {
      if (error instanceof SaveNotFoundError) {
        alert(error.message)
      }
      else {
        notifyRequestError(error)
      }
    })
  }

  // 存档冲突解决
  function saveCompare(index: number) {
    switch (index) {
      case 1:
        if (confirm('你确定要使用本地存档吗')) {
          saveStore.useLocalConflict()
          void saveStore.submitData()
        }
        break
      case 2:
        if (confirm('你确定要使用云端存档吗')) {
          const cloudData = cloudSave.value.data
          if (cloudData) {
            void loadSave(cloudData, true)
          }
        }
        break
    }
    saveStore.clearConflict()
  }

  // 存档更名
  function editSaveName(data: SaveGist) {
    $q
      .dialog({
        message: '请输入新的存档名称',
        prompt: {
          model: '',
          isValid: (val: string) => val.length > 0,
          type: 'text',
        },
        cancel: true,
      })
      .onOk((name) => {
        void saveStore.renameSave(data.id, name)
      })
  }

  // 读档：确认未保存改动后，由 store 应用云端标记并刷新本地图层
  async function loadSave(data: SaveGist, skipConfirm = false) {
    if (!skipConfirm && saveStore.changeMark) {
      if (!confirm('本地有未保存的改动，读取存档会覆盖本地改动，建议您在读取存档之前，保存当前存档')) {
        return
      }
    }
    try {
      await saveStore.loadSave(data)
    }
    catch (error: unknown) {
      if (error instanceof SaveNotFoundError) {
        alert(error.message)
        return
      }
      notifyRequestError(error)
      return
    }
    mapLayer.refreshLayerGroup()
  }

  function deleteSave(data: SaveGist) {
    if (confirm('你确定要删除存档吗?')) {
      void saveStore.deleteSave(data)
    }
  }

  // 存档弹窗首次打开时加载列表并处理本地未上传标记，与跨站同步解耦
  onMounted(() => {
    void saveStore.loadSaves()
      .then(() => saveStore.syncLocalSaveOnStartup())
      .catch(() => {
        emitAppNotice('存档列表加载失败，请稍后重试', 'negative')
      })
  })

  return {
    saveCompareWindow,
    localSave,
    cloudSave,
    updateSave,
    saveCompare,
    editSaveName,
    loadSave,
    deleteSave,
  }
}
