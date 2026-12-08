import { getStore } from '@netlify/blobs';

const STORE_NAME = 'prescribe-settings';
const KEY_NAME = 'doctor_settings';

export const config = {
  path: ['/api/settings', '/api/settings/*']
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

  // GET: Return saved settings, or fallback to fetching static /settings.json
  if (method === 'GET') {
    if (store) {
      try {
        const data = await store.get(KEY_NAME, { type: 'json', consistency: 'strong' });
        if (data && (data.clinic || data.doctors)) {
          return new Response(JSON.stringify(data), { status: 200, headers });
        }
      } catch (e) {
        console.error('Blobs read error:', e);
      }
    }

    // Fallback: fetch /settings.json from site origin
    try {
      const fallbackUrl = new URL('/settings.json', url.origin);
      const res = await fetch(fallbackUrl);
      if (res.ok) {
        const json = await res.json();
        return new Response(JSON.stringify(json), { status: 200, headers });
      }
    } catch (e) {
      console.error('Fallback read error:', e);
    }

    return new Response(JSON.stringify({}), { status: 200, headers });
  }

  // POST: Update settings
  if (method === 'POST') {
    try {
      const newSettings = await req.json();
      if (store) {
        await store.setJSON(KEY_NAME, newSettings);
      }
      return new Response(JSON.stringify(newSettings), { status: 200, headers });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 400, headers });
    }
  }

  return new Response('Method Not Allowed', { status: 405, headers });
};
