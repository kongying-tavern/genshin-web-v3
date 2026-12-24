import { defineStore } from 'pinia'
import { legacySite, newSite } from 'src/shared/buildEnv'
import { compareSyncOrigin } from 'src/shared/syncChannel'
import { computed, ref } from 'vue'

/** 旧站点到当前站点的单向点位存档同步角色。 */
export const useSyncStore = defineStore('sync', () => {
  const currentSite = compareSyncOrigin(window.location.origin)

  // 发送端：配置了旧站点且当前站点即旧站点
  const isSender = computed(() => !!legacySite && currentSite === compareSyncOrigin(legacySite))
  // 接收端：配置了旧站点与新站点且当前站点即新站点
  const isReceiver = computed(() => !!legacySite && !!newSite && currentSite === compareSyncOrigin(newSite))
  const synced = ref(false)

  function markSynced() {
    synced.value = true
  }

  return {
    currentSite,
    isSender,
    isReceiver,
    synced,
    markSynced,
  }
})
