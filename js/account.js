
document.body.insertAdjacentHTML('beforeend', `

  <dialog class="auth-dialog" id="profile-dialog" aria-labelledby="profile-title">
    <button class="close" type="button" data-account-close aria-label="Close">×</button>
    <h2 id="profile-title">Your Profile</h2>
    <div class="profile-details">
      <div class="profile-header-row">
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
    <div class="profile-actions">
      <button class="pill outline" type="button" data-sign-out>Sign Out</button>
    </div>
  </dialog>
`);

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

async function requestCommunity(path, body) {
  const response = await fetch('/api/community/' + path, body === undefined ? undefined : {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Community request failed.');
  return result;
}

function setCommunityAccount(account) {
  communityAccount = account;
  if (account) clearTimeout(googleRefreshTimer);
  try {
    sessionStorage.removeItem(previewKey);
    if (account) {
      const saved = JSON.parse(localStorage.getItem(accountKey(account.email)) || '{}');
      if (typeof saved.photo === 'string' && saved.photo.startsWith('data:image/')) account = {...account,photo:saved.photo};
      localStorage.setItem(accountKey(account.email),JSON.stringify(account));
      sessionStorage.setItem(sessionKey,account.email);
    } else {
      sessionStorage.removeItem(sessionKey);
    }
  } catch {}
  profileLocation.elements.city.value = account?.city ?? '';
  profileLocation.elements.state.value = account?.state ?? '';
  updateProfile(account?.email,account);
}

function getSignedInAccountEmail() {
  return signedInEmail;
}

function accountKey(email) {
  return 'ebfk-public:account:' + email;
}

async function finishGoogleSignIn({credential}) {
  googleAuthStatus.textContent = 'Verifying your Google account…';
  try {
    const {account} = await requestCommunity('account/google',{credential});
    setCommunityAccount(account);
    googleSetup = undefined;
    profileButton?.focus();
  } catch (error) {
    googleAuthStatus.textContent = error.message;
  }
}

function loadGoogleClient() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {script.remove(); reject(new Error('Google sign-in could not load.'));};
    document.head.append(script);
  });
}

function renderGoogleEntry() {
  if (!googleButton || communityAccount) return;
  if (googleSetup && Date.now() < googleSetupExpires) return;
  googleSetupExpires = Date.now() + 240000;
  googleButton.replaceChildren();
  googleAuthStatus.textContent = 'Loading Google sign-in…';
  googleSetup = requestCommunity('account/google-config').then(async ({clientId,nonce}) => {
    await loadGoogleClient();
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
  renderGoogleEntry();
  accountButtons?.querySelector('.google-entry')?.focus();
}

profileLocation.addEventListener('submit', async event => {
  event.preventDefault();
  const button = profileLocation.querySelector('button');
  const status = profileLocation.querySelector('[role="status"]');
  button.disabled = true;
  try {
    const body = Object.fromEntries(new FormData(profileLocation));
    const {account} = await requestCommunity('account/profile',body);
    setCommunityAccount(account);
    status.textContent = 'Location saved.';
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});

try { sessionStorage.removeItem(previewKey); sessionStorage.removeItem(sessionKey); } catch {}
if (/^https?:$/.test(location.protocol)) {
  requestCommunity('account').then(({account}) => {
    if (!communityAccount) setCommunityAccount(account);
  }).catch(() => {}).finally(renderGoogleEntry);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderGoogleEntry();
  });
} else if (googleAuthStatus) {
  googleAuthStatus.textContent = 'Open the site through the project server to sign in.';
}

// Global click event listeners
document.addEventListener('click', event => {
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
    showAccountPanel();
  });
}
