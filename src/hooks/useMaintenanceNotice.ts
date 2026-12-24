import { useQuasar } from 'quasar'
import { maintenanceEnd, newSiteUrl } from 'src/shared/buildEnv'
import { useSyncStore } from 'src/stores/syncStore'
import { formatTimestamp, toUnixSeconds } from 'src/utils/time'

/** 发送端维护通知，提示旧站点结束维护时间与新站点入口。 */
export function useMaintenanceNotice() {
  const $q = useQuasar()
  const syncStore = useSyncStore()

  function showNotice() {
    if (!syncStore.isSender || !maintenanceEnd || !newSiteUrl || toUnixSeconds(maintenanceEnd) == null) {
      return
    }
    const endTime = formatTimestamp(maintenanceEnd, 'YYYY年M月D日 HH:mm')
    $q.dialog({
      title: '站点维护通知',
      html: true,
      message: `
        <div>当前站点将于 ${endTime}（北京时间 UTC+8）结束维护，请尽快转到新站点继续访问。</div>
        <div class="q-mt-sm"><a class="text-teal" href="${newSiteUrl}" target="_blank" rel="noopener noreferrer">前往新站点</a></div>
        <div class="q-mt-sm">你在旧站点保存的点位存档会单向合并到新站点，无需手动迁移。</div>
      `,
      ok: { label: '我知道了' },
      persistent: true,
    })
  }

  return {
    showNotice,
  }
}
