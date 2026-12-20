import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { webhook } from '../.build/telegram/bot.js';
import { parseProductPost } from '../.build/telegram/importer.js';
import { Catalog } from '../.build/worker/catalog.js';
import { productInput } from '../.build/shared/validation.js';
import { LocalMediaStorage } from '../.build/server/local-media.js';
import { SqliteDatabase } from './support/sqlite.mjs';
import { environment, NOW } from './support/fixtures.mjs';

const title = 'винтажная велюровая кофта похожая на juicy couture';
const caption = `${title}\n\nразмер xs\n\nЦена 2000\n\nналичие кирка стора\n\nза покупкой @kirkaStr`;
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64');
function message(id = 1, extra = {}) {
  return { message_id: id, date: 1700000100, chat: { id: 101, type: 'private' }, from: { id: 101 },
    forward_origin: { type: 'channel', date: 1700000000, chat: { id: -10099 }, message_id: id },
    photo: [{ file_id: `photo_${id}`, file_unique_id: `unique_${id}` }], caption, ...extra };
}
function setup(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'kirka-forward-'));
  let db = new SqliteDatabase(path.join(root, 'test.sqlite'));
  const media = new LocalMediaStorage(path.join(root, 'uploads'));
  const env = { ...environment(db), SOURCE_CHANNEL_ID: '-10099' }, calls = [];
  const state = { failDownload: false, rejectSend: false };
  const request = async (url, options) => {
    const method = String(url).split('/').at(-1);
    const body = options?.body ? JSON.parse(options.body) : null;
    calls.push({ method, body });
    if (method === 'getFile') return Response.json({ ok: true, result: { file_path: 'photos/test.png' } });
    if (String(url).includes('/file/bot')) {
      if (state.failDownload) throw new Error('offline');
      return new Response(image);
    }
    if (method === 'sendMessage') return Response.json(state.rejectSend ? { ok: false, error_code: 429 } : { ok: true, result: { message_id: 900 } });
    throw new Error('Unexpected Telegram method');
  };
  const sendUpdate = update => webhook(new Request('https://kirka.example/api/telegram/webhook', {
    method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': env.TELEGRAM_WEBHOOK_SECRET }, body: JSON.stringify(update),
  }), env, () => new Catalog(db, media, NOW).settings(), request, NOW, media);
  t.after(() => { db.close(); rmSync(root, { recursive: true, force: true }); });
  return { get db() { return db; }, env, media, root, calls, state,
    catalog: () => new Catalog(db, media, NOW),
    send: (m, updateId = m.message_id) => sendUpdate({ update_id: updateId, message: m }), sendUpdate,
    reopen() { db.close(); db = new SqliteDatabase(path.join(root, 'test.sqlite'), false); env.DB = db; },
    products: () => db.raw.prepare('SELECT * FROM products').all(),
  };
}

test('FORWARD parsing real title, clean description, all requested sizes/prices', () => {
  for (const size of ['размер xs', 'Размер: XS', 'size xs'])
    for (const price of ['Цена 2000', 'Цена: 2000', '2000₽', '2 000 ₽']) {
      const parsed = parseProductPost(message(1, { caption: `${title}\n${size}\n${price}\nналичие кирка стора\nза покупкой @kirkaStr` }));
      assert.equal(parsed.title, title); assert.equal(parsed.description, '');
      assert.equal(parsed.size, 'XS'); assert.equal(parsed.priceMinor, 200000);
    }
});

test('FORWARD single local photo, confirmation deep link and both public listings', async t => {
  const s = setup(t); await s.send(message());
  const [row] = s.products(), product = await s.catalog().detail(row.slug);
  assert.equal(product.title, title); assert.equal(product.size, 'XS'); assert.equal(product.priceMinor, 200000);
  assert.equal(product.description, ''); assert.equal(product.status, 'IN_STOCK'); assert.equal(product.publication, 'PUBLISHED');
  assert.equal(product.images.length, 1); assert.equal(product.images[0].provider, 'local');
  assert.match(product.images[0].url, /^\/media\//);
  assert.equal(readdirSync(path.join(s.root, 'uploads')).length, 2);
  for (const view of ['available', 'catalog']) assert.equal((await s.catalog().list(new URLSearchParams({ view }))).products.length, 1);
  const sent = s.calls.find(c => c.method === 'sendMessage').body;
  assert.match(sent.text, /✅ Товар добавлен/); assert.match(sent.text, /Размер: XS/); assert.match(sent.text, /2\s000\s₽/);
  assert.equal(new URL(sent.reply_markup.inline_keyboard[0][0].url).pathname, `/product/${row.slug}`);
});

test('FORWARD gate blocks non-admin, groups, copies, edits and channel updates', async t => {
  const s = setup(t);
  for (const m of [message(1, { from: { id: 999 } }), message(2, { chat: { id: -50, type: 'group' } }), message(3, { forward_origin: undefined })]) await s.send(m);
  for (const key of ['channel_post', 'edited_channel_post', 'edited_message']) await s.sendUpdate({ update_id: 40, [key]: message(4) });
  assert.equal(s.products().length, 0); assert.equal(s.calls.length, 0);
  s.env.ADMIN_TELEGRAM_IDS = '101,202';
  await s.send(message(5, { from: { id: 202 }, chat: { id: 202, type: 'private' } }));
  assert.equal(s.products().length, 1);
});

test('FORWARD ten-photo album concurrent/out-of-order creates one editable product', async t => {
  const s = setup(t);
  const parts = Array.from({ length: 10 }, (_, i) => message(i + 10, { media_group_id: 'album', caption: i === 0 ? caption : undefined }));
  await Promise.all(parts.slice(1).reverse().map(m => s.send(m)));
  assert.equal(s.products().length, 0);
  s.reopen();
  await Promise.all([s.send(parts[0]), s.send(parts[0]), ...parts.slice(1).map(m => s.send(m))]);
  assert.equal(s.products().length, 1);
  const p = await s.catalog().detail(s.products()[0].slug);
  assert.equal(p.images.length, 10);
  assert.equal(s.calls.filter(c => c.method === 'sendMessage').length, 1);
  const updated = await s.catalog().update(p.id, productInput({ ...p, title: 'Ручная правка', images: p.images.map(x => ({ id: x.id, alt: '' })) }));
  assert.equal(updated.title, 'Ручная правка'); assert.equal(updated.images.length, 10);
});

test('FORWARD caption-first album appends late photos to same product', async t => {
  const s = setup(t);
  await s.send(message(1, { media_group_id: 'album' }));
  s.reopen();
  await s.send(message(2, { media_group_id: 'album', caption: undefined }));
  assert.equal(s.products().length, 1);
  assert.equal((await s.catalog().detail(s.products()[0].slug)).images.length, 2);
  assert.equal(s.calls.filter(c => c.method === 'sendMessage').length, 1);
});

test('FORWARD new delivery IDs and new media group IDs cannot reimport same source', async t => {
  const s = setup(t), a = message(1, { media_group_id: 'first' }), b = message(2, { media_group_id: 'first', caption: undefined });
  await s.send(a); await s.send(b); s.reopen();
  await s.send({ ...b, message_id: 102, media_group_id: 'again' });
  await s.send({ ...a, message_id: 101, media_group_id: 'again' });
  await s.send({ ...a, message_id: 201, media_group_id: undefined });
  assert.equal(s.products().length, 1);
  assert.equal((await s.catalog().detail(s.products()[0].slug)).images.length, 2);
  assert.equal(s.calls.filter(c => c.method === 'sendMessage').length, 1);
});

test('FORWARD hidden origin fallback and legacy origin are deduplicated', async t => {
  const s = setup(t);
  const m = message(1, { forward_origin: { type: 'hidden_user', date: 1700000000, sender_user_name: 'Seller' } });
  await s.send(m); await s.send({ ...m, message_id: 2, photo: [{ file_id: 'changed_file_id', file_unique_id: 'unique_1' }] });
  assert.equal(s.products().length, 1);
  const legacy = message(3, { forward_origin: undefined, forward_date: 1700000000, forward_from_chat: { id: -10099 }, forward_from_message_id: 300 });
  await s.send(legacy); await s.send({ ...legacy, message_id: 4 });
  assert.equal(s.products().length, 2);
});

test('FORWARD sold markers never set SOLD; duplicates preserve manual status and fields', async t => {
  const s = setup(t), m = message(1, { caption: `${caption}\n#продано\nпродано` });
  await s.send(m); assert.equal(s.products()[0].status, 'IN_STOCK');
  const row = s.products()[0];
  await s.catalog().setStatus(row.id, 'SOLD', row.revision);
  s.db.raw.prepare("UPDATE products SET title='Ручное название',publication='ARCHIVED' WHERE id=?").run(row.id);
  await s.send({ ...m, message_id: 2 });
  assert.equal(s.products()[0].status, 'SOLD'); assert.equal(s.products()[0].title, 'Ручное название');
  assert.equal(s.products()[0].publication, 'ARCHIVED');
});

test('FORWARD download failure retries after restart without product/photo duplication', async t => {
  const s = setup(t); s.state.failDownload = true;
  await assert.rejects(s.send(message()));
  assert.equal(s.products().length, 1); assert.equal(s.products()[0].publication, 'DRAFT');
  assert.equal(s.calls.filter(c => c.method === 'sendMessage').length, 0);
  s.reopen(); s.state.failDownload = false;
  await s.send(message()); await s.send(message());
  assert.equal(s.products().length, 1); assert.equal(s.products()[0].publication, 'PUBLISHED');
  assert.equal((await s.catalog().detail(s.products()[0].slug)).images.length, 1);
});

test('FORWARD explicit confirmation rejection retries without reimport', async t => {
  const s = setup(t); s.state.rejectSend = true;
  await assert.rejects(s.send(message())); s.state.rejectSend = false;
  await s.send(message());
  assert.equal(s.products().length, 1); assert.equal(s.calls.filter(c => c.method === 'getFile').length, 1);
});

test('FORWARD /admin command remains available', async t => {
  const s = setup(t); s.env.RICH_MESSAGES = 'plain';
  await s.send(message(1, { forward_origin: undefined, photo: undefined, caption: undefined, text: '/admin' }));
  assert.equal(s.products().length, 0); assert.equal(s.calls.filter(c => c.method === 'sendMessage').length, 1);
});

test('seller routing survives import, album duplicates, admin edits and restart', async t => {
  const { sellerFromCaption, productSeller, sellerLink } = await import('../.build/shared/links.js');
  const { defaultSettings } = await import('../.build/shared/model.js');
  const s = setup(t);
  for (const [id, seller] of [[701,'stascreator'], [702,'leonpivo']]) {
    const post = message(id, { caption: `PATAGONIA Vintage Polartec\ncond:great\nsize L\n1900₽ / 63BYN\n@${seller}🖤\n#можнокупить` });
    await s.send(post);
    let list = await s.catalog().list(new URLSearchParams('view=available'));
    const p = list.products.find(p => p.sellerUrl === `https://t.me/${seller}`);
    assert.ok(p);
    assert.equal((await s.catalog().detail(p.slug)).sellerUrl, p.sellerUrl);
    assert.equal(new URL(sellerLink(productSeller(p,defaultSettings),'Хочу купить')).pathname, '/'+seller);
    const edited = await s.catalog().update(p.id, productInput({...p,title:'Edited '+id,revision:p.revision},false));
    await s.send(post,id+1000);
    s.reopen();
    assert.equal((await s.catalog().detail(p.slug)).sellerUrl, p.sellerUrl);
    assert.equal((await s.catalog().detail(p.slug)).title,edited.title);
  }
  assert.equal(sellerFromCaption('@STASCREATOR '),'https://t.me/stascreator');
  assert.equal(sellerFromCaption('https://t.me/leonpivo'),'https://t.me/leonpivo');
  for(const caption of ['@stascreator_fake','@other','@leonpivo @stascreator','']) assert.equal(sellerFromCaption(caption),undefined);
  assert.equal(productSeller({},defaultSettings),defaultSettings.managerUrl);
});
