import { defineStore } from 'pinia'
import { unref } from 'vue'
import { EmailUnreadEnum } from '@/enums/email-enum.js'

function callScroll(scroll, method, ...args) {
    unref(scroll)?.[method]?.(...args)
}

export const useEmailStore = defineStore('email', {
    state: () => ({
        deleteIds: 0,
        starScroll: null,
        emailScroll: null,
        contentData: {
            email: null,
            delType: null,
            showStar: true,
            showReply: true,
            showUnread: false
        },
        sendScroll: null,
        allEmailScroll: null,
    }),
    persist: {
        pick: ['contentData'],
    },
    actions: {
        markListRead(ids) {
            if (!ids?.length) return
            const current = this.contentData.email
            if (current && ids.includes(current.emailId)) current.unread = EmailUnreadEnum.READ
            for (const scroll of [this.emailScroll, this.starScroll, this.allEmailScroll]) {
                callScroll(scroll, 'localRead', ids)
            }
        },
        syncStar(emailId, starred) {
            for (const scroll of [this.emailScroll, this.sendScroll]) {
                const row = unref(scroll)?.emailList?.find(item => item.emailId === emailId)
                if (row) row.isStar = Number(starred)
            }
            if (starred) callScroll(this.starScroll, 'refreshList')
            else callScroll(this.starScroll, 'deleteEmail', [emailId])
        },
    },
})
