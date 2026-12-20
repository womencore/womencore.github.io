import { createHmac, timingSafeEqual } from 'node:crypto';
import { isLive, keys, validOrderId } from './paypal.js';
import { CURRENCY } from './products.js';

export const COURSE_SKU = 'core-reset-block';
export const LESSON_COUNT = 10;
const checkoutHours = 1;
const accessDays = 7;

// Separate switch: enabling live e-book payments does not enable course payments.
export const courseLive = () => isLive() && process.env.COURSE_BLOCK_LIVE_ENABLE === 'true' && process.env.COURSE_BLOCK_CAPTIONS_READY === 'true';
export function courseConfig() {
  const price = (process.env.COURSE_BLOCK_PRICE || '').trim();
  const validPrice = /^(?:[1-9][0-9]{0,2})\.\d{2}$/.test(price);
  const period = (process.env.COURSE_BLOCK_ACCESS_DAYS || '').trim();
  const validPeriod = /^(?:0|[1-9][0-9]{0,3})$/.test(period);
  const live = courseLive();
  const ids = (process.env.COURSE_BLOCK_VIDEO_IDS || '').split(',').map(s => s.trim());
  const validVideos = ids.length === LESSON_COUNT && new Set(ids).size === LESSON_COUNT &&
    ids.every(id => /^[A-Za-z0-9_-]{11}$/.test(id));
  const credentials = keys(live);
  return {
    // Sandbox is always a demo; a test payment can never unlock a real video.
    live,
    price: validPrice ? price : (live ? null : '119.00'),
    days: validPeriod ? Number(period) : (live ? null : 365),
    checkout: Boolean(credentials.id && credentials.secret &&
      (!live || (validPrice && validPeriod && validVideos))),
    demo: !live,
    clientId: credentials.id || null,
    currency: CURRENCY,
    validVideos,
    ids: validVideos ? ids : [],
  };
}

function signature(orderId, purpose, expiry) {
  const secret = keys(courseLive()).secret;
  if (!secret) throw new Error('Course signing key is not configured');
  const key = createHmac('sha256', secret).update('womencore-course-v1').digest();
  return createHmac('sha256', key).update(`${COURSE_SKU}.${purpose}.${orderId}.${expiry}`).digest('base64url');
}

export function signCourseToken(orderId, purpose, now = Date.now()) {
  if (!validOrderId(orderId) || !['checkout','access'].includes(purpose)) throw new Error('Invalid course token request');
  const ttl = purpose === 'checkout' ? checkoutHours * 3600 : accessDays * 86400;
  const expiry = Math.floor(now / 1000) + ttl;
  return `${orderId}.${expiry}.${signature(orderId, purpose, expiry)}`;
}

export function verifyCourseToken(token, purpose, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 160 || !['checkout','access'].includes(purpose)) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [id,expiry,provided] = parts;
  const ttl = purpose === 'checkout' ? checkoutHours * 3600 : accessDays * 86400;
  if (!validOrderId(id) || !/^\d{10}$/.test(expiry) ||
      +expiry <= Math.floor(now / 1000) || +expiry > Math.floor(now / 1000) + ttl ||
      !/^[A-Za-z0-9_-]{43}$/.test(provided)) return null;
  const a = Buffer.from(signature(id,purpose,expiry)), b = Buffer.from(provided);
  return timingSafeEqual(a,b) ? id : null;
}

export function courseOrderState(order, now = Date.now()) {
  const units = order?.purchase_units;
  if (!Array.isArray(units) || units.length !== 1 || units[0].custom_id !== COURSE_SKU) return 'unpaid';
  const unit = units[0], captures = unit.payments?.captures;
  if (!Array.isArray(captures) || captures.length !== 1) return 'unpaid';
  const cap = captures[0];
  if (cap.status === 'PENDING') return 'pending';
  if (order.status !== 'COMPLETED' || cap.status !== 'COMPLETED' ||
      unit.amount?.currency_code !== CURRENCY || cap.amount?.currency_code !== CURRENCY ||
      !/^(?:[1-9][0-9]{0,2})\.\d{2}$/.test(unit.amount?.value || '') ||
      cap.amount?.value !== unit.amount.value) return 'unpaid';
  const cfg = courseConfig();
  // Do not grant a live entitlement unless the period has been explicitly set.
  if (cfg.live && cfg.days === null) return 'unpaid';
  if (cfg.days > 0) {
    const bought = Date.parse(cap.create_time || order.create_time || '');
    if (!Number.isFinite(bought) || now > bought + cfg.days * 86400000) return 'expired';
  }
  return 'paid';
}

export function publicCourseConfig() {
  const c = courseConfig();
  return { price:c.price, days:c.days, live:c.live, demo:c.demo, checkout:c.checkout,
    clientId:c.checkout ? c.clientId : null, currency:c.currency };
}

export function classroomUrl(orderId) {
  return '/en/classroom/core-reset-block/#access=' + encodeURIComponent(signCourseToken(orderId,'access'));
}
