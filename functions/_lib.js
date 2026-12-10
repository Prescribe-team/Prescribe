export const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, PATCH, OPTIONS',
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0'
};

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export function requireDatabase(env) {
  if (!env.PRESCRIBE_DB) throw new Error('Cloudflare D1 binding PRESCRIBE_DB is not configured');
  return env.PRESCRIBE_DB;
}

export function normalizeMedicineName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function dedupeMedicines(items) {
  return [...new Map((Array.isArray(items) ? items : [])
    .filter((item) => item?.name && normalizeMedicineName(item.name).length > 1)
    .map((item) => {
      const name = normalizeMedicineName(item.name);
      return [name, {
        name,
        type: item.type || 'Tablet',
        frequency: item.frequency || '',
        duration: item.duration || '',
        qty: item.qty || '',
        timing: item.timing || '',
        source: 'Saved Medicine',
        updatedAt: item.updatedAt || ''
      }];
    })).values()];
}

export async function getStaticJson(request, file) {
  const response = await fetch(new URL(`/${file}`, request.url));
  if (!response.ok) return null;
  return response.json();
}
