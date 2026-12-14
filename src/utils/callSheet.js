export const STORAGE_KEY = 'tiny-call-sheet:v2';

export function createId(prefix = 'item') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyCallSheet() {
  return {
    shootDay: {
      date: '',
      location: '',
      locationCoords: null,
      generalCallTime: '',
    },
    scenes: [],
    cast: [],
    notes: '',
  };
}

export function normalizeCoords(coords) {
  if (!coords || typeof coords !== 'object') return null;
  const lat = Number(coords.lat);
  const lng = Number(coords.lng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

/**
 * Parses a pasted Google Maps URL (or raw "lat, lng" pair) into { location, coords }.
 * Returns null if the input is not a Maps link or coordinate pair.
 */
export function parseGoogleMapsUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;

  // Raw "lat, lng" coordinate pair
  const rawCoordMatch = raw.match(
    /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/
  );
  if (rawCoordMatch) {
    const coords = normalizeCoords({
      lat: rawCoordMatch[1],
      lng: rawCoordMatch[2],
    });
    if (coords) return { location: '', coords };
  }

  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  const isGoogleMaps =
    host.includes('google.') &&
    (url.pathname.startsWith('/maps') || host.startsWith('maps.'));
  const isShortMaps = host === 'maps.app.goo.gl' || host === 'goo.gl';

  if (!isGoogleMaps && !isShortMaps) return null;

  let location = '';
  let coords = null;

  // 1. Exact place pin coordinates (!3dLAT!4dLNG) take priority over viewport @LAT,LNG
  const pinMatch = raw.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (pinMatch) {
    coords = normalizeCoords({ lat: pinMatch[1], lng: pinMatch[2] });
  }

  // 2. Viewport / center coordinates (@LAT,LNG)
  if (!coords) {
    const atMatch = raw.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
    if (atMatch) {
      coords = normalizeCoords({ lat: atMatch[1], lng: atMatch[2] });
    }
  }

  // 3. Place name from /maps/place/<Place+Name>/
  const placeMatch = url.pathname.match(/\/maps\/place\/([^/]+)/i);
  if (placeMatch && placeMatch[1]) {
    try {
      location = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
    } catch {
      location = placeMatch[1].replace(/\+/g, ' ').trim();
    }
  }

  // 4. Query parameter (?q=... or ?query=... or ?ll=...)
  const qParam =
    url.searchParams.get('query') ||
    url.searchParams.get('q') ||
    url.searchParams.get('destination') ||
    '';
  const llParam = url.searchParams.get('ll') || '';

  if (llParam && !coords) {
    const llMatch = llParam.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (llMatch) coords = normalizeCoords({ lat: llMatch[1], lng: llMatch[2] });
  }

  if (qParam) {
    const qCoord = qParam
      .trim()
      .match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (qCoord) {
      if (!coords) coords = normalizeCoords({ lat: qCoord[1], lng: qCoord[2] });
    } else if (!location) {
      location = qParam.trim();
    }
  }

  if (!location && !coords) return null;
  return { location, coords };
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
  const coords = normalizeCoords(callSheet.shootDay.locationCoords);
  const notes = String(callSheet.notes || '').trim();
  const payload = {
    d: [
      callSheet.shootDay.date || '',
      callSheet.shootDay.location || '',
      callSheet.shootDay.generalCallTime || '',
    ],
    ...(coords ? { g: [coords.lat, coords.lng] } : {}),
    ...(notes ? { n: notes } : {}),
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
    const locationCoords =
      Array.isArray(parsed.g) && parsed.g.length === 2
        ? normalizeCoords({ lat: parsed.g[0], lng: parsed.g[1] })
        : null;

    return {
      shootDay: { date, location, locationCoords, generalCallTime },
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
      notes: String(parsed.n ?? ''),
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
        locationCoords: normalizeCoords(parsed.shootDay.locationCoords),
        generalCallTime: String(parsed.shootDay.generalCallTime ?? ''),
      },
      scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
      cast: Array.isArray(parsed.cast) ? parsed.cast : [],
      notes: String(parsed.notes ?? ''),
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

export function getMapsUrl(location, locationCoords = null) {
  const coords = normalizeCoords(locationCoords);
  if (coords) {
    return `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
  }
  if (!location || !location.trim()) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`;
}
