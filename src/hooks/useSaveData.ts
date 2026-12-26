import type { SaveGist } from 'src/types'
import { useQuasar } from 'quasar'
import { SaveContentError, SaveNotFoundError, useSaveStore } from 'src/stores/saveStore'
import { alertDialog, confirmDialog } from 'src/utils/dialog'
import { emitAppNotice, notifyRequestError } from 'src/utils/notify'
import { computed } from 'vue'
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
        void alertDialog(error.message)
      }
      else {
        notifyRequestError(error)
      }
    })
  }

  // 存档冲突解决
  async function saveCompare(index: number) {
    switch (index) {
      case 1:
        if (await confirmDialog('你确定要使用本地存档吗')) {
          saveStore.useLocalConflict()
          void saveStore.submitData()
        }
        break
      case 2:
        if (await confirmDialog('你确定要使用云端存档吗')) {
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

  // 读档：先同步当前激活存档，再由 store 应用目标存档并刷新图层
  async function loadSave(data: SaveGist, skipConfirm = false) {
    if (!skipConfirm) {
      if (saveStore.saveId != null) {
        try {
          const result = await saveStore.syncWithCloud()
          if (result === 'conflict' || result === 'failed') {
            if (saveStore.conflict == null) {
              emitAppNotice('当前存档同步未完成，已取消读档', 'negative')
            }
            return
          }
          if (result === 'pulled') {
            mapLayer.refreshLayerGroup()
          }
        }
        catch (error: unknown) {
          notifyRequestError(error)
          return
        }
        // 读取当前激活存档时，同步完成即无需再用云端内容覆盖本地
        if (data.id == saveStore.saveId) {
          return
        }
      }
      else if (saveStore.hasLocalUnsynced) {
        if (!await confirmDialog('当前本地标记尚未存入云端存档，读取存档会覆盖本地标记，建议先新建存档。确定继续读档吗？')) {
          return
        }
      }
    }
    try {
      await saveStore.loadSave(data)
    }
    catch (error: unknown) {
      if (error instanceof SaveNotFoundError) {
        void alertDialog(error.message)
        return
      }
      if (error instanceof SaveContentError) {
        emitAppNotice(error.message, 'negative')
        return
      }
      notifyRequestError(error)
      return
    }
    mapLayer.refreshLayerGroup()
  }

  async function deleteSave(data: SaveGist) {
    if (saveStore.saveData.length <= 1) {
      if (await confirmDialog('这是最后一个存档不可删除，是否清空该存档内容和本地点位？')) {
        const cleared = await saveStore.clearSaveContent(data)
        if (cleared) {
          mapLayer.refreshLayerGroup()
        }
      }
      return
    }
    if (await confirmDialog('你确定要删除存档吗?')) {
      await saveStore.deleteSave(data)
    }
  }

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
