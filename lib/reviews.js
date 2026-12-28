import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// 후기는 전자책과 같은 비공개 저장소(Blob)의 reviews/ 폴더에 한 건씩 저장해요. 이메일은 저장하지 않아요.
const path = (id) => `reviews/${id}.json`;
export const store = {
  async read(id) {
    const { get } = await import('@vercel/blob');
    const f = await get(path(id), { access: 'private', useCache: false });
    return f?.statusCode === 200 ? new Response(f.stream).json() : null;
  },
  async write(r, overwrite) {
    const { put } = await import('@vercel/blob');
    await put(path(r.id), JSON.stringify(r), { access: 'private', addRandomSuffix: false, allowOverwrite: overwrite, contentType: 'application/json' });
  },
  async ids() {
    const { list } = await import('@vercel/blob');
    const out = [];
    let cursor;
    do {
      const page = await list({ prefix: 'reviews/', cursor });
      out.push(...page.blobs.map((b) => b.pathname.slice(8, -5)));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  },
  async remove(id) {
    const { del } = await import('@vercel/blob');
    await del(path(id));
  },
};

export async function allReviews() {
  const rows = await Promise.all((await store.ids()).map((id) => store.read(id)));
  return rows.filter(Boolean).sort((a, b) => (a.at < b.at ? 1 : -1));
}

const adminKey = () => {
  const k = process.env.REVIEW_ADMIN_KEY?.trim();
  if (!k || k.length < 32) throw new Error('REVIEW_ADMIN_KEY is not set');
  return k;
};
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export const isAdmin = (request) => same(request.headers.get('authorization') || '', 'Bearer ' + adminKey());

// 무료로 읽은 분께 드리는 1회용 코드. 서버만 만들 수 있고, 코드 하나로 후기 하나만 남길 수 있어요.
const codeSig = (n) => createHmac('sha256', adminKey()).update('free-review.' + n).digest('hex').slice(0, 12).toUpperCase();
export const newCode = () => { const n = randomBytes(4).toString('hex').toUpperCase(); return `FREE-${n}-${codeSig(n)}`; };
export function validCode(code) {
  const m = /^FREE-([0-9A-F]{8})-([0-9A-F]{12})$/.exec(code);
  return !!m && same(m[2], codeSig(m[1]));
}

export const reviewId = (source) => createHash('sha256').update('review.' + source).digest('hex').slice(0, 24);
export const validId = (id) => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id);
export const BOOKS = { 'three-kids': 'Three Kids and a Flat Belly', 'six-weeks': 'Natural Recovery: Your First 6 Weeks', husband: 'A Postpartum Guide for Husbands', bundle: 'All three e-books' };
