import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env, { PAYPAL_CLIENT_ID: 'id', PAYPAL_CLIENT_SECRET: 'sec', REVIEW_ADMIN_KEY: 'k'.repeat(43) });
const ID = '5O190127TN364715T';
let capture;
globalThis.fetch = async (url) => {
  const R = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
  if (url.endsWith('/token')) return R({ access_token: 't' });
  if (!url.includes(ID)) return R({}, 404);
  const amount = { currency_code: 'USD', value: '35.00' };
  return R({ status: 'COMPLETED', payer: { email_address: 'Mom@x.com' }, purchase_units: [{ custom_id: 'bundle', amount, payments: { captures: [{ status: capture, amount }] } }] });
};
const { store, giftLog } = await import('../lib/reviews.js');
const pub = await import('../api/reviews.js'), admin = await import('../api/reviews-admin.js');
const db = new Map(), sent = new Map();
Object.assign(giftLog, { save: async (g) => { sent.set(g.code, g); }, all: async () => [...sent.values()].map((g) => ({ ...g, got: 0, first: null })) });
Object.assign(store, { read: async (i) => db.get(i) || null, write: async (r) => { db.set(r.id, r); }, ids: async () => [...db.keys()], remove: async (i) => { db.delete(i); } });
const post = (m, b, k) => m.POST(new Request('https://s/', { method: 'POST', body: JSON.stringify(b), headers: k ? { Authorization: 'Bearer ' + k } : {} }));
const K = process.env.REVIEW_ADMIN_KEY;
const base = { name: 'Amy', rating: 4, text: 'Clear and easy to follow.', agree: true };
const shown = async () => (await (await pub.GET()).json()).reviews;
test.beforeEach(() => { db.clear(); capture = 'COMPLETED'; });

test('buyer review stays hidden until approved, once per order, no email kept', async () => {
  const b = { ...base, orderId: ID.toLowerCase(), email: ' mom@x.com ' };
  assert.equal((await post(pub, b)).status, 200);
  assert.equal((await post(pub, b)).status, 409);
  assert.equal((await shown()).length, 0);
  assert.ok(!JSON.stringify([...db.values()]).toLowerCase().includes('mom@'));
  const id = [...db.keys()][0];
  await post(admin, { action: 'approve', id }, K);
  const [r] = await shown();
  assert.deepEqual([r.free, r.book, r.id, r.status], [false, 'All three e-books', undefined, undefined]);
  await post(admin, { action: 'hide', id }, K); assert.equal((await shown()).length, 0);
  await post(admin, { action: 'delete', id }, K); assert.equal(db.size, 0);
});
test('wrong email, refunded and unknown orders are refused', async () => {
  assert.equal((await post(pub, { ...base, orderId: ID, email: 'a@b.c' })).status, 404);
  assert.equal((await post(pub, { ...base, orderId: 'AAAAAAAAAAAA', email: 'mom@x.com' })).status, 404);
  capture = 'REFUNDED'; assert.equal((await post(pub, { ...base, orderId: ID, email: 'mom@x.com' })).status, 404);
});
test('free code works once and is always marked free', async () => {
  const { newCode } = await import('../lib/reviews.js'); const code = newCode();
  const b = { ...base, code, book: 'husband', free: false };
  assert.equal((await post(pub, { ...b, code: code.slice(0, -1) + (code.endsWith('0') ? '1' : '0') })).status, 404);
  assert.equal((await post(pub, { ...b, book: 'constructor' })).status, 400);
  assert.equal((await post(pub, b)).status, 200);
  assert.equal((await post(pub, b)).status, 409);
  assert.equal([...db.values()][0].free, true);
});
test('admin needs the key; bad input refused', async () => {
  assert.equal((await post(admin, { action: 'gift', sku: 'bundle' })).status, 401);
  assert.equal((await post(admin, { action: 'gift', sku: 'bundle' }, 'x')).status, 401);
  assert.equal((await admin.GET(new Request('https://s/'))).status, 401);
  assert.equal((await post(admin, { action: 'delete', id: '../x' }, K)).status, 400);
  for (const x of [{ rating: 6 }, { rating: '5' }, { text: 'short' }, { agree: false }, { name: '' }, { name: 'a'.repeat(41) }]) assert.equal((await post(pub, { ...base, orderId: ID, email: 'mom@x.com', ...x })).status, 400);
});

test('free e-book link: signed book, expiry, and one review for that book', async () => {
  const gift = await import('../api/gift.js');
  const g = (q) => gift.GET(new Request('https://s/api/gift?' + q));
  const { code } = await (await post(admin, { action: 'gift', sku: 'husband', name: 'amy' }, K)).json();
  assert.equal((await post(admin, { action: 'gift', sku: 'x', name: 'amy' }, K)).status, 400);
  const d = await (await g('c=' + code)).json();
  assert.equal(d.books.length, 1);
  const pdf = await gift.GET(new Request('https://s' + d.books[0].url));
  assert.equal(pdf.status, 200); assert.match(await pdf.text(), /^%PDF/);
  assert.match(pdf.headers.get('content-disposition'), /^attachment/);
  assert.match((await g(`c=${code}&f=husband&view=1`)).headers.get('content-disposition'), /^inline/);
  assert.equal((await g(`c=${code}&f=three-kids`)).status, 403);
  assert.equal((await g(`c=${code.replace('GIFT-H', 'GIFT-B')}&f=three-kids`)).status, 403);
  assert.equal((await g('c=' + code.replace(/H\d{5}/, 'H99999'))).status, 404);
  assert.equal((await g('')).status, 404);
  const now = Date.now; Date.now = () => now() + 16 * 864e5;
  try {
    assert.equal((await g('c=' + code)).status, 410); assert.equal((await g(`c=${code}&f=husband`)).status, 403);
    assert.equal((await post(pub, { ...base, code, book: 'bundle' })).status, 200);
  } finally { Date.now = now; }
  assert.deepEqual([[...db.values()][0].book, [...db.values()][0].free], ['husband', true]);
  assert.equal((await post(pub, { ...base, code })).status, 409);
});

test('gift list shows who was sent a link and who reviewed', async () => {
  sent.clear();
  const { newGift } = await import('../lib/reviews.js'); const code = newGift('bundle');
  assert.equal((await post(admin, { action: 'gift', sku: 'bundle' }, K)).status, 400);
  assert.equal((await post(admin, { action: 'gift', code: code.slice(0, -1) + 'Z', name: 'a' }, K)).status, 400);
  assert.equal((await post(admin, { action: 'gift', code, name: 'mom_a' }, K)).status, 200);
  const seen = async () => (await (await admin.GET(new Request('https://s/', { headers: { Authorization: 'Bearer ' + K } }))).json()).gifts[0];
  let g = await seen(); assert.deepEqual([g.name, g.total, g.reviewed], ['mom_a', 3, false]);
  await post(pub, { ...base, code }); g = await seen(); assert.equal(g.reviewed, true);
  assert.ok(!JSON.stringify(await shown()).includes('mom_a'));
});
