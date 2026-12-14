export const STORAGE_KEY = 'tiny-call-sheet:v2';

export function createId(prefix = 'item') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyCallSheet() {
  return {
    shootDay: {
      date: '',
      location: '',
      generalCallTime: '',
    },
    scenes: [],
    cast: [],
  };
}

export function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return Number.POSITIVE_INFINITY;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return Number.POSITIVE_INFINITY;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h > 23 || m > 59) {
    return Number.POSITIVE_INFINITY;
  }
  return h * 60 + m;
}

export function formatTime(timeStr) {
  const mins = timeToMinutes(timeStr);
  if (!Number.isFinite(mins)) return '—';
  const h24 = Math.floor(mins / 60);
  const m = String(mins % 60).padStart(2, '0');
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m} ${suffix}`;
}

export function formatShootDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function compareNatural(a = '', b = '') {
  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

/**
 * Merges general call, cast calls, and scenes into a single chronological list.
 * Same-minute ties sort: General Call -> Cast -> Scene.
 */
export function buildTimeline(callSheet) {
  const entries = [];
  const { shootDay, scenes = [], cast = [] } = callSheet;

  if (shootDay?.generalCallTime) {
    entries.push({
      id: 'general-call',
      type: 'general',
      time: shootDay.generalCallTime,
      minutes: timeToMinutes(shootDay.generalCallTime),
      priority: 0,
      sortKey: '',
      subtitle: shootDay.location ? shootDay.location : '',
    });
  }

  for (const member of cast) {
    entries.push({
      id: member.id,
      type: 'cast',
      time: member.callTime,
      minutes: timeToMinutes(member.callTime),
      priority: 1,
      sortKey: member.character || member.name || '',
      name: member.name,
      character: member.character,
    });
  }

  for (const scene of scenes) {
    entries.push({
      id: scene.id,
      type: 'scene',
      time: scene.time,
      minutes: timeToMinutes(scene.time),
      priority: 2,
      sortKey: scene.sceneNumber || '',
      sceneNumber: scene.sceneNumber,
      description: scene.description,
    });
  }

  return entries.sort((a, b) => {
    if (a.minutes !== b.minutes) return a.minutes - b.minutes;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return compareNatural(a.sortKey, b.sortKey);
  });
}

export function sortScenesByTime(scenes = []) {
  return [...scenes].sort((a, b) => {
    const diff = timeToMinutes(a.time) - timeToMinutes(b.time);
    return diff !== 0 ? diff : compareNatural(a.sceneNumber, b.sceneNumber);
  });
}

export function sortCastByTime(cast = []) {
  return [...cast].sort((a, b) => {
    const diff = timeToMinutes(a.callTime) - timeToMinutes(b.callTime);
    return diff !== 0
      ? diff
      : compareNatural(a.character || a.name, b.character || b.name);
  });
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes the call sheet into a URL hash so it can be opened on any phone without sign-in.
 */
export function encodeCallSheetToHash(callSheet) {
  const payload = {
    d: [
      callSheet.shootDay.date || '',
      callSheet.shootDay.location || '',
      callSheet.shootDay.generalCallTime || '',
    ],
    s: (callSheet.scenes || []).map((sc) => [
      sc.sceneNumber || '',
      sc.description || '',
      sc.time || '',
    ]),
    c: (callSheet.cast || []).map((cm) => [
      cm.name || '',
      cm.character || '',
      cm.callTime || '',
    ]),
  };
  return `#sheet=${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeCallSheetFromHash(hash) {
  if (!hash || !hash.startsWith('#sheet=')) return null;
  try {
    const encoded = hash.slice('#sheet='.length);
    if (!encoded) return null;
    const parsed = JSON.parse(fromBase64Url(encoded));
    if (!parsed || !Array.isArray(parsed.d)) return null;

    const isLegacy = parsed.d.length >= 4;
    const date = String(parsed.d[isLegacy ? 1 : 0] ?? '');
    const location = String(parsed.d[isLegacy ? 2 : 1] ?? '');
    const generalCallTime = String(parsed.d[isLegacy ? 3 : 2] ?? '');

    return {
      shootDay: { date, location, generalCallTime },
      scenes: Array.isArray(parsed.s)
        ? parsed.s.map((row, i) => ({
            id: `sc-shared-${i}`,
            sceneNumber: String(row?.[0] ?? ''),
            description: String(row?.[1] ?? ''),
            time: String(row?.[2] ?? ''),
          }))
        : [],
      cast: Array.isArray(parsed.c)
        ? parsed.c.map((row, i) => ({
            id: `cast-shared-${i}`,
            name: String(row?.[0] ?? ''),
            character: String(row?.[1] ?? ''),
            callTime: String(row?.[2] ?? ''),
          }))
        : [],
    };
  } catch {
    return null;
  }
}

export function loadStoredCallSheet() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.shootDay) return null;
    return {
      shootDay: {
        date: String(parsed.shootDay.date ?? ''),
        location: String(parsed.shootDay.location ?? ''),
        generalCallTime: String(parsed.shootDay.generalCallTime ?? ''),
      },
      scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
      cast: Array.isArray(parsed.cast) ? parsed.cast : [],
    };
  } catch {
    return null;
  }
}

export function saveStoredCallSheet(callSheet) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(callSheet));
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function getMapsUrl(location) {
  if (!location || !location.trim()) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`;
}
