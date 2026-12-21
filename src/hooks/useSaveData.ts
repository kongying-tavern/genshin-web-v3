import { useQuasar } from 'quasar'
import { onMounted, ref, watch } from 'vue'
import {
  addGiteeGist,
  deleteGiteeGist,
  editGiteeGist,
  getGiteeGist,
} from '../service/giteeRequest'
import { markedLayersKey, markedTimeLayersKey, saveIdKey, saveTimeKey } from '../shared/storageKeys'
import { useMapStore } from '../stores/mapStore'
import { createNotify } from '../utils/notify'
import { formatTimestamp, toTimestampString, toUnixSeconds } from '../utils/time'

/** 云端存档的查询、保存、冲突解决与读删除。 */
export function useSaveData(emit: {
  (event: 'load', value: any): void
}) {
  const $q = useQuasar()
  const mapStore = useMapStore()

  const saveId = ref<string | null>('')
  const saveData = ref<any[]>([])
  const saveColumns: any[] = [
    {
      name: 'state',
      align: 'center',
      label: '状态',
      field: 'state',
    },
    {
      name: 'description',
      align: 'center',
      label: '存档名称',
      field: 'description',
    },
    {
      name: 'created_at',
      align: 'center',
      label: '创建时间',
      field: 'created_at_ts',
      format: (val: any) => formatTimestamp(val),
    },
    {
      name: 'updated_at',
      align: 'center',
      label: '最后修改时间',
      field: 'updated_at_ts',
      format: (val: any) => formatTimestamp(val),
    },
    {
      name: 'handle',
      align: 'center',
      label: '操作',
      field: 'handle',
    },
  ]
  const loading = ref(false)
  const saveMarked = ref(false)
  const saveCompareWindow = ref(false)
  const localSave = ref<{ data: any, ts: any }>({ data: null, ts: null })
  const cloudSave = ref<{ data: any, ts: any }>({ data: null, ts: null })

  function dateFormat(val: any) {
    return formatTimestamp(val)
  }

  // 归一化：把 Gitee 返回的 ISO 时间换算为秒级时间戳字段
  function normalizeGist(gist: any) {
    gist.created_at_ts = toUnixSeconds(gist.created_at)
    gist.updated_at_ts = toUnixSeconds(gist.updated_at)
    return gist
  }

  // 查询存档信息
  async function querySaves() {
    loading.value = true
    saveData.value = []
    await getGiteeGist().then((res) => {
      loading.value = false
      for (const i of res.data) {
        if (i.files.Data_KYJG != undefined) {
          saveData.value.push(normalizeGist(i))
        }
      }
    })
  }

  // 新增存档
  function addSave() {
    loading.value = true
    const data = {
      files: {
        Data_KYJG: { content: '[]' },
        Time_KYJG: { content: '{}' },
      },
      description: '新的存档',
    }
    addGiteeGist(data).then((res) => {
      loading.value = false
      if (res.status == 201) {
        createNotify('新存档创建成功！')
        querySaves()
      }
    })
  }

  // 保存
  function updateSave() {
    getGiteeGist().then((res) => {
      const localData = saveData.value.find(item => item.id == saveId.value)
      const cloudData = res.data.find((item: any) => item.id == saveId.value)
      if (!cloudData) {
        alert('未查询到该存档在服务器上的信息，请刷新后重试')
        return
      }
      if (!localData) {
        alert('未查询到本地存档信息，请刷新后重试')
        return
      }
      // 秒级时间戳数值比较：现拉对象未经过 normalizeGist，
      // 在这里现场归一化，两侧始终同源同级，避免 undefined 参与比较
      const cloudTs = toUnixSeconds(cloudData.updated_at)
      const localTs = toUnixSeconds(localData.updated_at)
      if (cloudTs !== localTs) {
        localSave.value = {
          data: localData,
          ts: toUnixSeconds(localStorage.getItem(saveTimeKey)),
        }
        cloudSave.value = { data: cloudData, ts: cloudTs }
        saveCompareWindow.value = true
      }
      else {
        submitData()
      }
    })
  }

  // 存档冲突解决
  function saveCompare(index: number) {
    switch (index) {
      case 1:
        if (confirm('你确定要使用本地存档吗')) {
          localStorage.setItem(
            saveIdKey,
            localSave.value.data.id,
          )
          if (localSave.value.ts != null) {
            localStorage.setItem(
              saveTimeKey,
              String(localSave.value.ts),
            )
          }
        }
        submitData()
        break
      case 2:
        if (confirm('你确定要使用云端存档吗')) {
          loadSave({ data: cloudSave.value.data }, true)
        }
        break
    }
    saveCompareWindow.value = false
  }

  function submitData() {
    loading.value = true
    const markedLayers = JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
    const markedTimelayers = JSON.parse(
      localStorage.getItem(markedTimeLayersKey) || '[]',
    )
    for (const i in markedLayers) {
      markedLayers[i] = markedLayers[i].toString()
    }
    const updateData = {
      id: saveId.value,
      files: {
        Data_KYJG: {
          content: JSON.stringify(markedLayers),
        },
        Time_KYJG: {
          content: JSON.stringify(markedTimelayers),
        },
      },
    }
    editGiteeGist(updateData)
      .then((res) => {
        loading.value = false
        if (res.status == 200) {
          createNotify('保存成功！')
          // 以服务端返回的最新 updated_at 刷新本地时间锚点（秒级）
          const ts = toTimestampString(res.data?.updated_at)
          if (ts) {
            localStorage.setItem(saveTimeKey, ts)
          }
          querySaves()
          mapStore.changeMark = false
        }
      })
      .catch((error) => {
        createNotify(`保存失败！${error.response.data.message}`, 'negative')
      })
  }

  // 存档更名
  function editSaveName(saveData: any) {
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
      .onOk((data) => {
        loading.value = true
        const updateData = {
          id: saveData.id,
          description: data,
        }
        editGiteeGist(updateData)
          .then((res) => {
            loading.value = false
            if (res.status == 200) {
              createNotify('修改成功！')
            }
            querySaves()
          })
          .catch((error) => {
            createNotify(
              `修改失败！${error.response.data.message}`,
              'negative',
            )
          })
      })
  }

  // 读档：写保存锚点并交由父组件把云端数据覆盖到本地
  async function loadSave(data: any, skipConfirm = false) {
    if (!skipConfirm && saveMarked.value) {
      if (!confirm('本地有未保存的改动，读取存档会覆盖本地改动，建议您在读取存档之前，保存当前存档')) {
        return
      }
    }
    loading.value = true
    const res = await getGiteeGist()
    localStorage.setItem(saveIdKey, data.data.id)
    const cloudData = res.data.find((item: any) => item.id == data.data.id)
    localStorage.setItem(saveTimeKey, toTimestampString(cloudData.updated_at))
    emit('load', cloudData)
    createNotify('读取成功')
    loading.value = false
  }

  // 删除存档
  function deleteSave(data: any) {
    if (confirm('你确定要删除存档吗?')) {
      deleteGiteeGist(data).then((res) => {
        if (res.status == 204) {
          createNotify('删除成功！')
          querySaves()
        }
      })
    }
  }

  watch(() => mapStore.changeMark, (val) => {
    saveMarked.value = val
  })

  onMounted(() => {
    saveId.value = localStorage.getItem(saveIdKey)
    querySaves().then(() => {
      const localSavedLayers = JSON.parse(localStorage.getItem(markedLayersKey) || '[]')
      if (saveId.value == null) {
        if (localSavedLayers.length != 0) {
          alert('检测到你有本地存档未上传至云端，已自动为您新建存档')
          loading.value = true
          const data = {
            files: {
              Data_KYJG: { content: '[]' },
              Time_KYJG: { content: '{}' },
            },
            description: '新的存档',
          }
          addGiteeGist(data).then((res) => {
            if (res.status == 201) {
              createNotify('新存档创建成功！')
              saveId.value = res.data.id
              localStorage.setItem(saveIdKey, res.data.id)
              const markedLayers = JSON.parse(
                localStorage.getItem(markedLayersKey) || '[]',
              )
              const markedTimelayers = JSON.parse(
                localStorage.getItem(markedTimeLayersKey) || '[]',
              )
              const updateData = {
                id: saveId.value,
                files: {
                  Data_KYJG: {
                    content: JSON.stringify(markedLayers),
                  },
                  Time_KYJG: {
                    content: JSON.stringify(markedTimelayers),
                  },
                },
              }
              editGiteeGist(updateData).then((res) => {
                if (res.status == 200) {
                  createNotify('已读取存档')
                  getGiteeGist().then((res) => {
                    saveData.value = []
                    loading.value = false
                    for (const i of res.data) {
                      if (i.files.Data_KYJG != undefined) {
                        saveData.value.push(normalizeGist(i))
                      }
                    }
                  })
                }
              })
            }
          })
        }
      }
    })
  })

  return {
    saveId,
    saveData,
    saveColumns,
    loading,
    saveMarked,
    saveCompareWindow,
    localSave,
    cloudSave,
    dateFormat,
    querySaves,
    addSave,
    updateSave,
    saveCompare,
    submitData,
    editSaveName,
    loadSave,
    deleteSave,
  }
}
