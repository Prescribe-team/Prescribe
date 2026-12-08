import { getStaticJson, json, requireDatabase } from '../_lib.js';

export async function onRequest({ request, env }) {
  if (!['GET', 'POST', 'OPTIONS'].includes(request.method)) return json({ error: 'Method not allowed' }, 405);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  let db;
  try { db = requireDatabase(env); }
  catch (error) { return json({ error: error.message }, 503); }

  try {
    if (request.method === 'GET') {
      const row = await db.prepare("SELECT value FROM app_data WHERE key = 'doctor_settings'").first();
      if (row) return json(JSON.parse(row.value));
      return json((await getStaticJson(request, 'settings.json')) || {});
    }
    const settings = await request.json();
    await db.prepare(`INSERT INTO app_data (key, value) VALUES ('doctor_settings', ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(settings)).run();
    return json(settings);
  } catch (error) {
    console.error('Settings API error:', error);
    return json({ error: 'Settings operation failed' }, request.method === 'POST' ? 400 : 500);
  }
}
