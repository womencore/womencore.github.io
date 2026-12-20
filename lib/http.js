export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export async function readBody(request) {
  try { return (await request.json()) || {}; } catch { return {}; }
}

export function fail(e) {
  console.error('shop', e?.status || '', e?.issue || '', e?.message);
  return json({ error: 'server' }, e?.status === 503 ? 503 : 502);
}
