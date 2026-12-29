import { json, readBody, fail } from '../lib/http.js';
import { PRODUCTS } from '../lib/products.js';
import { store, giftLog, allReviews, isAdmin, newGift, readGift, reviewId, validId, BOOKS } from '../lib/reviews.js';

// 후기 관리 화면 전용. REVIEW_ADMIN_KEY 를 아는 사람만 쓸 수 있어요.
export async function GET(request) {
  try {
    if (!isAdmin(request)) return json({ error: 'denied' }, 401);
    const [reviews, gifts] = await Promise.all([allReviews(), giftLog.all()]);
    return json({
      reviews: reviews.map((r) => ({ ...r, book: BOOKS[r.book] })),
      gifts: gifts.map((g) => {
        const { sku, until } = readGift(g.code) || {};
        return { ...g, until, book: BOOKS[sku], total: PRODUCTS[sku]?.files.length, reviewed: reviews.some((r) => r.id === reviewId(g.code)) };
      }).sort((a, b) => (a.name < b.name ? -1 : 1)),
    });
  } catch (e) { return fail(e); }
}

export async function POST(request) {
  try {
    if (!isAdmin(request)) return json({ error: 'denied' }, 401);
    const { action, id, sku, name: rawName, code: known } = await readBody(request);
    if (action === 'gift') {
      // code 가 오면 이미 보낸 링크에 이름만 붙여요.
      const code = known === undefined ? newGift(sku) : (typeof known === 'string' && readGift(known) ? known : null);
      const name = typeof rawName === 'string' ? rawName.trim() : '';
      if (!code || !name || name.length > 60) return json({ error: 'input' }, 400);
      await giftLog.save({ code, name });
      return json({ code });
    }
    if (!validId(id)) return json({ error: 'input' }, 400);
    const r = await store.read(id);
    if (!r) return json({ error: 'not found' }, 404);
    if (action === 'delete') await store.remove(id);
    else if (action === 'approve' || action === 'hide') await store.write({ ...r, status: action === 'approve' ? 'approved' : 'hidden' }, true);
    else return json({ error: 'input' }, 400);
    return json({ ok: true });
  } catch (e) { return fail(e); }
}
