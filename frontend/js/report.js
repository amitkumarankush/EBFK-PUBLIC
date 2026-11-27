const reportForm = document.querySelector('#report-form');
const embeddedReport = window.parent !== window && new URLSearchParams(location.search).get('embed') === 'explore';
const reportFields = reportForm.elements;
const reportStatus = document.querySelector('#report-status');
const reportSubmit = reportForm.querySelector('[type="submit"]');
const reportMedia = reportFields.media;
const reportCamera = document.querySelector('#report-camera');
const mediaContent = document.querySelector('#report-media-content');
const mediaError = document.querySelector('#report-media-error');
const photoLocationResult = document.querySelector('#photo-location-result');
const photoGpsChecks = new WeakMap();
let photoGpsRevision = 0;

function photoMimeForCheck(file) {
  const t = String(file?.type || '').toLowerCase();
  if (t === 'image/jpeg' || t === 'image/jpg' || /\.jpe?g$/i.test(file?.name || '')) return 'image/jpeg';
  if (t === 'video/mp4' || t === 'video/quicktime') return t;
  return '';
}

function readPhotoGps(photo) {
  if (!photoGpsChecks.has(photo)) {
    const contentType = photoMimeForCheck(photo) || 'image/jpeg';
    const check = fetch('/api/photo-location', {
      method: 'POST', headers: { 'Content-Type': contentType }, body: photo
    }).then(async response => {
      if (!response.ok) throw new Error('Photo GPS unavailable.');
      return (await response.json()).gps;
    }).catch(error => {
      photoGpsChecks.delete(photo);
      throw error;
    });
    photoGpsChecks.set(photo, check);
  }
  return photoGpsChecks.get(photo);
}

function photoDistance(from, to) {
  const radians = degrees => degrees * Math.PI / 180;
  const a = Math.sin(radians(to.lat - from.lat) / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat))
    * Math.sin(radians(to.lon - from.lon) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
}

async function updatePhotoGps() {
  const revision = ++photoGpsRevision;
  const photos = reportFiles.filter(file => Boolean(photoMimeForCheck(file)));
  if (!photos.length || !/^https?:$/.test(location.protocol)) {
    photoLocationResult.textContent = '';
    return;
  }
  photoLocationResult.textContent = 'Checking photo GPS…';
  try {
    const points = (await Promise.all(photos.map(readPhotoGps))).filter(Boolean);
    if (revision !== photoGpsRevision) return;
    const coordinates = parseReportCoordinates(reportFields.coordinates.value.trim());
    if (!points.length) {
      photoLocationResult.textContent =
        'No GPS tag found inside this photo file (mobile gallery photo-pickers, WhatsApp/compressed images, or Camera apps with Location off strip EXIF GPS) — your Step 3 map pin location will still be used.';
    } else if (!coordinates) {
      photoLocationResult.textContent = 'Photo GPS found. Set the report location to compare.';
    } else {
      photoLocationResult.textContent = points.every(point => photoDistance(coordinates, point) <= 150)
        ? 'Photo GPS matches the report location within 150 metres.'
        : 'At least one photo GPS location is more than 150 metres from the report location.';
    }
  } catch {
    if (revision === photoGpsRevision) {
      photoLocationResult.textContent = 'The automatic photo GPS preview is unavailable. GPS will be checked again on submission.';
    }
  }
}

const tagInput = document.querySelector('#report-tag-input');
const tagList = document.querySelector('#report-tags');
const locationFields = document.querySelector('#report-location-fields');
const editLocation = document.querySelector('#edit-report-location');
const locationStatus = document.querySelector('#report-location-status');
const mapCanvas = document.querySelector('#report-map-canvas');
const mapPinTemplate = document.querySelector('#report-map-pin-template');
const zoomIn = document.querySelector('#report-zoom-in');
const zoomOut = document.querySelector('#report-zoom-out');
const locateButton = document.querySelector('#report-locate');
const searchLocation = document.querySelector('#report-search');
const locationResults = document.querySelector('#report-location-results');
const confirmLocation = document.querySelector('#confirm-report-location');
const initialMapCenter = [25.6133, 85.1129];
let locationMap;
let locationPin;
let googleMapCtrl = null;
let mapInitStarted = false;
let mapZoomBound = false;
let mapResizeObserved = false;
let pendingMapView = null;
let pendingMapAccuracy = null;
let locationSearchRequest;
let reportFiles = [];
let previewUrls = [];
let reportTags = ['Pothole', 'RoadSafety', 'Traffic'];

const customCategoryWrap = document.querySelector('#custom-category-wrap');
const customCategoryInput = document.querySelector('#custom-category-input');

function syncCustomCategoryField({ focus = false } = {}) {
  const isOther = reportFields.category?.value === 'Other';
  if (customCategoryWrap) customCategoryWrap.hidden = !isOther;
  if (customCategoryInput) {
    customCategoryInput.required = isOther;
    if (!isOther) customCategoryInput.value = '';
    else if (focus) customCategoryInput.focus();
  }
}

reportForm?.addEventListener('change', ev => {
  if (ev.target?.name === 'category') syncCustomCategoryField({ focus: true });
});

reportForm?.addEventListener('reset', () => {
  queueMicrotask(() => syncCustomCategoryField());
});

syncCustomCategoryField();

function openReportForm(category) {
  if (!category) return;
  const mapped = { Environment: 'Air pollution', 'Water pollution': 'Water', 'Noise pollution': 'Other' };
  const resolved = mapped[category] ?? category;
  const radio = [...reportForm.querySelectorAll('input[name="category"]')].find(el => el.value === resolved);
  if (radio) {
    reportFields.category.value = resolved;
    syncCustomCategoryField({ focus: resolved === 'Other' });
    if (resolved === 'Other' && category !== 'Other' && customCategoryInput) {
      customCategoryInput.value = String(category).trim();
    }
  } else {
    reportFields.category.value = 'Other';
    syncCustomCategoryField({ focus: true });
    if (customCategoryInput) customCategoryInput.value = String(resolved).trim();
  }
}

function updateDescriptionCount() {
  document.querySelector('#description-count').textContent = reportFields.description.value.length + ' / 500';
}

function clearMapAccuracy() {
  pendingMapAccuracy = null;
  googleMapCtrl?.clearAccuracyCircle();
  if (locationAccuracyCircle) {
    locationAccuracyCircle.remove();
    locationAccuracyCircle = null;
  }
}

function updateZoomControls() {
  if (googleMapCtrl) {
    const z = googleMapCtrl.getZoom();
    zoomIn.disabled = z >= 21;
    zoomOut.disabled = z <= 2;
    return;
  }
  if (locationMap) {
    zoomIn.disabled = locationMap.getZoom() >= locationMap.getMaxZoom();
    zoomOut.disabled = locationMap.getZoom() <= locationMap.getMinZoom();
  }
}

function bindSharedMapControls() {
  if (!mapZoomBound) {
    mapZoomBound = true;
    zoomIn.addEventListener('click', () => {
      if (googleMapCtrl) {
        googleMapCtrl.setZoom(Math.min(21, googleMapCtrl.getZoom() + 1));
        updateZoomControls();
      } else if (locationMap && locationPin) {
        locationMap.setZoomAround(locationPin.getLatLng(), locationMap.getZoom() + 1);
      }
    });
    zoomOut.addEventListener('click', () => {
      if (googleMapCtrl) {
        googleMapCtrl.setZoom(Math.max(2, googleMapCtrl.getZoom() - 1));
        updateZoomControls();
      } else if (locationMap && locationPin) {
        locationMap.setZoomAround(locationPin.getLatLng(), locationMap.getZoom() - 1);
      }
    });
  }
  if (!mapResizeObserved && mapCanvas) {
    mapResizeObserved = true;
    new ResizeObserver(() => {
      if (!mapCanvas.offsetWidth) return;
      if (googleMapCtrl) googleMapCtrl.invalidateSize();
      else locationMap?.invalidateSize({ animate: false, debounceMoveend: true });
    }).observe(mapCanvas);
  }
}

function centerReportMap(coordinates, zoom = 17) {
  const center = coordinates ? [coordinates.lat, coordinates.lon] : initialMapCenter;
  pendingMapView = { lat: center[0], lon: center[1], zoom };
  if (googleMapCtrl) {
    googleMapCtrl.setView(center[0], center[1], zoom);
    return;
  }
  locationMap?.setView(center, zoom, { animate: false });
  locationPin?.setLatLng(center);
}

let pinMoveTimeout;
let userInteractedWithLocation = false;
function handleMovedPin(lat, lon) {
  userInteractedWithLocation = true;
  confirmLocation.disabled = false;
  reportFields.coordinates.value = lat.toFixed(6) + ', ' + lon.toFixed(6);
  updatePhotoGps();
  if (pendingMapAccuracy) {
    pendingMapAccuracy.lat = lat;
    pendingMapAccuracy.lon = lon;
  }
  if (googleMapCtrl && pendingMapAccuracy) {
    googleMapCtrl.setAccuracyCircle(lat, lon, pendingMapAccuracy.radius);
  } else if (locationAccuracyCircle) {
    locationAccuracyCircle.setLatLng([lat, lon]);
  }
  locationStatus.textContent = 'Pin moved. Resolving address…';
  clearTimeout(pinMoveTimeout);
  pinMoveTimeout = setTimeout(() => {
    namePinnedLocation({ lat, lon });
  }, 450);
}

function initLeafletFallbackMap() {
  if (locationMap) {
    locationMap.invalidateSize({ animate: false });
    return;
  }
  if (!window.L) {
    locationStatus.textContent = 'The map couldn’t load. You can enter coordinates under Edit Location.';
    return;
  }

  locationMap = L.map(mapCanvas, {
    boxZoom: false,
    scrollWheelZoom: false,
    zoomControl: false
  });
  const initCoords = pendingMapView || parseReportCoordinates(reportFields.coordinates.value.trim());
  centerReportMap(initCoords, pendingMapView?.zoom || 17);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(locationMap);

  locationPin = L.marker(locationMap.getCenter(), {
    icon: L.divIcon({
      className: 'report-map-pin',
      html: mapPinTemplate.content.firstElementChild.cloneNode(true),
      iconSize: [40, 46],
      iconAnchor: [20, 41]
    }),
    draggable: true,
    autoPan: false,
    autoPanOnFocus: false,
    alt: 'Problem location pin. Use the arrow keys to move it.'
  }).addTo(locationMap);

  if (pendingMapAccuracy) {
    locationAccuracyCircle = L.circle([pendingMapAccuracy.lat, pendingMapAccuracy.lon], {
      radius: pendingMapAccuracy.radius,
      color: '#aef653',
      fillColor: '#aef653',
      fillOpacity: 0.15,
      weight: 1.5
    }).addTo(locationMap);
  }

  function moveLeafletPin(position) {
    locationPin.setLatLng(position);
    handleMovedPin(position.lat, position.lng);
  }

  locationMap.on('click', event => moveLeafletPin(event.latlng));
  locationPin.on('dragend', () => moveLeafletPin(locationPin.getLatLng()));
  const pinElement = locationPin.getElement();
  pinElement.setAttribute('aria-label', 'Problem location pin. Use the arrow keys to move it.');
  pinElement.addEventListener('keydown', event => {
    const offsets = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const nextPoint = locationMap.latLngToContainerPoint(locationPin.getLatLng()).add(offsets[event.key]);
    const size = locationMap.getSize();
    if (nextPoint.x >= 0 && nextPoint.y >= 0 && nextPoint.x <= size.x && nextPoint.y <= size.y) {
      moveLeafletPin(locationMap.containerPointToLatLng(nextPoint));
    }
  });

  locationMap.on('zoomend', updateZoomControls);
  bindSharedMapControls();
  updateZoomControls();
  confirmLocation.disabled = false;
}

function showReportMap() {
  if (googleMapCtrl) {
    googleMapCtrl.invalidateSize();
    return;
  }
  if (locationMap) {
    locationMap.invalidateSize({ animate: false });
    return;
  }
  if (mapInitStarted) return;
  mapInitStarted = true;
  bindSharedMapControls();

  const savedCoords = parseReportCoordinates(reportFields.coordinates.value.trim());
  const startCoords = pendingMapView || (savedCoords ? { lat: savedCoords.lat, lon: savedCoords.lon, zoom: 17 } : { lat: initialMapCenter[0], lon: initialMapCenter[1], zoom: 17 });

  if (window.EbfkGoogleMaps?.mountPickerMap) {
    window.EbfkGoogleMaps.mountPickerMap(mapCanvas, {
      initialCenter: { lat: startCoords.lat, lon: startCoords.lon },
      onPinMove: (lat, lon) => handleMovedPin(lat, lon),
      onReady(ctrl) {
        googleMapCtrl = ctrl;
        if (pendingMapView) {
          ctrl.setView(pendingMapView.lat, pendingMapView.lon, pendingMapView.zoom || 17);
        }
        if (pendingMapAccuracy) {
          ctrl.setAccuracyCircle(pendingMapAccuracy.lat, pendingMapAccuracy.lon, pendingMapAccuracy.radius);
        }
        ctrl.onZoomChanged(updateZoomControls);
        updateZoomControls();
        confirmLocation.disabled = false;
      },
      onFallback() {
        googleMapCtrl = null;
        initLeafletFallbackMap();
      }
    });
  } else {
    initLeafletFallbackMap();
  }
}

confirmLocation.addEventListener('click', () => {
  let lat, lng;
  if (googleMapCtrl) {
    const pin = googleMapCtrl.getPin();
    lat = pin.lat;
    lng = pin.lon;
  } else if (locationPin && locationMap) {
    const wrapped = locationMap.wrapLatLng(locationPin.getLatLng());
    lat = wrapped.lat;
    lng = wrapped.lng;
  } else {
    return;
  }
  const position = lat.toFixed(6) + ', ' + lng.toFixed(6);
  if (reportFields.coordinates.value !== position || parseReportCoordinates(reportFields.location.value.trim())) {
    namePinnedLocation({ lat, lon: lng });
  }
  locationStatus.textContent = 'Pin location confirmed.';
});

reportFields.coordinates.addEventListener('change', () => {
  updatePhotoGps();
  const coordinates = parseReportCoordinates(reportFields.coordinates.value.trim());
  if (coordinates) centerReportMap(coordinates);
  locationStatus.textContent = '';
});

function showLocationFields(show) {
  editLocation.setAttribute('aria-expanded', String(show));
  locationFields.hidden = !show;
}

function clearLocationSearch() {
  locationSearchRequest?.abort();
  locationSearchRequest = undefined;
  locationResults.replaceChildren();
  locationResults.hidden = true;
}

let locationAccuracyCircle = null;

async function reverseGeocode(lat, lon, signal) {
  // 1. Try Photon first (fast OpenStreetMap index)
  try {
    const params = new URLSearchParams({ lat, lon, limit: '1' });
    const resp = await fetch('https://photon.komoot.io/reverse?' + params, { signal });
    if (resp.ok) {
      const data = await resp.json();
      const props = data.features?.[0]?.properties;
      if (props && (props.name || props.street || props.district || props.city)) {
        const placeName = [props.name, props.street].filter(Boolean).join(', ') || props.district || props.city;
        const rawCity = props.city || props.county || props.district || '';
        const rawState = props.state || '';
        const normalized = window.EbfkLocations?.normalizeLocation(rawCity, rawState);
        return {
          name: placeName,
          city: normalized?.city || rawCity,
          state: normalized?.state || rawState
        };
      }
    }
  } catch {}

  // 2. Fallback to OpenStreetMap Nominatim reverse geocode
  try {
    const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=18&addressdetails=1`, {
      signal,
      headers: { 'Accept-Language': 'en' }
    });
    if (resp.ok) {
      const data = await resp.json();
      const addr = data.address || {};
      const streetPart = addr.road || addr.suburb || addr.neighbourhood || addr.residential || addr.amenity || data.name;
      const cityPart = addr.city || addr.town || addr.village || addr.state_district || addr.county || addr.city_district || '';
      const statePart = addr.state || '';
      const normalized = window.EbfkLocations?.normalizeLocation(cityPart, statePart);
      return {
        name: streetPart || data.display_name?.split(',')[0] || 'Pinned location',
        city: normalized?.city || cityPart,
        state: normalized?.state || statePart
      };
    }
  } catch {}

  return null;
}

async function namePinnedLocation({ lat, lon, accuracy }) {
  clearLocationSearch();
  reportFields.coordinates.value = lat.toFixed(6) + ', ' + lon.toFixed(6);
  updatePhotoGps();

  const request = new AbortController();
  locationSearchRequest = request;
  try {
    const info = await reverseGeocode(lat, lon, request.signal);
    if (locationSearchRequest !== request) return;

    if (info) {
      reportFields.location.value = info.name.slice(0, reportFields.location.maxLength);
      if (info.city) reportFields.city.value = info.city.slice(0, reportFields.city.maxLength);
      if (info.state) reportFields.state.value = info.state.slice(0, reportFields.state.maxLength);

      let accuracyNote = '';
      if (accuracy != null) {
        if (accuracy < 100) {
          accuracyNote = ` (GPS ±${Math.round(accuracy)}m)`;
        } else if (accuracy < 2000) {
          accuracyNote = ` (Wi-Fi ±${Math.round(accuracy)}m)`;
        } else {
          accuracyNote = ` (ISP IP ±${(accuracy / 1000).toFixed(1)}km — drag pin to exact spot)`;
        }
      }
      locationStatus.textContent = `Location set: ${info.name}${info.city ? ', ' + info.city : ''}${accuracyNote}. Drag pin or search to fine-tune.`;
    } else {
      reportFields.location.value = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
      locationStatus.textContent = 'Coordinates pinned. Drag pin to adjust or search location.';
    }
  } catch {
    if (locationSearchRequest === request) {
      reportFields.location.value = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    }
  } finally {
    if (locationSearchRequest === request) locationSearchRequest = undefined;
  }
}

function selectLocation(label, coordinates, city, state) {
  userInteractedWithLocation = true;
  clearLocationSearch();
  reportFields.location.value = label.slice(0, reportFields.location.maxLength);
  reportFields.coordinates.value = coordinates.lat.toFixed(6) + ', ' + coordinates.lon.toFixed(6);
  updatePhotoGps();
  reportFields.city.value = (city || '').slice(0, reportFields.city.maxLength);
  reportFields.state.value = (state || '').slice(0, reportFields.state.maxLength);
  centerReportMap(coordinates);
  confirmLocation.disabled = false;
  clearMapAccuracy();
  locationStatus.textContent = 'Location selected: ' + label + '. Drag pin on map to fine-tune.';
  reportFields.location.focus();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

let locationSearchDebounce;

async function searchReportLocation(options = {}) {
  const isLive = Boolean(options.isLive);
  const query = reportFields.location.value.trim();
  if (query.length < 2) {
    clearLocationSearch();
    if (!isLive) {
      locationStatus.textContent = 'Enter a street, landmark, or city in India to search.';
    }
    return;
  }

  const coordinates = parseReportCoordinates(query);
  if (coordinates) {
    clearLocationSearch();
    centerReportMap(coordinates);
    namePinnedLocation(coordinates);
    locationStatus.textContent = 'Pin location selected.';
    return;
  }

  const request = new AbortController();
  locationSearchRequest = request;
  locationStatus.textContent = isLive ? 'Searching places in India…' : 'Searching for locations in India…';
  try {
    const biasCoords = pendingMapView
      || parseReportCoordinates(reportFields.coordinates.value.trim())
      || { lat: initialMapCenter[0], lon: initialMapCenter[1] };
    const cityContext = (reportFields.city.value || window.getCommunityAccount?.()?.city || '').trim();
    const hasCityInQuery = Boolean(cityContext && query.toLowerCase().includes(cityContext.toLowerCase()));

    async function fetchNominatimPlaces(qText, limit = 18) {
      const params = new URLSearchParams({
        q: qText,
        countrycodes: 'in',
        format: 'json',
        dedupe: '0',
        limit: String(limit),
        addressdetails: '1'
      });
      const resp = await fetch('https://nominatim.openstreetmap.org/search?' + params, {
        signal: request.signal,
        headers: { 'Accept-Language': 'en' }
      });
      if (!resp.ok) return [];
      const nomData = await resp.json();
      const out = [];
      for (const item of (nomData || [])) {
        const lat = parseFloat(item.lat);
        const lon = parseFloat(item.lon);
        const position = parseReportCoordinates(lat + ', ' + lon);
        const addr = item.address || {};
        const country = (addr.country || '').toLowerCase();
        if (country && country !== 'india') continue;
        const city = addr.city || addr.town || addr.village || addr.state_district || addr.county || '';
        const state = addr.state || '';
        const street = addr.road || addr.suburb || addr.neighbourhood || addr.quarter || '';
        const name = street || item.name || item.display_name?.split(',')[0];
        const norm = window.EbfkLocations?.normalizeLocation(city, state);
        if (position && item.display_name) {
          out.push({
            label: item.display_name,
            name,
            position,
            city: norm?.city || city,
            state: norm?.state || state,
            addresstype: item.addresstype || item.type || ''
          });
        }
      }
      return out;
    }

    async function fetchPhotonPlaces(qText, limit = 18) {
      const params = new URLSearchParams({
        q: qText,
        limit: String(limit),
        lang: 'en',
        lat: String(biasCoords.lat),
        lon: String(biasCoords.lon),
        location_bias_scale: '0.35'
      });
      const response = await fetch('https://photon.komoot.io/api/?' + params, { signal: request.signal });
      if (!response.ok) return [];
      const { features } = await response.json();
      const out = [];
      for (const feature of (features || [])) {
        if (feature.geometry?.type !== 'Point') continue;
        const countryCode = (feature.properties?.countrycode || '').toUpperCase();
        const countryName = (feature.properties?.country || '').toLowerCase();
        if (countryCode !== 'IN' && countryName !== 'india') continue;
        const [lon, lat] = feature.geometry.coordinates;
        const position = parseReportCoordinates(lat + ', ' + lon);
        const { name, street, housenumber, city, county, district, state, postcode, country } = feature.properties || {};
        const resolvedCity = city || district || county || '';
        const norm = window.EbfkLocations?.normalizeLocation(resolvedCity, state);
        const address = [housenumber, street].filter(Boolean).join(' ');
        const label = [...new Set([name, address, norm?.city || resolvedCity, norm?.state || state, postcode, country].filter(Boolean))].join(', ');
        if (position && label) {
          out.push({
            label,
            name: name || street || resolvedCity || label,
            position,
            city: norm?.city || resolvedCity || '',
            state: norm?.state || state || ''
          });
        }
      }
      return out;
    }

    async function fetchOverpassSubPlaces(center, mode, textQuery) {
      const ovCtrl = new AbortController();
      const abortOnParent = () => ovCtrl.abort();
      request.signal.addEventListener('abort', abortOnParent, { once: true });
      const timer = setTimeout(() => ovCtrl.abort(), 4000);
      try {
        const ql = mode === 'town'
          ? `[out:json][timeout:4];(node(around:9000,${center.lat},${center.lon})["place"~"suburb|neighbourhood|quarter|locality|village|town"]["name"];node(around:7000,${center.lat},${center.lon})["railway"="station"]["name"];node(around:7000,${center.lat},${center.lon})["amenity"~"hospital|college|bus_station|marketplace"]["name"];);out 30;`
          : `[out:json][timeout:4];node(around:15000,${center.lat},${center.lon})["name"~"${textQuery.replace(/[^a-zA-Z0-9\s-]/g, '')}",i];out 20;`;
        const resp = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          signal: ovCtrl.signal,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: 'data=' + encodeURIComponent(ql)
        });
        if (!resp.ok) return [];
        const data = await resp.json();
        const out = [];
        for (const el of (data.elements || [])) {
          const lat = el.lat ?? el.center?.lat;
          const lon = el.lon ?? el.center?.lon;
          const name = el.tags?.name;
          if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
          const position = parseReportCoordinates(lat + ', ' + lon);
          if (!position) continue;
          const fallbackTown = mode === 'town' ? (textQuery || cityContext) : (cityContext || textQuery);
          const townHint = el.tags?.['addr:city'] || el.tags?.['addr:district'] || fallbackTown;
          const norm = window.EbfkLocations?.normalizeLocation(townHint, reportFields.state.value || window.getCommunityAccount?.()?.state || '');
          const kind = el.tags?.place || el.tags?.amenity || (el.tags?.railway ? 'Railway Station' : '') || el.tags?.highway || '';
          const prettyKind = kind ? kind.replace(/_/g, ' ') : '';
          const labelParts = [name, prettyKind && !name.toLowerCase().includes(prettyKind.toLowerCase()) ? `(${prettyKind})` : '', norm?.city || townHint, norm?.state].filter(Boolean);
          out.push({
            label: labelParts.join(', '),
            name,
            position,
            city: norm?.city || townHint || '',
            state: norm?.state || ''
          });
        }
        return out;
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
        request.signal.removeEventListener('abort', abortOnParent);
      }
    }

    function renderSearchItems(allItems, { focusFirst = false, loadingMore = false } = {}) {
      const seen = new Set();
      const seenLabels = new Set();
      const uniqueItems = allItems.filter(it => {
        const coordKey = `${it.name.toLowerCase().trim()}|${it.position.lat.toFixed(4)},${it.position.lon.toFixed(4)}`;
        const labelKey = String(it.label || '').toLowerCase().replace(/\s+/g, ' ').trim();
        if (seen.has(coordKey) || (labelKey && seenLabels.has(labelKey))) return false;
        seen.add(coordKey);
        if (labelKey) seenLabels.add(labelKey);
        return true;
      });

      locationResults.replaceChildren();
      for (const it of uniqueItems.slice(0, 25)) {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = `<span aria-hidden="true" style="color:#aef653; flex:none;">📍</span> <span>${escapeHtml(it.label)}</span>`;
        button.addEventListener('click', () => {
          selectLocation(it.name, it.position, it.city, it.state);
          clearLocationSearch();
        });
        li.append(button);
        locationResults.append(li);
      }

      locationResults.hidden = !locationResults.childElementCount;
      if (locationResults.childElementCount > 0) {
        locationStatus.textContent = loadingMore
          ? `${locationResults.childElementCount} locations found… checking more local spots…`
          : `${locationResults.childElementCount} locations found in India. Scroll & tap to select.`;
        if (focusFirst) {
          locationResults.querySelector('button')?.focus();
        }
      } else if (!loadingMore) {
        locationStatus.textContent = 'No matching Indian location found. Try adding a city or landmark.';
      }
      return uniqueItems.length;
    }

    const searchTasks = [
      fetchNominatimPlaces(query, 18),
      fetchPhotonPlaces(query, 18)
    ];
    if (cityContext && !hasCityInQuery) {
      searchTasks.push(fetchNominatimPlaces(`${query}, ${cityContext}`, 10));
      searchTasks.push(fetchPhotonPlaces(`${query} ${cityContext}`, 10));
    }

    let items = [];
    let settledCount = 0;
    let willEnrichSubPlaces = false;
    await Promise.all(searchTasks.map(task =>
      task.then(res => {
        if (locationSearchRequest !== request || !res.length) return;
        items.push(...res);
        // Immediately show results as fast providers respond instead of blocking on slower APIs
        renderSearchItems(items, { loadingMore: true });
      }).catch(() => {}).finally(() => { settledCount++; })
    ));
    if (locationSearchRequest !== request) return;

    // Enrich with real local neighborhoods/markets/stations (4s max timeout) without blocking earlier results
    const qLower = query.toLowerCase();
    const townSeed = items.find(it =>
      it.name.toLowerCase() === qLower ||
      it.city.toLowerCase() === qLower ||
      ['city', 'town', 'administrative', 'county', 'state_district'].includes(it.addresstype)
    );
    willEnrichSubPlaces = query.length >= 3 && Boolean(townSeed || items.length < 10);
    if (willEnrichSubPlaces) {
      if (items.length) {
        renderSearchItems(items, { focusFirst: !isLive, loadingMore: true });
      }
      const subPlaces = await fetchOverpassSubPlaces(
        townSeed ? townSeed.position : biasCoords,
        townSeed ? 'town' : 'local',
        townSeed ? (townSeed.city || townSeed.name) : query
      );
      if (locationSearchRequest !== request) return;
      if (subPlaces.length) items.push(...subPlaces);
    }

    renderSearchItems(items, { focusFirst: !isLive && !willEnrichSubPlaces, loadingMore: false });
  } catch {
    if (locationSearchRequest === request) {
      locationStatus.textContent = 'Location search is unavailable. You can still set the pin on the map.';
    }
  } finally {
    if (locationSearchRequest === request) locationSearchRequest = undefined;
  }
}

searchLocation.addEventListener('click', () => searchReportLocation({ isLive: false }));

reportFields.location.addEventListener('input', () => {
  userInteractedWithLocation = true;
  clearTimeout(locationSearchDebounce);
  const query = reportFields.location.value.trim();
  if (query.length < 2) {
    clearLocationSearch();
    locationStatus.textContent = '';
    return;
  }
  locationSearchDebounce = setTimeout(() => {
    searchReportLocation({ isLive: true });
  }, 280);
});

reportFields.location.addEventListener('keydown', event => {
  if (event.key === 'ArrowDown') {
    if (!locationResults.hidden && locationResults.firstElementChild) {
      event.preventDefault();
      locationResults.querySelector('button')?.focus();
    }
  } else if (event.key === 'Escape') {
    locationResults.hidden = true;
  } else if (event.key === 'Enter') {
    if (event.isComposing) return;
    event.preventDefault();
    clearTimeout(locationSearchDebounce);
    if (!locationResults.hidden && locationResults.firstElementChild) {
      locationResults.querySelector('button')?.click();
    } else {
      searchReportLocation({ isLive: false });
    }
  }
});

reportFields.location.addEventListener('focus', () => {
  if (locationResults.childElementCount > 0 && reportFields.location.value.trim().length >= 2) {
    locationResults.hidden = false;
  }
});

document.addEventListener('click', event => {
  if (!event.target.closest('.report-location') && !event.target.closest('#report-location-results')) {
    locationResults.hidden = true;
  }
});

locationResults.addEventListener('keydown', event => {
  const currentBtn = event.target.closest('button');
  if (!currentBtn) return;
  const allBtns = Array.from(locationResults.querySelectorAll('button'));
  const currentIndex = allBtns.indexOf(currentBtn);

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    const next = allBtns[(currentIndex + 1) % allBtns.length];
    next?.focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (currentIndex === 0) {
      reportFields.location.focus();
    } else {
      allBtns[currentIndex - 1]?.focus();
    }
  } else if (event.key === 'Escape') {
    locationResults.hidden = true;
    reportFields.location.focus();
  }
});

editLocation.addEventListener('click', () => {
  showLocationFields(locationFields.hidden);
  if (!locationFields.hidden) reportFields.location.focus();
});

function applyCurrentPosition(coords) {
  const lat = coords.latitude;
  const lon = coords.longitude;
  const accuracy = coords.accuracy || 100;
  const center = [lat, lon];

  // Smart Zoom based on accuracy
  let targetZoom = 18;
  if (accuracy > 10000) targetZoom = 12;
  else if (accuracy > 3000) targetZoom = 13;
  else if (accuracy > 1000) targetZoom = 15;
  else if (accuracy > 250) targetZoom = 16;
  else if (accuracy > 80) targetZoom = 17;

  pendingMapView = { lat, lon, zoom: targetZoom };
  pendingMapAccuracy = { lat, lon, radius: accuracy };

  if (googleMapCtrl) {
    googleMapCtrl.setView(lat, lon, targetZoom);
    googleMapCtrl.setAccuracyCircle(lat, lon, accuracy);
  } else {
    locationPin?.setLatLng(center);
    if (locationAccuracyCircle) {
      locationAccuracyCircle.setLatLng(center).setRadius(accuracy);
    } else if (locationMap) {
      locationAccuracyCircle = L.circle(center, {
        radius: accuracy,
        color: '#aef653',
        fillColor: '#aef653',
        fillOpacity: 0.15,
        weight: 1.5
      }).addTo(locationMap);
    }
    if (locationMap) {
      locationMap.setView(center, targetZoom, {
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      });
    }
  }

  confirmLocation.disabled = false;
  namePinnedLocation({ lat, lon, accuracy });
  if (accuracy < 5000) {
    window.maybeSyncProfileFromCoords?.(lat, lon);
  }
}

function handleLocationError(error) {
  locateButton.disabled = false;
  locateButton.classList.remove('is-locating');
  let message = 'Location access is unavailable.';
  if (error) {
    switch (error.code) {
      case 1: // PERMISSION_DENIED
        message = 'Location permission was denied. Click the lock / tune icon in your browser address bar to allow location access.';
        break;
      case 2: // POSITION_UNAVAILABLE
        message = 'Location signal unavailable. On desktop/laptop, make sure Wi-Fi or Windows Location is enabled, or search your street manually.';
        break;
      case 3: // TIMEOUT
        message = 'Location detection timed out. Please try again or search your street/colony in the box above.';
        break;
      default:
        message = error.message || 'Could not determine location.';
    }
  }
  locationStatus.textContent = message;
}

function requestLiveLocation({ onSuccess, onError, highAccuracyTimeout = 10000 } = {}) {
  if (!navigator.geolocation) {
    onError?.({ code: 'UNSUPPORTED', message: 'Geolocation is not supported by your browser.' });
    return;
  }
  navigator.geolocation.getCurrentPosition(
    pos => onSuccess?.(pos),
    error => {
      if (error && (error.code === 3 || error.code === 2)) {
        navigator.geolocation.getCurrentPosition(
          fallbackPos => onSuccess?.(fallbackPos),
          fallbackErr => onError?.(fallbackErr),
          { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
        );
      } else {
        onError?.(error);
      }
    },
    { enableHighAccuracy: true, timeout: highAccuracyTimeout, maximumAge: 30000 }
  );
}

async function centerOnProfileCityFallback() {
  if (userInteractedWithLocation || reportFields.coordinates.value.trim()) return;
  const account = window.getCommunityAccount?.();
  const city = (account?.city || reportFields.city.value || '').trim();
  const state = (account?.state || reportFields.state.value || '').trim();
  if (!city) return;
  try {
    const q = [city, state, 'India'].filter(Boolean).join(', ');
    const resp = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
      q, countrycodes: 'in', format: 'json', limit: '1'
    }), { headers: { 'Accept-Language': 'en' } });
    if (!resp.ok || userInteractedWithLocation) return;
    const rows = await resp.json();
    const lat = parseFloat(rows?.[0]?.lat);
    const lon = parseFloat(rows?.[0]?.lon);
    if (Number.isFinite(lat) && Number.isFinite(lon) && !userInteractedWithLocation) {
      centerReportMap({ lat, lon }, 14);
      locationStatus.textContent = `Map centered near ${city}${state ? ', ' + state : ''}. Drag pin or tap 📍 for exact GPS.`;
    }
  } catch {}
}

function autoLocateReportOnOpen() {
  if (userInteractedWithLocation || reportFields.coordinates.value.trim()) return;
  if (!navigator.geolocation) {
    centerOnProfileCityFallback();
    return;
  }
  locationStatus.textContent = 'Detecting your live location for the map…';
  requestLiveLocation({
    highAccuracyTimeout: 7500,
    onSuccess(pos) {
      if (userInteractedWithLocation || reportFields.coordinates.value.trim()) return;
      applyCurrentPosition(pos.coords);
    },
    onError() {
      if (userInteractedWithLocation) return;
      locationStatus.textContent = 'Allow location or search your street/area above to pin the problem.';
      centerOnProfileCityFallback();
    }
  });
}

locateButton.addEventListener('click', () => {
  userInteractedWithLocation = true;
  if (!navigator.geolocation) {
    locationStatus.textContent = 'Geolocation is not supported by your browser. Enter coordinates under Edit Location.';
    return;
  }
  clearLocationSearch();
  locateButton.disabled = true;
  locateButton.classList.add('is-locating');
  locationStatus.textContent = 'Detecting current location via GPS / Wi-Fi…';

  requestLiveLocation({
    highAccuracyTimeout: 10000,
    onSuccess(position) {
      locateButton.disabled = false;
      locateButton.classList.remove('is-locating');
      applyCurrentPosition(position.coords);
    },
    onError(error) {
      handleLocationError(error);
    }
  });
});

function renderTags() {
  tagList.replaceChildren(...reportTags.map(tag => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = '#' + tag + ' ×';
    chip.setAttribute('aria-label', 'Remove tag ' + tag);
    chip.addEventListener('click', () => {
      reportTags = reportTags.filter(value => value !== tag);
      renderTags();
      tagInput.focus();
    });
    return chip;
  }));
}

function addTag() {
  const tag = tagInput.value.trim().replace(/^#+/, '').trim();
  if (tag && !reportTags.some(value => value.toLowerCase() === tag.toLowerCase())) reportTags.push(tag);
  tagInput.value = '';
  renderTags();
}

tagInput.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  addTag();
});

function renderEvidence() {
  previewUrls.forEach(url => URL.revokeObjectURL(url));
  previewUrls = [];
  mediaContent.replaceChildren(...reportFiles.map((file, index) => {
    const tile = document.createElement('div');
    const image = file.type.startsWith('image/');
    const preview = document.createElement(image ? 'img' : 'video');
    const url = URL.createObjectURL(file);
    previewUrls.push(url);
    if (image) preview.alt = file.name;
    else preview.controls = true;
    preview.src = url;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Remove ' + file.name);
    remove.addEventListener('click', () => {
      reportFiles.splice(index, 1);
      renderEvidence();
      reportMedia.focus();
    });
    tile.append(preview, remove);
    return tile;
  }));
  mediaContent.hidden = !reportFiles.length;
  updatePhotoGps();
}

for (const picker of [reportMedia, reportCamera]) {
  picker.addEventListener('change', () => {
    const selected = [...picker.files];
    picker.value = '';
    const combined = [...reportFiles, ...selected];
    if (combined.some(file => !/^(image|video)\//.test(file.type)) ||
        combined.reduce((bytes, file) => bytes + file.size, 0) > 50 * 1024 * 1024) {
      mediaError.textContent = 'Choose photos or videos totaling up to 50 MB.';
      return;
    }
    mediaError.textContent = '';
    reportFiles = combined;
    renderEvidence();
  });
}

reportForm.addEventListener('input', () => {
  if (!reportSubmit.disabled) reportStatus.textContent = '';
  updateDescriptionCount();
});

reportForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (reportSubmit.disabled) return;
  if (!sharedReportsEnabled) {
    reportStatus.textContent = 'Open the site through the project server to submit a report.';
    return;
  }
  if (typeof window.ensureReadyToPost === 'function') {
    if (!window.ensureReadyToPost('submit a report')) {
      reportStatus.textContent = 'Sign in and set your city and state in your profile to submit a report.';
      return;
    }
  }
  const title = reportFields.title.value.trim();
  const description = reportFields.description.value.trim();
  const location = reportFields.location.value.trim();
  const city = reportFields.city.value.trim();
  const state = reportFields.state.value.trim();
  const coordinateText = reportFields.coordinates.value.trim();
  const coordinates = parseReportCoordinates(coordinateText);
  const emptyField = Object.entries({ title, description, location }).find(([, value]) => !value);
  if (emptyField) {
    reportStatus.textContent = 'Enter a title, description and location.';
    reportFields[emptyField[0]].focus();
    return;
  }
  if (coordinateText && !coordinates) {
    reportStatus.textContent = 'Enter valid latitude and longitude separated by a comma.';
    showLocationFields(true);
    reportFields.coordinates.focus();
    return;
  }
  const selectedCategory = reportFields.category.value;
  const customCategory = (customCategoryInput?.value || '').trim();
  if (selectedCategory === 'Other' && !customCategory) {
    reportStatus.textContent = 'Write your custom category before submitting.';
    customCategoryInput?.focus();
    return;
  }
  if (!reportFiles.length) {
    mediaError.textContent = 'Add your own photo or video before submitting.';
    reportMedia.focus();
    return;
  }
  addTag();

  const category = selectedCategory === 'Other' ? customCategory : selectedCategory;
  const record = {
    title, description, location, city, state, coordinates,
    category: ['Waterlogging', 'Sewer / Drainage'].includes(category) ? 'Water' : category,
    categoryDetail: category,
    tags: [...reportTags],
    media: reportFiles[0],
    evidence: [...reportFiles],
    createdAt: Date.now()
  };
  reportSubmit.disabled = true;
  const fieldsets = [...reportForm.querySelectorAll('fieldset')];
  fieldsets.forEach(fieldset => { fieldset.disabled = true; });
  reportStatus.textContent = 'Checking evidence and submitting your report…';
  try {
    const publication = await saveSharedReport(record);
    reportForm.reset();
    syncCustomCategoryField();
    clearLocationSearch();
    reportFields.title.value = '';
    reportFields.description.value = '';
    reportFields.location.value = '';
    reportFields.city.value = '';
    reportFields.state.value = '';
    reportFiles = [];
    reportTags = [];
    mediaError.textContent = '';
    locationStatus.textContent = '';
    showLocationFields(false);
    renderEvidence();
    renderTags();
    updateDescriptionCount();
    centerReportMap(null);
    reportStatus.textContent = publication?.merged ? 'Your report was merged with an existing report for the same issue. '
      : publication?.verification?.status === 'verified' ? 'Report published to City Problem. Verified by GPS match.'
      : 'Report published to City Problem. Not verified. Three local accounts can confirm it.';
    if (publication?.merged) {
      const link = document.createElement('a');
      link.href = 'explore.html#report-' + publication.id;
      link.textContent = 'View the combined report';
      reportStatus.append(link);
    }
    if (embeddedReport && Number.isSafeInteger(publication?.id)) {
      window.parent.postMessage({type:'ebfk-report-published', id:publication.id, merged:Boolean(publication.merged)}, location.origin);
    }
  } catch (error) {
    reportStatus.textContent = error?.message || 'The report could not be saved. Check browser storage and try again.';
    if (error?.message && /sign in/i.test(error.message)) {
      window.showAccountPanel?.();
    } else if (error?.message && /profile/i.test(error.message)) {
      document.querySelector('#profile-dialog')?.showModal();
    }
  } finally {
    reportSubmit.disabled = false;
    fieldsets.forEach(fieldset => { fieldset.disabled = false; });
  }
});

function syncProfileLocationToReport() {
  const account = window.getCommunityAccount?.();
  if (account) {
    if (!reportFields.city.value.trim() && account.city) {
      reportFields.city.value = account.city;
    }
    if (!reportFields.state.value.trim() && account.state) {
      reportFields.state.value = account.state;
    }
  }
}
window.addEventListener('ebfk-account-change', syncProfileLocationToReport);

document.addEventListener('DOMContentLoaded', () => {
  openReportForm(new URLSearchParams(location.search).get('category'));
  showReportMap();
  updateDescriptionCount();
  renderTags();
  syncProfileLocationToReport();
  autoLocateReportOnOpen();
});
