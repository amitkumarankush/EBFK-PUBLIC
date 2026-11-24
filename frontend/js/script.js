const sharedReportsEnabled = /^https?:$/.test(location.protocol);

const reportPopupTrigger = document.querySelector('[data-report-popup]');
if (reportPopupTrigger) setupReportPopup(reportPopupTrigger);

function setupReportPopup(trigger) {
  const dialog = document.createElement('dialog');
  dialog.id = 'report-popup';
  dialog.setAttribute('aria-labelledby', 'report-popup-title');
  dialog.innerHTML = `<header>
    <h2 id="report-popup-title">Report an Issue</h2>
    <button class="close" type="button" data-close aria-label="Close report form">×</button>
  </header>
  <iframe title="Report an Issue form" allow="geolocation; identity-credentials-get"></iframe>`;
  const frame = dialog.querySelector('iframe');
  document.body.append(dialog);
  trigger.addEventListener('click', () => {
    if (typeof window.isSignedIn !== 'function' || !window.isSignedIn()) {
      if (typeof window.showAccountPanel === 'function') {
        window.showAccountPanel();
      } else {
        document.querySelector('#auth-dialog')?.showModal();
      }
      const statusEl = document.querySelector('.google-entry-status');
      if (statusEl) statusEl.textContent = 'Sign in with Google to report an issue.';
      return;
    }
    if (!frame.hasAttribute('src')) {
      const params = new URLSearchParams({embed:'explore'});
      const category = new URLSearchParams(location.search).get('category');
      if (category) params.set('category', category);
      frame.src = 'report.html?' + params;
    }
    dialog.showModal();
  });
  window.addEventListener('message', event => {
    const publication = event.data;
    if (event.origin !== location.origin || event.source !== frame.contentWindow ||
        publication?.type !== 'ebfk-report-published' || !Number.isSafeInteger(publication.id) || publication.id <= 0) return;
    if (dialog.open) dialog.close();
    if (trigger.dataset.reportPopup === 'home') {
      location.assign('explore.html#report-' + publication.id);
    } else {
      window.dispatchEvent(new CustomEvent('ebfk-report-published', {detail:publication}));
    }
  });
}

async function saveSharedReport(record) {
  const evidence = await Promise.all(record.evidence.map(file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ type: file.type, data: reader.result.split(',')[1] });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  })));
  const response = await fetch('/api/reports', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...record, media: undefined, evidence })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Report could not be published.');
  }
  return response.json();
}

async function loadSharedReports() {
  let response = await fetch('/api/ranking/reports', {credentials:'include'});
  if (response.status === 404 || response.status === 405) response = await fetch('/api/reports');
  if (!response.ok) throw new Error('Reports unavailable.');
  return response.json();
}

async function loadSharedResolvedReports() {
  let response = await fetch('/api/ranking/resolved', {credentials:'include'});
  if (response.status === 404 || response.status === 405) {
    response = await fetch('/api/resolved-feed', {credentials:'include'});
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data.items) ? data.items : [];
  }
  if (!response.ok) return [];
  return response.json();
}

function subscribeToReports(refresh, interval = 45000) {
  if (!sharedReportsEnabled) return;
  if (!location.hostname.endsWith('.vercel.app')) {
    const stream = new EventSource('/api/events');
    stream.addEventListener('reports', refresh);
    window.addEventListener('pagehide', event => { if (!event.persisted) stream.close(); });
  }
  window.setInterval(() => { if (!document.hidden) refresh(); }, interval + Math.random() * interval / 3);
}

const suggestionDialog = document.querySelector('#suggestion-dialog');
const suggestionForm = document.querySelector('#suggestion-form');
const suggestionStatus = suggestionForm ? suggestionForm.querySelector('.form-status') : null;
const savedSuggestions = document.querySelector('#saved-suggestions');
const suggestionKey = 'ebfk-public:suggestions';
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-close')) button.closest('dialog')?.close();
  if (button.hasAttribute('data-suggest')) {
    location.assign('opinion.html');
  }
});

const legacyAction = new URLSearchParams(location.search).get('open');
if (legacyAction === 'suggestions' || legacyAction === 'opinion') location.replace('opinion.html');
if (document.querySelector('#home-content')) {
  const legacyPage = new Map([
    ['report', 'explore.html'],
    ['city-problems', 'leaderboard.html'],
    ['leaderboard', 'leaderboard.html']
  ]).get(legacyAction || location.hash.slice(1));
  if (legacyPage) location.replace(legacyPage);
}

function readSuggestions() {
  const entries = JSON.parse(localStorage.getItem(suggestionKey) ?? '[]');
  return Array.isArray(entries) ? entries.filter(entry => typeof entry === 'string') : [];
}

function renderSuggestions(entries) {
  if (!savedSuggestions) return;
  const items = entries.map(entry => {
    const item = document.createElement('li');
    item.textContent = entry;
    return item;
  });
  savedSuggestions.replaceChildren(...items);
  savedSuggestions.hidden = items.length === 0;
}

if (suggestionForm) {
  suggestionForm.addEventListener('submit', event => {
    event.preventDefault();
    const suggestion = suggestionForm.elements.suggestion.value.trim();
    if (!suggestion) {
      if (suggestionStatus) suggestionStatus.textContent = 'Enter a suggestion.';
      suggestionForm.elements.suggestion.focus();
      return;
    }
    try {
      const entries = [suggestion, ...readSuggestions()];
      localStorage.setItem(suggestionKey, JSON.stringify(entries));
      renderSuggestions(entries);
      suggestionForm.reset();
      if (suggestionStatus) suggestionStatus.textContent = 'Suggestion saved on this device.';
    } catch {
      if (suggestionStatus) suggestionStatus.textContent = 'The suggestion could not be saved. Check browser storage and try again.';
    }
  });
}

function parseReportCoordinates(input) {
  const parts = input.split(',').map(part => part.trim());
  if (parts.length !== 2 || parts.some(part => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part))) return null;
  const [lat, lon] = parts.map(Number);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
