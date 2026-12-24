import { useQuasar } from 'quasar'
import { useArchiveSync } from 'src/hooks/useArchiveSync'
import { maintenanceEnd, newSiteUrl } from 'src/shared/buildEnv'
import { useSyncStore } from 'src/stores/syncStore'
import { formatTimestamp, toUnixSeconds } from 'src/utils/time'
import { onScopeDispose } from 'vue'

/** 发送端维护通知，提示旧站点结束维护时间与新站点入口。 */
export function useMaintenanceNotice() {
  const $q = useQuasar()
  const syncStore = useSyncStore()
  const { openNewSite } = useArchiveSync()

  function onEntryClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null
    if (!target?.closest('[data-archive-sync-entry]')) {
      return
    }
    event.preventDefault()
    openNewSite()
  }

  document.addEventListener('click', onEntryClick)
  onScopeDispose(() => document.removeEventListener('click', onEntryClick))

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
        <div class="q-mt-sm"><a class="text-teal cursor-pointer" data-archive-sync-entry>前往新站点</a></div>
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
