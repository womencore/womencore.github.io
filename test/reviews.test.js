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
const { store } = await import('../lib/reviews.js');
const pub = await import('../api/reviews.js'), admin = await import('../api/reviews-admin.js');
const db = new Map();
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
  const { code } = await (await post(admin, { action: 'code' }, K)).json();
  const b = { ...base, code, book: 'husband', free: false };
  assert.equal((await post(pub, { ...b, code: code.slice(0, -1) + (code.endsWith('0') ? '1' : '0') })).status, 404);
  assert.equal((await post(pub, { ...b, book: 'constructor' })).status, 400);
  assert.equal((await post(pub, b)).status, 200);
  assert.equal((await post(pub, b)).status, 409);
  assert.equal([...db.values()][0].free, true);
});
test('admin needs the key; bad input refused', async () => {
  assert.equal((await post(admin, { action: 'code' })).status, 401);
  assert.equal((await post(admin, { action: 'code' }, 'x')).status, 401);
  assert.equal((await admin.GET(new Request('https://s/'))).status, 401);
  assert.equal((await post(admin, { action: 'delete', id: '../x' }, K)).status, 400);
  for (const x of [{ rating: 6 }, { rating: '5' }, { text: 'short' }, { agree: false }, { name: '' }, { name: 'a'.repeat(41) }]) assert.equal((await post(pub, { ...base, orderId: ID, email: 'mom@x.com', ...x })).status, 400);
});
