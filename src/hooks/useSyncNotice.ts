import { useQuasar } from 'quasar'
import { useArchiveSync } from 'src/hooks/useArchiveSync'
import { useSyncStore } from 'src/stores/syncStore'

/** 进入接收端时说明旧站点本地点位的手动单向同步方式。 */
export function useSyncNotice() {
  const $q = useQuasar()
  const syncStore = useSyncStore()
  const { syncFromLegacy } = useArchiveSync()

  function showNotice() {
    if (!syncStore.isReceiver) {
      return
    }
    $q.dialog({
      title: '旧站点点位同步说明',
      html: true,
      message: `
        <div>如需迁移旧站点的标记点位，点击「立即同步」，或稍后点击页面左上角的「同步旧站点点位」。</div>
        <div class="q-mt-sm">同步仅单向合并本地标记，与登录和云端存档无关。</div>
      `,
      ok: { label: '立即同步' },
      cancel: { label: '稍后同步' },
      persistent: true,
    }).onOk(() => {
      syncFromLegacy()
    })
  }

  return {
    showNotice,
  }
}
