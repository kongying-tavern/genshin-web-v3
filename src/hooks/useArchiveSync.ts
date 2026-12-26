import type { ArchiveSyncPayload, ArchiveSyncTarget } from 'src/shared/syncChannel'
import { Notify } from 'quasar'
import { useMapLayer } from 'src/hooks/useMapLayer'
import { archiveSyncFrameParam, legacySite, newSiteUrl } from 'src/shared/buildEnv'
import {
  archiveSyncRequestType,
  archiveSyncTargetFor,
  archiveSyncType,
  createArchiveSyncPayload,
  isArchiveSyncEvent,
  isArchiveSyncPayload,
  registerArchiveSyncWindow,
  resolveArchiveSyncTargets,
} from 'src/shared/syncChannel'
import { useMarkStore } from 'src/stores/markStore'
import { useSyncStore } from 'src/stores/syncStore'
import { emitAppNotice } from 'src/utils/notify'
import { mergeMarkedTimeLayers } from 'src/utils/storage'
import { onScopeDispose, ref, watch } from 'vue'

const retryDelays = [300, 1000, 2500]

let dismissSyncing: (() => void) | null = null
let syncingIdleTimer: ReturnType<typeof setTimeout> | null = null

/** 显示常驻同步提示，重复调用只续期不叠加。 */
function startSyncing() {
  if (syncingIdleTimer) {
    clearTimeout(syncingIdleTimer)
    syncingIdleTimer = null
  }
  if (!dismissSyncing) {
    dismissSyncing = Notify.create({
      message: '正在合并旧站点点位数据',
      spinner: true,
      timeout: 0,
      group: 'archive-sync',
      position: 'top',
    })
  }
}

/** 关闭同步提示。 */
function stopSyncing() {
  if (syncingIdleTimer) {
    clearTimeout(syncingIdleTimer)
    syncingIdleTimer = null
  }
  dismissSyncing?.()
  dismissSyncing = null
}

function createArchiveSync() {
  const syncStore = useSyncStore()
  const markStore = useMarkStore()
  const mapLayer = useMapLayer()
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const syncing = ref(false)
  let legacyFrame: HTMLIFrameElement | null = null

  function schedule(fn: () => void) {
    for (const delay of retryDelays) {
      const timer = setTimeout(() => {
        timers.delete(timer)
        fn()
      }, delay)
      timers.add(timer)
    }
  }

  function sendPayload(payload: ArchiveSyncPayload, target: ArchiveSyncTarget) {
    try {
      target.window.postMessage(payload, target.origin)
    }
    catch {
      // 目标窗口可能已关闭或跨源不可达，忽略单次发送失败
    }
  }

  function broadcastArchive() {
    if (!syncStore.isSender || !newSiteUrl) {
      return
    }
    const targets = resolveArchiveSyncTargets()
    if (targets.length === 0) {
      return
    }
    startSyncing()
    const payload = createArchiveSyncPayload()
    for (const target of targets) {
      sendPayload(payload, target)
    }
    syncingIdleTimer = setTimeout(stopSyncing, 600)
  }

  /** 从发送端维护通知打开新站点，登记窗口句柄后广播存档。 */
  function openNewSite() {
    if (!newSiteUrl) {
      return
    }
    const opened = window.open(newSiteUrl, '_blank')
    registerArchiveSyncWindow(opened)
    broadcastArchive()
    schedule(broadcastArchive)
  }

  /** 仅合并本地 localStorage 标记，不触发 Gitee 存档读写；远程推送由网页版存档流程自行负责。 */
  function applyArchive(payload: ArchiveSyncPayload) {
    const added = markStore.mergeMarkedIds(payload.markedLayers)
    if (mergeMarkedTimeLayers(payload.markedTimeLayers)) {
      markStore.noteLocalChange()
    }
    if (added > 0) {
      void markStore.refreshLayerCount().finally(stopSyncing)
      mapLayer.refreshLayerGroup()
      syncStore.markSynced()
      emitAppNotice(`已合并旧站点点位数据，新增 ${added} 个标记点位`)
    }
    else {
      emitAppNotice('旧站点点位数据已同步，无新增标记点位')
      stopSyncing()
    }
  }

  /** 仅接受来自内嵌旧站点或打开本页的旧站点的存档消息。 */
  function isTrustedArchiveSource(source: MessageEventSource | null): boolean {
    const win = source as Window | null
    if (!win) {
      return false
    }
    if (legacyFrame?.contentWindow === win) {
      return true
    }
    return !!window.opener && window.opener === win
  }

  /** 手动同步时嵌入旧站点，由旧站点内的发送端逻辑主动推送存档。 */
  function mountLegacyFrame() {
    const origin = legacySite
    if (!origin || !syncStore.isReceiver || legacyFrame) {
      return
    }
    const frame = document.createElement('iframe')
    // 标记该隐藏 iframe，使其内的旧站点只推送点位，不执行初始存档与云端同步
    frame.src = `${origin}/?${archiveSyncFrameParam}=1`
    frame.title = '旧站点点位数据同步'
    frame.setAttribute('aria-hidden', 'true')
    // 禁止隐藏 iframe 参与焦点与交互，避免旧站点加载或弹窗抢占地图键盘焦点
    frame.tabIndex = -1
    frame.inert = true
    frame.style.position = 'absolute'
    frame.style.left = '-9999px'
    frame.style.width = '1px'
    frame.style.height = '1px'
    frame.style.border = '0'
    frame.style.opacity = '0'
    frame.style.pointerEvents = 'none'
    document.body.appendChild(frame)
    legacyFrame = frame
  }

  function unmountLegacyFrame() {
    legacyFrame?.remove()
    legacyFrame = null
  }

  /** 结束本次手动同步，清理 iframe 与重试定时器。 */
  function finishSync() {
    syncing.value = false
    unmountLegacyFrame()
    for (const timer of timers) {
      clearTimeout(timer)
    }
    timers.clear()
  }

  /** 接收端手动触发：仅合并本地标记，与登录态和云端存档无关。 */
  function syncFromLegacy() {
    if (!syncStore.isReceiver || !legacySite || syncing.value) {
      return
    }
    syncing.value = true
    startSyncing()
    mountLegacyFrame()
    requestArchiveFrom(window.opener)
    const timeout = setTimeout(() => {
      if (!syncing.value) {
        return
      }
      finishSync()
      stopSyncing()
      emitAppNotice('旧站点点位数据同步超时，请稍后重试', 'negative')
    }, 10000)
    timers.add(timeout)
  }

  function onMessage(event: MessageEvent) {
    if (syncStore.isSender) {
      if (newSiteUrl && isArchiveSyncEvent(event, newSiteUrl, archiveSyncRequestType)) {
        const target = archiveSyncTargetFor(event.source as Window | null)
        if (target) {
          sendPayload(createArchiveSyncPayload(), target)
        }
      }
      return
    }
    if (syncStore.isReceiver) {
      if (syncing.value
        && legacySite
        && isArchiveSyncEvent(event, legacySite, archiveSyncType)
        && isTrustedArchiveSource(event.source)
        && isArchiveSyncPayload(event.data)) {
        startSyncing()
        applyArchive(event.data)
        finishSync()
      }
    }
  }

  function requestArchiveFrom(requester: Window | null) {
    const origin = legacySite
    if (!origin || !requester || requester === window || requester.closed) {
      return
    }
    const request = { type: archiveSyncRequestType }
    const send = () => {
      try {
        requester.postMessage(request, origin)
      }
      catch {
        // 源窗口可能已关闭，忽略单次请求失败
      }
    }
    send()
    schedule(send)
  }

  if (syncStore.isSender) {
    broadcastArchive()
    schedule(broadcastArchive)
    // 点位标记或读档发生变化时即时广播，保持接收端与发送端同步
    watch(
      () => JSON.stringify(markStore.getMarkedIdStrings()),
      () => broadcastArchive(),
    )
    window.addEventListener('message', onMessage)
  }
  else if (syncStore.isReceiver) {
    window.addEventListener('message', onMessage)
  }

  onScopeDispose(() => {
    stopSyncing()
    finishSync()
    window.removeEventListener('message', onMessage)
  })

  return {
    broadcastArchive,
    openNewSite,
    syncFromLegacy,
    syncing,
  }
}

let sharedArchiveSync: ReturnType<typeof createArchiveSync> | null = null

/** 旧站点向新站点单向广播点位存档；新站点由用户手动触发同步后接收并合并。 */
export function useArchiveSync() {
  if (!sharedArchiveSync) {
    sharedArchiveSync = createArchiveSync()
  }
  return sharedArchiveSync
}
