<template>
  <emailScroll ref="scroll"
               :allow-star="false"
               :getEmailList="getEmailList"
               @jump="jumpContent"
               actionLeft="6px"
               :show-account-icon="false"
               :show-first-loading="false"
               :showStar="false"
               @delete-draft="deleteDraft"
               :type="'draft'"
  >
    <template #name="props">
      <span class="send-email">{{ props.email.receiveEmail?.join(',') || '(' + $t('noRecipient') + ')' }}</span>
    </template>
    <template #subject="props">
      {{ props.email.subject || '(' + $t('noSubject') + ')' }}
    </template>
  </emailScroll>
</template>

<script setup>
import emailScroll from "@/components/email-scroll/index.vue"
import {ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {deleteDrafts, loadDraft} from "@/utils/compose.js";
import {useUiStore} from "@/store/ui.js";
import {userDraftStore} from "@/store/draft.js";
import db from "@/db/db.js"

defineOptions({
  name: 'draft'
})

const draftStore = userDraftStore();
const uiStore = useUiStore();
const {t} = useI18n()
const scroll = ref()

watch(() => draftStore.refreshList, () => scroll.value?.refreshList())

async function getEmailList() {
  try {
    const list = await db.value.draft.orderBy('createTime').reverse().toArray()
    return {list, total: list.length}
  } catch (error) {
    ElMessage.error(t('draftReadError'))
    throw error
  }
}

async function deleteDraft(draftIds) {
  try {
    await deleteDrafts(db.value, draftIds)
    draftStore.refreshList++
  } catch {
    ElMessage.error(t('draftDeleteError'))
  }
}

async function jumpContent(email) {
  try {
    const draft = await loadDraft(db.value, email.draftId)
    uiStore.writerRef.openDraft(draft)
  } catch {
    ElMessage.error(t('draftReadError'))
  }
}

</script>
<style>
.send-email {
  font-weight: normal;
}
</style>
