import { computed } from 'vue'

export const isOfficialClient = computed(() => {
  const ua = (window?.navigator?.userAgent || '').trim()
  if (!ua) {
    return false
  }

  if (/FusionWeb/iu.test(ua)) {
    return false
  }

  return true
})
