import { json, readBody, fail } from '../lib/http.js';
import { store, allReviews, isAdmin, newGift, validId, BOOKS } from '../lib/reviews.js';

// 후기 관리 화면 전용. REVIEW_ADMIN_KEY 를 아는 사람만 쓸 수 있어요.
export async function GET(request) {
  try {
    if (!isAdmin(request)) return json({ error: 'denied' }, 401);
    return json({ reviews: (await allReviews()).map((r) => ({ ...r, book: BOOKS[r.book] })) });
  } catch (e) { return fail(e); }
}

export async function POST(request) {
  try {
    if (!isAdmin(request)) return json({ error: 'denied' }, 401);
    const { action, id, sku } = await readBody(request);
    if (action === 'gift') { const code = newGift(sku); return code ? json({ code }) : json({ error: 'input' }, 400); }
    if (!validId(id)) return json({ error: 'input' }, 400);
    const r = await store.read(id);
    if (!r) return json({ error: 'not found' }, 404);
    if (action === 'delete') await store.remove(id);
    else if (action === 'approve' || action === 'hide') await store.write({ ...r, status: action === 'approve' ? 'approved' : 'hidden' }, true);
    else return json({ error: 'input' }, 400);
    return json({ ok: true });
  } catch (e) { return fail(e); }
}
