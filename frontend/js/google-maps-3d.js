/**
 * EBFK-PUBLIC — Shared Live 3D Google Maps Loader & Controller
 * Reads public Maps configuration from /api/maps-config (.env / environment variables),
 * dynamically loads Google Maps JS API, and provides tilted/rotatable 3D Hybrid/Vector
 * and Photorealistic 3D Earth controls with graceful fallback when unconfigured or auth-blocked.
 */
(function () {
  'use strict';

  const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 46" width="36" height="46"><path fill="#aef653" stroke="#082112" stroke-width="2.5" d="M18 44C14.5 38.5 3 27 3 17.5a15 15 0 1 1 30 0C33 27 21.5 38.5 18 44Z"/><circle cx="18" cy="17.5" r="5.5" fill="#082112"/></svg>`;
  const PIN_DATA_URI = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(PIN_SVG);

  const DARK_CIVIC_STYLES = [
    { elementType: 'geometry', stylers: [{ color: '#0c2116' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#06150d' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#9ec5ab' }] },
    { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#2b5f3f' }] },
    { featureType: 'landscape.man_made', elementType: 'geometry.fill', stylers: [{ color: '#102b1c' }] },
    { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#123522' }] },
    { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#86efac' }] },
    { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#144429' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1b442d' }] },
    { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#0f2c1c' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#2b6743' }] },
    { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#3b8456' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#06191f' }] },
    { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#5fa48e' }] }
  ];

  let configPromise = null;
  let sdkPromise = null;
  let maps3dPromise = null;
  let authFailed = false;
  const authFailureListeners = new Set();

  window.gm_authFailure = function () {
    authFailed = true;
    for (const cb of authFailureListeners) {
      try { cb(); } catch {}
    }
  };

  function onAuthFailure(cb) {
    if (typeof cb !== 'function') return () => {};
    authFailureListeners.add(cb);
    if (authFailed) {
      try { cb(); } catch {}
    }
    return () => authFailureListeners.delete(cb);
  }

  async function loadConfig() {
    if (!configPromise) {
      configPromise = (async () => {
        if (!/^https?:$/.test(location.protocol)) {
          return { enabled: false, apiKey: '', mapId: '', photorealistic: false };
        }
        try {
          const resp = await fetch('/api/maps-config', { cache: 'no-store' });
          if (!resp.ok) return { enabled: false, apiKey: '', mapId: '', photorealistic: false };
          const data = await resp.json();
          return {
            enabled: Boolean(data?.enabled && data?.apiKey),
            apiKey: String(data?.apiKey || ''),
            mapId: String(data?.mapId || ''),
            photorealistic: Boolean(data?.photorealistic)
          };
        } catch {
          return { enabled: false, apiKey: '', mapId: '', photorealistic: false };
        }
      })();
    }
    return configPromise;
  }

  async function ensureSdk() {
    if (authFailed) return { ready: false, config: null };
    const config = await loadConfig();
    if (!config.enabled || !config.apiKey) {
      return { ready: false, config };
    }
    if (window.google?.maps?.Map) {
      return { ready: !authFailed, config };
    }
    if (!sdkPromise) {
      sdkPromise = new Promise(resolve => {
        const callbackName = '__ebfkGoogleMapsReady_' + Date.now();
        let settled = false;
        const finish = ok => {
          if (settled) return;
          settled = true;
          try { delete window[callbackName]; } catch {}
          resolve(ok && !authFailed && Boolean(window.google?.maps?.Map));
        };
        const timer = setTimeout(() => finish(false), 12000);
        window[callbackName] = async () => {
          clearTimeout(timer);
          try {
            if (!window.google?.maps?.Map && window.google?.maps?.importLibrary) {
              await window.google.maps.importLibrary('maps');
            }
          } catch {}
          finish(true);
        };
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(config.apiKey)}&v=beta&libraries=marker&callback=${callbackName}`;
        script.async = true;
        script.defer = true;
        script.onerror = () => {
          clearTimeout(timer);
          finish(false);
        };
        document.head.append(script);
      });
    }
    const ok = await sdkPromise;
    return { ready: ok && !authFailed, config };
  }

  async function loadMaps3DLibrary() {
    if (authFailed || !window.google?.maps?.importLibrary) return null;
    if (!maps3dPromise) {
      maps3dPromise = window.google.maps.importLibrary('maps3d').catch(() => null);
    }
    return maps3dPromise;
  }

  async function geocodeAddress(address) {
    const query = String(address || '').trim();
    if (!query) return null;

    if (window.google?.maps?.Geocoder && !authFailed) {
      try {
        const geocoder = new window.google.maps.Geocoder();
        const res = await geocoder.geocode({ address: query, region: 'IN' });
        const loc = res?.results?.[0]?.geometry?.location;
        if (loc) {
          return { lat: loc.lat(), lon: loc.lng() };
        }
      } catch {}
    }

    try {
      const params = new URLSearchParams({ q: query, format: 'json', limit: '1' });
      const resp = await fetch('https://nominatim.openstreetmap.org/search?' + params, {
        headers: { 'Accept-Language': 'en' }
      });
      if (resp.ok) {
        const rows = await resp.json();
        const lat = parseFloat(rows?.[0]?.lat);
        const lon = parseFloat(rows?.[0]?.lon);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          return { lat, lon };
        }
      }
    } catch {}

    return null;
  }

  function buildMapHost(targetEl, extraClass = '') {
    targetEl.classList.add('ebfk-gmap-host');
    const stage = document.createElement('div');
    stage.className = 'ebfk-gmap-stage ' + extraClass;
    const canvas = document.createElement('div');
    canvas.className = 'ebfk-gmap-canvas';
    const earthHost = document.createElement('div');
    earthHost.className = 'ebfk-gmap-earth';
    earthHost.hidden = true;
    const hud = document.createElement('div');
    hud.className = 'ebfk-gmap-hud';
    hud.setAttribute('role', 'toolbar');
    hud.setAttribute('aria-label', '3D Map controls');
    stage.append(canvas, earthHost, hud);
    return { stage, canvas, earthHost, hud };
  }

  function create3DController({ stage, canvas, earthHost, hud, config, initialCenter, initialZoom = 18, showZoomButtons = true, draggablePin = false, onPinMove = null }) {
    let mapTypeId = 'hybrid';
    let tilt3D = true;
    let heading = 25;
    let currentCenter = { lat: initialCenter.lat, lng: initialCenter.lon };
    let earthActive = false;
    let earthEl = null;

    const mapOptions = {
      center: currentCenter,
      zoom: initialZoom,
      mapTypeId,
      tilt: 45,
      heading,
      gestureHandling: 'greedy',
      disableDefaultUI: true,
      keyboardShortcuts: !draggablePin,
      isFractionalZoomEnabled: true,
      ...(config.mapId ? { mapId: config.mapId } : {})
    };

    const map = new window.google.maps.Map(canvas, mapOptions);

    const marker = new window.google.maps.Marker({
      position: currentCenter,
      map,
      draggable: Boolean(draggablePin),
      title: draggablePin ? 'Drag pin or click map to adjust spot' : 'Reported issue location',
      icon: {
        url: PIN_DATA_URI,
        scaledSize: new window.google.maps.Size(38, 46),
        anchor: new window.google.maps.Point(19, 43)
      }
    });

    if (draggablePin && typeof onPinMove === 'function') {
      map.addListener('click', ev => {
        if (!ev.latLng) return;
        const lat = ev.latLng.lat();
        const lon = ev.latLng.lng();
        currentCenter = { lat, lng: lon };
        marker.setPosition(currentCenter);
        onPinMove(lat, lon);
      });
      marker.addListener('dragend', () => {
        const pos = marker.getPosition();
        if (!pos) return;
        const lat = pos.lat();
        const lon = pos.lng();
        currentCenter = { lat, lng: lon };
        onPinMove(lat, lon);
      });
    }

    let accuracyCircle = null;

    hud.innerHTML = `
      <button type="button" class="ebfk-gmap-btn is-active" data-gmap-action="tilt" aria-pressed="true" title="Toggle 3D tilt angle">3D</button>
      <button type="button" class="ebfk-gmap-btn" data-gmap-action="rot-left" title="Rotate 45° left">↺</button>
      <button type="button" class="ebfk-gmap-btn" data-gmap-action="rot-right" title="Rotate 45° right">↻</button>
      <button type="button" class="ebfk-gmap-btn" data-gmap-action="type" title="Switch Satellite Hybrid / Street Map">Map</button>
      <button type="button" class="ebfk-gmap-btn" data-gmap-action="earth" title="Switch to Photorealistic 3D Earth view">3D Earth</button>
      ${showZoomButtons ? '<button type="button" class="ebfk-gmap-btn" data-gmap-action="zoom-in" aria-label="Zoom in" title="Zoom in">+</button><button type="button" class="ebfk-gmap-btn" data-gmap-action="zoom-out" aria-label="Zoom out" title="Zoom out">−</button>' : ''}
    `;

    const btnTilt = hud.querySelector('[data-gmap-action="tilt"]');
    const btnType = hud.querySelector('[data-gmap-action="type"]');
    const btnEarth = hud.querySelector('[data-gmap-action="earth"]');

    function applyMapStyleForMode() {
      if (!config.mapId) {
        map.setOptions({ styles: mapTypeId === 'roadmap' ? DARK_CIVIC_STYLES : null });
      }
      map.setMapTypeId(mapTypeId);
      map.setTilt(tilt3D ? 45 : 0);
      map.setHeading(tilt3D ? heading : 0);
      btnTilt?.classList.toggle('is-active', tilt3D);
      btnTilt?.setAttribute('aria-pressed', String(tilt3D));
      if (btnType) btnType.textContent = mapTypeId === 'hybrid' ? 'Map' : 'Sat';
    }

    async function enableEarth3D() {
      if (earthActive) {
        earthActive = false;
        earthHost.hidden = true;
        canvas.hidden = false;
        btnEarth?.classList.remove('is-active');
        btnEarth?.setAttribute('aria-pressed', 'false');
        window.google.maps.event.trigger(map, 'resize');
        return;
      }
      if (btnEarth) btnEarth.disabled = true;
      const lib = await loadMaps3DLibrary();
      if (btnEarth) btnEarth.disabled = false;
      if (!lib?.Map3DElement) {
        window.ebfkShowToast?.('Photorealistic 3D Earth requires Map Tiles API enabled on your Google Cloud key.', 'info', 4200);
        return;
      }
      try {
        const pos = marker.getPosition() || map.getCenter();
        const centerLat = pos ? pos.lat() : currentCenter.lat;
        const centerLng = pos ? pos.lng() : currentCenter.lng;
        earthHost.replaceChildren();
        earthEl = new lib.Map3DElement({
          center: { lat: centerLat, lng: centerLng, altitude: 60 },
          range: 460,
          tilt: 62,
          heading,
          mode: 'HYBRID'
        });
        earthEl.style.width = '100%';
        earthEl.style.height = '100%';
        earthEl.style.display = 'block';
        if (lib.Marker3DElement) {
          const pin3d = new lib.Marker3DElement({
            position: { lat: centerLat, lng: centerLng, altitude: 18 },
            altitudeMode: 'RELATIVE_TO_GROUND',
            extruded: true,
            label: draggablePin ? 'Issue Pin' : 'Reported Location'
          });
          earthEl.append(pin3d);
        }
        earthHost.append(earthEl);
        canvas.hidden = true;
        earthHost.hidden = false;
        earthActive = true;
        btnEarth?.classList.add('is-active');
        btnEarth?.setAttribute('aria-pressed', 'true');
      } catch {
        earthHost.hidden = true;
        canvas.hidden = false;
        earthActive = false;
        btnEarth?.classList.remove('is-active');
        window.ebfkShowToast?.('Using Tilted 3D Satellite view (Map Tiles API needed for 3D Earth mesh).', 'info', 4000);
      }
    }

    hud.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-gmap-action]');
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const action = btn.dataset.gmapAction;
      if (action === 'earth') {
        enableEarth3D();
        return;
      }
      if (earthActive) {
        earthActive = false;
        earthHost.hidden = true;
        canvas.hidden = false;
        btnEarth?.classList.remove('is-active');
      }
      if (action === 'tilt') {
        tilt3D = !tilt3D;
        applyMapStyleForMode();
      } else if (action === 'rot-left') {
        heading = (heading - 45 + 360) % 360;
        tilt3D = true;
        applyMapStyleForMode();
      } else if (action === 'rot-right') {
        heading = (heading + 45) % 360;
        tilt3D = true;
        applyMapStyleForMode();
      } else if (action === 'type') {
        mapTypeId = mapTypeId === 'hybrid' ? 'roadmap' : 'hybrid';
        applyMapStyleForMode();
      } else if (action === 'zoom-in') {
        map.setZoom(Math.min(21, (map.getZoom() ?? 17) + 1));
      } else if (action === 'zoom-out') {
        map.setZoom(Math.max(2, (map.getZoom() ?? 17) - 1));
      }
    });

    if (config.photorealistic && !draggablePin) {
      setTimeout(() => enableEarth3D(), 80);
    }

    return {
      map,
      marker,
      setView(lat, lon, zoom) {
        currentCenter = { lat, lng: lon };
        map.setCenter(currentCenter);
        if (Number.isFinite(zoom)) map.setZoom(zoom);
        marker.setPosition(currentCenter);
        if (earthActive && earthEl) {
          earthEl.center = { lat, lng: lon, altitude: 60 };
        }
      },
      setPin(lat, lon) {
        currentCenter = { lat, lng: lon };
        marker.setPosition(currentCenter);
      },
      getPin() {
        const pos = marker.getPosition();
        return pos ? { lat: pos.lat(), lon: pos.lng() } : { lat: currentCenter.lat, lon: currentCenter.lng };
      },
      setAccuracyCircle(lat, lon, radius) {
        if (!accuracyCircle) {
          accuracyCircle = new window.google.maps.Circle({
            map,
            center: { lat, lng: lon },
            radius,
            strokeColor: '#aef653',
            strokeOpacity: 0.9,
            strokeWeight: 1.5,
            fillColor: '#aef653',
            fillOpacity: 0.16,
            clickable: false
          });
        } else {
          accuracyCircle.setCenter({ lat, lng: lon });
          accuracyCircle.setRadius(radius);
          if (!accuracyCircle.getMap()) accuracyCircle.setMap(map);
        }
      },
      clearAccuracyCircle() {
        if (accuracyCircle) {
          accuracyCircle.setMap(null);
          accuracyCircle = null;
        }
      },
      getZoom: () => map.getZoom() ?? 17,
      setZoom: z => map.setZoom(z),
      onZoomChanged: cb => map.addListener('zoom_changed', cb),
      invalidateSize() {
        window.google?.maps?.event?.trigger(map, 'resize');
      },
      destroy() {
        accuracyCircle?.setMap(null);
        marker?.setMap(null);
        earthHost.replaceChildren();
        stage.remove();
      }
    };
  }

  async function mountPickerMap(canvasEl, { initialCenter, onPinMove, onReady, onFallback } = {}) {
    const { ready, config } = await ensureSdk();
    if (!ready) {
      onFallback?.();
      return null;
    }

    const host = buildMapHost(canvasEl, 'is-picker');
    canvasEl.replaceChildren(host.stage);
    const controller = create3DController({
      ...host,
      config,
      initialCenter,
      initialZoom: 17,
      showZoomButtons: false,
      draggablePin: true,
      onPinMove
    });

    const unlisten = onAuthFailure(() => {
      controller.destroy();
      canvasEl.replaceChildren();
      onFallback?.();
    });

    controller.dispose = () => {
      unlisten();
      controller.destroy();
    };

    onReady?.(controller);
    return controller;
  }

  async function mountViewerMap(targetEl, { lat, lon, address, zoom = 18, onAuthError = null } = {}) {
    const { ready, config } = await ensureSdk();
    if (!ready) return null;

    let coords = Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
    if (!coords && address) {
      coords = await geocodeAddress(address);
    }
    if (!coords) return null;

    const host = buildMapHost(targetEl, 'is-viewer');
    targetEl.replaceChildren(host.stage);
    const controller = create3DController({
      ...host,
      config,
      initialCenter: coords,
      initialZoom: zoom,
      showZoomButtons: true,
      draggablePin: false
    });

    const unlisten = onAuthFailure(() => {
      controller.destroy();
      onAuthError?.();
    });

    return {
      controller,
      destroy() {
        unlisten();
        controller.destroy();
      }
    };
  }

  window.EbfkGoogleMaps = {
    loadConfig,
    ensureSdk,
    onAuthFailure,
    mountPickerMap,
    mountViewerMap
  };
})();
