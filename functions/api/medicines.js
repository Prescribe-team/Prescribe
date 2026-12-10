import { dedupeMedicines, getStaticJson, json, normalizeMedicineName, requireDatabase } from '../_lib.js';

export async function onRequest({ request, env }) {
  if (!['GET', 'POST', 'OPTIONS'].includes(request.method)) return json({ error: 'Method not allowed' }, 405);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  let db;
  try { db = requireDatabase(env); }
  catch (error) { return json({ error: error.message }, 503); }

  try {
    if (request.method === 'GET') {
      const { results } = await db.prepare('SELECT value FROM custom_medicines ORDER BY name').all();
      if (results.length) return json(dedupeMedicines(results.map((row) => JSON.parse(row.value))));
      return json(dedupeMedicines((await getStaticJson(request, 'custom-medicines.json')) || []));
    }

    const incoming = await request.json();
    const { results } = await db.prepare('SELECT value FROM custom_medicines').all();
    let existing = results.map((row) => JSON.parse(row.value));
    if (!existing.length) existing = (await getStaticJson(request, 'custom-medicines.json')) || [];
    const items = Array.isArray(incoming) ? incoming : [incoming];
    const map = new Map(dedupeMedicines(existing).map((item) => [normalizeMedicineName(item.name), item]));
    for (const item of items) {
      if (item?.name && String(item.name).trim().length > 1) {
        const name = normalizeMedicineName(item.name);
        map.set(name, {
          name,
          type: item.type || 'Tablet',
          frequency: item.frequency || '',
          duration: item.duration || '',
          qty: item.qty || '',
          timing: item.timing || '',
          source: 'Saved Medicine',
          updatedAt: new Date().toISOString()
        });
      }
    }
    const medicines = [...map.values()];
    if (items.some((item) => item?.name)) {
      await db.batch(medicines.map((item) => db.prepare(`INSERT INTO custom_medicines (name, value) VALUES (?, ?)
        ON CONFLICT(name) DO UPDATE SET value = excluded.value`).bind(normalizeMedicineName(item.name), JSON.stringify(item))));
    }
    return json(medicines);
  } catch (error) {
    console.error('Medicines API error:', error);
    return json({ error: 'Medicines operation failed' }, request.method === 'POST' ? 400 : 500);
  }
}
