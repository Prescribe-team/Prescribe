import { json, requireDatabase } from '../../_lib.js';

async function readQueue(db) {
  const { results } = await db.prepare('SELECT payload FROM queue_patients ORDER BY updated_at, id').all();
  return results.map((row) => JSON.parse(row.payload));
}

function patientId(request, path) {
  const url = new URL(request.url);
  return url.searchParams.get('id') || path || null;
}

export async function onRequest({ request, env, params }) {
  let db;
  try { db = requireDatabase(env); }
  catch (error) { return json({ error: error.message }, 503); }

  const url = new URL(request.url);
  const path = Array.isArray(params.path) ? params.path.at(-1) : params.path;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: {
      'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, PATCH, OPTIONS', 'Cache-Control': 'no-store'
    } });
  }

  try {
    if (request.method === 'GET' && path === 'stream') {
      const encoder = new TextEncoder();
      let timer;
      const stream = new ReadableStream({
        start(controller) {
          const send = async () => {
            try {
              const queue = await readQueue(db);
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'QUEUE_SYNC', queue })}\n\n`));
            } catch (error) {
              controller.error(error);
              clearInterval(timer);
            }
          };
          send();
          timer = setInterval(send, 3000);
        },
        cancel() { clearInterval(timer); }
      });
      return new Response(stream, { headers: {
        'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
        'Access-Control-Allow-Origin': '*', 'X-Accel-Buffering': 'no'
      } });
    }

    if (request.method === 'GET') return json(await readQueue(db));

    if (request.method === 'POST') {
      const patient = await request.json();
      if (!patient?.id) return json({ error: 'Missing patient id' }, 400);
      // Edit keeps the patient's place in the queue (updated_at is the sort key); a new patient goes to the end
      await db.prepare(`INSERT INTO queue_patients (id, payload, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET payload = excluded.payload`)
        .bind(String(patient.id), JSON.stringify(patient), Date.now()).run();
      return json(patient);
    }

    if (request.method === 'DELETE') {
      let id = patientId(request, path);
      if (!id && request.headers.get('content-type')?.includes('application/json')) {
        try { id = (await request.json()).id || null; } catch {}
      }
      if (!id) {
        if (url.searchParams.get('clear_all') !== 'true' && path !== 'all') return json({ error: 'Missing patient id for deletion' }, 400);
        await db.prepare('DELETE FROM queue_patients').run();
        return json({ success: true, queue: [] });
      }
      await db.prepare('DELETE FROM queue_patients WHERE id = ?').bind(String(id)).run();
      return json({ success: true, queue: await readQueue(db) });
    }

    if (request.method === 'PATCH') {
      let body = {};
      try { body = await request.json(); } catch {}
      const id = patientId(request, path) || body.id;
      if (!id) return json({ error: 'Missing patient id' }, 400);
      const status = url.searchParams.get('status') || body.status || 'with_doctor';
      await db.prepare(`UPDATE queue_patients SET payload = json_set(payload, '$.status', ?), updated_at = ? WHERE id = ?`)
        .bind(status, Date.now(), String(id)).run();
      return json({ success: true, queue: await readQueue(db) });
    }

    return json({ error: 'Method not allowed' }, 405);
  } catch (error) {
    console.error('Queue API error:', error);
    return json({ error: 'Queue operation failed' }, 500);
  }
}
