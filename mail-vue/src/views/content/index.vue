<template>
  <div class="box">
    <div class="header-actions">
      <button type="button" class="tool-btn" :aria-label="t('back') || 'Back'" @click="handleBack">
        <Icon icon="material-symbols-light:arrow-back-ios-new" width="19" height="19"/>
      </button>
      <button v-perm="emailStore.contentData.delType === 'physics' ? 'all-email:delete' : 'email:delete'" type="button" class="tool-btn" :title="t('delete')" @click="handleDelete">
        <Icon icon="uiw:delete" width="17" height="17"/>
      </button>
      <button type="button" class="tool-btn star" v-if="emailStore.contentData.showStar" :aria-pressed="!!email.isStar" @click="changeStar">
        <Icon v-if="email.isStar" icon="fluent-color:star-16" width="21" height="21"/>
        <Icon v-else icon="solar:star-line-duotone" width="19" height="19"/>
      </button>
      <button type="button" class="tool-btn" v-if="emailStore.contentData.showReply" v-perm="'email:send'" :title="t('reply')" @click="openReply">
        <Icon icon="la:reply" width="20" height="20"/>
      </button>
      <button type="button" class="tool-btn" v-if="emailStore.contentData.showReply" v-perm="'email:send'" :title="t('forward')" @click="openForward">
        <Icon icon="iconoir:arrow-up-right" width="19" height="19"/>
      </button>
    </div>
    <div></div>
    <el-scrollbar class="scrollbar">
      <div class="container">
        <div class="email-title">
          {{ email.subject || t('noSubject') }}
        </div>
        <div class="content">
          <div class="email-info">
            <div class="sender-card">
              <div class="sender-avatar">{{ avatarText }}</div>
              <div class="sender-body">
                <div class="send-name-title">{{ email.name || email.sendEmail }}</div>
                <div class="send-addr">{{ email.sendEmail }}</div>
                <div class="date">{{ formatDetailDate(email.createTime) }}</div>
                <div class="receive"><span class="source">{{$t('recipient')}}</span><span class="receive-email">{{ formateReceive(email.recipient) }}</span></div>
              </div>
            </div>
            <el-alert v-if="email.status === 3" :closable="false" :title="toMessage(email.message)" class="email-msg" type="error" show-icon />
            <el-alert v-if="email.status === 4" :closable="false" :title="$t('complained')" class="email-msg" type="warning" show-icon />
            <el-alert v-if="email.status === 5" :closable="false" :title="$t('delayed')" class="email-msg" type="warning" show-icon />
          </div>
          <el-scrollbar class="htm-scrollbar" :class="!email.attList?.length ? 'bottom-distance' : ''">
            <ShadowHtml class="shadow-html" :html="formatImage(email.content)" v-if="email.content" />
            <pre v-else class="email-text" >{{email.text}}</pre>
          </el-scrollbar>
          <div class="att" v-if="email.attList?.length > 0">
            <div class="att-title">
              <span>{{$t('attachments')}}</span>
              <span>{{$t('attCount',{total: email.attList.length})}}</span>
            </div>
            <div class="att-box">

              <div class="att-item" v-for="att in email.attList" :key="att.attId">
                <div class="att-icon" @click="showImage(att.key)">
                  <Icon v-bind="getIconByName(att.filename)" />
                </div>
                <div class="att-name" @click="showImage(att.key)">
                  {{ att.filename }}
                </div>
                <div class="att-size">{{ formatBytes(att.size) }}</div>
                <div class="opt-icon att-icon">
                  <Icon v-if="isImage(att.filename)" icon="hugeicons:view" width="22" height="22" @click="showImage(att.key)"/>
                  <a :href="cvtR2Url(att.key)" download>
                    <Icon icon="system-uicons:push-down" width="22" height="22"/>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-scrollbar>
    <el-image-viewer
        v-if="showPreview"
        :url-list="srcList"
        show-progress
        @close="showPreview = false"
    />
  </div>
</template>
<script setup>
import ShadowHtml from '@/components/shadow-html/index.vue'
import {computed, reactive, ref, watch, onMounted, onUnmounted} from "vue";
import {useRouter} from 'vue-router'
import {ElMessage, ElMessageBox} from 'element-plus'
import {emailDelete, emailRead} from "@/request/email.js";
import {Icon} from "@iconify/vue";
import {useEmailStore} from "@/store/email.js";
import {useAccountStore} from "@/store/account.js";
import {formatDetailDate} from "@/utils/day.js";
import {starAdd, starCancel} from "@/request/star.js";
import {getExtName, formatBytes} from "@/utils/file-utils.js";
import {cvtR2Url,toOssDomain} from "@/utils/convert.js";
import {getIconByName} from "@/utils/icon-utils.js";
import {useSettingStore} from "@/store/setting.js";
import {allEmailDelete, allEmailRead} from "@/request/all-email.js";
import {useUiStore} from "@/store/ui.js";
import {useI18n} from "vue-i18n";
import {EmailUnreadEnum} from "@/enums/email-enum.js";

const uiStore = useUiStore();
const settingStore = useSettingStore();
const accountStore = useAccountStore();
const emailStore = useEmailStore();
const router = useRouter()
const email = computed(() => emailStore.contentData.email || {
  emailId: 0,
  attList: [],
  content: '',
  text: '',
  recipient: '[]',
})
const showPreview = ref(false)
const srcList = reactive([])
const avatarText = computed(() => (email.value.name || email.value.sendEmail || '?').trim()[0]?.toUpperCase() || '?')

const { t } = useI18n()
watch(() => accountStore.currentAccountId, () => {
  handleBack()
})

let readRequesting = false

async function tryMarkRead() {
  if (!emailStore.contentData.showUnread || readRequesting) return
  const current = email.value
  if (!current?.emailId || current.unread !== EmailUnreadEnum.UNREAD) return

  readRequesting = true
  const emailId = current.emailId
  try {
    const markRead = emailStore.contentData.delType === 'physics' ? allEmailRead : emailRead
    const {updatedEmailIds} = await markRead([emailId])
    emailStore.markListRead(updatedEmailIds)
  } catch (e) {
    console.error(e)
  } finally {
    readRequesting = false
  }
}

onMounted(() => {
  tryMarkRead()
  window.addEventListener('keydown', handleKeyDown);
})

onUnmounted(() => {
  emailStore.contentData.showUnread = false;
  readRequesting = false
  window.removeEventListener('keydown', handleKeyDown);
})

function handleKeyDown(event) {
  if (event.key !== 'Escape') return;
  if (showPreview.value) return;
  if (document.querySelector('.el-message-box')) return;
  const writeBox = document.querySelector('.write-box');
  if (writeBox && writeBox.offsetParent !== null) return;
  handleBack();
}

function openReply() {
  uiStore.writerRef.openReply(email.value)
}

function openForward() {
  uiStore.writerRef.openForward(email.value)
}

function toMessage(message) {
  return  message ? JSON.parse(message).message : '';
}

function formatImage(content) {
  content = content || '';
  const domain = settingStore.settings.r2Domain;
  return  content.replace(/{{domain}}/g, toOssDomain(domain) + '/');
}

function showImage(key) {
  if (!isImage(key)) return;
  const url = cvtR2Url(key)
  srcList.length = 0
  srcList.push(url)
  showPreview.value = true
}

function isImage(filename) {
  return ['png', 'jpg', 'jpeg', 'bmp', 'gif','jfif'].includes(getExtName(filename))
}

function formateReceive(recipient) {
  if (!recipient) return ''
  recipient = JSON.parse(recipient)
  return recipient.map(item => item.address).join(', ')
}

let changingStar = false
async function changeStar() {
  if (changingStar) return
  changingStar = true
  const current = email.value
  const starred = !current.isStar
  try {
    await (starred ? starAdd : starCancel)(current.emailId)
    current.isStar = Number(starred)
    emailStore.syncStar(current.emailId, starred)
  } catch (error) {
    console.error(error)
  } finally {
    changingStar = false
  }
}

const handleBack = () => {
  router.back()
}

const handleDelete = async () => {
  const current = email.value
  const remove = emailStore.contentData.delType === 'logic' ? emailDelete : allEmailDelete
  try {
    await ElMessageBox.confirm(t('delEmailConfirm'), {
      confirmButtonText: t('confirm'), cancelButtonText: t('cancel'), type: 'warning'
    })
    await remove(current.emailId)
    emailStore.deleteIds = [current.emailId]
    ElMessage.success(t('delSuccessMsg'))
    if (email.value === current && router.currentRoute.value.name === 'content') router.back()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') console.error(error)
  }
}
</script>
<style scoped lang="scss">
.box {
  height: 100%;
  overflow: hidden;
  background: var(--bg);
  display: flex;
  flex-direction: column;
  @media (min-width: 768px) {
    margin: 16px;
    height: calc(100% - 32px);
    background: var(--card);
    border: 1px solid var(--separator);
    border-radius: var(--radius-card);
    box-shadow: var(--shadow-sm);
  }
}

.header-actions {
  padding: 8px 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--card);
  box-shadow: var(--header-actions-border);
  .tool-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: var(--text-1);
    cursor: pointer;
    transition: background .15s ease, color .15s ease;
    &:hover { background: var(--el-fill-color-light); color: var(--accent-ink); }
    &:active { transform: scale(.95); }
    &.star[aria-pressed="true"] { color: var(--accent-ink); }
  }
}

.scrollbar {
  flex: 1;
  min-height: 0;
  width: 100%;
}

.container {
  font-size: 14px;
  padding: 12px 16px 16px;
  @media (max-width: 1023px) {
    padding: 14px 12px 20px;
  }

  .email-title {
    font-family: inherit;
    font-size: 20px;
    font-weight: 600;
    line-height: 1.38;
    letter-spacing: 0;
    color: var(--text-1);
    margin: 2px 2px 14px;
  }

  .htm-scrollbar {
    background: var(--letter-bg);
    border: 1px solid var(--separator);
    border-radius: 12px;
    overflow: hidden;
    box-shadow: var(--shadow-sm);
    :deep(.el-scrollbar__view) {
      padding: 16px 14px;
      box-sizing: border-box;
    }
  }

  .content {
    display: flex;
    flex-direction: column;

    .att {
      margin-top: 16px;
      margin-bottom: 20px;
      border: 1px solid var(--separator);
      background: var(--card);
      padding: 12px 14px;
      border-radius: 12px;
      width: 100%;
      box-sizing: border-box;
      .att-box {
        width: 100%;
        max-width: 600px;
        display: grid;
        gap: 10px;
      }

      .att-title {
        margin-bottom: 4px;
        display: flex;
        justify-content: space-between;
        span:first-child {
          font-weight: 600;
        }
      }

      .att-item {
        cursor: pointer;
        div {
          align-self: center;
        }
        background: var(--el-fill-color-light);
        padding: 7px 10px;
        border-radius: 8px;
        align-self: start;
        display: grid;
        grid-template-columns: auto 1fr auto auto;
        .att-icon {
          display: grid;
        }

        .att-size {
          color: var(--text-2);
          font-size: 12px;
        }

        .att-name {
          margin-left: 8px;
          margin-right: 8px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .opt-icon {
          padding-left: 8px;
          color: var(--text-2);
          align-items: center;
          display: flex;
          gap: 8px;
          cursor: pointer;
          a {
            color: var(--text-2);
            align-items: center;
            display: flex;
          }
        }
      }
    }

    .email-info {
      margin-bottom: 14px;
      .sender-card {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 12px 14px;
        background: var(--card);
        border: 1px solid var(--separator);
        border-radius: 12px;
      }
      .sender-avatar {
        flex: none;
        width: 38px;
        height: 38px;
        border-radius: 50%;
        background: var(--accent-soft);
        color: var(--accent-ink);
        font-size: 16px;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .sender-body {
        flex: 1;
        min-width: 0;
      }
      .date {
        color: var(--text-2);
        font-size: 12px;
        margin: 3px 0 5px;
      }
      .email-msg {
        max-width: 400px;
        width: 100%;
        margin-top: 10px;
      }
      .send-name-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--text-1);
        line-height: 1.35;
        word-break: break-word;
      }
      .send-addr {
        font-size: 12.5px;
        color: var(--text-2);
        word-break: break-all;
        margin-top: 2px;
        line-height: 1.4;
      }
      .receive {
        display: flex;
        align-items: baseline;
        font-size: 12.5px;
        line-height: 1.5;
        .receive-email {
          flex: 1;
          min-width: 0;
          color: var(--text-2);
          word-break: break-all;
        }
      }
      .source {
        white-space: nowrap;
        font-weight: 400;
        color: var(--text-2);
        padding-right: 8px;
      }
    }
  }
}

.shadow-html {
  position: relative;
  background: transparent !important;
  border-radius: 8px;
  overflow: hidden;
}

.shadow-html::after  {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--message-block-color);
  pointer-events: none;
}

.email-text {
  font-family: inherit;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  margin: 0;
  color: #1d2129;
}
:global(html.dark) .email-text { color: var(--text-1); }

.bottom-distance {
  margin-bottom: 12px;
}
</style>
