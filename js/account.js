// EBFK-PUBLIC - Google Authentication UI
// UI-only authentication handler with Google Auth

document.body.insertAdjacentHTML('beforeend', `
  <dialog class="auth-dialog google-auth-dialog" id="auth-dialog" aria-labelledby="google-auth-title">
    <button class="close" type="button" data-account-close aria-label="Close">×</button>

    <section class="auth-card google-auth-card" id="google-auth-section" tabindex="-1">
      <img class="auth-logo" src="assets/images/logo.png" alt="EBFK-PUBLIC">
      <h2 id="google-auth-title">Welcome to EBFK-PUBLIC <span aria-hidden="true">🚀</span></h2>
      <p class="auth-subtitle">Sign in to report civic issues, share opinions, and build a better city together.</p>
      <section id="community-account-form" aria-labelledby="community-account-title" hidden>
        <h3 id="community-account-title">Log in or create an account</h3>
        <form>
          <label>Email <input name="email" type="email" autocomplete="username" maxlength="254" required></label>
          <label>Password <input name="password" type="password" autocomplete="current-password" minlength="8" maxlength="128" required></label>
          <label>Name for new account <input name="name" autocomplete="name" maxlength="100"></label>
          <label>City for new account <input name="city" autocomplete="address-level2" maxlength="100"></label>
          <label>State for new account <input name="state" autocomplete="address-level1" maxlength="100"></label>
          <button class="pill bright" type="submit" value="login">Login</button>
          <button class="pill outline" type="submit" value="signup">Create Account</button>
          <p role="status"></p>
        </form>
      </section>

      <div class="google-auth-action-box">
        <button type="button" class="google-signin-btn" id="btn-google-auth" aria-label="Continue with Google">
          <svg class="google-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span class="google-btn-text" id="google-btn-label">Continue with Google</span>
          <span class="google-spinner" id="google-spinner" hidden aria-hidden="true"></span>
        </button>
        <p class="google-auth-status" id="google-auth-status" role="status" aria-live="polite"></p>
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
        <p id="profile-name">Citizen User</p>
        <span class="google-connected-pill">
          <svg class="google-mini-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          Google
        </span>
      </div>
      <p id="profile-email">citizen.patna@gmail.com</p>
    </div>
    <label class="profile-photo-upload">
      <span>Change profile photo</span>
      <input class="visually-hidden" type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp">
    </label>
    <p id="profile-photo-status" class="form-status" role="status"></p>
    <div class="profile-actions">
      <button class="pill outline" type="button" data-sign-out>Sign Out</button>
    </div>
  </dialog>
`);

const authDialog = document.querySelector('#auth-dialog');
const profileDialog = document.querySelector('#profile-dialog');
const profileButton = document.querySelector('.profile-button');
const profileImage = document.createElement('img');
profileImage.alt = '';
profileImage.hidden = true;
if (profileButton) {
  profileButton.prepend(profileImage);
}
const profileIcon = profileButton ? profileButton.querySelector('i') : null;
const photoInput = document.querySelector('#profile-photo');
const photoStatus = document.querySelector('#profile-photo-status');
const accountButtons = document.querySelector('.header-account-buttons');
const btnGoogleAuth = document.querySelector('#btn-google-auth');
const googleBtnLabel = document.querySelector('#google-btn-label');
const googleSpinner = document.querySelector('#google-spinner');
const googleAuthStatus = document.querySelector('#google-auth-status');

const sessionKey = 'ebfk-public:signed-in-email';
const previewKey = 'ebfk-public:preview-profile';
const isLocalPreview = location.protocol === 'file:' ||
  ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ||
  location.hostname.endsWith('.localhost');
let signedInEmail;
let previewProfile;
let communityAccount;

async function requestCommunity(path, body) {
  const response = await fetch('/api/community/' + path, body === undefined ? undefined : {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Community request failed.');
  return result;
}

const communityForm = document.querySelector('#community-account-form form');
function setCommunityAccount(account) {
  communityAccount = account;
  if (!account) return;
  previewProfile = undefined;
  try { localStorage.setItem(accountKey(account.email),JSON.stringify(account)); } catch {}
  updateProfile(account.email,account);
}

if (/^https?:$/.test(location.protocol)) {
  communityForm.parentElement.hidden = false;
  authDialog.querySelector('.google-auth-action-box').hidden = true;
  authDialog.querySelector('.google-auth-features').hidden = true;
  requestCommunity('account').then(result => {
    setCommunityAccount(result.account);
  }).catch(() => {
    communityForm.querySelector('[role="status"]').textContent = 'Account service unavailable. Check that the server and MongoDB are running.';
  });
}

communityForm.addEventListener('submit', async event => {
  event.preventDefault();
  const status = communityForm.querySelector('[role="status"]');
  const action = event.submitter?.value || 'login';
  const buttons = [...communityForm.querySelectorAll('[type="submit"]')];
  if (buttons.some(button => button.disabled)) return;
  buttons.forEach(button => { button.disabled = true; });
  status.textContent = '';
  try {
    const body = Object.fromEntries(new FormData(communityForm));
    const result = await requestCommunity('account/' + action,body);
    if (result.account) {
      setCommunityAccount(result.account);
      communityForm.reset();
      authDialog.close();
    } else {
      communityForm.elements.password.value = '';
      status.textContent = 'Account created. Enter your password to log in.';
    }
  } catch (error) {
    status.textContent = error instanceof SyntaxError ? 'Account service unavailable. Open the site through the project server.' : error.message;
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
});

// Global helper for other scripts (e.g. explore.js, opinion.js)
window.getSignedInAccountEmail = getSignedInAccountEmail;

function getSignedInAccountEmail() {
  return previewProfile ? previewProfile.email || 'citizen.patna@gmail.com' : signedInEmail;
}

function accountKey(email) {
  return 'ebfk-public:account:' + email;
}

// Open Google Auth Dialog
function showAccountPanel() {
  if (btnGoogleAuth) {
    btnGoogleAuth.disabled = false;
    googleBtnLabel.textContent = 'Continue with Google';
    googleSpinner.hidden = true;
  }
  if (googleAuthStatus) {
    googleAuthStatus.textContent = '';
    googleAuthStatus.className = 'google-auth-status';
  }
  if (!authDialog.open) {
    authDialog.showModal();
  }
}

// Close dialog on backdrop click
if (authDialog) {
  authDialog.addEventListener('click', event => {
    const rect = authDialog.getBoundingClientRect();
    const isInDialog = (
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width
    );
    if (!isInDialog) {
      authDialog.close();
    }
  });
}

// Google Auth Button Click Simulation (pure UI)
if (btnGoogleAuth) {
  btnGoogleAuth.addEventListener('click', () => {
    btnGoogleAuth.disabled = true;
    googleBtnLabel.textContent = 'Connecting to Google...';
    googleSpinner.hidden = false;
    googleAuthStatus.className = 'google-auth-status connecting';
    googleAuthStatus.textContent = 'Signing in with your Google account...';

    setTimeout(() => {
      const googleUser = {
        name: 'Citizen User',
        email: 'citizen.patna@gmail.com',
        city: 'Patna',
        state: 'Bihar',
        provider: 'google'
      };

      try {
        localStorage.setItem(accountKey(googleUser.email), JSON.stringify(googleUser));
        sessionStorage.setItem(sessionKey, googleUser.email);
      } catch {
        // Storage might be restricted
      }

      updateProfile(googleUser.email, googleUser);

      googleAuthStatus.className = 'google-auth-status success';
      googleAuthStatus.textContent = 'Signed in successfully! ✓';

      setTimeout(() => {
        if (authDialog.open) authDialog.close();
        if (profileButton) profileButton.focus();
      }, 500);
    }, 700);
  });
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

// Update Profile in Header and Dialog
function updateProfile(email, account) {
  const signedIn = Boolean(account);
  signedInEmail = signedIn ? email : undefined;

  if (accountButtons) accountButtons.hidden = signedIn;
  if (profileButton) profileButton.hidden = !signedIn;

  const photo = account?.photo;
  if (photo) profileImage.src = photo;
  else profileImage.removeAttribute('src');
  profileImage.hidden = !photo;
  if (profileIcon) profileIcon.hidden = Boolean(photo);

  const nameEl = profileDialog.querySelector('#profile-name');
  const emailEl = profileDialog.querySelector('#profile-email');
  if (nameEl) nameEl.textContent = account?.name ?? 'Citizen User';
  if (emailEl) emailEl.textContent = email ?? '';

  window.dispatchEvent(new Event('ebfk-account-change'));
}

// Profile dialog button click
if (profileButton) {
  profileButton.addEventListener('click', () => {
    if (photoStatus) photoStatus.textContent = '';
    profileDialog.showModal();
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
    }
    try {
      sessionStorage.removeItem(sessionKey);
      sessionStorage.removeItem(previewKey);
    } catch {
      // Storage unavailable
    }
    previewProfile = undefined;
    signedInEmail = undefined;
    profileDialog.close();
    updateProfile();
    const firstHeaderBtn = accountButtons?.querySelector('button');
    if (firstHeaderBtn) firstHeaderBtn.focus();
  });
}

// Restore saved session on page load
try {
  const sessionEmail = sessionStorage.getItem(sessionKey);
  if (sessionEmail) {
    const account = JSON.parse(localStorage.getItem(accountKey(sessionEmail)));
    if (account) {
      updateProfile(sessionEmail, account);
    } else {
      updateProfile(sessionEmail, { name: 'Citizen User', email: sessionEmail, provider: 'google' });
    }
  }
} catch {
  // Session storage unavailable
}
