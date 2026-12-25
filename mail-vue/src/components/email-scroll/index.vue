<template>
  <div class="email-container" :class="{ 'select-mode': selectMode }">
    <div class="folder-switch" v-if="showFolderSwitch">
      <el-segmented v-model="folderTab" :options="folderOptions" @change="switchFolder" />
    </div>
    <slot name="filters" />
    <div class="header-actions">
      <el-checkbox
          class="select-all-checkbox"
          :aria-label="t('mailSelectAll', {max: MAX_SELECT_COUNT})"
          v-model="checkAll"
          :indeterminate="isIndeterminate"
          :disabled="!emailList.length || loading"
          @change="handleCheckAllChange"
      >
      </el-checkbox>
      <button v-if="emailList.length" type="button" class="select-mode-btn" :aria-pressed="selectMode" @click="toggleSelectMode">
        {{ selectMode ? t('cancel') : t('mailSelect') }}
      </button>
      <div class="header-left" :style="'padding-left:' + actionLeft">

        <slot name="first"></slot>
        <button class="mail-tool" :title="t('mailRefresh')" :aria-label="t('mailRefresh')" @click="refresh">
          <Icon icon="ion:reload" width="18"/>
        </button>
        <button v-if="canDelete && checkedEmailCount" class="mail-tool delete" :title="t('delete')" :aria-label="t('delete')" @click="handleDelete()">
          <Icon icon="uiw:delete" width="16"/>
        </button>
        <button v-if="readableIds.length" class="mail-tool" :title="t('markAsRead')" :aria-label="t('markAsRead')" @click="emailRead(readableIds)">
          <Icon icon="fluent:mail-read-20-regular" width="21"/>
        </button>
        <button v-if="filtered && !checkedEmailCount" class="reset" @click="emit('reset-filters')">{{ t('mailReset') }}</button>
      </div>

      <div class="header-right">
        <span class="email-count" aria-live="polite" v-if="!loading">{{ checkedEmailCount ? t('mailSelected', {count: checkedEmailCount}) : total != null ? t('emailCount', {total}) : '' }}</span>
        <button v-if="showAccountIcon && settingStore.settings.manyEmail === 0 && hasPerm('account:query')" class="mail-tool" :aria-label="t('mailAccounts')" :title="t('mailAccounts')" @click="changeAccountShow">
          <Icon width="16" icon="akar-icons:dot-grid-fill"/>
        </button>
      </div>
    </div>

    <div ref="scroll" class="scroll" :aria-busy="loading || !!openingId">
      <UseVirtualList ref="scrollbarRef"
                        @scroll="onScroll"
                        :list="list"
                        :options="{ itemHeight: itemHeight, overscan: 15 }"
                        class="virtual"
                        style="height: 100%"
                        v-if="!loading && emailList.length > 0"
                        :key="keyCount"
        >
          <template #default="{ data: item, index }" >
            <div :class="['email-row', props.type, { 'right-checked': item.rightChecked }]"
                 :data-checked="item.checked"
                 @click="jumpDetails(item)"
                 v-if="!item.expand"
                 :key="item.draftId ?? item.emailId"
                 tabindex="0" @keydown.enter.self.prevent="jumpDetails(item)"
                 :aria-busy="openingId === item.emailId"
                 @contextmenu="handleContextmenu($event, item)"
            >
              <div class="row-tools" v-if="!isMobile || selectMode">
                <el-checkbox :class=" props.type === 'all-email' ? 'all-email-checkbox' : 'checkbox'"
                              v-model="item.checked"
                              :aria-label="item.subject || t('noSubject')"
                             :disabled="!item.checked && isSelectMax"
                             @click.stop></el-checkbox>
              </div>
              <div class="title title-column">

                <div class="email-sender" :style=" (showStatus ? 'gap: 10px;' : '') + ((item.unread === EmailUnreadEnum.UNREAD && showUnread)  ? 'font-weight: bold' : '')">
                  <div class="email-status" v-if="showStatus && item.statusIcon">
                    <el-tooltip effect="dark" :content="item.statusIcon.content">
                      <Icon :icon="item.statusIcon.icon" :style="`color: ${item.statusIcon.color}`" width="20" height="20"/>
                    </el-tooltip>
                    <div class="del-status" v-if="item.isDel">
                      <el-tooltip effect="dark" :content="item.isDelContent">
                        <Icon class="icon" icon="mdi:email-remove" width="20" height="20"/>
                      </el-tooltip>
                    </div>
                  </div>
                  <span class="name">
                    <span>
                      <div class="unread" v-if="isMobile && (item.unread === EmailUnreadEnum.UNREAD && showUnread) "/>
                      <slot name="name" :email="item"> {{ item.name || item.sendEmail }}</slot>
                    </span>
                  </span>
                  <span class="phone-time">{{ item.formatCreateTime }}</span>
                </div>
                <div>
                  <div class="email-text">
                    <span class="email-subject" :style="(item.unread === EmailUnreadEnum.UNREAD && showUnread)  ? 'font-weight: bold' : ''">
                      <div class="unread" v-if="!isMobile && (item.unread === EmailUnreadEnum.UNREAD && showUnread) "/>
                      <span v-if="item.code" class="code-tag" @click.stop="copyCode(item.code)">[{{ t('codeLabel') }}{{ item.code }}]</span>
                      <span class="subject-text">
                        <slot name="subject" :email="item" >
                          {{ item.subject || t('noSubject') }}
                        </slot>
                      </span>
                    </span>
                    <span class="email-content">{{ item.listText || item.text || '\u200B' }}</span>
                  </div>
                  <div class="user-info" v-if="showUserInfo">
                    <div class="user">
                      <span>
                        <Icon icon="mynaui:user" width="20" height="20"/>
                      </span>
                      <span>{{ item.userEmail }}</span>
                    </div>
                    <div class="account">
                      <span>
                        <Icon icon="mdi-light:email" width="20" height="20"/>
                      </span>
                      <span>{{ item.type === 0 ? item.toEmail : item.sendEmail }}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="email-right" :style="showUserInfo ? 'align-self: start;':''">
                <span class="email-time" :style="(item.unread === EmailUnreadEnum.UNREAD && showUnread) ? 'font-weight: bold' : ''">{{ item.formatCreateTime }}</span>
              </div>
            </div>
            <skeletonBlock v-else-if="item.expand === 'loading'"
                           :rows="1"
                           :showStar="showStar"
                           :accountShow="accountShow"
                           :showStatus="showStatus"
                           :showUserInfo="showUserInfo"
                           :type="type"/>
            <div class="noLoading" v-else-if="item.expand === 'retry'">
              <button class="reset" @click="getEmailList()">{{ t('mailRetry') }}</button>
            </div>
            <div class="noLoading" v-else-if="item.expand === 'noMoreData'">
              <div>{{ $t('noMoreData') }}</div>
            </div>
          </template>
        </UseVirtualList>
      <skeletonBlock v-if="loading && showFirstLoading"
                       :rows="skeletonRows"
                       :showStar="showStar"
                       :accountShow="accountShow"
                       :showStatus="showStatus"
                       :showUserInfo="showUserInfo"
                       :type="type"/>
      <div class="empty" v-if="(loadError || noLoading) && !emailList.length && !loading">
        <el-empty :image-size="isMobile ? 100 : 130" :description="t(loadError ? 'mailLoadError' : filtered ? 'mailNoMatch' : 'noMessagesFound')">
          <el-button v-if="loadError" @click="refreshList">{{ t('mailRetry') }}</el-button>
          <el-button v-else-if="filtered" @click="emit('reset-filters')">{{ t('mailReset') }}</el-button>
        </el-empty>
      </div>
    </div>
    <el-dropdown
        ref="dropdownRef"
        @visible-change="visibleChange"
        :virtual-ref="triggerRef"
        :show-arrow="false"
        :popper-options="{
      modifiers: [{ name: 'offset', options: { offset: [0, 0] } }],
    }"
        virtual-triggering
        trigger="contextmenu"
        placement="bottom-start"
    >
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item v-if="rightClickEmail.code" @click="copyCode(rightClickEmail.code)" >
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="fluent-color:clipboard-24" width="20" height="20" />
                <span>{{t('copyCode')}}</span>
              </div>
            </template>
          </el-dropdown-item>
          <el-dropdown-item v-if="props.emailRead && rightClickEmail.type === 0" @click="emailRead([rightClickEmail.emailId])" >
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="fluent:mail-read-20-regular" width="20" height="20" />
                <span>{{t('markAsRead')}}</span>
              </div>
            </template>
          </el-dropdown-item>
          <el-dropdown-item v-if="hasPerm('email:send') && ['email','star'].includes(props.type)" @click="openDetail(rightClickEmail, 'reply')">
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="la:reply" width="20" height="20"  />
                <span>{{t('reply')}}</span>
              </div>
            </template>
          </el-dropdown-item>
          <el-dropdown-item v-if="hasPerm('email:send') && ['email','send', 'star'].includes(props.type)" @click="openDetail(rightClickEmail, 'forward')">
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="iconoir:arrow-up-right" width="19" height="19"  />
                <span>{{t('forward')}}</span>
              </div>
            </template>
          </el-dropdown-item>
          <el-dropdown-item v-if="showStar && ['email','send', 'star'].includes(props.type)" @click="starChange(rightClickEmail)">
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="solar:star-line-duotone" width="19" height="19"/>
                <span>{{t('star')}}</span>
              </div>
            </template>
          </el-dropdown-item>
          <el-dropdown-item v-if="props.type === 'all-email'" @click="handleSearch('user', rightClickEmail.userEmail)">
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="iconoir:search" width="20" height="20" />
                <span>{{t('searchUser')}}</span>
              </div>
            </template>
          </el-dropdown-item>
          <el-dropdown-item v-if="props.type === 'all-email' " @click="handleSearch('account', rightClickEmail.toEmail)">
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="iconoir:search" width="20" height="20" />
                <span>{{t('searchEmail')}}</span>
              </div>
            </template>
          </el-dropdown-item>
          <el-dropdown-item v-if="props.type === 'all-email' " @click="handleSearch('name', rightClickEmail.name)">
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="iconoir:search" width="20" height="20" />
                <span>{{t('searchSender')}}</span>
              </div>
            </template>
          </el-dropdown-item>
          <el-dropdown-item v-if="canDelete" @click="handleDelete([rightClickEmail.emailId])">
            <template #default>
              <div class="right-dropdown-item">
                <Icon icon="uiw:delete" width="16" height="20" style="margin-left: 1px;margin-right: 3px" />
                <span>{{t('delete')}}</span>
              </div>
            </template>
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
  </div>
</template>

<script setup>
import {Icon} from "@iconify/vue";
import skeletonBlock from "@/components/email-scroll/skeleton/index.vue"
import {computed, onActivated, onDeactivated, reactive, ref, watch, nextTick, onMounted, onUnmounted } from "vue";
import {useEmailStore} from "@/store/email.js";
import {useUiStore} from "@/store/ui.js";
import {useSettingStore} from "@/store/setting.js";
import {hasPerm} from "@/perm/perm.js"
import {fromNow} from "@/utils/day.js";
import {useI18n} from "vue-i18n";
import {EmailUnreadEnum} from "@/enums/email-enum.js";
import { UseVirtualList } from '@vueuse/components'
import { useEventListener, useMediaQuery } from '@vueuse/core'
import { useRouter } from "vue-router";

const props = defineProps({
  filtered: Boolean,
  unreadOnly: Boolean,
  getEmailList: Function,
  emailDelete: Function,
  emailRead: Function,
  starAdd: Function,
  starCancel: Function,
  actionLeft: {
    type: String,
    default: '0'
  },
  timeSort: {
    type: Number,
    default: 0,
  },
  showStatus: {
    type: Boolean,
    default: false
  },
  showAccountIcon: {
    type: Boolean,
    default: true,
  },
  showUserInfo: {
    type: Boolean,
    default: false
  },
  showStar: {
    type: Boolean,
    default: true
  },
  allowStar: {
    type: Boolean,
    default: true
  },
  type: {
    type: String,
    default: 'email'
  },
  showFirstLoading: {
    type: Boolean,
    default: true
  },
  showUnread: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['reset-filters', 'jump', 'refresh-before', 'delete-draft', 'right-search'])
const {t} = useI18n()
const settingStore = useSettingStore()
const uiStore = useUiStore();
const emailStore = useEmailStore();
const loading = ref(false);
const followLoading = ref(false);
const noLoading = ref(false);
const emailList = reactive([])
const loadError = ref(false)
const total = ref(null)
const checkAll = ref(false);
const isIndeterminate = ref(false);
const scroll = ref(null)
const openingId = ref(null)
let scrollTop = 0
const latestEmail = ref(null)
const scrollbarRef = ref(null)
let pageRequest, detailRequest
const isMobile = useMediaQuery('(max-width: 1366px)')
const selectMode = ref(false)
const skeletonRows = computed(() => Math.min(20, emailList.length || 20))
const canDelete = computed(() => props.type === 'draft' || hasPerm(props.type === 'all-email' ? 'all-email:delete' : 'email:delete'))
const readableIds = computed(() => props.emailRead ? emailList.filter(row => row.checked && row.type === 0 && row.unread === EmailUnreadEnum.UNREAD).map(row => row.emailId) : [])
const timePaddingRight = ref('');
const keyCount = ref(0);
const dropdownRef = ref(null);
const dropdownCloseLock = ref(false);
const dropdownShow = ref(false);
const rightClickEmail = ref({});
const MAX_SELECT_COUNT = 95;
const checkedEmailCount = ref(0);
const isSelectMax = computed(() => checkedEmailCount.value >= MAX_SELECT_COUNT);
let timer = null
const position = ref(
    DOMRect.fromRect({
      x: 0,
      y: 0,
    })
)

const triggerRef = ref({
  getBoundingClientRect() {
    return position.value;
  }
})

const queryParam = reactive({
  size: 50
});

defineExpose({
  refreshList,
  deleteEmail,
  addItem,
  handleList,
  emailList,
  localRead,
  followLoading,
  latestEmail,
  noLoading,
  total
})

onActivated(() => {
  folderTab.value = props.type
  requestAnimationFrame(() => {
    const index = scrollTop / itemHeight.value
    scrollbarRef.value?.scrollTo(index);
  })
})

onMounted(() => {
  refreshList()
  timer = setInterval(() => {
    emailList.forEach(email => {
      email.formatCreateTime = fromNow(email.createTime);
    })
  }, 1000 * 60);
})

onDeactivated(cancelDetail)
onUnmounted(() => {
  clearInterval(timer)
  pageRequest?.abort()
  cancelDetail()
})

function onScroll({target}) {
  scrollTop = target.scrollTop
  if (!loadError.value && target.scrollHeight - target.clientHeight - scrollTop < 10 * itemHeight.value) {
    getEmailList()
  }
}

const list = computed(() => {
  const expand = followLoading.value ? 'loading' : loadError.value ? 'retry' : noLoading.value ? 'noMoreData' : null
  return expand ? [...emailList, {expand}] : emailList
})
const itemHeight = computed(() => props.showUserInfo ? (isMobile.value ? 144 : 84) : (isMobile.value ? 88 : 56))
const rowHeight = computed(() => `${itemHeight.value}px`)
watch([() => emailList.length, scrollbarRef], updateHasScrollbar)
watch(itemHeight, (height, previous) => {
  const index = Math.floor(scrollTop / previous)
  keyCount.value++
  nextTick(() => scrollbarRef.value?.scrollTo(index))
})
watch(() => emailList.map(item => item.checked), updateCheckStatus)

watch(() => emailStore.deleteIds, () => {
  if (props.type !== 'draft' && emailStore.deleteIds) {
    deleteEmail(emailStore.deleteIds)
  }
})

useEventListener(window, 'wheel', (event) => {
  if (dropdownShow.value) {
    dropdownRef.value.handleClose();
  }
})

function cancelDetail() {
  detailRequest?.abort()
  openingId.value = null
}

async function openDetail(item, action) {
  if (props.type === 'draft') return emit('jump', item)
  cancelDetail()
  const request = new AbortController()
  detailRequest = request
  openingId.value = item.emailId
  try {
    const result = await props.getEmailList(0, 1, request.signal, item.emailId)
    if (request.signal.aborted) return
    const detail = result.list.find(row => row.emailId === item.emailId)
    if (!detail) {
      ElMessage.warning(t('mailLoadError'))
      return refreshList()
    }
    if (!emailList.includes(item)) return
    detail.attList ??= []
    if (item.unread === EmailUnreadEnum.READ) detail.unread = item.unread
    if (action === 'reply') uiStore.writerRef.openReply(detail)
    else if (action === 'forward') uiStore.writerRef.openForward(detail)
    else emit('jump', detail)
  } catch (error) {
    if (!request.signal.aborted) console.error(error)
  } finally {
    if (request === detailRequest) openingId.value = null
  }
}

function visibleChange(e) {
  dropdownShow.value = e;
  dropdownCloseLock.value = true;
  setTimeout(() => {
    dropdownCloseLock.value = false;
  },1500)

  if (!e && rightClickEmail.value.rightChecked) {
    rightClickEmail.value.rightChecked = false
  }
}

const handleContextmenu = (event, email) => {

  if (props.type === 'draft') {
    return
  }

  if (rightClickEmail.value.rightChecked) {
    rightClickEmail.value.rightChecked = false
  }

  const { clientX, clientY } = event
  position.value = DOMRect.fromRect({
    x: clientX,
    y: clientY,
  })
  event.preventDefault();
  dropdownRef.value?.handleOpen();

  rightClickEmail.value = email;
  rightClickEmail.value.rightChecked = true
}

function updateHasScrollbar() {
  nextTick(() => {
    const doc = scroll.value?.querySelector('.virtual');
    if (doc) {
      if (doc.scrollHeight > doc.clientHeight) {
        timePaddingRight.value = '5px';
      } else {
        timePaddingRight.value = '15px'
      }
    }
  })
}

const accountShow = computed(() => {
  return uiStore.accountShow && settingStore.settings.manyEmail === 0
})

async function starChange(email) {
  if (email.starring || (!props.allowStar && !email.isStar) || !props.starAdd || !props.starCancel) return
  email.starring = true
  const starred = !email.isStar
  try {
    await (starred ? props.starAdd : props.starCancel)(email.emailId)
    email.isStar = Number(starred)
    emailStore.syncStar(email.emailId, starred)
  } catch (error) {
    console.error(error)
  } finally {
    email.starring = false
  }
}

function changeAccountShow() {
  uiStore.accountShow = !uiStore.accountShow;
}

// 移动端文件夹切换（收件箱/已发送/草稿箱）
const router = useRouter();
const folderTab = ref(props.type);
const showFolderSwitch = computed(() => hasPerm('email:send') && ['email', 'send', 'draft'].includes(props.type));
const folderOptions = computed(() => [
  { label: t('inbox'), value: 'email' },
  { label: t('sent'), value: 'send' },
  { label: t('drafts'), value: 'draft' },
]);
function switchFolder(v) {
  router.push({ name: v });
}
watch(() => props.type, (v) => { folderTab.value = v; });

async function emailRead(ids) {
  try {
    const {updatedEmailIds} = await props.emailRead(ids)
    emailStore.markListRead(updatedEmailIds)
  } catch (error) {
    console.error(error)
  }
}

function localRead(ids) {
  if (props.unreadOnly) return deleteEmail(ids)
  for (const item of emailList) {
    if (!ids.includes(item.emailId)) continue
    item.unread = EmailUnreadEnum.READ
    item.checked = false
  }
}

function handleSearch(type, value) {
  emit('right-search', type, value);
}

async function copyCode(code) {
  try {
    await navigator.clipboard.writeText(code);
    ElMessage({
      message: t('copySuccessMsg'),
      type: 'success',
      plain: true
    })
  } catch (err) {
    console.error(`${t('copyFailMsg')}:`, err);
    ElMessage({
      message: t('copyFailMsg'),
      type: 'error',
      plain: true
    })
  }
}

async function handleDelete(ids) {
  if (!canDelete.value) return
  const selected = ids || emailList.filter(row => row.checked).map(row => row.draftId ?? row.emailId)
  if (!selected.length) return
  try {
    await ElMessageBox.confirm(t(ids ? 'delOneEmailConfirm' : 'delEmailsConfirm'), {
      confirmButtonText: t('confirm'), cancelButtonText: t('cancel'), type: 'warning'
    })
    if (props.type === 'draft') return emit('delete-draft', selected)
    await props.emailDelete(selected)
    emailStore.deleteIds = selected
    ElMessage.success(t('delSuccessMsg'))
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') console.error(error)
  }
}

function deleteEmail(ids) {
  if (ids.includes(openingId.value)) cancelDetail()
  const remaining = emailList.filter(row => !ids.includes(row.emailId))
  const removed = emailList.length - remaining.length
  if (!removed) return
  emailList.splice(0, emailList.length, ...remaining)
  if (total.value != null) total.value = Math.max(0, total.value - removed)
  if (remaining.length < queryParam.size && !noLoading.value) getEmailList()
}

function addItem(email) {
  if (email.emailId > (latestEmail.value?.emailId ?? 0)) latestEmail.value = {emailId: email.emailId}
  if (emailList.some(row => row.emailId === email.emailId)) return
  if (total.value != null) total.value++
  // Oldest-first pages must retain their last loaded ID until pagination finishes.
  if (props.timeSort && !noLoading.value) return
  const row = {...email, checked: false}
  handleList([row])
  const index = emailList.findIndex(item => props.timeSort ? item.emailId > row.emailId : item.emailId < row.emailId)
  if (index !== -1) emailList.splice(index, 0, row)
  else if (noLoading.value) emailList.push(row)
}

function handleCheckAllChange(val) {
  if (val) {
    let count = 0;
    emailList.forEach(item => {
      if (count < MAX_SELECT_COUNT) {
        item.checked = true;
        count++;
      } else {
        item.checked = false;
      }
    });
  } else {
    emailList.forEach(item => item.checked = false);
  }
  isIndeterminate.value = false;
}

function toggleSelectMode() {
  selectMode.value = !selectMode.value
  if (!selectMode.value) {
    emailList.forEach(row => { row.checked = false })
    checkAll.value = false
    isIndeterminate.value = false
  }
}

function updateCheckStatus() {
  const checkedCount = emailList.filter(item => item.checked).length;
  checkedEmailCount.value = checkedCount;
  const atMax = checkedCount >= MAX_SELECT_COUNT;
  checkAll.value = emailList.length > 0 && (checkedCount === emailList.length || atMax);
  isIndeterminate.value = checkedCount > 0 && !checkAll.value;
}

function jumpDetails(email) {

  if (dropdownShow.value) {
    dropdownRef.value.handleClose();
    return;
  }

  if (!dropdownCloseLock.value) {
    const sel = window.getSelection();
    if (sel.toString().trim()) {
      return
    }
  }
  openDetail(email)
}

async function getEmailList(refresh = false) {
  if (!refresh && (pageRequest || noLoading.value)) return
  const draft = props.type === 'draft'
  const first = refresh || !emailList.length
  const cursor = first ? 0 : emailList.at(-1).emailId
  if (first) {
    cancelDetail()
    latestEmail.value = null
    scrollTop = 0
  }
  pageRequest?.abort()
  const request = new AbortController()
  pageRequest = request
  loading.value = first && !draft
  followLoading.value = !first
  loadError.value = false
  try {
    const data = await props.getEmailList(cursor, queryParam.size, request.signal)
    if (request.signal.aborted) return
    const key = draft ? 'draftId' : 'emailId'
    const seen = new Set(first ? [] : emailList.map(row => row[key]))
    const rows = []
    for (const row of data.list) {
      if (seen.has(row[key])) continue
      seen.add(row[key])
      rows.push({...row, checked: false})
    }
    handleList(rows)
    if (first) {
      emailList.length = 0
      latestEmail.value = data.latestEmail
    }
    emailList.push(...rows)
    total.value = draft ? rows.length : data.total
    noLoading.value = draft || !rows.length || data.list.length < queryParam.size ||
        (data.total != null && emailList.length >= data.total)
  } catch (error) {
    if (request.signal.aborted) return
    if (first && !draft) {
      emailList.length = 0
      total.value = null
    }
    loadError.value = true
    console.error(error)
  } finally {
    if (pageRequest === request) {
      loading.value = followLoading.value = false
      pageRequest = null
    }
  }
}

function handleList(list) {
  list.forEach(email => {
    email.formatCreateTime = fromNow(email.createTime);
    const statusIconMap = {
      0: { icon: 'ic:round-mark-email-read', color: '#51C76B', content: t('received') },
      1: { icon: 'bi:send-arrow-up-fill',  color: '#51C76B', content: t('sent') },
      2: { icon: 'bi:send-check-fill',     color: '#51C76B', content: t('delivered') },
      3: { icon: 'bi:send-x-fill',         color: '#F56C6C', content: t('bounced') },
      8: { icon: 'bi:send-x-fill',         color: '#F56C6C', content: t('bounced') },
      4: { icon: 'bi:send-exclamation-fill', color: '#FBBD08', content: t('complained') },
      5: { icon: 'bi:send-arrow-up-fill',  color: '#FBBD08', content: t('delayed') },
      7: { icon: 'ic:round-mark-email-read', color: '#FBBD08', content: t('noRecipient') },
    };

    if (email.isDel) {
      email.isDelContent = t('selectDeleted');
    }
    email.statusIcon = statusIconMap[email.status];
  })
}

function refresh() {
  emit('refresh-before')
  refreshList()
}

function refreshList() {
  selectMode.value = false
  emailList.forEach(row => { row.checked = false })
  return getEmailList(true)
}

</script>
<style lang="scss" scoped>

.email-container {
  display: flex;
  flex-direction: column;
  padding: 0;
  font-size: 15px;
  color: var(--text-1);
  overflow: hidden;
  height: 100%;
  background: var(--card);
  @media (min-width: 768px) {
    margin: 16px;
    height: calc(100% - 32px);
    background: var(--card);
    border: 1px solid var(--separator);
    border-radius: var(--radius-card);
    box-shadow: var(--shadow-sm);
  }
}

.folder-switch {
  display: none;
  @media (max-width: 767px) {
    display: flex;
    justify-content: center;
    padding: 12px 16px 4px;
    background: var(--card);
  }
  :deep(.el-segmented) {
    width: 100%;
    max-width: 400px;
    padding: 3px;
    border-radius: 11px;
    background: var(--el-fill-color-light);
    --el-segmented-item-selected-bg-color: var(--card);
    --el-segmented-item-selected-color: var(--text-1);
    --el-segmented-item-hover-color: var(--text-1);
  }
}

.scroll {
  flex: 1;
  min-height: 0;
  position: relative;
  overflow: hidden;

  .virtual {
    will-change: scroll-position;
  }

  .empty {
    display: flex;
    justify-content: center;
    align-items: center;
    height: 100%;
    width: 100%;
  }

  .noLoading {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 15px 0 0 0;
    color: var(--secondary-text-color);
  }

  .follow-loading {
    height: 60px;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .loading {
    display: flex;
    justify-content: center;
    align-items: center;
    background: var(--loadding-background);
    height: 100%;
    width: 100%;
    position: absolute;
    z-index: 1;
    top: 0;
    left: 0;
  }

  .loading-show {
    transition: all 200ms ease 200ms;
    opacity: 1;
  }

  .loading-hide {
    pointer-events: none;
    transition: var(--loading-hide-transition);
    opacity: 0;
  }
}

:deep(.email-row) {
  display: flex;
  padding: 10px 0;
  justify-content: space-between;
  border-bottom: 1px solid var(--separator);
  cursor: pointer;
  align-items: center;
  position: relative;
  transition: background 0.15s ease-in-out;
  box-sizing: border-box;
  height: v-bind(rowHeight);
  background: var(--card);
  &[aria-busy=true] { opacity: .65; cursor: progress; }
  &:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  @media (max-width: 1366px) {
    padding: 10px 0;
  }
  &:active {
    background: var(--el-fill-color-light);
  }

  @media (pointer: coarse) {
    /* 触屏 */
    user-select: none;
  }
  .user-info {
    display: flex;
    flex-wrap: wrap;
    column-gap: 10px;
    margin-top: 5px;
    margin-bottom: 2px;
    color: var(--email-scroll-content-color);
    @media (max-width: 1366px) {
      flex-direction: column;
    }

    .user, .account {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      transition: all 300ms;
      line-height: 12px;
      max-width: 300px;
      min-width: 0;

      @media (max-width: 1223px) {
        max-width: 280px;
      }

      span:first-child {
        position: relative;
      }

      span:last-child {
        margin-left: 5px;
        position: relative;
        bottom: 5px;
      }
    }
  }

  .checkbox {
    display: flex;
    padding-left: 12px;
    padding-right: 8px;
    justify-content: center;
  }

  .all-email-checkbox {
    display: flex;
    padding-left: 12px;
    padding-right: 8px;
    justify-content: center;
  }

  .title-column {
    @media (max-width: 1366px) {
      grid-template-columns: 1fr !important;
      gap: 3px !important;
    }
  }

  .title {
    min-width: 0;
    flex: 1;
    display: grid;
    grid-template-columns: 220px minmax(0,1fr);
    > div { min-width: 0; }
    @media (max-width: 1366px) {
      padding-right: 15px;
    }
    @media (max-width: 1366px) {
      grid-template-columns: 1fr;
      gap: 4px;
    }

    .email-sender {
      color: var(--el-text-color-primary);
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 4px;
      &:not(:has(.email-status)) { grid-template-columns: minmax(0, 1fr) auto; }

      .email-status {
        display: flex;
        flex-direction: column;
        align-content: center;
        @media (max-width: 1366px) {
          flex-direction: row;
          gap: 5px;
        }
      }

      .name {
        min-width: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        padding-right: 10px;

        > span:first-child {
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }

        .name-skeleton {
          width: 150px;
          height: 1rem;
          @media (max-width: 767px) {
            width: 130px;
          }
        }
      }

      .phone-time {
        font-weight: normal;
        font-size: 12px;
        color: var(--text-2);
        padding-left: 6px;
        @media (min-width: 1367px) {
          display: none;
        }
      }
    }

    .email-text-skeleton {
      .text-skeleton-one {
        width: 80%;
        height: 16px;
        @media (max-width: 1366px) {
          width: 40%;
        }
        @media (max-width: 767px) {
          width: 70%;
        }
      }

      .text-skeleton-two {
        width: min(300px, 100%);
        height: 16px;
        @media (min-width: 1367px) {
          display: none;
        }
        @media (max-width: 1366px) {
          width: 100%;
        }
      }
    }

    .email-text {
      display: grid;
      grid-template-columns: auto 1fr;
      @media (max-width: 1366px) {
        grid-template-columns: 1fr;
      }

      .email-subject {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow: hidden;
        white-space: nowrap;
        min-width: 0;
        @media (min-width: 1367px) {
          padding-left: 5px;
        }
      }

      .code-tag {
        flex: 0 0 auto;
        max-width: 170px;
        height: 20px;
        line-height: 20px;
        font-size: 14px;
        color: var(--el-text-color-primary);
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        cursor: pointer;
      }

      .subject-text {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        min-width: 0;
      }

      .email-content {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-size: 13px;
        padding-left: 8px;
        color: var(--email-scroll-content-color);
        @media (max-width: 1366px) {
          padding-left: 0;
          margin-top: 0;
        }
      }
    }
  }


  .email-right {
    text-align: right;
    font-size: 12px;
    white-space: nowrap;
    display: flex;
    padding-left: 15px;
    align-items: center;
    @media (max-width: 1366px) {
      display: none;
    }
  }

  .email-right-skeleton {
    @media (max-width: 1366px) {
      display: none;
    }
  }

  &:hover {
    background-color: var(--email-hover-background);
    z-index: 0;
  }

  &.right-checked,
  &.right-checked:hover {
    background-color: var(--email-right-click-background);
  }

  &[data-checked="true"] {
    background: var(--accent-soft);
    box-shadow: inset 3px 0 var(--accent);
  }
}

:deep(.row-tools) {
  display: flex;
  align-items: center;
  flex: none;
}

.select-all-checkbox {
  margin-left: 4px;
}
.select-mode-btn {
  display: none;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--separator);
  border-radius: 9px;
  background: var(--card);
  color: var(--text-1);
  font-size: 13px;
  cursor: pointer;
  flex: none;
  &:hover, &[aria-pressed=true] {
    border-color: var(--accent);
    color: var(--accent-ink);
    background: var(--accent-soft);
  }
}
@media (max-width: 1366px) {
  .select-all-checkbox { display: none; }
  .select-mode-btn { display: inline-flex; align-items: center; justify-content: center; }
  :deep(.email-row) { padding: 9px 16px; }
  :deep(.title) { padding-right: 4px !important; }
  .email-container.select-mode :deep(.email-row) { padding-left: 6px; }
  :deep(.row-tools) { width: 34px; }
  :deep(.row-tools .checkbox),
  :deep(.row-tools .all-email-checkbox) { padding: 0; margin-right: 0; }
}

.reset, :deep(.mail-tool) {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  border: 0;
  border-radius: 10px;
  background: transparent;
  height: 34px;
  color: var(--text-2);
  cursor: pointer;
  &:hover, &:focus-visible { background: var(--accent-soft); color: var(--accent-ink); }
}
:deep(.mail-tool) { width: 34px; padding: 0; }
.reset { font-size: 13px; color: var(--accent-ink); }

.email-time {
  padding-right: v-bind(timePaddingRight);
}

:deep(.el-scrollbar__view) {
  height: 100%;
}

.header-actions {
  display: grid;
  grid-template-columns: auto minmax(0,1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--card);
  border-bottom: 1px solid var(--separator);

  .header-left {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    position: relative;
    column-gap: 3px;
    row-gap: 8px;
    color: var(--text-1);
  }

  .header-right {
    display: flex;
    gap: 6px;
    align-items: center;
    font-size: 13px;
    color: var(--text-2);
    white-space: nowrap;
  }

  .icon {
    font-size: 18px;
    cursor: pointer;
  }

  .more-icon {
    margin-top: 8px;
    margin-left: 15px;
  }
}

.del-status {
  color: var(--el-color-info);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  bottom: 1px;
}



.right-dropdown-item {
  display: flex;
  gap: 10px;
}

:deep(.el-dropdown-menu__item:last-child) {
  padding-bottom: 10px;
}

:deep(.el-dropdown-menu__item:first-child) {
  padding-top: 10px;
}

:deep(.el-dropdown-menu__item) {
  padding-right: 14px;
  padding-left: 14px;
}

.unread {
  height: 6px;
  width: 6px;
  background: var(--el-color-primary);
  margin-bottom: 2px;
  margin-right: 5px;
  border-radius: 50%;
  display: inline-block;
  justify-content: center;
}

ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

</style>
