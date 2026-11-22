document.body.insertAdjacentHTML('beforeend', `
  <dialog class="auth-dialog" id="auth-dialog" aria-labelledby="login-title">
    <button class="close" type="button" data-account-close aria-label="Close">×</button>
    <div class="auth-switch" role="group" aria-label="Account options">
      <button class="pill" type="button" data-account-view="login" aria-pressed="false">Login</button>
      <button class="pill" type="button" data-account-view="signup" aria-pressed="true">Sign Up</button>
    </div>
      <section class="auth-card" id="login" aria-labelledby="login-title" tabindex="-1" hidden>
        <img class="auth-logo" src="assets/images/logo.png" alt="EBFK-PUBLIC">
        <h2 id="login-title">Welcome Back <span aria-hidden="true">👋</span></h2>
        <p>Login to your account and continue<br> making your city better.</p>
        <form class="auth-form" id="login-form">
          <label class="auth-field"><span class="visually-hidden">Email address</span><span aria-hidden="true">✉</span><input name="email" type="email" placeholder="Email address" autocomplete="username" maxlength="254" required></label>
          <div class="auth-field"><span aria-hidden="true">🔒</span><input aria-label="Password" name="password" type="password" placeholder="Password" autocomplete="current-password" maxlength="128" required><button type="button" class="reveal-password" aria-pressed="false">Show</button></div>
          <div class="auth-options">
            <label><input name="remember" type="checkbox"> Remember email</label>
            <button type="button" class="text-button" data-info="recovery">Forgot Password?</button>
          </div>
          <button class="pill bright auth-submit" type="submit">Login</button>
          <p class="form-status" role="status"></p>
        </form>
        <div class="auth-alternative"><span>Or continue with</span></div>
        <div class="auth-providers">
          <button type="button" class="provider" data-info="google"><b aria-hidden="true">G</b> Continue with Google</button>
          <button type="button" class="provider" data-info="otp"><span aria-hidden="true">☎</span> Login with Mobile (OTP)</button>
        </div>
        <button class="text-button" type="button" data-profile-preview>Preview Profile UI</button>
      </section>
      <section class="auth-card" id="signup" aria-labelledby="signup-title" tabindex="-1" hidden>
        <img class="auth-logo" src="assets/images/logo.png" alt="EBFK-PUBLIC">
        <h2 id="signup-title">Create Your Account <span aria-hidden="true">🚀</span></h2>
        <p>Join the civic community to report issues and share ideas.</p>
        <form class="auth-form" id="signup-form">
          <div class="auth-pair">
            <label class="auth-field"><span class="visually-hidden">Full name</span><span aria-hidden="true">♙</span><input name="fullName" placeholder="Full Name" autocomplete="name" maxlength="100" required></label>
            <label class="auth-field"><span class="visually-hidden">Email address</span><span aria-hidden="true">✉</span><input name="email" type="email" placeholder="Email Address" autocomplete="email" maxlength="254" required></label>
          </div>
          <div class="auth-pair">
            <div class="auth-field"><span aria-hidden="true">🔒</span><input aria-label="Create password, at least 8 characters" name="password" type="password" placeholder="Password (8+ chars)" autocomplete="new-password" minlength="8" maxlength="128" required><button type="button" class="reveal-password" aria-pressed="false">Show</button></div>
            <div class="auth-field"><span aria-hidden="true">🔒</span><input aria-label="Confirm password" name="confirmation" type="password" placeholder="Confirm Password" autocomplete="new-password" maxlength="128" required><button type="button" class="reveal-password" aria-pressed="false">Show</button></div>
          </div>
          <div class="auth-location">
            <label class="auth-field"><span class="visually-hidden">City</span><span aria-hidden="true">⌖</span><input name="city" placeholder="Your City" autocomplete="address-level2" maxlength="100" required></label>
            <label class="auth-field"><span class="visually-hidden">State</span><span aria-hidden="true">▥</span><input name="state" placeholder="Your State" autocomplete="address-level1" maxlength="100" required></label>
          </div>
          <div class="auth-options">
            <label><input name="consent" type="checkbox" required> Save my account on this device</label>
            <button type="button" class="text-button" data-info="privacy">Privacy details</button>
          </div>
          <button class="pill bright auth-submit" type="submit">Create Account</button>
          <p class="form-status" role="status"></p>
        </form>
        <div class="auth-alternative"><span>Or sign up with</span></div>
        <button type="button" class="provider provider-wide" data-info="google"><b aria-hidden="true">G</b> Continue with Google</button>
      </section>
  </dialog>
  <dialog class="auth-dialog" id="profile-dialog" aria-labelledby="profile-title">
    <button class="close" type="button" data-account-close aria-label="Close">×</button>
    <h2 id="profile-title">Your profile</h2>
    <div class="profile-details">
      <p id="profile-name"></p>
      <p id="profile-email"></p>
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
  <dialog id="account-info" aria-labelledby="info-title">
    <button class="close" type="button" aria-label="Close">×</button>
    <h2 id="info-title"></h2>
    <p></p>
  </dialog>
`);

const loginForm = document.querySelector('#login-form');
const signupForm = document.querySelector('#signup-form');
const infoDialog = document.querySelector('#account-info');
const loginPanel = document.querySelector('#login');
const signupPanel = document.querySelector('#signup');
const authDialog = document.querySelector('#auth-dialog');
const profileDialog = document.querySelector('#profile-dialog');
const profileButton = document.querySelector('.profile-button');
const profileImage = document.createElement('img');
profileImage.alt = '';
profileImage.hidden = true;
profileButton.prepend(profileImage);
const profileIcon = profileButton.querySelector('i');
const photoInput = document.querySelector('#profile-photo');
const photoStatus = document.querySelector('#profile-photo-status');
const accountButtons = document.querySelector('.header-account-buttons');
const rememberedEmailKey = 'ebfk-public:remembered-email';
const sessionKey = 'ebfk-public:signed-in-email';
const previewKey = 'ebfk-public:preview-profile';
const isLocalPreview = location.protocol === 'file:' ||
  ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ||
  location.hostname.endsWith('.localhost');
let signedInEmail;
let previewProfile;

const accountInfo = {
  recovery: ['Password recovery', 'This local account has no email recovery service.'],
  google: ['Continue with Google', 'Google sign-in is available when the site is connected to an authentication server.'],
  otp: ['Login with Mobile (OTP)', 'A connected SMS service is required to send a verification code.'],
  privacy: ['Local account privacy', 'Your profile and password verification data are saved in this browser. Clearing this site’s browser data removes the account.']
};

document.addEventListener('click', event => {
  const view = event.target.closest('[data-account-view]');
  if (view) showAccountPanel(view.dataset.accountView);
  if (event.target.closest('[data-profile-preview]')) showPreviewProfile();
  const close = event.target.closest('[data-account-close]');
  if (close) close.closest('dialog').close();
  const reveal = event.target.closest('.reveal-password');
  if (reveal) {
    const input = reveal.parentElement.querySelector('input');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    reveal.textContent = visible ? 'Hide' : 'Show';
    reveal.setAttribute('aria-pressed', String(visible));
  }
  const info = event.target.closest('[data-info]');
  if (info) {
    const [title, description] = accountInfo[info.dataset.info];
    infoDialog.querySelector('h2').textContent = title;
    infoDialog.querySelector('p').textContent = description;
    infoDialog.showModal();
  }
});

infoDialog.querySelector('.close').addEventListener('click', () => infoDialog.close());
function showAccountPanel(view) {
  const showLogin = view === 'login';
  const panel = showLogin ? loginPanel : signupPanel;
  loginPanel.hidden = !showLogin;
  signupPanel.hidden = showLogin;
  for (const button of authDialog.querySelectorAll('.auth-switch button')) {
    button.setAttribute('aria-pressed', String(button.dataset.accountView === view));
  }
  authDialog.setAttribute('aria-labelledby', showLogin ? 'login-title' : 'signup-title');
  if (!authDialog.open) authDialog.showModal();
  panel.querySelector('input').focus({ preventScroll: true });
}

function updateProfile(email, account) {
  const signedIn = Boolean(account);
  signedInEmail = signedIn ? email : undefined;
  accountButtons.hidden = signedIn;
  profileButton.hidden = !signedIn;
  const photo = account?.photo;
  if (photo) profileImage.src = photo;
  else profileImage.removeAttribute('src');
  profileImage.hidden = !photo;
  profileIcon.hidden = Boolean(photo);
  profileDialog.querySelector('#profile-name').textContent = account?.name ?? '';
  profileDialog.querySelector('#profile-email').textContent = email ?? '';
  window.dispatchEvent(new Event('ebfk-account-change'));
}

function getSignedInAccountEmail() {
  return previewProfile ? undefined : signedInEmail;
}

function savePreviewProfile() {
  if (!isLocalPreview) return;
  try {
    sessionStorage.setItem(previewKey, JSON.stringify(previewProfile));
  } catch {
    // The preview is still available on this page.
  }
}

function showPreviewProfile() {
  previewProfile = { name: 'Demo Profile' };
  savePreviewProfile();
  updateProfile('UI preview', previewProfile);
  if (authDialog.open) authDialog.close();
  profileButton.focus();
}

profileButton.addEventListener('click', () => {
  photoStatus.textContent = '';
  profileDialog.showModal();
});
photoInput.addEventListener('change', async () => {
  const file = photoInput.files[0];
  const email = signedInEmail;
  photoInput.value = '';
  if (!file || !email) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    photoStatus.textContent = 'Choose a JPG, PNG, or WebP image under 5 MB.';
    return;
  }
  photoInput.disabled = true;
  photoStatus.textContent = 'Saving photo…';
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
    if (previewProfile) {
      previewProfile.photo = photo;
      savePreviewProfile();
      updateProfile(email, previewProfile);
      photoStatus.textContent = 'Profile photo updated.';
      return;
    }
    const key = accountKey(email);
    const account = JSON.parse(localStorage.getItem(key));
    if (!account) throw new Error('Account missing');
    account.photo = photo;
    localStorage.setItem(key, JSON.stringify(account));
    updateProfile(email, account);
    photoStatus.textContent = 'Profile photo updated.';
  } catch {
    photoStatus.textContent = 'The photo could not be saved. Try another image.';
  } finally {
    photoInput.disabled = false;
  }
});
profileDialog.querySelector('[data-sign-out]').addEventListener('click', () => {
  try {
    sessionStorage.removeItem(previewProfile ? previewKey : sessionKey);
  } catch {
    // The profile still clears on this page if storage is unavailable.
  }
  previewProfile = undefined;
  profileDialog.close();
  updateProfile();
  accountButtons.querySelector('button').focus();
});

try {
  if (isLocalPreview) {
    previewProfile = JSON.parse(sessionStorage.getItem(previewKey)) || undefined;
    if (previewProfile) updateProfile('UI preview', previewProfile);
  }
  const sessionEmail = sessionStorage.getItem(sessionKey);
  if (!previewProfile && sessionEmail) {
    const account = JSON.parse(localStorage.getItem(accountKey(sessionEmail)));
    if (account) updateProfile(sessionEmail, account);
  }
  const savedEmail = localStorage.getItem(rememberedEmailKey);
  if (savedEmail) {
    loginForm.elements.email.value = savedEmail;
    loginForm.elements.remember.checked = true;
  }
} catch {
  // The forms report storage errors when submitted.
}

function accountKey(email) {
  return 'ebfk-public:account:' + email;
}

async function passwordHash(password, salt) {
  const bytes = new TextEncoder().encode(password);
  const key = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveBits']);
  const hash = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    hash: 'SHA-256',
    salt,
    iterations: 600000
  }, key, 256);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function handleSubmit(form, action) {
  const status = form.querySelector('.form-status');
  const button = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = '';
    try {
      if (!globalThis.crypto?.subtle) {
        status.textContent = 'Open this page over HTTPS or localhost to use the account forms.';
        return;
      }
      status.textContent = await action(form.elements);
    } catch {
      status.textContent = 'Account storage is unavailable. Check your browser settings and try again.';
    } finally {
      button.disabled = false;
    }
  });
}

handleSubmit(signupForm, async fields => {
  const email = fields.email.value.trim().toLowerCase();
  const name = fields.fullName.value.trim();
  const city = fields.city.value.trim();
  const state = fields.state.value.trim();
  const password = fields.password.value;
  if (!name || !city || !state) return 'Enter your name, city, and state.';
  if (password !== fields.confirmation.value) return 'The passwords must match.';
  const key = accountKey(email);
  if (localStorage.getItem(key)) return 'An account already exists for this email in this browser.';

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await passwordHash(password, salt);
  if (localStorage.getItem(key)) return 'An account already exists for this email in this browser.';
  localStorage.setItem(key, JSON.stringify({ name, city, state, salt: [...salt], hash }));
  signupForm.reset();
  loginForm.elements.email.value = email;
  if (authDialog.open && !signupPanel.hidden) {
    loginForm.querySelector('.form-status').textContent = 'Account created on this device. Log in to continue.';
    showAccountPanel('login');
  }
  return 'Account created on this device.';
});

handleSubmit(loginForm, async fields => {
  const email = fields.email.value.trim().toLowerCase();
  const password = fields.password.value;
  const remember = fields.remember.checked;
  const account = JSON.parse(localStorage.getItem(accountKey(email)));
  if (!account || await passwordHash(password, Uint8Array.from(account.salt)) !== account.hash) {
    if (isLocalPreview) {
      fields.password.value = '';
      showPreviewProfile();
      return '';
    }
    return 'The email or password is incorrect.';
  }
  if (remember) {
    localStorage.setItem(rememberedEmailKey, email);
  } else {
    localStorage.removeItem(rememberedEmailKey);
  }
  fields.password.value = '';
  try {
    sessionStorage.setItem(sessionKey, email);
  } catch {
    // The profile is still available on this page.
  }
  updateProfile(email, account);
  if (authDialog.open) authDialog.close();
  profileButton.focus();
  return '';
});
