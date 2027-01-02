import { FILES } from './products.js';
import { isLive } from './paypal.js';
import { samplePdf } from './sample-pdf.js';

export const text = (msg, status) => new Response(msg, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

// 받을 자격은 부르는 쪽에서 먼저 확인해요. log 는 처음 내려받은 시각을 남길 자리예요.
// view 가 true 면 저장 대신 브라우저에서 바로 열어요 (아이폰 인스타그램 앱처럼 저장이 안 되는 곳에서 읽을 수 있게).
export async function sendBook(key, log, view = false) {
  const headers = {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `${view ? 'inline' : 'attachment'}; filename="${FILES[key].file}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  // 테스트 결제(가짜 돈)로는 진짜 전자책을 내주지 않고 견본 PDF만 줘요.
  if (!isLive()) return new Response(samplePdf(FILES[key].title), { headers });

  const { get, head, put } = await import('@vercel/blob');
  const missing = () => { console.error('shop: PDF missing in Blob store', FILES[key].file); return text('We could not open the file. Please email us: apsnd11@gmail.com', 500); };
  if (!(await head(FILES[key].file).catch((e) => { if (e?.name === 'BlobNotFoundError' || e?.constructor?.name === 'BlobNotFoundError') return null; throw e; }))) return missing();
  // 환불 기준(내려받기 전인지)을 확인할 수 있게 처음 내려받은 시각을 남겨요. 실패해도 다운로드는 그대로 돼요.
  await put(log, new Date().toISOString(), { access: 'private', addRandomSuffix: false, allowOverwrite: false }).catch(() => {});
  // 파일은 마지막에 열고 바로 보내요. 연 다음에 다른 일을 기다리면 "body disturbed" 오류가 나요.
  const file = await get(FILES[key].file, { access: 'private' });
  if (file?.statusCode !== 200) return missing();
  return new Response(file.stream, { headers });
}
