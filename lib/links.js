import { createHmac, timingSafeEqual } from 'node:crypto';
import { FILES } from './products.js';
import { keys } from './paypal.js';

const DAYS = 7;

// 링크 서명용 열쇠는 페이팔 Secret에서 따로 만들어 써요 (설정할 값을 하나 줄이려고).
function sign(orderId, key, exp) {
  const { secret } = keys();
  if (!secret) throw new Error('PayPal secret is not set');
  const signKey = createHmac('sha256', secret).update('womencore-download-link').digest();
  return createHmac('sha256', signKey).update(`${orderId}.${key}.${exp}`).digest('base64url');
}

export function downloadLinks(orderId, keys) {
  const exp = Math.floor(Date.now() / 1000) + DAYS * 86400;
  return keys.map((key) => ({
    title: FILES[key].title,
    url: `/api/download?o=${orderId}&f=${key}&e=${exp}&s=${sign(orderId, key, exp)}`,
  }));
}

export function checkLink(orderId, key, exp, sig) {
  if (!FILES[key] || !/^\d+$/.test(exp || '') || Number(exp) * 1000 < Date.now()) return false;
  const a = Buffer.from(sign(orderId, key, exp));
  const b = Buffer.from(sig || '');
  return a.length === b.length && timingSafeEqual(a, b);
}
