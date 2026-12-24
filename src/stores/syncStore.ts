import { defineStore } from 'pinia'
import { legacySite, newSite } from 'src/shared/buildEnv'
import { computed } from 'vue'

function compareHost(host: string) {
  // 本地回环地址与 localhost 视为同一站点，避免开发测试时因访问形式不同漏判
  return host.toLowerCase().replace(/^(?:127\.0\.0\.1|\[?::1\]?)(?=:|$)/, 'localhost')
}

/** 旧站点到当前站点的单向点位存档同步角色。 */
export const useSyncStore = defineStore('sync', () => {
  const currentSite = compareHost(window.location.host)

  // 发送端：配置了旧站点且当前站点即旧站点
  const isSender = computed(() => !!legacySite && currentSite === compareHost(legacySite))
  // 接收端：配置了旧站点与新站点且当前站点即新站点
  const isReceiver = computed(() => !!legacySite && !!newSite && currentSite === compareHost(newSite))

  return {
    currentSite,
    isSender,
    isReceiver,
  }
})
