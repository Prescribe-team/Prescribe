import { getStore } from '@netlify/blobs';

const STORE_NAME = 'prescribe-medicines';
const KEY_NAME = 'custom_medicines';
const normalizeMedicineName = (name) => String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
const dedupeMedicines = (items) => [...new Map(
  (Array.isArray(items) ? items : [])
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
    })
).values()];

export const config = {
  path: ['/api/medicines', '/api/medicines/*']
};

export default async (req, context) => {
  const method = req.method;
  const url = new URL(req.url);

  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Netlify-CDN-Cache-Control': 'no-store',
    'CDN-Cache-Control': 'no-store',
    'Pragma': 'no-cache',
    'Expires': '0'
  };

  if (method === 'OPTIONS') {
    return new Response('', { status: 200, headers });
  }

  let store;
  try {
    store = getStore({
      name: STORE_NAME,
      consistency: 'strong'
    });
  } catch (err) {
    console.error('getStore error:', err);
  }

  // GET: Return saved custom medicines
  if (method === 'GET') {
    if (store) {
      try {
        const data = await store.get(KEY_NAME, { type: 'json', consistency: 'strong' });
        if (Array.isArray(data)) {
          return new Response(JSON.stringify(dedupeMedicines(data)), { status: 200, headers });
        }
      } catch (e) {
        console.error('Blobs read error:', e);
      }
    }

    // Fallback: fetch /custom-medicines.json from site origin
    try {
      const fallbackUrl = new URL('/custom-medicines.json', url.origin);
      const res = await fetch(fallbackUrl);
      if (res.ok) {
        const json = await res.json();
        return new Response(JSON.stringify(dedupeMedicines(json)), { status: 200, headers });
      }
    } catch (e) {
      console.error('Fallback custom-medicines.json read error:', e);
    }

    return new Response(JSON.stringify([]), { status: 200, headers });
  }

  // POST: Add new medicine(s)
  if (method === 'POST') {
    try {
      const incoming = await req.json();
      let existing = [];

      if (store) {
        try {
          const data = await store.get(KEY_NAME, { type: 'json', consistency: 'strong' });
          if (Array.isArray(data)) existing = data;
        } catch (e) {}
      }

      if (existing.length === 0) {
        try {
          const fallbackUrl = new URL('/custom-medicines.json', url.origin);
          const res = await fetch(fallbackUrl);
          if (res.ok) {
            const json = await res.json();
            if (Array.isArray(json)) existing = json;
          }
        } catch (e) {}
      }

      const itemsToAdd = Array.isArray(incoming) ? incoming : [incoming];
      const existingMap = new Map(dedupeMedicines(existing).map((m) => [normalizeMedicineName(m.name), m]));

      itemsToAdd.forEach((item) => {
        if (item && item.name && item.name.trim().length > 1) {
          const normName = normalizeMedicineName(item.name);
          existingMap.set(normName, {
            name: normName,
            type: item.type || 'Tablet',
            frequency: item.frequency || '',
            duration: item.duration || '',
            qty: item.qty || '',
            timing: item.timing || '',
            source: 'Saved Medicine',
            updatedAt: new Date().toISOString()
          });
        }
      });

      const updatedList = Array.from(existingMap.values());
      if (store) {
        await store.setJSON(KEY_NAME, updatedList);
      }

      return new Response(JSON.stringify(updatedList), { status: 200, headers });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 400, headers });
    }
  }

  return new Response('Method Not Allowed', { status: 405, headers });
};
