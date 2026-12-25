import {isEmail} from './verify-utils.js'

export const MAX_ATTACHMENTS = 10

export function normalizeRecipients(tags) {
    // Keep unfinished addresses in drafts. Sending validates the complete list.
    return [...new Set(tags.flatMap(tag => tag.split(/[,，;；\s]+/)).filter(Boolean))]
}

export function sendError(form) {
    if (!form.receiveEmail.length) return 'emptyRecipientMsg'
    if (!form.receiveEmail.every(isEmail)) return 'invalidRecipient'
    if (!form.subject.trim()) return 'emptySubjectMsg'
    if (!form.content.trim()) return 'emptyContentMsg'
    if (form.attachments.length > MAX_ATTACHMENTS) return 'attLimit'
}

export function isSaveShortcut(event) {
    return !event.defaultPrevented && !event.isComposing && !event.altKey && !event.shiftKey &&
        (event.ctrlKey || event.metaKey) && event.key?.toLowerCase() === 's'
}

export async function readAttachments(files, readFile) {
    // Append only complete selections, so retrying a failed batch won't duplicate files.
    const result = []
    for (const file of files) {
        const content = await readFile(file)
        result.push({content, filename: file.name, size: file.size, contentType: file.type})
    }
    return result
}

// Keep list-only state and Vue proxies out of IndexedDB and the send payload.
export function composeForm(source = {}) {
    return {
        sendEmail: source.sendEmail ?? '',
        receiveEmail: [...(source.receiveEmail ?? [])],
        accountId: source.accountId ?? -1,
        name: source.name ?? '',
        subject: source.subject ?? '',
        content: source.content ?? '',
        sendType: source.sendType ?? '',
        sendChannel: source.sendChannel ?? 'default',
        text: source.text ?? '',
        emailId: source.emailId ?? 0,
        attachments: (source.attachments ?? []).map(file => ({...file})),
        draftId: source.draftId ?? null,
    }
}

export function hasDraftContent(form) {
    return Boolean(form.content.trim() || form.subject.trim() || form.receiveEmail.length || form.attachments.length)
}

export function isUnchangedQuote(form, original) {
    return Boolean(original && !form.attachments.length && form.subject === original.subject &&
        form.content === original.content && form.receiveEmail.length === original.receiveEmail.length &&
        form.receiveEmail.every((email, i) => email === original.receiveEmail[i]))
}

export function loadDraft(db, id) {
    return db.transaction('r', db.draft, db.att, async () => {
        const draft = await db.draft.get(id)
        if (!draft) throw new Error('Draft no longer exists')
        const att = await db.att.get(id)
        return {...draft, attachments: att?.attachments ?? []}
    })
}

export function saveDraft(db, form, createTime) {
    const {draftId, attachments, ...draft} = composeForm(form)
    draft.createTime = createTime
    if (draftId != null) draft.draftId = draftId

    return db.transaction('rw', db.draft, db.att, async () => {
        const id = await db.draft.put(draft)
        await db.att.put({draftId: id, attachments})
        return id
    })
}

export function deleteDrafts(db, ids) {
    return db.transaction('rw', db.draft, db.att, async () => {
        await db.draft.bulkDelete(ids)
        await db.att.bulkDelete(ids)
    })
}
