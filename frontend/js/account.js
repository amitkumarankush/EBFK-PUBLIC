
document.body.insertAdjacentHTML('beforeend', `
  <dialog class="auth-dialog google-auth-dialog" id="auth-dialog" aria-labelledby="google-auth-title">
    <button class="close" type="button" data-account-close aria-label="Close">×</button>

    <section class="auth-card google-auth-card" id="google-auth-section" tabindex="-1">
      <img class="auth-logo" src="assets/images/logo.webp" alt="EBFK-PUBLIC">
      <h2 id="google-auth-title">Welcome to EBFK-PUBLIC <span aria-hidden="true">🚀</span></h2>
      <p class="auth-subtitle">Sign in or create an account with Google to report civic issues, share opinions, and build a better city together.</p>

      <div class="google-auth-action-box">
        <div class="google-entry" tabindex="-1">
          <div class="google-entry-button"></div>
          <p class="google-entry-status" role="status">Loading Google sign-in…</p>
        </div>
      </div>

      <div class="google-auth-features">
        <div class="feature-item">
          <span class="feature-icon">🔒</span>
          <span class="feature-text">Fast &amp; Secure</span>
        </div>
        <div class="feature-item">
          <span class="feature-icon">⚡</span>
          <span class="feature-text">One-Click Access</span>
        </div>
        <div class="feature-item">
          <span class="feature-icon">🛡️</span>
          <span class="feature-text">No Password Needed</span>
        </div>
      </div>

      <p class="google-auth-disclaimer">
        By continuing, you agree to EBFK-PUBLIC's <span class="auth-link">Terms of Service</span> &amp; <span class="auth-link">Privacy Policy</span>.
      </p>
    </section>
  </dialog>

  <dialog class="auth-dialog" id="profile-dialog" aria-labelledby="profile-title">
    <button class="close" type="button" data-account-close aria-label="Close">×</button>
    <h2 id="profile-title">Your Profile</h2>
    <div class="profile-details">
      <div class="profile-header-row">
        <img id="profile-dialog-img" class="profile-dialog-avatar" alt="" hidden referrerpolicy="no-referrer">
        <p id="profile-name">Citizen User</p>
      </div>
      <p id="profile-email">citizen.patna@gmail.com</p>
    </div>
    <form id="account-profile-location">
      <label>City <input name="city" autocomplete="address-level2" maxlength="100" required></label>
      <label>State <input name="state" autocomplete="address-level1" maxlength="100" required></label>
      <button class="pill outline" type="submit">Save Location</button>
      <p role="status"></p>
    </form>
    <label class="profile-photo-upload">
      <span>Change profile photo</span>
      <input class="visually-hidden" type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp">
    </label>
    <p id="profile-photo-status" class="form-status" role="status"></p>
    <div class="profile-actions" style="display:flex;gap:.5rem;justify-content:space-between;align-items:center;margin-top:.75rem;">
      <a href="profile.html" class="pill bright" style="display:inline-flex;align-items:center;gap:.35rem;text-decoration:none;"><i data-icon="user"></i> Full Profile</a>
      <button class="pill outline" type="button" data-sign-out>Sign Out</button>
    </div>
  </dialog>

  <dialog class="auth-dialog ebfk-confirm-dialog" id="ebfk-confirm-dialog" aria-labelledby="ebfk-confirm-title">
    <button class="close" type="button" data-confirm-cancel aria-label="Close">×</button>
    <div class="ebfk-confirm-header">
      <div class="ebfk-confirm-icon" id="ebfk-confirm-icon"><i data-icon="trash"></i></div>
      <h2 id="ebfk-confirm-title">Confirm Action</h2>
    </div>
    <p class="ebfk-confirm-message" id="ebfk-confirm-message"></p>
    <div class="ebfk-confirm-actions">
      <button type="button" class="pill outline" id="ebfk-confirm-cancel" data-confirm-cancel>Cancel</button>
      <button type="button" class="pill bright ebfk-confirm-btn" id="ebfk-confirm-ok">Confirm</button>
    </div>
  </dialog>

  <div class="ebfk-global-toast" id="ebfk-global-toast" role="status" aria-live="polite" hidden></div>
`);

const authDialog = document.querySelector('#auth-dialog');
const profileDialog = document.querySelector('#profile-dialog');
const confirmDialog = document.querySelector('#ebfk-confirm-dialog');
const confirmIconEl = document.querySelector('#ebfk-confirm-icon');
const confirmTitleEl = document.querySelector('#ebfk-confirm-title');
const confirmMessageEl = document.querySelector('#ebfk-confirm-message');
const confirmOkBtn = document.querySelector('#ebfk-confirm-ok');
const confirmCancelBtn = document.querySelector('#ebfk-confirm-cancel');
const globalToastEl = document.querySelector('#ebfk-global-toast');
const profileButton = document.querySelector('.profile-button');
const profileImage = document.createElement('img');
profileImage.alt = '';
profileImage.referrerPolicy = 'no-referrer';
profileImage.hidden = true;
profileImage.onerror = () => {
  profileImage.hidden = true;
  if (profileIcon) profileIcon.hidden = false;
};
if (profileButton) {
  profileButton.prepend(profileImage);
}
const profileIcon = profileButton ? profileButton.querySelector('i') : null;
const photoInput = document.querySelector('#profile-photo');
const photoStatus = document.querySelector('#profile-photo-status');
const accountButtons = document.querySelector('.header-account-buttons');
const googleAuthStatus = document.querySelector('.google-entry-status');
const googleButton = document.querySelector('.google-entry-button');
const profileLocation = document.querySelector('#account-profile-location');
const sessionKey = 'ebfk-public:signed-in-email';
const previewKey = 'ebfk-public:preview-profile';
let signedInEmail;
let communityAccount;
let googleSetup;
let googleSetupExpires = 0;
let googleRefreshTimer;

async function requestCommunity(path, body, method = undefined) {
  const options = body === undefined
    ? (method ? { method } : undefined)
    : {
        method: method || 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      };
  const response = await fetch('/api/community/' + path, {...options,credentials:'include'});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Community request failed.');
  return result;
}

function setCommunityAccount(account, { initialSync = false, newSignIn = false } = {}) {
  communityAccount = account;
  if (account) clearTimeout(googleRefreshTimer);
  try {
    sessionStorage.removeItem(previewKey);
    if (account) {
      const saved = JSON.parse(localStorage.getItem(accountKey(account.email)) || '{}');
      if (typeof saved.photo === 'string' && saved.photo.startsWith('data:image/')) {
        account = {...account,photo:saved.photo};
      } else if (!account.photo && saved.photo) {
        account = {...account,photo:saved.photo};
      }
      localStorage.setItem(accountKey(account.email),JSON.stringify(account));
      sessionStorage.setItem(sessionKey,account.email);
    } else {
      sessionStorage.removeItem(sessionKey);
    }
  } catch {}
  profileLocation.elements.city.value = account?.city ?? '';
  profileLocation.elements.state.value = account?.state ?? '';
  updateProfile(account?.email,account, { initialSync, newSignIn });
}

function getSignedInAccountEmail() {
  return signedInEmail;
}

function accountKey(email) {
  return 'ebfk-public:account:' + email;
}

let activeConfirmResolver = null;
let globalToastTimer = null;

function ebfkShowToast(message, variant = 'info', duration = 3800) {
  if (!globalToastEl || !message) return;
  globalToastEl.textContent = message;
  globalToastEl.classList.remove('is-error', 'is-visible');
  if (variant === 'error') globalToastEl.classList.add('is-error');
  globalToastEl.hidden = false;
  requestAnimationFrame(() => globalToastEl.classList.add('is-visible'));
  clearTimeout(globalToastTimer);
  globalToastTimer = setTimeout(() => {
    globalToastEl.classList.remove('is-visible');
    setTimeout(() => {
      if (!globalToastEl.classList.contains('is-visible')) {
        globalToastEl.hidden = true;
      }
    }, 220);
  }, duration);
}
window.ebfkShowToast = ebfkShowToast;

function ebfkConfirm({
  title = 'Confirm Action',
  message = 'Are you sure you want to continue?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  danger = true,
  icon = 'trash'
} = {}) {
  if (!confirmDialog || typeof confirmDialog.showModal !== 'function') {
    return Promise.resolve(window.confirm(message));
  }
  if (activeConfirmResolver) {
    activeConfirmResolver(false);
    activeConfirmResolver = null;
    if (confirmDialog.open) confirmDialog.close();
  }

  confirmDialog.classList.toggle('is-danger', Boolean(danger));
  if (confirmTitleEl) confirmTitleEl.textContent = title;
  if (confirmMessageEl) confirmMessageEl.textContent = message;
  if (confirmOkBtn) {
    confirmOkBtn.textContent = confirmText;
    confirmOkBtn.classList.toggle('is-danger', Boolean(danger));
  }
  if (confirmCancelBtn) confirmCancelBtn.textContent = cancelText;
  if (confirmIconEl) {
    confirmIconEl.innerHTML = `<i data-icon="${danger ? (icon || 'trash') : (icon || 'check-circle')}"></i>`;
    window.renderIcons?.(confirmIconEl);
  }
  window.renderIcons?.(confirmDialog);

  return new Promise(resolve => {
    activeConfirmResolver = resolve;
    confirmDialog.showModal();
    confirmCancelBtn?.focus();
  });
}
window.ebfkConfirm = ebfkConfirm;

confirmOkBtn?.addEventListener('click', () => {
  const resolve = activeConfirmResolver;
  activeConfirmResolver = null;
  if (confirmDialog?.open) confirmDialog.close();
  if (resolve) resolve(true);
});

confirmDialog?.querySelectorAll('[data-confirm-cancel]').forEach(btn => {
  btn.addEventListener('click', () => {
    const resolve = activeConfirmResolver;
    activeConfirmResolver = null;
    if (confirmDialog.open) confirmDialog.close();
    if (resolve) resolve(false);
  });
});

confirmDialog?.addEventListener('close', () => {
  if (activeConfirmResolver) {
    const resolve = activeConfirmResolver;
    activeConfirmResolver = null;
    resolve(false);
  }
});

let locationDetectInFlight = null;
const TRAVEL_SYNC_MIN_MS = 10 * 60 * 1000;

function geoSyncMetaKey(email) {
  return 'ebfk-public:geo-sync-meta:' + String(email || '').toLowerCase();
}

function readGeoSyncMeta(email) {
  try {
    return JSON.parse(localStorage.getItem(geoSyncMetaKey(email)) || 'null');
  } catch {
    return null;
  }
}

function writeGeoSyncMeta(email, meta) {
  try {
    if (email) localStorage.setItem(geoSyncMetaKey(email), JSON.stringify(meta));
  } catch {}
}

function geoDistanceKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return Infinity;
  const rad = d => d * Math.PI / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
}

async function applyDetectedProfileLocation({ lat, lon, city, state, reason = 'login', silent = false }) {
  const current = communityAccount;
  if (!current) return null;
  const normalized = window.EbfkLocations
    ? window.EbfkLocations.normalizeLocation(city, state)
    : { city, state };
  const nextCity = normalized.city || city;
  const nextState = normalized.state || state;
  if (!nextCity || !nextState) return null;

  const prevMeta = readGeoSyncMeta(current.email);
  const sameProfile =
    (current.city || '').trim().toLowerCase() === nextCity.toLowerCase() &&
    (current.state || '').trim().toLowerCase() === nextState.toLowerCase();

  if (reason === 'auto-travel' && prevMeta && current.city?.trim() && current.state?.trim()) {
    const movedKm = geoDistanceKm(prevMeta.lat, prevMeta.lon, lat, lon);
    const gpsCityChanged =
      (prevMeta.city || '').toLowerCase() !== nextCity.toLowerCase() ||
      (prevMeta.state || '').toLowerCase() !== nextState.toLowerCase();
    // Respect manual Edit Profile correction while stationary within 3km of same GPS spot;
    // update automatically once the user physically travels (>= 3km) or enters a new GPS city.
    if (!gpsCityChanged && movedKm < 3) {
      writeGeoSyncMeta(current.email, { city: nextCity, state: nextState, lat, lon, ts: Date.now() });
      return current;
    }
  }

  writeGeoSyncMeta(current.email, { city: nextCity, state: nextState, lat, lon, ts: Date.now() });
  if (sameProfile) return current;

  const { account } = await requestCommunity('account/profile', {
    name: current.name || 'Citizen User',
    city: nextCity,
    state: nextState
  });
  setCommunityAccount(account);
  ebfkShowToast(`📍 Location updated: ${account.city}, ${account.state}`, 'info', 4200);
  return account;
}

async function detectAndSaveLocation({ reason = 'login', silent = false } = {}) {
  if (locationDetectInFlight) return locationDetectInFlight;
  if (!window.EbfkLocations?.detectCurrentLocation || !isSignedIn()) return null;

  const targetEmail = communityAccount?.email || signedInEmail;
  locationDetectInFlight = (async () => {
    if (!silent) {
      ebfkShowToast('📍 Requesting location permission to set your city & state…', 'info', 4500);
    }
    try {
      const detected = await window.EbfkLocations.detectCurrentLocation();
      const current = communityAccount;
      if (!current || (targetEmail && current.email !== targetEmail)) return null;

      const updated = await applyDetectedProfileLocation({
        lat: detected.lat,
        lon: detected.lon,
        city: detected.city,
        state: detected.state,
        reason,
        silent
      });
      if (!updated) throw new Error('Could not detect city and state from your location.');
      return updated;
    } catch (err) {
      if (silent) return null;
      const current = communityAccount;
      const hasSaved = Boolean(current?.city?.trim() && current?.state?.trim());
      if (err && err.code === 1) {
        let permanentlyBlocked = false;
        try {
          const perm = await navigator.permissions?.query({ name: 'geolocation' });
          permanentlyBlocked = perm?.state === 'denied';
        } catch {}
        if (hasSaved) {
          ebfkShowToast(`Location permission denied — keeping saved location (${current.city}, ${current.state}).`, 'info', 4500);
        } else {
          ebfkShowToast(
            permanentlyBlocked
              ? 'Location access is blocked in browser settings. Choose your State & City in Profile.'
              : 'Location permission denied. Choose your State & City in Edit Profile.',
            'error',
            5500
          );
        }
      } else if (!hasSaved) {
        ebfkShowToast('Could not auto-detect city & state. Please select them in Edit Profile.', 'error', 5000);
      } else if (reason === 'manual') {
        ebfkShowToast(err?.message || 'Could not refresh your location.', 'error', 4200);
      }
      return null;
    } finally {
      locationDetectInFlight = null;
    }
  })();

  return locationDetectInFlight;
}
window.detectAndSaveLocation = detectAndSaveLocation;

async function maybeSyncProfileFromCoords(lat, lon) {
  if (!isSignedIn() || !communityAccount || !window.EbfkLocations?.reverseGeocode) return null;
  const meta = readGeoSyncMeta(communityAccount.email);
  if (meta && geoDistanceKm(meta.lat, meta.lon, lat, lon) < 2 && Date.now() - (meta.ts || 0) < TRAVEL_SYNC_MIN_MS) {
    return null;
  }
  try {
    const geo = await window.EbfkLocations.reverseGeocode(lat, lon);
    if (geo?.city && geo?.state) {
      return await applyDetectedProfileLocation({
        lat, lon, city: geo.city, state: geo.state, reason: 'auto-travel', silent: true
      });
    }
  } catch {}
  return null;
}
window.maybeSyncProfileFromCoords = maybeSyncProfileFromCoords;

async function maybeAutoRefreshTravelLocation(force = false) {
  if (!isSignedIn() || !communityAccount || !window.EbfkLocations?.detectCurrentLocation) return;
  const meta = readGeoSyncMeta(communityAccount.email);
  if (!force && meta && Date.now() - (meta.ts || 0) < TRAVEL_SYNC_MIN_MS) return;
  try {
    const perm = await navigator.permissions?.query({ name: 'geolocation' });
    if (perm?.state !== 'granted') return;
    await detectAndSaveLocation({ reason: 'auto-travel', silent: true });
  } catch {}
}

async function finishGoogleSignIn({credential}) {
  googleAuthStatus.textContent = 'Verifying your Google account…';
  let googlePhoto = '';
  try {
    const payload = JSON.parse(atob(credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof payload.picture === 'string') googlePhoto = payload.picture;
  } catch {}
  try {
    const {account} = await requestCommunity('account/google',{credential});
    if (googlePhoto && !account.photo) account.photo = googlePhoto;
    setCommunityAccount(account, { newSignIn: true });
    googleSetup = undefined;
    if (authDialog?.open) authDialog.close();
    profileButton?.focus();
    try { sessionStorage.setItem('ebfk-public:auto-loc-tried', '1'); } catch {}
    detectAndSaveLocation({ reason: 'login' });
  } catch (error) {
    googleAuthStatus.textContent = error.message;
  }
}

let googleClientLoading;

function loadGoogleClient() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (googleClientLoading) return googleClientLoading;
  googleClientLoading = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {script.remove(); reject(new Error('Google sign-in could not load.'));};
    document.head.append(script);
  }).catch(error => {
    googleClientLoading = undefined;
    throw error;
  });
  return googleClientLoading;
}

function renderGoogleEntry() {
  if (!googleButton || !authDialog?.open || communityAccount) return;
  if (googleSetup && Date.now() < googleSetupExpires) return;
  googleSetupExpires = Date.now() + 240000;
  googleButton.replaceChildren();
  googleAuthStatus.textContent = 'Loading Google sign-in…';
  googleSetup = Promise.all([
    requestCommunity('account/google-config'),
    loadGoogleClient()
  ]).then(([{clientId,nonce}]) => {
    if (communityAccount) return;
    window.google.accounts.id.initialize({
      client_id:clientId, nonce, callback:finishGoogleSignIn, ux_mode:'popup'
    });
    window.google.accounts.id.renderButton(googleButton,{type:'standard',theme:'outline',size:'large',text:'continue_with',shape:'pill'});
    googleAuthStatus.textContent = '';
    clearTimeout(googleRefreshTimer);
    googleRefreshTimer = setTimeout(renderGoogleEntry,240500);
  }).catch(error => {
    googleSetup = undefined;
    googleAuthStatus.textContent = error instanceof SyntaxError ? 'Open the site through the EBFK-PUBLIC server to sign in.' : error.message;
  });
}

function showAccountPanel() {
  if (communityAccount || isSignedIn()) {
    location.href = 'profile.html';
    return;
  }
  authDialog?.showModal();
  renderGoogleEntry();
}

function isProfileComplete() {
  const account = communityAccount || (signedInEmail ? JSON.parse(localStorage.getItem(accountKey(signedInEmail)) || 'null') : null);
  return Boolean(
    account &&
    typeof account.city === 'string' &&
    account.city.trim().length > 0 &&
    typeof account.state === 'string' &&
    account.state.trim().length > 0
  );
}

function isSignedIn() {
  return Boolean(communityAccount || signedInEmail || sessionStorage.getItem(sessionKey));
}

function ensureReadyToPost(action = 'continue') {
  if (!isSignedIn()) {
    showAccountPanel();
    if (googleAuthStatus) {
      googleAuthStatus.textContent = `Sign in with Google to ${action}.`;
    }
    return false;
  }
  if (!isProfileComplete()) {
    location.href = 'profile.html';
    return false;
  }
  return true;
}

window.ensureReadyToPost = ensureReadyToPost;
window.isProfileComplete = isProfileComplete;
window.isSignedIn = isSignedIn;
window.getCommunityAccount = () => communityAccount;
window.syncCommunityAccountCache = acc => {
  if (acc && typeof acc === 'object') setCommunityAccount(acc);
};
window.showAccountPanel = showAccountPanel;

profileLocation.addEventListener('submit', async event => {
  event.preventDefault();
  const button = profileLocation.querySelector('button');
  const status = profileLocation.querySelector('[role="status"]');
  button.disabled = true;
  try {
    const body = Object.fromEntries(new FormData(profileLocation));
    const {account} = await requestCommunity('account/profile',body);
    setCommunityAccount(account);
    status.style.color = '#72ff72';
    status.textContent = 'Location saved! You can now proceed.';
    setTimeout(() => {
      if (profileDialog?.open) profileDialog.close();
    }, 1200);
  } catch (error) {
    status.style.color = '#ff6b6b';
    status.textContent = error.message;
  }
  finally { button.disabled = false; }
});

// Restore saved session immediately on page load so profile is shown automatically
try {
  const sessionEmail = sessionStorage.getItem(sessionKey);
  if (sessionEmail) {
    const saved = JSON.parse(localStorage.getItem(accountKey(sessionEmail)) || 'null');
    if (saved) {
      communityAccount = saved;
      if (profileLocation) {
        profileLocation.elements.city.value = saved.city ?? '';
        profileLocation.elements.state.value = saved.state ?? '';
      }
      updateProfile(sessionEmail, saved, { initialSync: true });
    }
  }
} catch {}

if (/^https?:$/.test(location.protocol)) {
  const initialAccount = communityAccount;
  requestCommunity('account').then(({account}) => {
    if (communityAccount !== initialAccount) return;
    setCommunityAccount(account ?? null, { initialSync: true });
    if (account && (!account.city?.trim() || !account.state?.trim())) {
      try {
        if (!sessionStorage.getItem('ebfk-public:auto-loc-tried')) {
          sessionStorage.setItem('ebfk-public:auto-loc-tried', '1');
          detectAndSaveLocation({ reason: 'incomplete' });
        }
      } catch {
        detectAndSaveLocation({ reason: 'incomplete' });
      }
    } else if (account) {
      maybeAutoRefreshTravelLocation();
    }
  }).catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !communityAccount) renderGoogleEntry();
    else if (!document.hidden && communityAccount) maybeAutoRefreshTravelLocation();
  });
} else if (googleAuthStatus) {
  googleAuthStatus.textContent = 'Open the site through the project server to sign in.';
}

// Global click event listeners
document.addEventListener('click', event => {
  const view = event.target.closest('[data-account-view]');
  if (view) {
    showAccountPanel();
  }
  const close = event.target.closest('[data-account-close]');
  if (close) {
    close.closest('dialog').close();
  }
});

const CHIME_STORAGE_KEY = 'ebfk-public:chimed-notifs';
let notifAudioCtx = null;
let cachedNotifications = [];
let notifDrawerFilter = 'all';
let notifStream = null;
let notifDebounceTimer = null;
let notifPollTimer = null;

function unlockNotifAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!notifAudioCtx) notifAudioCtx = new Ctx();
    if (notifAudioCtx.state === 'suspended') notifAudioCtx.resume().catch(() => {});
  } catch {}
}
window.addEventListener('pointerdown', unlockNotifAudio, { once: true, passive: true });
window.addEventListener('keydown', unlockNotifAudio, { once: true, passive: true });

function playNotificationTone() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!notifAudioCtx) notifAudioCtx = new Ctx();
    if (notifAudioCtx.state === 'suspended') notifAudioCtx.resume().catch(() => {});
    const now = notifAudioCtx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.14 },
      { freq: 1174.66, start: 0.1, dur: 0.24 }
    ];
    for (const { freq, start, dur } of notes) {
      const osc = notifAudioCtx.createOscillator();
      const gain = notifAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.11, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(notifAudioCtx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    }
  } catch {}
}
window.playNotificationTone = playNotificationTone;

function escapeNotifHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNotifTime(ts) {
  if (!ts) return 'Just now';
  const diff = Math.floor((Date.now() - Number(ts)) / 1000);
  if (diff < 60) return 'Just now';
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(Number(ts)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function getChimedIds() {
  try {
    const raw = sessionStorage.getItem(CHIME_STORAGE_KEY);
    return raw ? new Set(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function saveChimedIds(set) {
  try {
    sessionStorage.setItem(CHIME_STORAGE_KEY, JSON.stringify([...set].slice(-100)));
  } catch {}
}

async function updateNotificationBadge({ playToneOnNew = false } = {}) {
  try {
    const badge = document.querySelector('#header-notification-badge');
    if (!badge || !isSignedIn()) return;
    const res = await requestCommunity('notifications');
    if (res && Array.isArray(res.items)) {
      cachedNotifications = res.items;
      const unreadItems = res.items.filter(n => n.read === false);
      const unreadCount = typeof res.unreadCount === 'number' ? res.unreadCount : unreadItems.length;
      const drawer = document.querySelector('#notif-drawer');
      const isDrawerOpen = Boolean(drawer && !drawer.hidden && drawer.classList.contains('is-open'));

      badge.hidden = isDrawerOpen || unreadCount <= 0;

      // Track newly arrived unread notifications to play chime once
      let chimedSet = getChimedIds();
      const firstSeed = !chimedSet;
      if (!chimedSet) chimedSet = new Set();

      let hasBrandNew = false;
      for (const item of unreadItems) {
        const sid = String(item._id || '');
        if (sid && !chimedSet.has(sid)) {
          chimedSet.add(sid);
          if (!firstSeed) hasBrandNew = true;
        }
      }
      saveChimedIds(chimedSet);

      if (hasBrandNew && playToneOnNew) {
        playNotificationTone();
      }

      if (isDrawerOpen) {
        renderNotificationDrawer();
      } else {
        updateDrawerPendingCount();
      }
    }
  } catch {}
}
window.updateNotificationBadge = updateNotificationBadge;

function stopNotificationStream() {
  if (notifStream) {
    try { notifStream.close(); } catch {}
    notifStream = null;
  }
  if (notifPollTimer) {
    clearInterval(notifPollTimer);
    notifPollTimer = null;
  }
}

function startNotificationStream() {
  if (!/^https?:$/.test(location.protocol) || !isSignedIn()) return;
  if (!notifStream && 'EventSource' in window) {
    try {
      notifStream = new EventSource('/api/events');
      notifStream.addEventListener('reports', () => {
        window.dispatchEvent(new CustomEvent('ebfk-reports-stream-update'));
        clearTimeout(notifDebounceTimer);
        notifDebounceTimer = setTimeout(() => {
          updateNotificationBadge({ playToneOnNew: true });
        }, 250);
      });
    } catch {}
  }
  if (!notifPollTimer) {
    notifPollTimer = setInterval(() => {
      if (!document.hidden && isSignedIn()) {
        updateNotificationBadge({ playToneOnNew: true });
      }
    }, 25000);
  }
}

// Update Profile in Header and Dialog
function updateProfile(email, account, { initialSync = false, newSignIn = false } = {}) {
  const signedIn = Boolean(account);
  signedInEmail = signedIn ? email : undefined;

  if (accountButtons) accountButtons.hidden = signedIn;
  if (profileButton) profileButton.hidden = !signedIn;
  const notifBtn = document.querySelector('.notification-button');
  if (notifBtn) notifBtn.hidden = !signedIn;
  if (signedIn) {
    updateNotificationBadge({ playToneOnNew: false });
    startNotificationStream();
  } else {
    stopNotificationStream();
    cachedNotifications = [];
    const badge = document.querySelector('#header-notification-badge');
    if (badge) badge.hidden = true;
  }

  const photo = account?.photo || account?.picture;
  if (photo) {
    profileImage.src = photo;
    profileImage.hidden = false;
    if (profileIcon) profileIcon.hidden = true;
  } else {
    profileImage.removeAttribute('src');
    profileImage.hidden = true;
    if (profileIcon) profileIcon.hidden = false;
  }

  const nameEl = profileDialog.querySelector('#profile-name');
  const emailEl = profileDialog.querySelector('#profile-email');
  const dialogImg = profileDialog.querySelector('#profile-dialog-img');
  if (nameEl) nameEl.textContent = account?.name ?? 'Citizen User';
  if (emailEl) emailEl.textContent = email ?? '';
  if (dialogImg) {
    if (photo) {
      dialogImg.src = photo;
      dialogImg.hidden = false;
    } else {
      dialogImg.removeAttribute('src');
      dialogImg.hidden = true;
    }
  }

  window.dispatchEvent(new CustomEvent('ebfk-account-change', { detail: { initialSync, newSignIn } }));
}

// Profile dialog button click
if (profileButton) {
  profileButton.addEventListener('click', () => {
    location.href = 'profile.html';
  });
}

// Profile photo upload simulation
if (photoInput) {
  photoInput.addEventListener('change', async () => {
    const file = photoInput.files[0];
    const email = signedInEmail;
    photoInput.value = '';
    if (!file || !email) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      if (photoStatus) photoStatus.textContent = 'Choose a JPG, PNG, or WebP image under 5 MB.';
      return;
    }
    photoInput.disabled = true;
    if (photoStatus) photoStatus.textContent = 'Saving photo…';
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 192;
      try {
        const size = Math.min(image.width, image.height);
        canvas.getContext('2d').drawImage(
          image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 192, 192
        );
      } finally {
        image.close();
      }
      if (signedInEmail !== email) return;
      const photo = canvas.toDataURL('image/webp', .82);
      const key = accountKey(email);
      const account = JSON.parse(localStorage.getItem(key)) || { name: 'Citizen User', email };
      account.photo = photo;
      localStorage.setItem(key, JSON.stringify(account));
      updateProfile(email, account);
      if (photoStatus) photoStatus.textContent = 'Profile photo updated. ✓';
    } catch {
      if (photoStatus) photoStatus.textContent = 'The photo could not be saved. Try another image.';
    } finally {
      photoInput.disabled = false;
    }
  });
}

// Sign Out Handler
const btnSignOut = profileDialog.querySelector('[data-sign-out]');
if (btnSignOut) {
  btnSignOut.addEventListener('click', async () => {
    if (communityAccount) {
      try { await requestCommunity('account/logout', {}); }
      catch (error) { photoStatus.textContent = error.message; return; }
      communityAccount = undefined;
      window.google?.accounts?.id?.disableAutoSelect();
    }
    try {
      sessionStorage.removeItem(sessionKey);
      sessionStorage.removeItem(previewKey);
      sessionStorage.removeItem('ebfk-public:auto-loc-tried');
    } catch {
      // Storage unavailable
    }
    signedInEmail = undefined;
    profileDialog.close();
    updateProfile();
    const firstHeaderBtn = accountButtons?.querySelector('button');
    if (firstHeaderBtn) firstHeaderBtn.focus();
  });
}

// =========================================================================
// Global Right-Side Slide-Over Notification Drawer & Dispute Verification UI
// =========================================================================
document.body.insertAdjacentHTML('beforeend', `
  <div class="notif-drawer-backdrop" id="notif-drawer-backdrop" hidden></div>
  <aside class="notif-drawer" id="notif-drawer" role="dialog" aria-modal="true" aria-labelledby="notif-drawer-title" hidden>
    <div class="notif-drawer-header">
      <div class="notif-drawer-title-wrap">
        <i data-icon="bell"></i>
        <h2 id="notif-drawer-title">Notifications</h2>
      </div>
      <button type="button" class="close notif-drawer-close" id="notif-drawer-close" aria-label="Close notifications">×</button>
    </div>
    <div class="notif-drawer-tabs" role="tablist" aria-label="Filter notifications">
      <button type="button" class="notif-drawer-tab is-active" data-notif-filter="all" role="tab" aria-selected="true">All</button>
      <button type="button" class="notif-drawer-tab" data-notif-filter="pending" role="tab" aria-selected="false">
        Verifications <span class="notif-tab-count" id="drawer-pending-count" hidden>0</span>
      </button>
    </div>
    <div class="notif-drawer-body" id="notif-drawer-list">
      <p class="notif-drawer-empty">No notifications yet.</p>
    </div>
  </aside>

  <dialog class="auth-dialog global-dispute-dialog" id="global-dispute-dialog" aria-labelledby="global-dispute-title">
    <div class="global-dispute-box">
      <div class="global-dispute-header">
        <h2 id="global-dispute-title">Dispute Resolution</h2>
        <button class="close" type="button" data-close-global-dispute aria-label="Close">×</button>
      </div>
      <form id="global-dispute-form">
        <p class="global-dispute-sub">Upload proof showing this issue is still unresolved and explain what remains unfixed. The issue will reopen in City Problems and the reporter's profile.</p>
        <label class="global-dispute-label" for="global-dispute-photo">Proof Photo *</label>
        <div class="global-dispute-upload" id="global-dispute-upload-box">
          <input type="file" id="global-dispute-photo" accept="image/png,image/jpeg,image/webp" class="visually-hidden" required>
          <div id="global-dispute-prompt">
            <i data-icon="camera" style="width:22px;height:22px;margin-bottom:.25rem;"></i>
            <div style="font-size:.86rem;font-weight:700;">Click to upload proof photo</div>
            <div style="font-size:.75rem;color:#fca5a5;">PNG, JPG, or WebP</div>
          </div>
          <div class="global-dispute-preview" id="global-dispute-preview-wrap" hidden>
            <img id="global-dispute-preview-img" alt="Dispute proof preview">
          </div>
        </div>
        <label class="global-dispute-label" for="global-dispute-remarks">Reason / Remarks *</label>
        <textarea id="global-dispute-remarks" name="remarks" class="global-dispute-textarea" rows="3" placeholder="Explain why the issue is not resolved..." required maxlength="500"></textarea>
        <p id="global-dispute-status" class="form-status" role="status"></p>
        <div class="global-dispute-actions">
          <button type="submit" class="pill bright" id="global-dispute-submit" style="background:#ef4444;border-color:#f87171;color:#fff;">Submit Refusal Proof</button>
          <button type="button" class="pill outline" data-close-global-dispute>Cancel</button>
        </div>
      </form>
    </div>
  </dialog>
`);

const notifDrawerBackdrop = document.querySelector('#notif-drawer-backdrop');
const notifDrawer = document.querySelector('#notif-drawer');
const notifDrawerList = document.querySelector('#notif-drawer-list');
const notifDrawerClose = document.querySelector('#notif-drawer-close');
const drawerPendingCount = document.querySelector('#drawer-pending-count');
const notifFilterTabs = document.querySelectorAll('.notif-drawer-tab');

const globalDisputeDialog = document.querySelector('#global-dispute-dialog');
const globalDisputeForm = document.querySelector('#global-dispute-form');
const globalDisputeUploadBox = document.querySelector('#global-dispute-upload-box');
const globalDisputePhotoInput = document.querySelector('#global-dispute-photo');
const globalDisputePrompt = document.querySelector('#global-dispute-prompt');
const globalDisputePreviewWrap = document.querySelector('#global-dispute-preview-wrap');
const globalDisputePreviewImg = document.querySelector('#global-dispute-preview-img');
const globalDisputeRemarks = document.querySelector('#global-dispute-remarks');
const globalDisputeStatus = document.querySelector('#global-dispute-status');
const globalDisputeSubmit = document.querySelector('#global-dispute-submit');

let activeGlobalDisputeNotifId = null;
let activeGlobalDisputePhoto = null;

function updateDrawerPendingCount() {
  const count = cachedNotifications.filter(n => n.type === 'issue-resolved-verify' && n.resolutionStatus === 'pending').length;
  if (drawerPendingCount) {
    drawerPendingCount.textContent = count;
    drawerPendingCount.hidden = count <= 0;
  }
}

function getNotifIconMeta(type) {
  switch (type) {
    case 'report-like':
    case 'opinion-support':
      return { icon: 'heart', cls: 'is-heart' };
    case 'report-confirm':
    case 'resolution-verified':
      return { icon: 'check-circle', cls: '' };
    case 'opinion-comment':
    case 'comment-reply':
    case 'report-comment':
      return { icon: 'comment', cls: 'is-comment' };
    case 'issue-resolved-verify':
      return { icon: 'shield-check', cls: '' };
    case 'resolution-disputed':
      return { icon: 'flag', cls: 'is-dispute' };
    default:
      return { icon: 'bell', cls: '' };
  }
}

function buildNotifText(n) {
  if (n.message) return n.message;
  if (n.type === 'issue-resolved-verify') {
    return `"${n.reportTitle || n.title || 'Civic Issue'}" was marked resolved by ${n.solvedBy || 'Authority'}.`;
  }
  if (n.type === 'report-merged') {
    return 'Your report was merged into an existing verified community issue.';
  }
  return n.title || 'New community notification.';
}

function renderNotificationDrawer() {
  if (!notifDrawerList) return;
  updateDrawerPendingCount();

  let list = cachedNotifications;
  if (notifDrawerFilter === 'pending') {
    list = cachedNotifications.filter(n => n.type === 'issue-resolved-verify' && n.resolutionStatus === 'pending');
  }

  if (!list.length) {
    notifDrawerList.innerHTML = `<p class="notif-drawer-empty">${
      notifDrawerFilter === 'pending' ? 'No pending resolution verifications.' : 'You have no notifications yet.'
    }</p>`;
    return;
  }

  notifDrawerList.innerHTML = '';
  for (const n of list) {
    const item = document.createElement('div');
    const isVerify = n.type === 'issue-resolved-verify';
    const isPending = isVerify && n.resolutionStatus === 'pending';
    const isUnread = n.read === false;
    const { icon, cls } = getNotifIconMeta(n.type);
    const navUrl = n.opinionId
      ? `opinion.html#${encodeURIComponent(n.opinionId)}`
      : n.reportId
        ? `explore.html#report-${encodeURIComponent(n.reportId)}`
        : '';

    item.className = 'notif-item'
      + (isUnread ? ' is-unread' : '')
      + (isPending ? ' is-pending-verify' : '')
      + (navUrl && !isPending ? ' is-clickable' : '');

    let extraHtml = '';
    if (isVerify) {
      const beforeImg = n.beforeImage || '';
      const afterImg = n.afterImage || '';
      const thumbsHtml = (beforeImg || afterImg) ? `
        <div class="notif-item-thumbs">
          ${beforeImg ? `<div class="notif-item-thumb"><img src="${escapeNotifHtml(beforeImg)}" alt="Before" loading="lazy"><span class="tag-before">Before</span></div>` : ''}
          ${afterImg ? `<div class="notif-item-thumb"><img src="${escapeNotifHtml(afterImg)}" alt="After" loading="lazy"><span class="tag-after">After</span></div>` : ''}
        </div>
      ` : '';

      let statusOrActions = '';
      if (n.resolutionStatus === 'verified') {
        statusOrActions = `<div class="notif-inline-status is-verified"><i data-icon="check"></i> Confirmed Resolved</div>`;
      } else if (n.resolutionStatus === 'disputed') {
        statusOrActions = `<div class="notif-inline-status is-disputed"><i data-icon="close"></i> Refused &amp; Proof Submitted</div>`;
      } else if (n.resolutionStatus === 'reopened') {
        statusOrActions = `<div class="notif-inline-status is-disputed"><i data-icon="refresh"></i> Reopened by Community Dispute</div>`;
      } else {
        statusOrActions = `
          <p class="notif-item-sub" style="color:#c6ff71;font-weight:700;margin-top:.2rem;">Has this issue actually been resolved?</p>
          <div class="notif-item-actions">
            <button type="button" class="notif-mini-btn confirm" data-drawer-verify="${escapeNotifHtml(n._id)}">
              <i data-icon="check"></i> Yes, Resolved
            </button>
            <button type="button" class="notif-mini-btn dispute" data-drawer-dispute="${escapeNotifHtml(n._id)}">
              <i data-icon="close"></i> Refuse (Proof)
            </button>
          </div>
        `;
      }

      extraHtml = `
        ${n.remarks ? `<p class="notif-item-sub">Notes: ${escapeNotifHtml(n.remarks)}</p>` : ''}
        ${thumbsHtml}
        ${statusOrActions}
      `;
    } else if (n.type === 'resolution-disputed') {
      extraHtml = `
        ${n.disputeRemarks ? `<p class="notif-item-sub">Reason: "${escapeNotifHtml(n.disputeRemarks)}"</p>` : ''}
        ${n.disputePhoto ? `<div class="notif-dispute-thumb"><img src="${escapeNotifHtml(n.disputePhoto)}" alt="Dispute proof" loading="lazy"></div>` : ''}
      `;
    }

    item.innerHTML = `
      <div class="notif-item-icon ${cls}"><i data-icon="${icon}"></i></div>
      <div class="notif-item-main">
        <p class="notif-item-text">${escapeNotifHtml(buildNotifText(n))}</p>
        ${extraHtml}
        <span class="notif-item-time">${formatNotifTime(n.createdAt)}</span>
      </div>
    `;

    if (navUrl && !isPending) {
      item.addEventListener('click', ev => {
        if (ev.target.closest('button, a, img')) return;
        closeNotificationDrawer();
        location.href = navUrl;
      });
    }

    notifDrawerList.appendChild(item);
  }

  window.renderIcons?.(notifDrawerList);

  notifDrawerList.querySelectorAll('[data-drawer-verify]').forEach(btn => {
    btn.addEventListener('click', async ev => {
      ev.stopPropagation();
      const id = btn.dataset.drawerVerify;
      btn.disabled = true;
      try {
        await requestCommunity(`notifications/${encodeURIComponent(id)}/response`, { decision: 'verified' });
        const target = cachedNotifications.find(x => String(x._id) === String(id));
        if (target) { target.resolutionStatus = 'verified'; target.read = true; }
        renderNotificationDrawer();
      } catch (err) {
        ebfkShowToast(err.message || 'Could not submit verification.', 'error');
        btn.disabled = false;
      }
    });
  });

  notifDrawerList.querySelectorAll('[data-drawer-dispute]').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      openGlobalDisputeModal(btn.dataset.drawerDispute);
    });
  });
}

async function openNotificationDrawer() {
  if (!notifDrawer || !notifDrawerBackdrop) return;
  if (!isSignedIn()) {
    showAccountPanel();
    return;
  }
  notifDrawerBackdrop.hidden = false;
  notifDrawer.hidden = false;
  requestAnimationFrame(() => notifDrawer.classList.add('is-open'));
  document.querySelectorAll('.notification-button').forEach(b => b.setAttribute('aria-expanded', 'true'));
  window.renderIcons?.(notifDrawer);

  // Immediately clear red dot & mark notifications read on server
  const badge = document.querySelector('#header-notification-badge');
  if (badge) badge.hidden = true;

  if (notifDrawerList && !cachedNotifications.length) {
    notifDrawerList.innerHTML = '<p class="notif-drawer-empty">Loading notifications…</p>';
  } else {
    renderNotificationDrawer();
  }

  try {
    await requestCommunity('notifications/read', {});
  } catch {}
  try {
    const res = await requestCommunity('notifications');
    if (res && Array.isArray(res.items)) {
      cachedNotifications = res.items.map(n => ({ ...n, read: true }));
      renderNotificationDrawer();
    }
  } catch {}
}

function closeNotificationDrawer() {
  if (!notifDrawer || !notifDrawerBackdrop) return;
  notifDrawer.classList.remove('is-open');
  document.querySelectorAll('.notification-button').forEach(b => b.setAttribute('aria-expanded', 'false'));
  setTimeout(() => {
    if (!notifDrawer.classList.contains('is-open')) {
      notifDrawer.hidden = true;
      notifDrawerBackdrop.hidden = true;
    }
  }, 240);
}

document.addEventListener('click', ev => {
  const notifBtn = ev.target.closest('.notification-button');
  if (notifBtn) {
    ev.preventDefault();
    if (notifDrawer?.classList.contains('is-open')) closeNotificationDrawer();
    else openNotificationDrawer();
  }
});

notifDrawerClose?.addEventListener('click', closeNotificationDrawer);
notifDrawerBackdrop?.addEventListener('click', closeNotificationDrawer);
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && notifDrawer?.classList.contains('is-open')) {
    closeNotificationDrawer();
  }
});

notifFilterTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    notifFilterTabs.forEach(t => {
      const active = t === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    notifDrawerFilter = tab.dataset.notifFilter || 'all';
    renderNotificationDrawer();
  });
});

function openGlobalDisputeModal(notifId) {
  if (!globalDisputeDialog) return;
  activeGlobalDisputeNotifId = notifId;
  activeGlobalDisputePhoto = null;
  globalDisputeForm?.reset();
  if (globalDisputePrompt) globalDisputePrompt.hidden = false;
  if (globalDisputePreviewWrap) globalDisputePreviewWrap.hidden = true;
  if (globalDisputePreviewImg) globalDisputePreviewImg.removeAttribute('src');
  if (globalDisputeStatus) globalDisputeStatus.textContent = '';
  if (globalDisputeSubmit) globalDisputeSubmit.disabled = false;
  window.renderIcons?.(globalDisputeDialog);
  globalDisputeDialog.showModal();
}

globalDisputeDialog?.querySelectorAll('[data-close-global-dispute]').forEach(btn => {
  btn.addEventListener('click', () => globalDisputeDialog.close());
});

if (globalDisputeUploadBox && globalDisputePhotoInput) {
  globalDisputeUploadBox.addEventListener('click', () => globalDisputePhotoInput.click());
  globalDisputePhotoInput.addEventListener('change', () => {
    const file = globalDisputePhotoInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        activeGlobalDisputePhoto = dataUrl;
        if (globalDisputePreviewImg) globalDisputePreviewImg.src = dataUrl;
        if (globalDisputePrompt) globalDisputePrompt.hidden = true;
        if (globalDisputePreviewWrap) globalDisputePreviewWrap.hidden = false;
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

if (globalDisputeForm) {
  globalDisputeForm.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!activeGlobalDisputeNotifId) return;
    if (!activeGlobalDisputePhoto) {
      if (globalDisputeStatus) {
        globalDisputeStatus.textContent = 'Please upload a proof photo showing the issue still exists.';
        globalDisputeStatus.style.color = '#ff6b6b';
      }
      return;
    }
    const remarks = globalDisputeRemarks?.value.trim() || '';
    if (!remarks) {
      if (globalDisputeStatus) {
        globalDisputeStatus.textContent = 'Please provide remarks explaining why the issue is not resolved.';
        globalDisputeStatus.style.color = '#ff6b6b';
      }
      return;
    }
    if (globalDisputeSubmit) globalDisputeSubmit.disabled = true;
    if (globalDisputeStatus) {
      globalDisputeStatus.textContent = 'Submitting refusal proof…';
      globalDisputeStatus.style.color = '#86efac';
    }
    try {
      await requestCommunity(`notifications/${encodeURIComponent(activeGlobalDisputeNotifId)}/response`, {
        decision: 'disputed',
        remarks,
        proofPhoto: activeGlobalDisputePhoto
      });
      const target = cachedNotifications.find(x => String(x._id) === String(activeGlobalDisputeNotifId));
      if (target) {
        target.resolutionStatus = 'disputed';
        target.disputeRemarks = remarks;
        target.read = true;
      }
      if (globalDisputeStatus) globalDisputeStatus.textContent = 'Dispute submitted. Issue reopened! ✓';
      window.dispatchEvent(new CustomEvent('ebfk-report-reopened', { detail: { reportId: target?.reportId } }));
      setTimeout(() => {
        globalDisputeDialog.close();
        renderNotificationDrawer();
      }, 500);
    } catch (err) {
      if (globalDisputeStatus) {
        globalDisputeStatus.textContent = err.message || 'Could not submit dispute proof.';
        globalDisputeStatus.style.color = '#ff6b6b';
      }
      if (globalDisputeSubmit) globalDisputeSubmit.disabled = false;
    }
  });
}

