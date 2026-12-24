import { useQuasar } from 'quasar'
import { useSyncStore } from 'src/stores/syncStore'

/** 进入页面时提示旧站点点位存档的单向合并。 */
export function useSyncNotice() {
  const $q = useQuasar()
  const syncStore = useSyncStore()

  function showNotice() {
    if (!syncStore.needsArchiveSync) {
      return
    }
    $q.dialog({
      title: '存档数据同步说明',
      html: true,
      message: `
        <div>欢迎使用新地图站点。</div>
        <div class="q-mt-sm">你此前在旧站点保存的点位存档会单向同步到当前站点，并合并进当前站点的存档中，无需手动迁移。</div>
        <div class="q-mt-sm">同步仅从旧站点流向当前站点，当前站点的数据不会回写至旧站点。</div>
      `,
      ok: { label: '我知道了' },
      persistent: true,
    })
  }

  return {
    showNotice,
  }
}
