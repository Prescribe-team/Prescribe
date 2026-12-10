// In-memory cache of saved custom medicines
let customMedicinesCache = [];
const normalizeMedicineName = (name) => String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
const dedupeMedicines = (items) => [...new Map(
  (Array.isArray(items) ? items : [])
    .filter((item) => item?.name && normalizeMedicineName(item.name).length > 1)
    .map((item) => {
      const name = normalizeMedicineName(item.name);
      const cleanItem = {
        name,
        type: item.type || 'Tablet',
        frequency: item.frequency || '',
        duration: item.duration || '',
        qty: item.qty || '',
        timing: item.timing || '',
        source: 'Saved Medicine',
        updatedAt: item.updatedAt || ''
      };
      return [name, cleanItem];
    })
).values()];

// Everything the doctor entered for a medicine line, so picking it later refills the whole row
const toEntry = (m) => ({
  name: normalizeMedicineName(m.name),
  type: m.type || 'Tablet',
  frequency: m.frequency || '',
  duration: m.duration || '',
  qty: m.qty || '',
  timing: m.timing || '',
  source: 'Saved Medicine',
  updatedAt: new Date().toISOString()
});

// Load from localStorage immediately for synchronous zero-latency access
try {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem('customMedicines');
    if (local) {
      customMedicinesCache = dedupeMedicines(JSON.parse(local));
    }
  }
} catch (e) {}

// Fetch permanently saved medicines from JSON / API
export async function loadCustomMedicines() {
  try {
    const res = await fetch('/api/medicines');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        customMedicinesCache = dedupeMedicines(data);
        try {
          localStorage.setItem('customMedicines', JSON.stringify(customMedicinesCache));
        } catch (e) {}
        return customMedicinesCache;
      }
    }
  } catch (err) {
    // Fallback to static JSON file
    try {
      const staticRes = await fetch('/custom-medicines.json');
      if (staticRes.ok) {
        const data = await staticRes.json();
        if (Array.isArray(data)) {
          customMedicinesCache = dedupeMedicines(data);
          try {
            localStorage.setItem('customMedicines', JSON.stringify(customMedicinesCache));
          } catch (e) {}
          return customMedicinesCache;
        }
      }
    } catch (e) {}
  }
  return customMedicinesCache;
}

// Automatically initiate load in background
if (typeof window !== 'undefined') {
  loadCustomMedicines();
}

/**
 * Saves a medicine to custom-medicines.json and local cache
 */
export async function saveCustomMedicine(med) {
  if (!med || !med.name || typeof med.name !== 'string') return;
  const normName = normalizeMedicineName(med.name);
  if (normName.length < 2) return;

  const newEntry = toEntry(med);

  // Update in-memory cache
  const idx = customMedicinesCache.findIndex((m) => normalizeMedicineName(m.name) === normName);
  if (idx >= 0) {
    customMedicinesCache[idx] = { ...customMedicinesCache[idx], ...newEntry };
  } else {
    customMedicinesCache.unshift(newEntry);
  }

  // Update localStorage
  try {
    localStorage.setItem('customMedicines', JSON.stringify(customMedicinesCache));
  } catch (e) {}

  // Send to backend API to write to custom-medicines.json (and Netlify Blobs)
  try {
    fetch('/api/medicines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newEntry)
    }).catch(() => {});
  } catch (e) {}

  return newEntry;
}

/**
 * Bulk save multiple medicines (e.g. when prescription is printed)
 */
export async function saveMedicinesList(medicinesList = []) {
  if (!Array.isArray(medicinesList)) return;
  const namedEntries = medicinesList
    .filter((m) => m && m.name && normalizeMedicineName(m.name).length > 1)
    .map(toEntry);
  const valid = dedupeMedicines(namedEntries);

  if (valid.length === 0) return;

  valid.forEach((entry) => {
    const idx = customMedicinesCache.findIndex((m) => normalizeMedicineName(m.name) === entry.name);
    if (idx >= 0) {
      customMedicinesCache[idx] = { ...customMedicinesCache[idx], ...entry };
    } else {
      customMedicinesCache.unshift(entry);
    }
  });

  try {
    customMedicinesCache = dedupeMedicines(customMedicinesCache);
    localStorage.setItem('customMedicines', JSON.stringify(customMedicinesCache));
    fetch('/api/medicines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(valid)
    }).catch(() => {});
  } catch (e) {}
}

/**
 * Searches only the medicines the doctor has saved (no built-in or online catalog).
 */
export async function searchMedicines(query = '') {
  const qLower = query.trim().toLowerCase();
  return customMedicinesCache
    .filter((m) => !qLower || m.name.toLowerCase().includes(qLower))
    .map((m) => ({ ...m, source: 'Saved Medicine', isSaved: true }))
    .slice(0, 20);
}
