import test from 'node:test';
import { keys } from '../lib/paypal.js';
import assert from 'node:assert/strict';
Object.assign(process.env, { PAYPAL_CLIENT_ID: 'id', PAYPAL_CLIENT_SECRET: 'sec' });
const ID = '5O190127TN364715T';
let orders, status, decline;
globalThis.fetch = async (url, o = {}) => {
  const R = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
  assert.ok(url.startsWith('https://api-m.sandbox.paypal.com'));
  if (url.endsWith('/token')) return R({ access_token: 't' });
  if (url.endsWith('/orders')) { const b = JSON.parse(o.body); orders = { [ID]: { id: ID, status: 'CREATED', payer: { email_address: 'Mom@x.com' }, purchase_units: b.purchase_units } }; return R({ id: ID }); }
  const ord = orders[ID];
  if (!url.includes(ID)) return R({}, 404);
  if (url.endsWith('/capture')) {
    if (decline) return R({ details: [{ issue: 'INSTRUMENT_DECLINED' }] }, 422);
    if (ord.status === 'COMPLETED') return R({ details: [{ issue: 'ORDER_ALREADY_CAPTURED' }] }, 422);
    ord.status = 'COMPLETED'; ord.purchase_units[0].payments = { captures: [{ status, amount: ord.purchase_units[0].amount }] }; return R(ord);
  }
  return R(ord);
};
const post = (m, b) => m.POST(new Request('https://s/api', { method: 'POST', body: JSON.stringify(b) }));
const [order, capture, recover, download, config] = await Promise.all(['order', 'capture', 'recover', 'download', 'config'].map((n) => import(`../api/${n}.js`)));
const dl = (u) => download.GET(new Request('https://s' + u));
test.beforeEach(() => { status = 'COMPLETED'; decline = false; });

test('buy bundle and download 3 files', async () => {
  assert.equal((await (await post(order, { sku: 'bundle', price: '0.01' })).json()).id, ID);
  assert.equal(orders[ID].purchase_units[0].amount.value, '35.00');
  const r = await (await post(capture, { orderId: ID })).json();
  assert.equal(r.links.length, 3);
  for (const l of r.links) { const d = await dl(l.url); assert.equal(d.status, 200); assert.match(await d.text(), /^%PDF/); }
  assert.equal((await (await post(capture, { orderId: ID })).json()).state, 'paid');
});
test('tampered, expired, other-file and refunded links are refused', async () => {
  await post(order, { sku: 'husband' });
  const u = (await (await post(capture, { orderId: ID })).json()).links[0].url;
  assert.equal((await dl(u.replace('f=husband', 'f=three-kids'))).status, 403);
  assert.equal((await dl(u.replace(/e=\d+/, 'e=1'))).status, 403);
  assert.equal((await dl(u.replace(/e=\d+/, 'e=99999999999'))).status, 403);
  assert.equal((await dl('/api/download?o=' + ID + '&f=husband')).status, 403);
  orders[ID].purchase_units[0].payments.captures[0].status = 'REFUNDED';
  assert.equal((await dl(u)).status, 403);
});
test('no links when unpaid, pending or declined', async () => {
  await post(order, { sku: 'husband' });
  decline = true; assert.equal((await post(capture, { orderId: ID })).status, 402); decline = false;
  status = 'PENDING'; const r = await (await post(capture, { orderId: ID })).json();
  assert.equal(r.state, 'pending'); assert.equal(r.links, undefined);
  assert.equal((await post(recover, { orderId: ID, email: 'mom@x.com' })).status, 404);
});
test('recover needs matching email', async () => {
  await post(order, { sku: 'husband' }); await post(capture, { orderId: ID });
  assert.equal((await post(recover, { orderId: ID, email: 'a@b.c' })).status, 404);
  assert.equal((await (await post(recover, { orderId: ID.toLowerCase(), email: ' mom@x.com ' })).json()).links.length, 1);
});
test('bad input', async () => {
  for (const sku of ['nope', 'constructor', undefined]) assert.equal((await post(order, { sku })).status, 400);
  assert.equal((await post(capture, { orderId: '../x' })).status, 400);
  assert.ok(!JSON.stringify(await (await config.GET()).json()).includes('sec'));
});
test('live mode uses only the live keys', () => {
  process.env.PAYPAL_ENV = 'live';
  assert.deepEqual(keys(), { id: undefined, secret: undefined });
  Object.assign(process.env, { PAYPAL_LIVE_CLIENT_ID: ' L ', PAYPAL_LIVE_CLIENT_SECRET: 'LS' });
  assert.deepEqual(keys(), { id: 'L', secret: 'LS' });
  delete process.env.PAYPAL_ENV;
  assert.deepEqual(keys(), { id: 'id', secret: 'sec' });
});
test('page and search data show the same prices as the server', async () => {
  const { readFileSync } = await import('node:fs');
  const { PRODUCTS } = await import('../lib/products.js');
  const html = readFileSync(new URL('../en/ebooks/index.html', import.meta.url), 'utf8');
  for (const [k, p] of Object.entries(PRODUCTS))
    for (const m of html.matchAll(new RegExp(`data-price="${k}">([^<]+)<`, 'g'))) assert.equal(Number(m[1]), Number(p.price));
  const ld = JSON.parse(html.match(/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(ld['@graph'].map((x) => x.offers.price), ['three-kids', 'six-weeks', 'husband'].map((k) => PRODUCTS[k].price));
});
