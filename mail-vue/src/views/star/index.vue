<template>
  <emailScroll type="star" ref="scroll"
               :allow-star="false"
               :email-read="emailRead" show-unread
               :getEmailList="getEmailList"
               :emailDelete="emailDelete"
               :star-add="starAdd"
               :star-cancel="starCancel"
               @jump="jumpContent"
               actionLeft="6px"
               :show-account-icon="false"
  />
</template>

<script setup>
import emailScroll from "@/components/email-scroll/index.vue"
import {emailDelete, emailRead} from "@/request/email.js";
import {starAdd, starCancel, starList} from "@/request/star.js";
import {useEmailStore} from "@/store/email.js";
import {defineOptions, onMounted, onUnmounted, ref} from "vue";
import router from "@/router/index.js";

defineOptions({
  name: 'star'
})

const scroll = ref({})
const emailStore = useEmailStore();

function jumpContent(email) {
  emailStore.contentData.email = email
  emailStore.contentData.delType = 'logic'
  emailStore.contentData.showStar = true
  emailStore.contentData.showReply = true
  emailStore.contentData.showUnread = email.type === 0
  router.push('/mail')
}

function getEmailList(emailId, size, signal, exactId) {
  return starList({emailId, size, exactId, full: exactId ? 1 : 0}, signal)
}

onMounted(() => {
  emailStore.starScroll = scroll.value
})
onUnmounted(() => {
  emailStore.starScroll = null
})

</script>
