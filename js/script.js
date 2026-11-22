const suggestionDialog = document.querySelector('#suggestion-dialog');
const suggestionForm = document.querySelector('#suggestion-form');
const suggestionStatus = suggestionForm.querySelector('.form-status');
const savedSuggestions = document.querySelector('#saved-suggestions');
const suggestionKey = 'ebfk-public:suggestions';
let database;

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('ebfk-public', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('reports', { autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

async function useReports(mode, operation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('reports', mode);
    const request = operation(transaction.objectStore('reports'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-close')) button.closest('dialog').close();
  if (button.hasAttribute('data-suggest')) {
    suggestionStatus.textContent = '';
    try {
      renderSuggestions(readSuggestions());
    } catch {
      renderSuggestions([]);
      suggestionStatus.textContent = 'Saved suggestions are unavailable.';
    }
    suggestionDialog.showModal();
  }
});

const legacyAction = new URLSearchParams(location.search).get('open');
if (legacyAction === 'suggestions') document.querySelector('[data-suggest]').click();
if (document.querySelector('#home-content')) {
  const legacyPage = new Map([
    ['report', 'report.html'],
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
  const items = entries.map(entry => {
    const item = document.createElement('li');
    item.textContent = entry;
    return item;
  });
  savedSuggestions.replaceChildren(...items);
  savedSuggestions.hidden = items.length === 0;
}

suggestionForm.addEventListener('submit', event => {
  event.preventDefault();
  const suggestion = suggestionForm.elements.suggestion.value.trim();
  if (!suggestion) {
    suggestionStatus.textContent = 'Enter a suggestion.';
    suggestionForm.elements.suggestion.focus();
    return;
  }
  try {
    const entries = [suggestion, ...readSuggestions()];
    localStorage.setItem(suggestionKey, JSON.stringify(entries));
    renderSuggestions(entries);
    suggestionForm.reset();
    suggestionStatus.textContent = 'Suggestion saved on this device.';
  } catch {
    suggestionStatus.textContent = 'The suggestion could not be saved. Check browser storage and try again.';
  }
});

function parseReportCoordinates(input) {
  const parts = input.split(',').map(part => part.trim());
  if (parts.length !== 2 || parts.some(part => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part))) return null;
  const [lat, lon] = parts.map(Number);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
