const reportForm = document.querySelector('#report-form');
const reportFields = reportForm.elements;
const reportStatus = document.querySelector('#report-status');
const reportSubmit = reportForm.querySelector('[type="submit"]');
const reportMedia = reportFields.media;
const reportCamera = document.querySelector('#report-camera');
const mediaContent = document.querySelector('#report-media-content');
const mediaError = document.querySelector('#report-media-error');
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
let locationSearchRequest;
let reportFiles = [];
let previewUrls = [];
let reportTags = ['Pothole', 'RoadSafety', 'Traffic'];

function openReportForm(category) {
  if (!category) return;
  const mapped = { Environment: 'Air pollution', 'Water pollution': 'Water', 'Noise pollution': 'Other' };
  reportFields.category.value = mapped[category] ?? category;
}

function updateDescriptionCount() {
  document.querySelector('#description-count').textContent = reportFields.description.value.length + ' / 500';
}

function centerReportMap(coordinates) {
  const center = coordinates ? [coordinates.lat, coordinates.lon] : initialMapCenter;
  locationMap?.setView(center, 17, { animate: false });
  locationPin?.setLatLng(center);
}

function showReportMap() {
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
  centerReportMap(parseReportCoordinates(reportFields.coordinates.value.trim()));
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

  function movePin(position) {
    locationPin.setLatLng(position);
    locationStatus.textContent = 'Pin moved. Confirm the new location.';
  }

  locationMap.on('click', event => movePin(event.latlng));
  locationPin.on('dragend', () => movePin(locationPin.getLatLng()));
  const pinElement = locationPin.getElement();
  pinElement.setAttribute('aria-label', 'Problem location pin. Use the arrow keys to move it.');
  pinElement.addEventListener('keydown', event => {
    const offsets = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const nextPoint = locationMap.latLngToContainerPoint(locationPin.getLatLng()).add(offsets[event.key]);
    const size = locationMap.getSize();
    if (nextPoint.x >= 0 && nextPoint.y >= 0 && nextPoint.x <= size.x && nextPoint.y <= size.y) {
      movePin(locationMap.containerPointToLatLng(nextPoint));
    }
  });

  function updateZoomControls() {
    zoomIn.disabled = locationMap.getZoom() >= locationMap.getMaxZoom();
    zoomOut.disabled = locationMap.getZoom() <= locationMap.getMinZoom();
  }

  locationMap.on('zoomend', updateZoomControls);
  zoomIn.addEventListener('click', () => locationMap.setZoomAround(locationPin.getLatLng(), locationMap.getZoom() + 1));
  zoomOut.addEventListener('click', () => locationMap.setZoomAround(locationPin.getLatLng(), locationMap.getZoom() - 1));
  updateZoomControls();
  confirmLocation.disabled = false;

  new ResizeObserver(() => {
    if (mapCanvas.offsetWidth) locationMap.invalidateSize({ animate: false, debounceMoveend: true });
  }).observe(mapCanvas);
}

confirmLocation.addEventListener('click', () => {
  if (!locationPin) return;
  const { lat, lng } = locationMap.wrapLatLng(locationPin.getLatLng());
  const position = lat.toFixed(6) + ', ' + lng.toFixed(6);
  if (reportFields.coordinates.value !== position || parseReportCoordinates(reportFields.location.value.trim())) {
    namePinnedLocation({ lat, lon: lng });
  }
  locationStatus.textContent = 'Pin location confirmed.';
});

reportFields.coordinates.addEventListener('change', () => {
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

async function namePinnedLocation({ lat, lon }) {
  clearLocationSearch();
  reportFields.coordinates.value = lat.toFixed(6) + ', ' + lon.toFixed(6);
  reportFields.location.value = 'Pinned location';
  reportFields.city.value = '';
  reportFields.state.value = '';

  const request = new AbortController();
  locationSearchRequest = request;
  try {
    const params = new URLSearchParams({ lat, lon, limit: '1' });
    const response = await fetch('https://photon.komoot.io/reverse?' + params, { signal: request.signal });
    if (!response.ok) return;
    const { features } = await response.json();
    if (locationSearchRequest !== request) return;

    const { name, street, district, city, state } = features?.[0]?.properties ?? {};
    reportFields.location.value = (name || street || district || city || 'Pinned location').slice(0, reportFields.location.maxLength);
    reportFields.city.value = (city || '').slice(0, reportFields.city.maxLength);
    reportFields.state.value = (state || '').slice(0, reportFields.state.maxLength);
  } catch {
    // The saved coordinates still identify the pin when place lookup is unavailable.
  } finally {
    if (locationSearchRequest === request) locationSearchRequest = undefined;
  }
}

function selectLocation(label, coordinates, city, state) {
  clearLocationSearch();
  reportFields.location.value = label.slice(0, reportFields.location.maxLength);
  reportFields.coordinates.value = coordinates.lat.toFixed(6) + ', ' + coordinates.lon.toFixed(6);
  reportFields.city.value = (city || '').slice(0, reportFields.city.maxLength);
  reportFields.state.value = (state || '').slice(0, reportFields.state.maxLength);
  centerReportMap(coordinates);
  locationStatus.textContent = 'Location selected. Drag the pin to adjust it.';
  reportFields.location.focus();
}

async function searchReportLocation() {
  const query = reportFields.location.value.trim();
  if (query.length < 3) {
    locationStatus.textContent = 'Enter a street, landmark, or city to search.';
    return;
  }

  clearLocationSearch();
  const coordinates = parseReportCoordinates(query);
  if (coordinates) {
    centerReportMap(coordinates);
    namePinnedLocation(coordinates);
    locationStatus.textContent = 'Pin location selected.';
    return;
  }

  const request = new AbortController();
  locationSearchRequest = request;
  locationStatus.textContent = 'Searching for locations…';
  try {
    const params = new URLSearchParams({ q: query, limit: '5' });
    const response = await fetch('https://photon.komoot.io/api/?' + params, { signal: request.signal });
    if (!response.ok) throw new Error('Location search failed');
    const { features } = await response.json();
    if (locationSearchRequest !== request) return;

    for (const feature of features) {
      if (feature.geometry?.type !== 'Point') continue;
      const [lon, lat] = feature.geometry.coordinates;
      const position = parseReportCoordinates(lat + ', ' + lon);
      const { name, street, housenumber, city, state, postcode, country } = feature.properties;
      const address = [housenumber, street].filter(Boolean).join(' ');
      const label = [...new Set([name, address, city, state, postcode, country].filter(Boolean))].join(', ');
      if (!position || !label) continue;
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => selectLocation(name || street || city || state || country || label, position, city, state));
      item.append(button);
      locationResults.append(item);
    }

    locationResults.hidden = !locationResults.childElementCount;
    locationStatus.textContent = locationResults.hidden
      ? 'No matches. Try adding a city or a nearby landmark.'
      : 'Choose a matching location.';
    locationResults.querySelector('button')?.focus();
  } catch {
    if (locationSearchRequest === request) {
      locationStatus.textContent = 'Location search is unavailable. You can still set the pin on the map.';
    }
  } finally {
    if (locationSearchRequest === request) locationSearchRequest = undefined;
  }
}

searchLocation.addEventListener('click', searchReportLocation);
reportFields.location.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  searchReportLocation();
});
reportFields.location.addEventListener('input', () => {
  clearLocationSearch();
  locationStatus.textContent = '';
});

editLocation.addEventListener('click', () => {
  showLocationFields(locationFields.hidden);
  if (!locationFields.hidden) reportFields.location.focus();
});

locateButton.addEventListener('click', () => {
  if (!navigator.geolocation) {
    locationStatus.textContent = 'Location access is unavailable. Enter coordinates under Edit Location.';
    return;
  }
  clearLocationSearch();
  locateButton.disabled = true;
  locationStatus.textContent = 'Finding your location…';
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    locateButton.disabled = false;
    namePinnedLocation({ lat: coords.latitude, lon: coords.longitude });
    locationStatus.textContent = 'Current location found. Drag the pin to adjust it.';
    const center = [coords.latitude, coords.longitude];
    locationPin?.setLatLng(center);
    if (locationMap) {
      const zoom = Math.max(locationMap.getZoom(), 18);
      locationMap.setView(center, zoom, { animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches });
    }
  }, () => {
    locateButton.disabled = false;
    locationStatus.textContent = 'Location access is unavailable. Enter coordinates under Edit Location.';
  }, { enableHighAccuracy: true, timeout: 10000 });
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
  if (!reportFiles.length) {
    mediaError.textContent = 'Add your own photo or video before submitting.';
    reportMedia.focus();
    return;
  }
  addTag();

  const category = reportFields.category.value;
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
  try {
    await useReports('readwrite', store => store.add(record));
    reportForm.reset();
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
    reportStatus.textContent = 'Report saved in this browser.';
  } catch {
    reportStatus.textContent = 'The report could not be saved. Check browser storage and try again.';
  } finally {
    reportSubmit.disabled = false;
    fieldsets.forEach(fieldset => { fieldset.disabled = false; });
  }
});

document.addEventListener('DOMContentLoaded', () => {
  openReportForm(new URLSearchParams(location.search).get('category'));
  showReportMap();
  updateDescriptionCount();
  renderTags();
});
