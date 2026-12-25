<template>
  <EmailScroll ref="scroll" :type="type" :get-email-list="getEmailList" :email-delete="emailDelete"
               :email-read="emailRead" :show-unread="inbox" :show-status="!inbox"
               :star-add="starAdd" :star-cancel="starCancel"
               :time-sort="timeSort" :filtered="filtered" :unread-only="unreadOnly"
               @reset-filters="reset" @jump="jumpContent">
    <template #filters>
      <div class="mail-filters" role="search">
        <el-input v-model="input" clearable :maxlength="100" :placeholder="t('mailSearch')"
                  :aria-label="t('mailSearch')" @input="scheduleSearch" @clear="applySearch"
                  @keydown.enter.prevent="!$event.isComposing && applySearch()" @keydown.esc.stop="reset">
          <template #prefix><Icon icon="iconoir:search" width="18" /></template>
        </el-input>
        <button v-if="inbox" type="button" :aria-pressed="unreadOnly" @click="unreadOnly = !unreadOnly; applySearch()">
          <span class="dot"></span>{{ t('mailUnread') }}
        </button>
        <button type="button" :aria-pressed="hasAttachment" @click="hasAttachment = !hasAttachment; applySearch()">
          <Icon icon="solar:paperclip-rounded-2-bold" width="15" />{{ t('mailWithFiles') }}
        </button>
      </div>
    </template>
    <template #first>
      <button type="button" class="mail-tool" :aria-label="sortLabel" :title="sortLabel" @click="timeSort = 1 - timeSort">
        <Icon :icon="timeSort ? 'material-symbols-light:timer-arrow-up-outline' : 'material-symbols-light:timer-arrow-down-outline'" width="26" />
      </button>
    </template>
  </EmailScroll>
</template>

<script setup>
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRouter} from 'vue-router'
import {Icon} from '@iconify/vue'
import EmailScroll from '@/components/email-scroll/index.vue'
import {useAccountStore} from '@/store/account.js'
import {useEmailStore} from '@/store/email.js'
import {emailDelete, emailLatest, emailList, emailRead} from '@/request/email.js'
import {starAdd, starCancel} from '@/request/star.js'
import {useLatestMail} from './useLatestMail.js'

const props = defineProps({ type: { type: String, required: true } })
const inbox = props.type === 'email'
const storeKey = inbox ? 'emailScroll' : 'sendScroll'
const { t } = useI18n()
const router = useRouter()
const account = useAccountStore()
const store = useEmailStore()
const scroll = ref(null)
const input = ref('')
const q = ref('')
const unreadOnly = ref(false)
const hasAttachment = ref(false)
const timeSort = ref(0)
const sortLabel = computed(() => t(timeSort.value ? 'mailNewest' : 'mailOldest'))
const filtered = computed(() => !!q.value || unreadOnly.value || hasAttachment.value)
let timer

function scheduleSearch(value) {
  clearTimeout(timer)
  if (!value) return applySearch()
  timer = setTimeout(applySearch, 350)
}

function applySearch() {
  clearTimeout(timer)
  q.value = input.value.trim()
}

function reset() {
  input.value = ''
  unreadOnly.value = hasAttachment.value = false
  applySearch()
}

onMounted(() => { store[storeKey] = scroll.value })
onUnmounted(() => {
  clearTimeout(timer)
  store[storeKey] = null
})

watch([() => account.currentAccountId, timeSort, q, unreadOnly, hasAttachment], () => scroll.value?.refreshList())

function getEmailList(emailId, size, signal, exactId) {
  return emailList({
    accountId: account.currentAccountId, allReceive: account.currentAccount.allReceive,
    emailId, size, timeSort: timeSort.value, type: inbox ? 0 : 1, full: exactId ? 1 : 0, exactId,
    q: q.value || undefined, unreadOnly: unreadOnly.value ? 1 : undefined,
    hasAttachment: hasAttachment.value ? 1 : undefined,
  }, signal)
}

if (inbox) {
  useLatestMail(scroll, () => !filtered.value, id => emailLatest(id, account.currentAccountId, account.currentAccount.allReceive))
}

function jumpContent(email) {
  store.contentData = {
    email, delType: 'logic', showUnread: inbox, showStar: true, showReply: true,
  }
  router.push('/mail')
}

</script>

<style scoped lang="scss">
.mail-filters {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 15px 4px;
  background: var(--card);
  .el-input { flex: 1; min-width: 0; }
  :deep(.el-input__wrapper) {
    background: var(--bg);
    min-height: 38px;
    border-radius: 12px;
    --el-input-placeholder-color: var(--text-2);
  }
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 13px;
    white-space: nowrap;
    background: var(--card);
    border: 1px solid var(--separator);
    border-radius: 20px;
    color: var(--text-2);
    cursor: pointer;
    font-size: 13px;
    &:hover, &[aria-pressed=true] {
      border-color: var(--accent);
      color: var(--accent-ink);
      background: var(--accent-soft);
    }
  }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
  @media (max-width: 767px) {
    padding: 10px 12px 2px;
    gap: 6px;
    button { padding: 0 10px; gap: 4px; }
  }
  @media (max-width: 480px) {
    button { padding: 0 8px; font-size: 12px; }
    button :is(svg, .dot) { display: none; }
  }
}
</style>
