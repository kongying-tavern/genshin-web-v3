import { defineStore } from 'pinia'
import { legacySite } from 'src/shared/buildEnv'
import { computed } from 'vue'

/** 旧站点到当前站点的单向点位存档同步角色。 */
export const useSyncStore = defineStore('sync', () => {
  const currentSite = window.location.host.toLowerCase()
  const site = legacySite?.trim().toLowerCase()

  // 发送端：当前站点即旧站点
  const isSender = computed(() => !!site && currentSite === site)
  // 接收端：配置了旧站点且当前站点不是旧站点
  const isReceiver = computed(() => !!site && currentSite !== site)

  return {
    currentSite,
    isSender,
    isReceiver,
  }
})
