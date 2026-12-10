// Local storage keys
const QUEUE_STORAGE_KEY = 'prescribe_local_queue';

// In-memory subscribers within the current window/tab context
const inMemorySubscribers = new Set();

// BroadcastChannel for instant multi-tab sync
let broadcastChannel = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    broadcastChannel = new BroadcastChannel('prescribe_clinic_queue_sync');
  }
} catch (e) {
  console.warn('BroadcastChannel not supported', e);
}

// Local Queue helpers (ephemeral queue stored in memory / localStorage)
export function getLocalQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function setLocalQueue(queue) {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch (e) {}
  notifyLocalSubscribers(queue);
}

function notifyLocalSubscribers(queue) {
  const current = queue || getLocalQueue();

  // 1. Current tab React components (In-memory Set)
  inMemorySubscribers.forEach((cb) => {
    try {
      cb(current);
    } catch (err) {
      console.error('Error in inMemorySubscriber:', err);
    }
  });

  // 2. Custom DOM event for current window
  try {
    window.dispatchEvent(new CustomEvent('prescribe_queue_update', { detail: current }));
  } catch (e) {}

  // 3. BroadcastChannel for other open tabs/windows
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'QUEUE_UPDATED',
        queue: current,
        timestamp: Date.now()
      });
    } catch (e) {
      console.warn('BroadcastChannel postMessage error:', e);
    }
  }
}

/**
 * Fetch all active/waiting patients in queue (Server -> Local Storage)
 */
export async function fetchQueue() {
  // 1. Try real-time sync server with cache-busting timestamp
  try {
    const res = await fetch(`/api/queue?_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        // Protect recently enqueued patients (created in last 20s) from serverless cold-start lag
        const local = getLocalQueue();
        const now = Date.now();
        const recentLocal = local.filter((p) => {
          if (!p.created_at) return false;
          const age = now - new Date(p.created_at).getTime();
          return age < 20000 && !data.some((dp) => String(dp.id) === String(p.id));
        });

        const canonical = recentLocal.length > 0 ? [...data, ...recentLocal] : data;

        try {
          localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(canonical));
        } catch (e) {}

        // If any recently added patients are missing on server, auto re-post to guarantee persistence
        if (recentLocal.length > 0) {
          recentLocal.forEach((lp) => {
            fetch('/api/queue', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(lp)
            }).catch(() => {});
          });
        }

        return canonical;
      }
    }
  } catch (e) {}

  // 2. Fallback to local storage
  return getLocalQueue().filter((p) => p.status === 'waiting' || p.status === 'with_doctor');
}

/**
 * Reception adds a patient to the queue
 */
export async function enqueuePatient(patientData) {
  const patient = {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    status: 'waiting',
    name: (patientData.name || '').toUpperCase().trim(),
    age: patientData.age || '',
    ageUnit: patientData.ageUnit || 'Yrs',
    gender: patientData.gender || 'Male',
    mobile: patientData.mobile || '',
    date: patientData.date || new Date().toISOString().slice(0, 10),
    weight: patientData.weight || '',
    height: patientData.height || '',
    expectedWeight: patientData.expectedWeight || '',
    bsl: patientData.bsl || '',
    bp: patientData.bp || '',
    temperature: patientData.temperature || '',
    pulse: patientData.pulse || '',
    spo2: patientData.spo2 || '',
    chief_complaint: patientData.chief_complaint || ''
  };

  // 1. Immediately update local storage and notify current tab
  const current = getLocalQueue();
  const updated = [...current.filter((p) => p.id !== patient.id), patient];
  setLocalQueue(updated);

  // 2. Sync to server (so mobile immediately updates laptop)
  try {
    const res = await fetch('/api/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patient)
    });
    if (res.ok) {
      // Re-fetch to ensure canonical order
      fetchQueue().then((q) => {
        if (q) setLocalQueue(q);
      });
    }
  } catch (e) {}

  return patient;
}

/**
 * Reception edits an existing patient's details (keeps their place in the queue)
 */
export async function updatePatientDetails(patientId, changes) {
  if (!patientId) return null;

  const current = getLocalQueue();
  const existing = current.find((p) => String(p.id) === String(patientId));
  if (!existing) return null;

  const patient = {
    ...existing,
    ...changes,
    id: existing.id,
    status: existing.status,
    created_at: existing.created_at,
    name: (changes.name ?? existing.name ?? '').toUpperCase().trim(),
    updatedAt: new Date().toISOString()
  };

  setLocalQueue(current.map((p) => (String(p.id) === String(patientId) ? patient : p)));

  try {
    await fetch('/api/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patient)
    });
  } catch (e) {}

  return patient;
}

/**
 * Update a patient's status (e.g. 'with_doctor')
 */
export async function updatePatientStatus(patientId, status) {
  if (!patientId) return;

  const current = getLocalQueue();
  const updated = current.map((p) => (String(p.id) === String(patientId) ? { ...p, status } : p));
  setLocalQueue(updated);

  // Sync to server with ID in query and body
  try {
    await fetch(`/api/queue?id=${encodeURIComponent(patientId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: patientId, status })
    });
  } catch (e) {}
}

/**
 * Doctor submits & prints or dismisses:
 * Purges the patient record completely (Zero data retention requirement)
 */
export async function completeAndRemovePatient(patientId) {
  if (!patientId) return;

  // 1. Remove immediately from local queue and notify subscribers
  const current = getLocalQueue();
  const updated = current.filter((p) => String(p.id) !== String(patientId));
  setLocalQueue(updated);

  // 2. Purge from server with ID in query and body
  try {
    const res = await fetch(`/api/queue?id=${encodeURIComponent(patientId)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: patientId })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.queue)) {
        setLocalQueue(data.queue);
        return data.queue;
      }
    }
  } catch (e) {}

  return updated;
}

/**
 * Remove/cancel a patient from queue (e.g. patient left or dismissed)
 */
export async function removePatient(patientId) {
  return completeAndRemovePatient(patientId);
}

/**
 * Subscribe to queue updates in real-time
 * Uses In-Memory Set + Multi-Tab Broadcast + Fast Polling with active in-flight lock
 */
export function subscribeToQueue(onUpdate) {
  // 1. In-memory subscriber for current tab
  inMemorySubscribers.add(onUpdate);

  // 2. Provide cached local queue immediately to prevent initial empty flicker on refresh
  const cached = getLocalQueue();
  if (cached && cached.length > 0) {
    onUpdate(cached);
  }

  let lastSyncStr = JSON.stringify(cached);

  // 3. Fetch fresh queue immediately from server
  fetchQueue().then((q) => {
    if (q) {
      const qStr = JSON.stringify(q);
      if (qStr !== lastSyncStr) {
        lastSyncStr = qStr;
        onUpdate(q);
      }
    }
  });

  // 4. Fast Polling (every 1s) with active guard against request overlapping
  let isPolling = false;
  const pollTimer = setInterval(async () => {
    if (isPolling) return;
    isPolling = true;
    try {
      const fresh = await fetchQueue();
      if (Array.isArray(fresh)) {
        const freshStr = JSON.stringify(fresh);
        if (freshStr !== lastSyncStr) {
          lastSyncStr = freshStr;
          onUpdate(fresh);
        }
      }
    } catch (e) {
    } finally {
      isPolling = false;
    }
  }, 1000);

  // 5. Server-Sent Events (SSE) Stream: Only connect on local dev environments
  let eventSource = null;
  const isLocalDev =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.local'));

  if (isLocalDev && typeof EventSource !== 'undefined') {
    try {
      eventSource = new EventSource('/api/queue/stream');
      eventSource.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data && data.type === 'QUEUE_SYNC' && Array.isArray(data.queue)) {
            lastSyncStr = JSON.stringify(data.queue);
            try {
              localStorage.setItem(QUEUE_STORAGE_KEY, lastSyncStr);
            } catch (err) {}
            inMemorySubscribers.forEach((cb) => {
              try {
                cb(data.queue);
              } catch (err) {}
            });
            onUpdate(data.queue);
          }
        } catch (err) {}
      };
      eventSource.onerror = () => {};
    } catch (e) {}
  }

  // 5. BroadcastChannel listener (other tabs on same device)
  const handleBroadcast = (e) => {
    if (e.data && e.data.type === 'QUEUE_UPDATED') {
      if (e.data.queue) {
        lastSyncStr = JSON.stringify(e.data.queue);
        onUpdate(e.data.queue);
      } else {
        fetchQueue().then((q) => {
          if (q) {
            lastSyncStr = JSON.stringify(q);
            onUpdate(q);
          }
        });
      }
    }
  };

  // 6. Storage event listener (other windows)
  const handleStorage = (e) => {
    if (e.key === QUEUE_STORAGE_KEY) {
      try {
        const parsed = e.newValue ? JSON.parse(e.newValue) : [];
        lastSyncStr = JSON.stringify(parsed);
        onUpdate(parsed);
      } catch {
        fetchQueue().then((q) => {
          if (q) {
            lastSyncStr = JSON.stringify(q);
            onUpdate(q);
          }
        });
      }
    }
  };

  // 7. Custom window event listener (current window)
  const handleCustomUpdate = (e) => {
    if (e.detail) {
      lastSyncStr = JSON.stringify(e.detail);
      onUpdate(e.detail);
    }
  };

  if (broadcastChannel) {
    broadcastChannel.addEventListener('message', handleBroadcast);
  }
  window.addEventListener('storage', handleStorage);
  window.addEventListener('prescribe_queue_update', handleCustomUpdate);

  // Return unsubscribe cleanup function
  return () => {
    inMemorySubscribers.delete(onUpdate);
    clearInterval(pollTimer);
    if (eventSource) {
      eventSource.close();
    }
    if (broadcastChannel) {
      broadcastChannel.removeEventListener('message', handleBroadcast);
    }
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('prescribe_queue_update', handleCustomUpdate);
  };
}
