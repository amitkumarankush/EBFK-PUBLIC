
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
`);

const authDialog = document.querySelector('#auth-dialog');
const profileDialog = document.querySelector('#profile-dialog');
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
  }).catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !communityAccount) renderGoogleEntry();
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

async function updateNotificationBadge() {
  try {
    const badge = document.querySelector('#header-notification-badge');
    if (!badge || !isSignedIn()) return;
    const res = await requestCommunity('notifications');
    if (res?.items) {
      const pendingCount = res.items.filter(n => n.type === 'issue-resolved-verify' && n.resolutionStatus === 'pending').length;
      if (pendingCount > 0) {
        badge.textContent = pendingCount > 9 ? '9+' : pendingCount;
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }
  } catch {}
}
window.updateNotificationBadge = updateNotificationBadge;

// Update Profile in Header and Dialog
function updateProfile(email, account, { initialSync = false, newSignIn = false } = {}) {
  const signedIn = Boolean(account);
  signedInEmail = signedIn ? email : undefined;

  if (accountButtons) accountButtons.hidden = signedIn;
  if (profileButton) profileButton.hidden = !signedIn;
  const notifBtn = document.querySelector('.notification-button');
  if (notifBtn) notifBtn.hidden = !signedIn;
  if (signedIn) updateNotificationBadge();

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
