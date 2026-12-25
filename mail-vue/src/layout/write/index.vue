<template>
  <div class="send" v-show="show">
    <div class="write-box" :inert="closing" role="dialog" aria-modal="true" :aria-label="t('send')">
      <div class="title">
        <div class="title-left">
          <span class="title-text">
            <Icon icon="hugeicons:quill-write-01" width="28" height="28"/>
          </span>
          <span class="sender">{{ $t('sender') }}:</span>
          <span class="sender-name">{{ form.name }}</span>
          <span class="send-email" :title="form.sendEmail">&lt;{{ form.sendEmail }}&gt;</span>
        </div>
        <el-button type="primary" link class="save-draft" :loading="saving" :disabled="readingFiles"
                   :title="`${t('saveDraft')} (Ctrl/⌘+S)`" @click="saveCurrentDraft()">
          {{ t('saveDraft') }}
        </el-button>
        <button type="button" class="icon-button" :aria-label="t('close')" @click="close" :disabled="readingFiles || saving">
          <Icon icon="material-symbols-light:close-rounded" width="22" height="22"/>
        </button>
      </div>
      <div class="container">
        <el-input-tag ref="recipientInput" @add-tag="addTagChange" tag-type="primary" @input="inputChange"
                      :aria-label="t('recipient')" size="default" v-model="form.receiveEmail">
          <template #tag="{value}">
            <span :class="{'invalid-recipient': !isEmail(value)}" :title="isEmail(value) ? value : t('invalidRecipient')">{{ value }}</span>
          </template>
          <template #prefix>
            <div class="item-title" >{{ $t('recipient') }}</div>
            <el-select
                ref="mySelect"
                class="write-select"
                popper-class="write-select"
                :show-arrow="false"
                :no-match-text="' '"
                :no-data-text="' '"
                @visible-change="selectStatusChange"
                @change="selectChange"
            >
              <el-option
                  v-for="item in selectRecipientList"
                  :key="item"
                  :label="item"
                  :value="item"
                  style="color: #999896;"
              />
            </el-select>
          </template>
          <template #suffix>
            <button type="button" class="icon-button add-contact" :aria-label="t('recentContacts')" @click.stop="openContacts">
              <Icon icon="fa7-solid:user-plus" width="20" height="20" />
            </button>
          </template>
        </el-input-tag>
        <el-input v-model="form.subject" :placeholder="t('subject')" />
        <tinyEditor ref="editor" @focus="focusChange" @save="saveCurrentDraft()" />
        <div class="button-item">
          <button type="button" class="icon-button" @click="chooseFile" :aria-label="t('attachments')" :disabled="readingFiles || saving">
            <Icon icon="iconamoon:attachment-fill" width="24" height="24"/>
          </button>
          <button type="button" class="icon-button" @click="clearContent" :aria-label="t('clear')" :disabled="readingFiles || saving">
            <Icon icon="icon-park-outline:clear-format" width="24" height="24"/>
          </button>
          <div v-if="form.attachments.length" class="att-list">
            <div class="att-item" v-for="(item,index) in form.attachments" :key="index">
              <Icon v-bind="getIconByName(item.filename)"/>
              <span class="att-filename" :title="item.filename">{{ item.filename }}</span>
              <span class="att-size">{{ formatBytes(item.size) }}</span>
              <button type="button" class="icon-button" :aria-label="`${t('delete')} ${item.filename}`" @click="delAtt(index)">
                <Icon icon="material-symbols-light:close-rounded" width="22" height="22"/>
              </button>
            </div>
          </div>
          <div class="send-actions">
            <el-select v-if="settingStore.settings.hasSelfSmtp" v-model="form.sendChannel" size="small"
                       style="width: 118px;" :title="t('sendChannel')">
              <el-option :label="t('defaultChannel')" value="default"/>
              <el-option :label="t('selfSmtpChannel')" value="self"/>
            </el-select>
            <el-button type="primary" @click="sendEmail" :loading="readingFiles" :disabled="saving">
              {{ t(form.sendType || 'send') }}
            </el-button>
          </div>
        </div>
      </div>
    </div>
    <el-dialog top="10vh" v-model="showContacts" @closed="clearSelectContact" :title="t('recentContacts')">
      <el-table ref="contactsTabRef" row-key="email" :data="contacts" style="height: min(445px, 55dvh)">
        <el-table-column type="selection" width="32" />
        <el-table-column property="email" :label="t('emailAccount')" >
          <template #default="props">
            <div class="email-row">{{ props.row.email }}</div>
          </template>
        </el-table-column>
        <el-table-column width="55" label="" >
          <template #default>
            <div style="display: flex;">
              <Icon icon="mage:user" style="color: var(--el-text-color-primary)" width="22" height="22" color="#606266" />
            </div>
          </template>
        </el-table-column>
      </el-table>
      <div class="contacts-bottom">
        <el-button type="default" @click="deleteContact">{{t('clear')}}</el-button>
        <el-button type="primary" @click="chooseContact">{{t('selectContacts')}}</el-button>
      </div>
    </el-dialog>
  </div>
</template>
<script setup>
import tinyEditor from '@/components/tiny-editor/index.vue'
import {h, nextTick, onMounted, onUnmounted, reactive, ref, computed} from "vue";
import {Icon} from "@iconify/vue";
import {useUserStore} from "@/store/user.js";
import {emailSend} from "@/request/email.js";
import {isEmail} from "@/utils/verify-utils.js";
import {useAccountStore} from "@/store/account.js";
import {useEmailStore} from "@/store/email.js";
import {fileToBase64, formatBytes} from "@/utils/file-utils.js";
import {
  composeForm, deleteDrafts, hasDraftContent, isSaveShortcut, isUnchangedQuote, MAX_ATTACHMENTS,
  normalizeRecipients, readAttachments, saveDraft, sendError
} from "@/utils/compose.js";
import {getIconByName} from "@/utils/icon-utils.js";
import sendPercent from "@/components/send-percent/index.vue"
import {toOssDomain} from "@/utils/convert.js";
import {formatDetailDate} from "@/utils/day.js";
import {useSettingStore} from "@/store/setting.js";
import {userDraftStore} from "@/store/draft.js";
import {useWriterStore} from "@/store/writer.js";
import db from "@/db/db.js";
import dayjs from "dayjs";
import {escape} from 'lodash-es';
import {useI18n} from "vue-i18n";
import router from "@/router/index.js";
import {ElMessageBox} from "element-plus";

defineExpose({
  open,
  openReply,
  openForward,
  openDraft
})

const {t} = useI18n()
const writerStore = useWriterStore();
const draftStore = userDraftStore()
const settingStore = useSettingStore()
const emailStore = useEmailStore();
const accountStore = useAccountStore()
const editor = ref({})
const userStore = useUserStore();
const show = ref(false);
const percent = ref(0)
let sending = false
const saving = ref(false)
const closing = ref(false)
const readingFiles = ref(false)
const recipientInput = ref()
let confirming = false
const contactsTabRef = ref({})
const showContacts = ref(false)
const mySelect = ref()
let selectStatus = false
let backReply = null
const form = reactive(composeForm())

const selectRecipientList = ref([])

const contacts = computed(() => writerStore.sendRecipientRecord.map(item => ({email: item})))

function openContacts() {
  showContacts.value = true
  nextTick(() => {
    contacts.value.forEach(item => {
      if (form.receiveEmail.includes(item.email)) contactsTabRef.value.toggleRowSelection(item, true)
    })
  })
}

function deleteContact() {
  ElMessageBox.confirm(t('confirmDeletionOfContacts'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning'
  }).then(() => {
    const contactList = contactsTabRef.value.getSelectionRows().map(item => item.email);
    form.receiveEmail = form.receiveEmail.filter(item => !contactList.includes(item));
    writerStore.sendRecipientRecord = writerStore.sendRecipientRecord.filter(item => !contactList.includes(item));
  }, () => {})
}

function chooseContact() {

  const contactList = contactsTabRef.value.getSelectionRows().map(item => item.email);
  contactList.forEach(item => {
    if (!form.receiveEmail.includes(item)) {
      form.receiveEmail.push(item);
    }
  })

  form.receiveEmail = form.receiveEmail.filter(item => {
    return contactList.includes(item) || !writerStore.sendRecipientRecord.includes(item);
  });

  showContacts.value = false
}

function clearSelectContact() {
  contactsTabRef.value.clearSelection();
}

function selectChange(value) {
  // Blurring the input while choosing a suggestion may have committed its prefix.
  recipientInput.value.blur()
  const last = form.receiveEmail.at(-1)
  if (last && !isEmail(last) && value.startsWith(last)) form.receiveEmail.pop()
  if (!form.receiveEmail.includes(value)) form.receiveEmail.push(value)
}

function selectStatusChange(status) {
  selectStatus = status
}

const openSelect = () => {
  mySelect.value.toggleMenu()
}

function inputChange(value) {

  selectRecipientList.value = writerStore.sendRecipientRecord.filter(item => value && !form.receiveEmail.includes(item) && item.startsWith(value)).slice(0, 10);

  if (!selectStatus && selectRecipientList.value.length > 0) {
    openSelect()
  }

  if (selectStatus && selectRecipientList.value.length === 0) {
    openSelect()
  }

}

function addTagChange(value) {
  form.receiveEmail = normalizeRecipients(form.receiveEmail)
  if (selectStatus && isEmail(value)) openSelect()
}

function clearContent() {
  if (readingFiles.value || saving.value) return
  confirming = true
  ElMessageBox.confirm(t('clearContentConfirm'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning'
  }).then(() => resetForm(true), () => {}).finally(() => { confirming = false })

}

function delAtt(index) {
  form.attachments.splice(index, 1);
}

function chooseFile() {
  if (readingFiles.value || saving.value) return
  const doc = document.createElement("input")
  doc.setAttribute("type", "file")
  doc.multiple = true;
  doc.onchange = async (e) => {
    const files = e.target.files
    if (!show.value || saving.value || !files?.length) return
    if (files.length + form.attachments.length > MAX_ATTACHMENTS) {
      ElMessage.warning(t('attLimit'))
      return
    }
    readingFiles.value = true
    try {
      form.attachments.push(...await readAttachments(files, fileToBase64))
    } catch {
      ElMessage.error(t('attachmentReadError'))
    } finally {
      readingFiles.value = false
    }
  }
  doc.click()
}

function syncEditor() {
  recipientInput.value.blur()
  form.content = editor.value.getContent()
  form.text = editor.value.getText() ?? form.text
}

async function sendEmail() {
  if (sending || saving.value || readingFiles.value || !show.value) return
  syncEditor()

  const error = sendError(form)
  if (error) {
    ElMessage({message: t(error), type: 'error', plain: true})
    return
  }

  const percentMessage = ElMessage({
    message: () => h(sendPercent, {value: percent.value, desc: t('sending')}),
    plain: true,
    duration: 0,
    customClass: 'message-bottom'
  })

  sending = true
  show.value = false
  const draftDb = db.value
  const {draftId, ...message} = composeForm(form)
  try {
    await emailSend(message, ({loaded, total}) => {
      if (total) percent.value = Math.round(loaded * 98 / total)
    })
  } catch (e) {
    show.value = true
    ElNotification({
      title: t('sendFailMsg'),
      type: e?.code === 403 ? 'warning' : 'error',
      message: h('span', {style: 'color: var(--el-color-primary)'}, e?.message || t('reqFailErrorMsg')),
      position: 'bottom-right'
    })
    // Keep the editor available for recovery if local storage is also unavailable.
    if ((e?.code === 401 || e?.response?.status === 401) && await saveCurrentDraft(true)) {
      localStorage.removeItem('token');
      router.replace('/login');
    }
    return
  } finally {
    percentMessage.close()
    percent.value = 0
    sending = false
  }

  // Only the request above can fail the send. A local error must not prompt a resend.
  resetForm()
  ElNotification({
    title: t('sendSuccessMsg'),
    type: 'success',
    message: h('span', {style: 'color: var(--el-color-primary)'}, message.subject),
    position: 'bottom-right'
  })
  if (draftId != null) {
    try {
      await deleteDrafts(draftDb, [draftId])
      draftStore.refreshList++
    } catch {
      ElMessage.warning(t('draftDeleteError'))
    }
  }
  emailStore.sendScroll?.refreshList()
  userStore.refreshUserInfo()
  addRecipientRecord(message.receiveEmail)
}

function addRecipientRecord(recipients) {
  writerStore.sendRecipientRecord = writerStore.sendRecipientRecord.filter(
      email => !recipients.includes(email)
  );

  writerStore.sendRecipientRecord.unshift(...recipients);
  writerStore.sendRecipientRecord = writerStore.sendRecipientRecord.slice(0, 500);
}

function resetForm(keepSender = false) {
  const {name, sendEmail, accountId, sendChannel, draftId} = form
  Object.assign(form, composeForm(keepSender ? {name, sendEmail, accountId, sendChannel, draftId} : {}))
  selectRecipientList.value = []
  backReply = null
  editor.value?.resetContent()
}

function focusChange() {
  if (selectStatus) openSelect()
}

function openForward(email) {
  if (!open()) return
  form.subject = email.subject || ''
  form.sendType = 'forward'
  setQuote(quotedBody(email))
}

function openReply(email) {
  if (!open()) return
  const subject = email.subject || ''
  form.receiveEmail.push(email.sendEmail)
  form.subject = /^(Re|回复)[:：]/i.test(subject) ? subject : 'Re: ' + subject
  form.sendType = 'reply'
  form.emailId = email.emailId

  setQuote(`
    <div></div>
    <div>
    <br>
        ${formatDetailDate(email.createTime)} ${escape(email.name)} &lt;${escape(email.sendEmail)}&gt; ${t('wrote')}:
    </div>
    <blockquote class="mceNonEditable" style="margin: 0 0 0 0.8ex;border-left: 1px solid rgb(204,204,204);padding-left: 1ex;">
      <article>${quotedBody(email)}</article>
    </blockquote>`)
}

function setQuote(content) {
  editor.value.resetContent(content)
  syncEditor()
  backReply = composeForm(form)
}

function quotedBody({content, text}) {
  if (!content) return `<pre style="font-family: inherit;word-break: break-word;white-space: pre-wrap;margin: 0">${escape(text)}</pre>`
  const domain = settingStore.settings.r2Domain;
  return content.replace(/{{domain}}/g, toOssDomain(domain) + '/');
}

function canOpen() {
  if (sending) ElMessage.warning(t('sendingErrorMsg'))
  return !sending && !show.value
}

function open() {
  if (!canOpen()) return false
  form.sendChannel = settingStore.settings.hasSelfSmtp ? 'self' : 'default'
  if (!accountStore.currentAccount.email) {
    form.sendEmail = userStore.user.email;
    form.accountId = userStore.user.account.accountId;
    form.name = userStore.user.name;
  } else {
    form.sendEmail = accountStore.currentAccount.email;
    form.accountId = accountStore.currentAccount.accountId;
    form.name = accountStore.currentAccount.name;
  }
  show.value = true;
  editor.value.focus()
  return true
}

function openDraft(draft) {
  if (!canOpen()) return
  Object.assign(form, composeForm(draft))
  if (!settingStore.settings.hasSelfSmtp) form.sendChannel = 'default'
  editor.value.resetContent(form.content)
  show.value = true;
  editor.value.focus()
}

const handleKeyDown = (event) => {
  if (!show.value || event.defaultPrevented || event.isComposing || showContacts.value || confirming) return
  if (isSaveShortcut(event)) {
    event.preventDefault()
    if (!event.repeat) saveCurrentDraft()
  } else if (event.key === 'Escape' && !selectStatus) {
    close()
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});

function dismiss() {
  show.value = false
  resetForm()
}

async function saveCurrentDraft(andClose = false) {
  if (!show.value || saving.value || readingFiles.value || confirming) return
  syncEditor()
  if (!hasDraftContent(form)) {
    ElMessage.warning(t('emptyContentMsg'))
    return
  }
  saving.value = true
  closing.value = andClose
  try {
    const now = dayjs().utc().format('YYYY-MM-DD HH:mm:ss')
    form.draftId = await saveDraft(db.value, form, now)
    draftStore.refreshList++
    if (andClose) dismiss()
    else ElMessage.success(t('saveSuccessMsg'))
    return true
  } catch {
    ElMessage.error(t('draftSaveError'))
    return false
  } finally {
    saving.value = false
    closing.value = false
  }
}

async function close() {
  if (!show.value || saving.value || readingFiles.value || confirming || showContacts.value) return
  syncEditor()
  if (selectStatus) openSelect()
  if (!hasDraftContent(form)) return dismiss()
  if (form.draftId != null) return saveCurrentDraft(true)
  if (isUnchangedQuote(form, backReply)) return dismiss()

  confirming = true
  try {
    await ElMessageBox.confirm(t('saveDraftConfirm'), {
      confirmButtonText: t('saveDraft'),
      cancelButtonText: t('discardDraft'),
      type: 'warning',
      distinguishCancelAndClose: true
    })
  } catch (action) {
    if (action === 'cancel') dismiss()
    return
  } finally {
    confirming = false
  }
  await saveCurrentDraft(true)
}

</script>
<style>
.write-select .el-select-dropdown__list {
  padding: 4px 4px !important;
}
.write-select .el-select-dropdown__item {
  padding: 0 10px 0 10px;
}

.write-select .el-select-dropdown {
  min-width: 0 !important;
}
</style>
<style scoped lang="scss">
.send {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;

  .icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    padding: 0;
    width: 36px;
    height: 36px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    cursor: pointer;
    color: var(--text-2);
    &:hover { color: var(--accent-ink); background: var(--accent-soft); }
    &:disabled { opacity: .5; cursor: wait; }
    &.add-contact { height: 28px; width: 28px; }
  }

  .write-box {
    background: var(--card);
    width: min(900px, calc(100% - 80px));
    box-shadow: var(--shadow-md);
    border: 1px solid var(--separator);
    transition: var(--el-transition-duration);
    padding: 0;
    border-radius: 14px;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    overflow: hidden;
    @media (max-width: 1024px) {
      width: 100%;
      height: 100%;
      border-radius: 0;
      border: 0;
    }

    @media (min-width: 1025px) {
      height: min(720px, calc(100vh - 60px));
    }

    .title {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      border-bottom: 1px solid var(--separator);

      .title-left {
        min-width: 0;
        align-items: center;
        display: grid;
        grid-template-columns: auto auto minmax(0, auto) minmax(0, 1fr);
      }

      .save-draft {
        margin: 0 12px 0 auto;
        padding-left: 8px;
        flex-shrink: 0;
      }

      .sender {
        margin-left: 8px;
      }

      .sender-name {
        margin-left: 8px;
        font-weight: bold;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .send-email {
        color: var(--el-text-color-secondary);
        margin-left: 5px;
        white-space: nowrap;
        text-overflow: ellipsis;
        overflow: hidden;
      }


      @media (max-width: 600px) {
        padding: max(6px, env(safe-area-inset-top)) 8px 6px 12px;
        .title-left { grid-template-columns: auto minmax(0, 1fr); }
        .sender, .sender-name { display: none; }
        .save-draft { margin-right: 0; min-height: 36px; }
      }
    }

    .container {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto minmax(150px, 1fr) auto;
      gap: 12px;
      padding: 16px;
      overflow-y: auto;

      @media (max-width: 767px) {
        padding: 10px 12px max(10px, env(safe-area-inset-bottom));
        gap: 8px;
      }
      .invalid-recipient { color: var(--el-color-danger); }
      :deep(.el-input-tag__inner) {
        max-height: 96px;
        overflow-y: auto;
      }

      .button-item {
        display: grid;
        grid-template-columns: auto auto minmax(0, 1fr) auto;
        align-items: center;
        .send-actions {
          grid-column: 4;
          display: flex;
          align-items: center;
          gap: 8px;
          justify-content: flex-end;
        }

        .att-list {
          display: grid;
          gap: 5px;
          grid-template-columns: repeat(auto-fill, minmax(min(230px, 100%), 1fr));
          padding-left: 10px;
          padding-right: 10px;
          max-height: 110px;
          overflow-y: auto;
          @media (max-width: 767px) {
            grid-row: 1;
            grid-column: 1 / -1;
            padding: 0;
            margin-bottom: 6px;
            max-height: 82px;
          }

          .att-item {
            display: grid;
            grid-template-columns: auto minmax(0, 1fr) auto auto;
            align-items: center;
            gap: 5px;
            min-height: 36px;
            font-size: 14px;
            padding: 0 0 0 6px;
            background: var(--bg);
            border-radius: 4px;
            .att-filename {
              white-space: nowrap;
              text-overflow: ellipsis;
              overflow: hidden;
            }
          }
        }
      }
    }
  }

}

.email-row {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

:deep(.el-dialog) {
  width: 420px !important;
  @media (max-width: 460px) {
    width: calc(100% - 40px) !important;
    margin-right: 20px !important;
    margin-left: 20px !important;
  }
}

.contacts-bottom {
  display: flex;
  justify-content: end;
  margin-top: 10px;
}

.write-select {
  position: absolute;
  width: min(300px, calc(100% - 68px));
  left: 60px;
  z-index: 0;
  opacity: 0;
  pointer-events: none;
}

:deep(.el-input-tag__suffix) {
  padding-right: 4px;
}

.icon {
  cursor: pointer;
}
</style>
