import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import {
  getMapsUrl,
  normalizeCoords,
  parseGoogleMapsUrl,
} from '../utils/callSheet';

const DEFAULT_CENTER = [20.5937, 78.9629];
const DEFAULT_ZOOM = 5;

function formatReverseAddress(data) {
  if (!data) return '';
  const addr = data.address || {};
  const primary =
    data.name ||
    addr.amenity ||
    addr.building ||
    addr.shop ||
    addr.tourism ||
    addr.road;
  const area =
    addr.neighbourhood ||
    addr.suburb ||
    addr.city_district ||
    addr.town ||
    addr.village ||
    addr.city;
  const city = addr.city || addr.town || addr.state_district || addr.state;

  const parts = [];
  for (const part of [primary, area, city]) {
    if (part && !parts.some((p) => p.toLowerCase() === part.toLowerCase())) {
      parts.push(part);
    }
  }
  if (parts.length > 0) return parts.join(', ');
  return data.display_name ? data.display_name.split(',').slice(0, 3).join(',').trim() : '';
}

function createPinIcon(L) {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;transform:translate(-50%,-100%);">
      <svg width="28" height="34" viewBox="0 0 28 34" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 0C6.268 0 0 6.268 0 14C0 23.625 14 34 14 34C14 34 28 23.625 28 14C28 6.268 21.732 0 14 0Z" fill="#163832"/>
        <circle cx="14" cy="13.5" r="5.5" fill="#DAF1DE"/>
      </svg>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function LocationPickerModal({
  initialLocation = '',
  initialCoords = null,
  onSelect,
  onClose,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const leafletRef = useRef(null);

  const [query, setQuery] = useState(initialLocation || '');
  const [selectedName, setSelectedName] = useState(initialLocation || '');
  const [selectedCoords, setSelectedCoords] = useState(() =>
    normalizeCoords(initialCoords)
  );
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const placePin = (lat, lng, zoom = 16) => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    if (!markerRef.current) {
      const marker = L.marker([lat, lng], {
        draggable: true,
        icon: createPinIcon(L),
      }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        const next = normalizeCoords({ lat: pos.lat, lng: pos.lng });
        if (next) {
          setSelectedCoords(next);
          reverseGeocode(next.lat, next.lng);
        }
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([lat, lng]);
    }

    map.setView([lat, lng], Math.max(map.getZoom(), zoom), { animate: true });
  };

  const reverseGeocode = async (lat, lng) => {
    setStatusMsg('Looking up address…');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lng)}`
      );
      if (!res.ok) throw new Error('Reverse geocode failed');
      const data = await res.json();
      const formatted = formatReverseAddress(data);
      if (formatted) {
        setSelectedName(formatted);
        setStatusMsg('');
      } else {
        setSelectedName(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        setStatusMsg('');
      }
    } catch {
      setSelectedName((prev) => prev || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setStatusMsg('');
    }
  };

  // Lazy-load Leaflet & initialize map
  useEffect(() => {
    let cancelled = false;

    async function init() {
      const [leafletMod] = await Promise.all([
        import('leaflet'),
        import('leaflet/dist/leaflet.css'),
      ]);
      if (cancelled || !mapElRef.current) return;

      const L = leafletMod.default || leafletMod;
      leafletRef.current = L;

      const startCoords = normalizeCoords(initialCoords);
      const map = L.map(mapElRef.current, {
        center: startCoords ? [startCoords.lat, startCoords.lng] : DEFAULT_CENTER,
        zoom: startCoords ? 16 : DEFAULT_ZOOM,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map);

      map.on('click', (e) => {
        const next = normalizeCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
        if (!next) return;
        setSelectedCoords(next);
        setResults([]);
        placePin(next.lat, next.lng, 16);
        reverseGeocode(next.lat, next.lng);
      });

      mapRef.current = map;
      setMapReady(true);

      if (startCoords) {
        placePin(startCoords.lat, startCoords.lng, 16);
      } else if (initialLocation && initialLocation.trim()) {
        // Focus map on existing typed location if available
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(
              initialLocation.trim()
            )}`
          );
          if (res.ok && !cancelled) {
            const list = await res.json();
            if (Array.isArray(list) && list[0]) {
              const found = normalizeCoords({
                lat: list[0].lat,
                lng: list[0].lon,
              });
              if (found) {
                setSelectedCoords(found);
                placePin(found.lat, found.lng, 15);
              }
            }
          }
        } catch {
          // Ignore silent initial lookup failures
        }
      }
    }

    init();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    const raw = query.trim();
    if (!raw) return;

    setStatusMsg('');
    setResults([]);

    // 1. Check if the user pasted a Google Maps URL or raw "lat, lng"
    const parsedMaps = parseGoogleMapsUrl(raw);
    if (parsedMaps) {
      if (parsedMaps.coords) {
        setSelectedCoords(parsedMaps.coords);
        placePin(parsedMaps.coords.lat, parsedMaps.coords.lng, 16);
        if (parsedMaps.location) {
          setSelectedName(parsedMaps.location);
        } else {
          reverseGeocode(parsedMaps.coords.lat, parsedMaps.coords.lng);
        }
        return;
      }
      if (parsedMaps.location) {
        setQuery(parsedMaps.location);
        setSelectedName(parsedMaps.location);
      }
    }

    const searchText = parsedMaps?.location || raw;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q=${encodeURIComponent(
          searchText
        )}`
      );
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        setStatusMsg('No matching places found. Try a broader search or click on the map.');
      } else {
        setResults(data);
        // Immediately preview the top match on the map
        const top = data[0];
        const coords = normalizeCoords({ lat: top.lat, lng: top.lon });
        if (coords) {
          setSelectedCoords(coords);
          setSelectedName(formatReverseAddress(top) || top.display_name);
          placePin(coords.lat, coords.lng, 16);
        }
      }
    } catch {
      setStatusMsg('Search unavailable. Click on the map or paste a Google Maps link.');
    } finally {
      setSearching(false);
    }
  };

  const chooseResult = (item) => {
    const coords = normalizeCoords({ lat: item.lat, lng: item.lon });
    const label = formatReverseAddress(item) || item.display_name;
    setSelectedName(label);
    setQuery(label);
    setResults([]);
    if (coords) {
      setSelectedCoords(coords);
      placePin(coords.lat, coords.lng, 16);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg('Browser location is not available.');
      return;
    }
    setLocating(true);
    setStatusMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = normalizeCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
        if (coords) {
          setSelectedCoords(coords);
          placePin(coords.lat, coords.lng, 16);
          reverseGeocode(coords.lat, coords.lng);
        }
      },
      () => {
        setLocating(false);
        setStatusMsg('Could not get current location. Allow location access or click on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const googleMapsUrl =
    getMapsUrl(selectedName || query, selectedCoords) ||
    'https://www.google.com/maps';

  const handleConfirm = () => {
    const finalName =
      selectedName.trim() ||
      query.trim() ||
      (selectedCoords
        ? `${selectedCoords.lat.toFixed(5)}, ${selectedCoords.lng.toFixed(5)}`
        : '');
    if (!finalName && !selectedCoords) return;
    onSelect({
      location: finalName,
      locationCoords: selectedCoords,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-5 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select location on map"
        className="flex w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#8EB69B]/70 bg-white shadow-2xl max-h-[92dvh]"
      >
        {/* Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-[#DAF1DE] bg-[#051F20] px-4 py-3 sm:px-5 text-[#DAF1DE]">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#8EB69B]" />
            <h3 className="text-sm font-bold text-white">
              Select Location
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#8EB69B]/35 bg-[#163832] px-2.5 py-1 text-xs font-medium text-[#DAF1DE] hover:bg-[#235347] transition-colors"
            >
              <span>Google Maps</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close map picker"
              className="rounded-lg p-1 text-[#8EB69B] hover:bg-[#163832] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
        {/* Search / Paste Google Maps Link */}
        <div className="border-b border-[#8EB69B]/35 bg-[#F6FAF7] px-4 py-3 sm:px-5">
          <form onSubmit={handleSearch} className="space-y-1.5">
            <label
              htmlFor="map-search-input"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347]"
            >
              Search place or paste Google Maps link
            </label>
            <div className="flex gap-2">
              <input
                id="map-search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-[42px] w-full min-w-0 rounded-xl border border-[#8EB69B]/65 bg-white px-3 py-2 text-base sm:text-sm text-[#051F20] focus:border-[#235347] focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching || !query.trim()}
                className="min-h-[42px] shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#0B2B26] px-3.5 py-2 text-xs font-medium text-[#DAF1DE] hover:bg-[#163832] disabled:opacity-40 cursor-pointer"
              >
                {searching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                <span>Find</span>
              </button>
              <button
                type="button"
                disabled={locating}
                onClick={handleUseMyLocation}
                title="Use my current location"
                aria-label="Use my current location"
                className="min-h-[42px] shrink-0 inline-flex items-center justify-center rounded-xl border border-[#8EB69B]/70 bg-white px-2.5 py-2 text-[#163832] hover:border-[#235347] hover:bg-[#DAF1DE]/45 disabled:opacity-40 cursor-pointer"
              >
                {locating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LocateFixed className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>

          {results.length > 0 && (
            <ul className="mt-2 max-h-36 divide-y divide-[#DAF1DE] overflow-y-auto rounded-xl border border-[#8EB69B]/60 bg-white">
              {results.map((item) => (
                <li key={item.place_id}>
                  <button
                    type="button"
                    onClick={() => chooseResult(item)}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-[#F6FAF7] cursor-pointer"
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#235347]" />
                    <span className="text-[#051F20] leading-snug">
                      {item.display_name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {statusMsg && (
            <p className="mt-2 text-xs text-[#235347]">{statusMsg}</p>
          )}
        </div>

        {/* Interactive Map Canvas */}
        <div className="relative h-52 sm:h-72 w-full bg-[#DAF1DE]/40">
          <div ref={mapElRef} className="h-full w-full z-0" />
          {!mapReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#F6FAF7] text-xs text-[#235347]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading map…
            </div>
          )}
        </div>
        </div>

        {/* Selected Location Confirmation */}
        <div className="shrink-0 border-t border-[#8EB69B]/35 bg-white px-4 py-3 sm:px-5 space-y-2.5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="map-selected-label"
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347]"
              >
                Selected Location Name
              </label>
              {selectedCoords && (
                <span className="font-mono text-[10px] text-[#235347]">
                  {selectedCoords.lat.toFixed(5)}, {selectedCoords.lng.toFixed(5)}
                </span>
              )}
            </div>
            <input
              id="map-selected-label"
              type="text"
              value={selectedName}
              onChange={(e) => setSelectedName(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-3 py-1.5 text-base sm:text-sm text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-xl border border-[#8EB69B]/70 bg-white px-3 py-1.5 text-xs font-medium text-[#163832] hover:border-[#235347] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedName.trim() && !selectedCoords}
              onClick={handleConfirm}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#0B2B26] px-3.5 py-1.5 text-xs font-medium text-[#DAF1DE] hover:bg-[#163832] disabled:opacity-35 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Use location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
