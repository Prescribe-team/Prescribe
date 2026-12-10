import { getStore } from '@netlify/blobs';

const STORE_NAME = 'prescribe-queue';
const KEY_NAME = 'active_patients';

export const config = {
  path: ['/api/queue', '/api/queue/*']
};

export default async (req, context) => {
  const method = req.method;
  const url = new URL(req.url);

  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, PATCH, OPTIONS',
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

  const readQueue = async () => {
    if (!store) return [];
    try {
      const data = await store.get(KEY_NAME, { type: 'json', consistency: 'strong' });
      if (Array.isArray(data)) return data;
    } catch (e) {
      console.error('Blobs read error:', e);
    }
    return [];
  };

  const writeQueue = async (queue) => {
    if (!store) return false;
    try {
      await store.setJSON(KEY_NAME, queue);
      return true;
    } catch (e) {
      console.error('Blobs write error:', e);
      return false;
    }
  };

  // Helper to extract patient ID
  const getPatientId = async () => {
    const queryId = url.searchParams.get('id');
    if (queryId) return queryId;

    const segments = url.pathname.replace(/\/+$/, '').split('/');
    const lastSeg = segments[segments.length - 1];
    if (lastSeg && lastSeg !== 'queue' && lastSeg !== 'all') {
      return lastSeg;
    }

    try {
      const cloned = req.clone();
      const body = await cloned.json();
      if (body && body.id) return body.id;
    } catch (e) {}

    return null;
  };

  // GET /api/queue
  if (method === 'GET') {
    if (url.searchParams.get('debug') === '1') {
      try {
        const testData = store ? await store.get(KEY_NAME, { type: 'json' }) : null;
        return Response.json({
          status: 'ok',
          hasStore: !!store,
          testData,
          envKeys: Object.keys(process.env).filter((k) => k.includes('BLOB') || k.includes('NETLIFY') || k.includes('SITE'))
        }, { headers });
      } catch (err) {
        return Response.json({ status: 'error', error: err.message }, { headers });
      }
    }

    const queue = await readQueue();
    return Response.json(queue, { headers });
  }

  // POST /api/queue
  if (method === 'POST') {
    try {
      const patient = await req.json();
      if (!patient || !patient.id) {
        return Response.json({ error: 'Missing patient id' }, { status: 400, headers });
      }
      const current = await readQueue();
      // Edit keeps the patient's place in the queue; a new patient goes to the end
      const exists = current.some((p) => String(p.id) === String(patient.id));
      const updated = exists
        ? current.map((p) => (String(p.id) === String(patient.id) ? patient : p))
        : [...current, patient];
      await writeQueue(updated);

      return Response.json(patient, { headers });
    } catch (e) {
      return Response.json({ error: e.message }, { status: 400, headers });
    }
  }

  // DELETE /api/queue
  if (method === 'DELETE') {
    const targetId = await getPatientId();

    if (!targetId) {
      if (url.searchParams.get('clear_all') === 'true') {
        await writeQueue([]);
        return Response.json({ success: true, queue: [] }, { headers });
      }
      return Response.json({ error: 'Missing patient id for deletion' }, { status: 400, headers });
    }

    const current = await readQueue();
    const updated = current.filter((p) => String(p.id) !== String(targetId));
    await writeQueue(updated);

    return Response.json({ success: true, queue: updated }, { headers });
  }

  // PATCH /api/queue
  if (method === 'PATCH') {
    try {
      const targetId = await getPatientId();
      if (!targetId) {
        return Response.json({ error: 'Missing patient id' }, { status: 400, headers });
      }

      let status = 'with_doctor';
      try {
        const body = await req.json();
        if (body && body.status) status = body.status;
      } catch (e) {}

      if (url.searchParams.get('status')) {
        status = url.searchParams.get('status');
      }

      const current = await readQueue();
      const updated = current.map((p) => (String(p.id) === String(targetId) ? { ...p, status } : p));
      await writeQueue(updated);

      return Response.json({ success: true, queue: updated }, { headers });
    } catch (e) {
      return Response.json({ error: e.message }, { status: 400, headers });
    }
  }

  return Response.json({ error: 'Not found' }, { status: 404, headers });
};
