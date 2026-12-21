import type { ChangeItem } from 'src/types'
import type { InjectionKey } from 'vue'
import { inject } from 'vue'

/** 云端存档中用于恢复标记点位的载荷。 */
export interface SavePayload {
  files: {
    Data_KYJG: { content: string }
  }
  [key: string]: unknown
}

/** 由地图页组装、供子组件 hook 直接调用的地图命令。 */
export interface MapCommands {
  switchLayerGroup: (change: ChangeItem) => void
  applySaveData: (save: SavePayload) => void
}

export const mapCommandsKey: InjectionKey<MapCommands> = Symbol('mapCommands')

/** 取地图命令；必须在地图页的后代组件 setup 中调用。 */
export function useMapCommands(): MapCommands {
  const commands = inject(mapCommandsKey)
  if (!commands) {
    throw new Error('地图命令尚未提供，请在地图页的后代组件中调用')
  }
  return commands
}
