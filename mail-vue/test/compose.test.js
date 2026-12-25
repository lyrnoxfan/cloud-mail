import assert from 'node:assert/strict'
import test from 'node:test'
import {reactive} from 'vue'
import {
    composeForm, deleteDrafts, hasDraftContent, isSaveShortcut, isUnchangedQuote, loadDraft,
    normalizeRecipients, readAttachments, saveDraft, sendError
} from '../src/utils/compose.js'

// Stage mutations until the transaction succeeds. Inject failures in the second
// store to catch missing awaits and operations outside the transaction.
function draftDatabase() {
    let rows = {draft: new Map(), att: new Map()}
    let staged
    let nextId = 1
    function table(name) {
        return {
            async put(row) {
                const id = row.draftId ?? nextId++
                staged[name].set(id, structuredClone({...row, draftId: id}))
                return id
            },
            async get(id) { return structuredClone(staged[name].get(id)) },
            async bulkDelete(ids) { ids.forEach(id => staged[name].delete(id)) }
        }
    }
    return {
        draft: table('draft'), att: table('att'),
        get rows() { return rows },
        async transaction(mode, draft, att, action) {
            assert.equal(draft, this.draft)
            assert.equal(att, this.att)
            staged = structuredClone(rows)
            try {
                const result = await action()
                if (mode === 'rw') rows = staged
                return result
            } finally {
                staged = undefined
            }
        }
    }
}

const file = {filename: '附件.txt', size: 1, contentType: 'text/plain', content: 'YQ=='}

test('Ctrl+S and ⌘+S work without intercepting IME, browser save-as or handled events', () => {
    assert.ok(isSaveShortcut({key: 's', ctrlKey: true}))
    assert.ok(isSaveShortcut({key: 'S', metaKey: true}))
    assert.ok(!isSaveShortcut({key: 's'}))
    for (const extra of ['isComposing', 'defaultPrevented', 'altKey', 'shiftKey']) {
        assert.ok(!isSaveShortcut({key: 's', ctrlKey: true, [extra]: true}))
    }
})

test('drafts can contain just recipients, subject, inline image or attachments', () => {
    assert.equal(hasDraftContent(composeForm({subject: ' ', content: '\n'})), false)
    for (const data of [{receiveEmail: ['partial']}, {subject: '主题'}, {content: '<img src="x">'}, {attachments: [file]}]) {
        assert.ok(hasDraftContent(composeForm(data)))
    }
})

test('an unedited quote can close silently, but recipient and attachment edits count', () => {
    const original = composeForm({subject: 'Re: hi', content: '<blockquote>hi</blockquote>', receiveEmail: ['a@b.com']})
    assert.ok(isUnchangedQuote(composeForm(original), original))
    for (const data of [{subject: 'Hi'}, {content: 'OK'}, {receiveEmail: ['c@d.com']}, {attachments: [file]}]) {
        assert.equal(isUnchangedQuote({...original, ...data}, original), false)
    }
})

test('pasted recipients are deduplicated and incomplete addresses block sending', () => {
    const form = composeForm()
    assert.equal(sendError(form), 'emptyRecipientMsg')
    form.receiveEmail = normalizeRecipients(['a@b.com', ' a@b.com，c@d.com; e@f.net\npartial '])
    assert.deepEqual(form.receiveEmail, ['a@b.com', 'c@d.com', 'e@f.net', 'partial'])
    assert.equal(sendError(form), 'invalidRecipient')
    form.receiveEmail.pop()
    assert.equal(sendError(form), 'emptySubjectMsg')
    form.subject = 'hi'
    assert.equal(sendError(form), 'emptyContentMsg')
    form.content = '<div>hi</div>'
    form.attachments = Array(10).fill(file)
    assert.equal(sendError(form), undefined)
    form.attachments.push(file)
    assert.equal(sendError(form), 'attLimit')
})

test('a failed file selection leaves no partial additions and can be retried', async () => {
    const files = [{name: file.filename, size: file.size, type: file.contentType}, {name: 'b', size: 1, type: ''}]
    const form = composeForm({attachments: [file]})
    const add = async read => form.attachments.push(...await readAttachments(files, read))
    await assert.rejects(add(async item => {
        if (item.name === 'b') throw new Error('read failure')
        return file.content
    }), /read failure/)
    assert.deepEqual(form.attachments, [file])
    await add(async () => file.content)
    assert.deepEqual(form.attachments, [file, file, {...file, filename: 'b', contentType: ''}])
})

test('snapshots preserve reply metadata and attachments without storing list state or Vue proxies', async () => {
    const db = draftDatabase()
    const form = reactive(composeForm({
        name: 'A', sendEmail: 'a@b.com', accountId: 3, sendChannel: 'self', receiveEmail: ['c@d.com'],
        emailId: 42, sendType: 'reply', subject: 'Re: hi', content: '<div>OK</div>', text: 'OK', attachments: [file]
    }))
    const original = composeForm(form)
    form.checked = true
    const saving = saveDraft(db, form, 'first')
    form.attachments[0].filename = 'changed'
    form.receiveEmail.pop()
    const draftId = await saving
    assert.equal('attachments' in db.rows.draft.get(draftId), false)
    const draft = await loadDraft(db, draftId)
    assert.deepEqual(draft, {...original, draftId, createTime: 'first'})
    draft.attachments = []
    draft.subject = 'changed'
    assert.equal(await saveDraft(db, draft, 'second'), draftId)
    assert.equal(db.rows.draft.size, 1)
    assert.deepEqual(await loadDraft(db, draftId), {...draft, createTime: 'second'})
})

test('a failed attachment write rolls back inserts and updates without mutating the form', async () => {
    const db = draftDatabase()
    const form = composeForm({subject: 'saved', attachments: [file]})
    const draftId = await saveDraft(db, form, 'first')
    db.att.put = async () => { throw new Error('quota') }
    const edited = {...form, draftId, subject: 'updated'}
    await assert.rejects(saveDraft(db, edited, 'second'), /quota/)
    await assert.rejects(saveDraft(db, form, 'third'), /quota/)
    assert.equal(db.rows.draft.size, 1)
    assert.equal(edited.subject, 'updated')
    assert.deepEqual(await loadDraft(db, draftId), {...form, draftId, createTime: 'first'})
})

test('bulk delete rolls back on failure and removes both stores on retry', async () => {
    const db = draftDatabase()
    const form = composeForm({attachments: [file]})
    const ids = [await saveDraft(db, form, '1'), await saveDraft(db, form, '2')]
    const keep = await saveDraft(db, form, '3')
    const remove = db.att.bulkDelete
    db.att.bulkDelete = async () => { throw new Error('delete failed') }
    await assert.rejects(deleteDrafts(db, ids), /delete failed/)
    assert.equal(db.rows.draft.size, 3)
    assert.equal(db.rows.att.size, 3)
    db.att.bulkDelete = remove
    await deleteDrafts(db, ids)
    assert.deepEqual([...db.rows.draft.keys()], [keep])
    assert.deepEqual([...db.rows.att.keys()], [keep])
    await assert.rejects(loadDraft(db, ids[0]), /no longer exists/)
})
