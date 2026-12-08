import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

const normalizeMedicineName = (name) => String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
const dedupeMedicines = (items) => [...new Map(
  (Array.isArray(items) ? items : [])
    .filter((item) => item?.name && normalizeMedicineName(item.name).length > 1)
    .map((item) => [normalizeMedicineName(item.name), { ...item, name: normalizeMedicineName(item.name) }])
).values()];

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'prescribe-lan-sync-backend',
      configureServer(server) {
        let queue = [];
        const clients = new Set();

        const broadcast = (data) => {
          const payload = `data: ${JSON.stringify(data)}\n\n`;
          for (const res of clients) {
            try {
              res.write(payload);
              if (typeof res.flush === 'function') res.flush();
            } catch (e) {
              clients.delete(res);
            }
          }
        };

        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url, 'http://localhost');

          // SSE Stream for cross-device real-time sync (phone <-> laptop)
          if (url.pathname === '/api/queue/stream') {
            res.writeHead(200, {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache, no-transform',
              'Connection': 'keep-alive',
              'X-Accel-Buffering': 'no',
              'Access-Control-Allow-Origin': '*'
            });
            res.write(`data: ${JSON.stringify({ type: 'QUEUE_SYNC', queue })}\n\n`);
            clients.add(res);

            // Heartbeat to prevent Cloudflare / proxy / mobile timeout
            const timer = setInterval(() => {
              try {
                res.write(': keepalive\n\n');
              } catch (e) {
                clearInterval(timer);
                clients.delete(res);
              }
            }, 10000);

            req.on('close', () => {
              clearInterval(timer);
              clients.delete(res);
            });
            return;
          }

          // GET settings from public/settings.json
          if (url.pathname === '/api/settings' && req.method === 'GET') {
            const rootDir = import.meta.dirname || path.resolve();
            const settingsFile = path.resolve(rootDir, 'public/settings.json');
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*',
              'Cache-Control': 'no-store'
            });
            if (fs.existsSync(settingsFile)) {
              res.end(fs.readFileSync(settingsFile, 'utf8'));
            } else {
              res.end(JSON.stringify({}));
            }
            return;
          }

          // POST settings: write to public/settings.json and dist/settings.json
          if (url.pathname === '/api/settings' && req.method === 'POST') {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
              try {
                const settingsData = JSON.parse(body);
                const rootDir = import.meta.dirname || path.resolve();
                const settingsFile = path.resolve(rootDir, 'public/settings.json');
                fs.writeFileSync(settingsFile, JSON.stringify(settingsData, null, 2), 'utf8');

                const distDir = path.resolve(rootDir, 'dist');
                if (fs.existsSync(distDir)) {
                  fs.writeFileSync(path.resolve(distDir, 'settings.json'), JSON.stringify(settingsData, null, 2), 'utf8');
                }

                broadcast({ type: 'SETTINGS_SYNC', settings: settingsData });
                res.writeHead(200, {
                  'Content-Type': 'application/json',
                  'Access-Control-Allow-Origin': '*'
                });
                res.end(JSON.stringify(settingsData));
              } catch (e) {
                res.writeHead(400);
                res.end(e.message);
              }
            });
            return;
          }

          // GET custom medicines from public/custom-medicines.json
          if (url.pathname === '/api/medicines' && req.method === 'GET') {
            const rootDir = import.meta.dirname || path.resolve();
            const medsFile = path.resolve(rootDir, 'public/custom-medicines.json');
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*',
              'Cache-Control': 'no-store'
            });
            if (fs.existsSync(medsFile)) {
              const existing = JSON.parse(fs.readFileSync(medsFile, 'utf8'));
              res.end(JSON.stringify(dedupeMedicines(existing)));
            } else {
              res.end(JSON.stringify([]));
            }
            return;
          }

          // POST new medicine or medicines array to save permanently in custom-medicines.json
          if (url.pathname === '/api/medicines' && req.method === 'POST') {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
              try {
                const incoming = JSON.parse(body);
                const rootDir = import.meta.dirname || path.resolve();
                const medsFile = path.resolve(rootDir, 'public/custom-medicines.json');

                let existing = [];
                if (fs.existsSync(medsFile)) {
                  try {
                    existing = JSON.parse(fs.readFileSync(medsFile, 'utf8'));
                  } catch (e) {
                    existing = [];
                  }
                }

                const itemsToAdd = Array.isArray(incoming) ? incoming : [incoming];
                const existingMap = new Map(dedupeMedicines(existing).map((m) => [normalizeMedicineName(m.name), m]));

                itemsToAdd.forEach((item) => {
                  if (item && item.name && item.name.trim().length > 1) {
                    const normName = normalizeMedicineName(item.name);
                    existingMap.set(normName, {
                      name: normName,
                      type: item.type || 'Tablet',
                      dosage: item.dosage || '',
                      source: 'Saved Medicine',
                      updatedAt: new Date().toISOString()
                    });
                  }
                });

                const updatedList = Array.from(existingMap.values());
                fs.writeFileSync(medsFile, JSON.stringify(updatedList, null, 2), 'utf8');

                const distDir = path.resolve(rootDir, 'dist');
                if (fs.existsSync(distDir)) {
                  fs.writeFileSync(path.resolve(distDir, 'custom-medicines.json'), JSON.stringify(updatedList, null, 2), 'utf8');
                }

                res.writeHead(200, {
                  'Content-Type': 'application/json',
                  'Access-Control-Allow-Origin': '*'
                });
                res.end(JSON.stringify(updatedList));
              } catch (e) {
                res.writeHead(400);
                res.end(e.message);
              }
            });
            return;
          }

          // GET current queue
          if (url.pathname === '/api/queue' && req.method === 'GET') {
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify(queue));
            return;
          }

          // POST: Add patient from mobile or laptop
          if (url.pathname === '/api/queue' && req.method === 'POST') {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
              try {
                const patient = JSON.parse(body);
                queue = [...queue.filter((p) => p.id !== patient.id), patient];
                broadcast({ type: 'QUEUE_SYNC', queue });
                res.writeHead(200, {
                  'Content-Type': 'application/json',
                  'Access-Control-Allow-Origin': '*'
                });
                res.end(JSON.stringify(patient));
              } catch (e) {
                res.writeHead(400);
                res.end(e.message);
              }
            });
            return;
          }

          // DELETE: Purge patient when doctor prints & advances (or clear all)
          if (url.pathname.startsWith('/api/queue') && req.method === 'DELETE') {
            const id = url.pathname.replace('/api/queue/', '').replace('/api/queue', '').trim();
            if (!id || id === 'all') {
              queue = [];
            } else {
              queue = queue.filter((p) => String(p.id) !== id);
            }
            broadcast({ type: 'QUEUE_SYNC', queue });
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({ success: true, queue }));
            return;
          }

          // PATCH: Update status (e.g. 'with_doctor')
          if (url.pathname.startsWith('/api/queue/') && req.method === 'PATCH') {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
              try {
                const id = url.pathname.replace('/api/queue/', '');
                const { status } = JSON.parse(body);
                queue = queue.map((p) => (p.id === id ? { ...p, status } : p));
                broadcast({ type: 'QUEUE_SYNC', queue });
                res.writeHead(200, {
                  'Content-Type': 'application/json',
                  'Access-Control-Allow-Origin': '*'
                });
                res.end(JSON.stringify({ success: true }));
              } catch (e) {
                res.writeHead(400);
                res.end(e.message);
              }
            });
            return;
          }

          next();
        });
      }
    }
  ],
  server: {
    host: true,
    allowedHosts: true
  }
});
