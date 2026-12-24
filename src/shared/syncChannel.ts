import type { MarkedLayerId } from 'src/utils/storage'
import { newSiteUrl } from 'src/shared/buildEnv'
import { getMarkedLayers, getMarkedTimeLayers } from 'src/utils/storage'

/** 存档同步 postMessage 协议标识。 */
export const archiveSyncType = 'kyjg:archive-sync'
export const archiveSyncRequestType = 'kyjg:archive-sync-request'

export interface ArchiveSyncPayload {
  type: typeof archiveSyncType
  markedLayers: MarkedLayerId[]
  markedTimeLayers: Record<string, unknown>
}

export interface ArchiveSyncTarget {
  window: Window
  origin: string
}

const openedWindows = new Set<Window>()

/** 登记由发送端打开的新站点窗口，供后续广播使用。 */
export function registerArchiveSyncWindow(target: Window | null): void {
  if (target) {
    openedWindows.add(target)
  }
}

function collectWindows(): Window[] {
  const windows = new Set<Window>()
  if (window.parent !== window) {
    windows.add(window.parent)
  }
  if (window.opener && window.opener !== window) {
    windows.add(window.opener)
  }
  for (const target of openedWindows) {
    if (target === window) {
      continue
    }
    if (target.closed) {
      openedWindows.delete(target)
      continue
    }
    windows.add(target)
  }
  return [...windows]
}

/** 解析发送端消息的所有目标窗口，覆盖 iframe 与独立标签页。 */
export function resolveArchiveSyncTargets(): ArchiveSyncTarget[] {
  const origin = newSiteUrl
  if (!origin) {
    return []
  }
  return collectWindows().map(target => ({ window: target, origin }))
}

/** 构造定向回发目标，用于响应接收端的就绪请求。 */
export function archiveSyncTargetFor(target: Window | null): ArchiveSyncTarget | null {
  if (!newSiteUrl || !target || target === window || target.closed) {
    return null
  }
  return { window: target, origin: newSiteUrl }
}

/** 收集当前本地点位存档，构造同步消息。 */
export function createArchiveSyncPayload(): ArchiveSyncPayload {
  const rawTimeLayers = getMarkedTimeLayers()
  const markedTimeLayers = rawTimeLayers && typeof rawTimeLayers === 'object' && !Array.isArray(rawTimeLayers)
    ? rawTimeLayers as Record<string, unknown>
    : {}
  return {
    type: archiveSyncType,
    markedLayers: getMarkedLayers(),
    markedTimeLayers,
  }
}

/** 校验同步消息载荷结构。 */
export function isArchiveSyncPayload(data: unknown): data is ArchiveSyncPayload {
  const value = data as { type?: unknown, markedLayers?: unknown, markedTimeLayers?: unknown } | null
  return value?.type === archiveSyncType
    && Array.isArray(value.markedLayers)
    && value.markedTimeLayers != null
    && typeof value.markedTimeLayers === 'object'
}

/** 归一化站点 origin，本地回环地址与 localhost 视为同一站点。 */
export function compareSyncOrigin(origin: string): string {
  return origin.replace(/^(https?:\/\/)(?:127\.0\.0\.1|\[?::1\]?)(?=:|$)/, '$1localhost')
}

/** 校验同步消息是否来自预期站点与预期窗口。 */
export function isArchiveSyncEvent(
  event: MessageEvent,
  expectedOrigin: string,
  type: string,
  expectedSource?: Window | null,
): boolean {
  const data = event.data as { type?: unknown } | null
  return compareSyncOrigin(event.origin) === compareSyncOrigin(expectedOrigin)
    && (expectedSource === undefined || event.source === expectedSource)
    && data?.type === type
}
