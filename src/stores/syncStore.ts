import { defineStore } from 'pinia'
import { legacySite } from 'src/shared/buildEnv'
import { computed } from 'vue'

/** 旧站点到当前站点的单向点位存档同步状态。 */
export const useSyncStore = defineStore('sync', () => {
  const currentSite = window.location.host.toLowerCase()
  const needsArchiveSync = computed(() => {
    const site = legacySite?.trim().toLowerCase()
    return !!site && currentSite !== site
  })

  return {
    currentSite,
    needsArchiveSync,
  }
})
