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

// 무료 링크를 누구에게 보냈는지(gift-list/)와 처음 내려받은 시각(gifts/). 이름은 이 비공개 저장소에만 있어요.
export const giftLog = {
  async save(g) {
    const { put } = await import('@vercel/blob');
    await put(`gift-list/${reviewId(g.code)}.json`, JSON.stringify(g), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
  },
  async all() {
    const { list, get } = await import('@vercel/blob');
    const every = async (prefix) => {
      const out = [];
      let cursor;
      do { const p = await list({ prefix, cursor }); out.push(...p.blobs); cursor = p.hasMore ? p.cursor : undefined; } while (cursor);
      return out;
    };
    const [saved, got] = await Promise.all([every('gift-list/'), every('gifts/')]);
    const rows = await Promise.all(saved.map(async (b) => {
      const f = await get(b.pathname, { access: 'private', useCache: false });
      return f?.statusCode === 200 ? new Response(f.stream).json() : null;
    }));
    return rows.filter(Boolean).map((g) => {
      const mine = got.filter((b) => b.pathname.startsWith(`gifts/${reviewId(g.code)}/`));
      const first = mine.map((b) => new Date(b.uploadedAt).toISOString()).sort()[0] || null;
      return { ...g, got: mine.length, first };
    });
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

// 무료 전자책 링크 코드: 책과 만료일이 코드 안에 서명돼 있어서 바꿀 수 없어요. 받기는 14일, 후기는 그 뒤에도 쓸 수 있어요.
export const GIFT_DAYS = 14;
const GIFT = { B: 'bundle', T: 'three-kids', S: 'six-weeks', H: 'husband' };
const giftSig = (body) => createHmac('sha256', adminKey()).update('free-ebook.' + body).digest('hex').slice(0, 20).toUpperCase();
export function newGift(sku) {
  const letter = Object.keys(GIFT).find((k) => GIFT[k] === sku);
  if (!letter) return null;
  const body = `${letter}${Math.floor(Date.now() / 86400000) + GIFT_DAYS}-${randomBytes(4).toString('hex').toUpperCase()}`;
  return `GIFT-${body}-${giftSig(body)}`;
}
export function readGift(code) {
  const m = /^GIFT-(([BTSH])(\d{5})-[0-9A-F]{8})-([0-9A-F]{20})$/.exec(code);
  if (!m || !same(m[4], giftSig(m[1]))) return null;
  return { sku: GIFT[m[2]], until: new Date(Number(m[3]) * 86400000).toISOString().slice(0, 10), active: Date.now() < (Number(m[3]) + 1) * 86400000 };
}

export const reviewId = (source) => createHash('sha256').update('review.' + source).digest('hex').slice(0, 24);
export const validId = (id) => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id);
export const BOOKS = { 'three-kids': 'Three Kids and a Flat Belly', 'six-weeks': 'Natural Recovery: Your First 6 Weeks', husband: 'A Postpartum Guide for Husbands', bundle: 'All three e-books' };
