import {onActivated, onDeactivated, ref, watch} from 'vue'
import {useDocumentVisibility} from '@vueuse/core'
import {useSettingStore} from '@/store/setting.js'

// A refreshed list gets a new cursor object, even when the largest ID is unchanged.
export function useLatestMail(scroll, enabled, fetchLatest) {
  const settings = useSettingStore()
  const visibility = useDocumentVisibility()
  const active = ref(true)
  onActivated(() => { active.value = true })
  onDeactivated(() => { active.value = false })

  watch(() => [active.value && visibility.value === 'visible' && enabled(),
    settings.settings.autoRefresh, scroll.value?.latestEmail], ([ready, interval, cursor], _, cleanup) => {
    if (!ready || !(interval > 1) || cursor?.emailId == null) return
    let stopped = false
    let timer = setTimeout(poll, interval * 1000)
    cleanup(() => {
      stopped = true
      clearTimeout(timer)
    })
    async function poll() {
      try {
        if (scroll.value.followLoading) return
        const list = await fetchLatest(cursor.emailId)
        if (stopped || scroll.value?.followLoading || cursor !== scroll.value?.latestEmail || !enabled()) return
        // The latest endpoints cap results at 20. Start over before advancing past a gap.
        if (list.length >= 20) return scroll.value.refreshList()
        for (const item of list) scroll.value.addItem(item)
      } catch (e) {
        if (stopped) return
        if (e.code === 401 || e.code === 403) stopped = true
        console.error(e)
      } finally {
        if (!stopped) timer = setTimeout(poll, interval * 1000)
      }
    }
  }, { immediate: true })
}
