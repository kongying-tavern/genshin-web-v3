import type { InjectionKey, Ref } from 'vue'
import { inject } from 'vue'

/** 地区选择器在窄屏下的远程挂载点，由 ItemSelector 挂载、AreaSelector 使用。 */
export type AreaMountRef = Ref<HTMLElement | null>

export const areaMountKey: InjectionKey<AreaMountRef> = Symbol('areaMount')

export function useAreaMount(): AreaMountRef {
  const mount = inject(areaMountKey)
  if (!mount) {
    throw new Error('地区挂载点尚未提供，请在地图页的后代组件中调用')
  }
  return mount
}
