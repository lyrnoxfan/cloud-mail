// Node 24: node --test test/email-list.test.mjs (no Wrangler, network or deployment).
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { getTableColumns, getTableName } from 'drizzle-orm';
import account from '../src/entity/account.js';
import email from '../src/entity/email.js';
import { att } from '../src/entity/att.js';
import { star } from '../src/entity/star.js';
import user from '../src/entity/user.js';

// Worker imports omit .js; resolve those imports without changing the production modules.
const hooks = registerHooks({
	resolve(specifier, context, next) {
		try {
			return next(specifier, context);
		} catch (error) {
			if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
			return next(specifier + '.js', context);
		}
	}
});
const { default: emailService } = await import('../src/service/email-service.js');
const { default: starService } = await import('../src/service/star-service.js');
const { default: settingService } = await import('../src/service/setting-service.js');
const { t: translate } = await import('../src/i18n/i18n.js');
hooks.deregister();

function fixture(t) {
	const db = new DatabaseSync(':memory:');
	t.after(() => db.close());
	for (const table of [email, account, att, star, user]) {
		const columns = Object.values(getTableColumns(table)).map(c =>
			`${c.name} ${c.getSQLType()}${c.primary ? ' primary key' : ''}`);
		db.exec(`create table ${getTableName(table)} (${columns.join(', ')})`);
	}
	db.exec(`
		create index idx_email_list_account on email(user_id, account_id, type, is_del, email_id);
		create index idx_email_list_user on email(user_id, type, is_del, email_id);
		create index idx_attachments_email_type on attachments(email_id, type);
		create index idx_star_user_email on star(user_id, email_id);
		insert into user(user_id, email) values (7, 'owner@example.test'), (8, 'other@example.test');
		insert into account(account_id, user_id, is_del, all_receive) values
			(1, 7, 0, 0), (2, 7, 0, 1), (3, 7, 1, 0), (4, 8, 0, 1);
	`);
	function add(id, fields = {}) {
		const values = { email_id: id, user_id: 7, account_id: 1, type: 0, is_del: 0, unread: 0, ...fields };
		db.prepare(`insert into email (${Object.keys(values)}) values (${Object.keys(values).map(() => '?')})`)
			.run(...Object.values(values));
	}
	// Let Drizzle build and map the real queries; only adapt D1 statements to in-memory SQLite.
	const queries = [];
	const d1 = {
		prepare(sql) {
			queries.push(sql);
			const stmt = db.prepare(sql);
			stmt.setReturnArrays(true);
			return { bind: (...args) => ({ raw: () => stmt.all(...args), run: () => stmt.run(...args) }) };
		}
	};
	const c = { env: { db: d1 } };
	const list = (params = {}) => emailService.list(c, {
		accountId: '1', allReceive: '0', full: '0', ...params
	}, 7);
	return { c, db, add, list, queries };
}

function check(result, ids, total = ids.length) {
	assert.deepEqual(result.list.map(row => row.emailId), ids);
	assert.equal(result.total, total);
}

test('literal search covers names, subject, addresses and sent recipient values, not body or JSON keys', async t => {
	const { add, list } = fixture(t);
	add(1, { subject: "10%_off\\O'Neil", name: '李明', send_email: 'from@demo.test', to_name: '小王', to_email: 'to@demo.test' });
	add(2, { subject: '100Xoff', text: 'body only', recipient: 'bad json' });
	add(3, { type: 1, recipient: JSON.stringify([{ address: 'first@test' }, { address: 'other@test', name: '王五' }]) });
	for (const q of ['%', '_', '\\', "o'NEIL", ' 李明 ', '小王', 'FROM@', 'to@']) check(await list({ q }), [1]);
	for (const q of ['body only', "' OR 1=1 --"]) check(await list({ q }), []);
	check(await list({ q: '  ' }), [2, 1]);
	check(await list({ q: 'OTHER@', type: '1' }), [3]);
	check(await list({ q: '王五', type: '1' }), [3]);
	check(await list({ q: 'address', type: '1' }), []);
	const prefix = '📬'.repeat(99);
	add(4, { subject: prefix + '甲' });
	add(5, { subject: prefix + '乙' });
	check(await list({ q: prefix + '甲extra' }), [4]);
});

test('filters combine before both cursor directions; multiple attachments never duplicate rows', async t => {
	const { db, add, list, queries } = fixture(t);
	for (let id = 1; id <= 7; id++) add(id, { subject: id === 7 ? 'other' : 'report', unread: id === 3 ? 1 : 0 });
	db.exec(`insert into attachments(email_id, user_id, type, content_id) values
		(1,7,0,null), (1,7,0,null), (2,7,1,null), (3,7,0,null), (4,7,0,'cid'),
		(5,7,0,null), (6,8,0,null), (7,7,0,null)`);
	const filters = { q: 'rep', unreadOnly: '1', hasAttachment: '1', size: '1' };
	check(await list(filters), [5], 2);
	check(await list({ ...filters, emailId: '5' }), [1], 2);
	check(await list({ ...filters, emailId: '1' }), [], 2);
	check(await list({ ...filters, timeSort: '1', emailId: '1' }), [5], 2);
	check(await list({ hasAttachment: '1' }), [7, 5, 3, 1]);
	check(await list({ hasAttachment: '0', unreadOnly: '0' }), [7, 6, 5, 4, 3, 2, 1]);
	const plan = db.prepare('explain query plan ' + queries[0]).all().map(row => row.detail).join('\n');
	assert.match(plan, /idx_attachments_email_type/);
	assert.match(plan, /idx_email_list_account/);
});

test('sent filters work across active accounts without including deleted or foreign mail', async t => {
	const { db, add, list } = fixture(t);
	const sent = { type: 1, recipient: '[{"address":"team@test"}]' };
	add(1, sent);
	add(2, { ...sent, account_id: 2 });
	add(3, { ...sent, account_id: 3 });
	add(4, { ...sent, account_id: 4, user_id: 8 });
	add(5, { ...sent, is_del: 1 });
	add(6, { ...sent, unread: 1 });
	add(7, { ...sent, type: 0 });
	add(8, sent);
	db.exec('insert into attachments(email_id, user_id, type) select email_id, user_id, 0 from email where email_id < 8');
	const filters = { type: '1', q: 'team@', hasAttachment: '1', unreadOnly: '1' };
	check(await list(filters), [1]);
	check(await list({ ...filters, allReceive: '1' }), [2, 1]);
	check(await list({ ...filters, allReceive: '1', emailId: '2' }), [1], 2);
});

test('exact lookup respects ownership, account, type, soft deletion and additional filters', async t => {
	const { db, add, list, queries } = fixture(t);
	add(1, { text: 'body', content: '<p>body</p>' });
	add(2, { account_id: 2 });
	add(3, { account_id: 3 });
	add(4, { user_id: 8, account_id: 4 });
	add(5, { is_del: 1 });
	add(6, { type: 1 });
	db.exec('insert into attachments(email_id, user_id, type) values(1,7,0)');
	const detail = { full: '1', size: '1', exactId: '1' };
	const result = await list(detail);
	check(result, [1]);
	assert.equal(result.list[0].content, '<p>body</p>');
	assert.equal(result.list[0].attList.length, 1);
	assert.equal(queries.length, 2); // Primary key + attachment batch only.
	check(await list({ ...detail, q: 'other' }), []);
	check(await list({ ...detail, exactId: '2' }), []);
	check(await list({ ...detail, exactId: '6', type: '1' }), [6]);
	for (const exactId of ['3', '4', '5', '6', '99']) check(await list({ ...detail, allReceive: '1', exactId }), []);
	const all = await list({ allReceive: undefined, accountId: '2' });
	check(all, [2, 1]);
	assert.deepEqual(all.list.map(row => row.accountId), [2, 1]);
	check(await list({ allReceive: undefined, accountId: '3' }), []);
	check(await list({ allReceive: undefined, accountId: '4' }), []);
	queries.length = 0;
	for (const exactId of ['', ' ', '-1', '0', '0x1', '1.0', '1e0', '1x', '9007199254740992']) {
		const invalid = await list({ ...detail, exactId });
		check(invalid, []);
		assert.equal(invalid.latestEmail.emailId, 0);
	}
	assert.equal(queries.length, 0);
});

test('unfiltered API preserves default full mode, brief previews, stars, latest and size limits', async t => {
	const { db, add, list } = fixture(t);
	for (let id = 1; id <= 55; id++) add(id, { text: 'preview', content: '<p>html</p>' });
	db.exec('insert into star(user_id, email_id) values(7,55), (8,54)');
	const full = await list({ full: undefined });
	assert.equal(full.list.length, 10);
	assert.equal(full.list[0].content, '<p>html</p>');
	assert.deepEqual(full.list[0].attList, []);
	assert.deepEqual(full.latestEmail, { emailId: 55, accountId: 1, userId: 7 });
	const brief = await list({ size: '999' });
	assert.equal(brief.total, 55);
	assert.equal(brief.list.length, 50);
	assert.equal(brief.list[0].isStar, 1);
	assert.equal(brief.list[1].isStar, 0);
	assert.equal(brief.list[0].listText, 'preview');
	for (const key of ['text', 'content', 'attList']) assert.ok(!(key in brief.list[0]));
	for (const size of ['-1', '1.2', 'foo']) assert.equal((await list({ size })).list.length, 10);
	check(await list({ size: '0' }), [], 55);
});

test('star details require the current user’s star and a live owned message', async t => {
	const { db, c, add } = fixture(t);
	add(1, { text: 'preview', content: 'star body' });
	add(2, { is_del: 1 });
	add(3, { user_id: 8 });
	add(4);
	add(5);
	db.exec(`insert into star(user_id,email_id) values(7,1),(7,2),(7,3),(8,4);
		insert into attachments(email_id, user_id, type) values (1,7,0)`);
	const list = params => starService.list(c, { size: '10', full: '1', ...params }, 7);
	const result = await list({ exactId: '1' });
	assert.equal(result.list[0].isStar, 1);
	assert.equal(result.list[0].content, 'star body');
	assert.equal(result.list[0].attList.length, 1);
	const brief = await list({ full: undefined });
	assert.deepEqual(brief.list.map(row => row.listText), ['preview']);
	assert.deepEqual(await list({ exactId: '1', emailId: '1' }), { list: [] });
	for (const exactId of ['2', '3', '4', '5', '999']) assert.deepEqual(await list({ exactId }), { list: [] });
});

test('admin exact lookup intersects the existing filters and counts without the cursor', async t => {
	const { c, add, queries } = fixture(t);
	add(1, { name: 'Lee', subject: 'Report', to_email: 'work@test', content: 'admin body' });
	add(2, { type: 1, user_id: 8 });
	add(3, { is_del: 1 });
	add(4, { status: 7 });
	const detail = { exactId: '1', full: '1', size: '1' };
	const list = params => emailService.allList(c, { ...detail, ...params });
	const result = await list({ name: 'Le', subject: 'rep', accountEmail: 'work', userEmail: 'owner' });
	check(result, [1]);
	assert.equal(result.list[0].content, 'admin body');
	assert.equal(result.list[0].userEmail, 'owner@example.test');
	assert.equal(queries.length, 2);
	for (const filter of [{ name: 'no' }, { subject: 'no' }, { userEmail: 'other' }, { accountEmail: 'no' },
		{ type: 'send' }, { type: 'delete' }, { type: 'noone' }, { type: 'invalid' }, { exactId: '2' }]) {
		check(await list(filter), []);
	}
	check(await list({ type: 'send', exactId: '2' }), [2]);
	check(await list({ type: 'delete', exactId: '3' }), [3]);
	check(await list({ type: 'noone', exactId: '4' }), [4]);
	check(await list({ type: 'all', exactId: '2' }), [2]);
	check(await list({ emailId: '1', userEmail: 'owner' }), [], 1);
	check(await list({ exactId: undefined, type: 'all', emailId: '1', timeSort: '1' }), [2], 4);
});

test('invalid star/admin exact IDs never fall back to listing other mail', async t => {
	const { c, add, db, queries } = fixture(t);
	add(1);
	db.exec('insert into star(user_id,email_id) values(7,1)');
	for (const exactId of ['', ' 1', '0', '-1', '01', '1.0', '1e0', '1x', '9007199254740992', null, ['1']]) {
		const params = { size: '1', exactId, full: '1' };
		assert.deepEqual(await starService.list(c, params, 7), { list: [] });
		const admin = await emailService.allList(c, params);
		check(admin, []);
		assert.equal(admin.latestEmail.emailId, 0);
	}
	assert.equal(queries.length, 0);
});

test('both latest endpoints keep their 20-row limit, default full payload and optional brief mode', async t => {
	const { c, db, add, queries } = fixture(t);
	for (let id = 1; id <= 25; id++) add(id, { text: 'preview', content: 'html' });
	add(26, { type: 1 });
	add(27, { user_id: 8, account_id: 4, text: 'preview', content: 'html' });
	db.exec('insert into attachments(email_id,user_id,type) values(25,7,0), (27,8,0)');
	for (const admin of [false, true]) {
		const latest = (full, emailId = '0') => admin ? emailService.allEmailLatest(c, { emailId, full })
			: emailService.latest(c, { emailId, full, accountId: '1', allReceive: '0' }, 7);
		queries.length = 0;
		const brief = await latest('0');
		assert.equal(queries.length, 1);
		assert.equal(brief.length, 20);
		assert.equal(brief[0].emailId, admin ? 27 : 25);
		assert.equal(brief[0].listText, 'preview');
		if (admin) assert.equal(brief[0].userEmail, 'other@example.test');
		else assert.equal(brief[0].accountId, 1);
		for (const key of ['content', 'text', 'attList']) assert.ok(!(key in brief[0]));
		const full = await latest();
		assert.deepEqual(full.map(item => item.emailId), brief.map(item => item.emailId));
		assert.equal(full[0].content, 'html');
		assert.equal(full[0].listText, 'preview');
		assert.equal(full[0].attList.length, 1);
		assert.deepEqual((await latest('0', '24')).map(item => item.emailId), admin ? [27, 25] : [25]);
	}
});

test('reject more than 10 ordinary attachments before any settings, storage or sending', async t => {
	const stop = new Error('stop before any I/O');
	const query = t.mock.method(settingService, 'query', () => { throw stop; });
	const send = count => emailService.send({}, { attachments: Array.from({ length: count }, () => ({})) }, 7);
	await assert.rejects(send(11), { name: 'BizError', message: translate('attLimit') });
	assert.equal(query.mock.callCount(), 0);
	await assert.rejects(send(10), stop);
	assert.equal(query.mock.callCount(), 1);
});

test('ordinary and admin read return matched numeric IDs once, including already read rows', async t => {
	const { c, add, db } = fixture(t);
	add(1);
	add(2, { unread: 1 });
	add(3, { user_id: 8 });
	const owned = await emailService.read(c, { emailIds: ['1', 1, 2] }, 7);
	assert.deepEqual(owned.sort(), [1, 2]);
	await assert.rejects(emailService.read(c, { emailIds: [3] }, 7), { code: 403 });
	assert.deepEqual(await emailService.allRead(c, { emailIds: ['3', 3] }), [3]);
	assert.equal(db.prepare('select count(*) as n from email where unread = 1').get().n, 3);
});
