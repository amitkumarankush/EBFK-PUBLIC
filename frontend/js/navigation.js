const icons = {
  pin: '<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M6.1 7a7 7 0 0 1 11.6-1L20 9m-16 6 2.3 3A7 7 0 0 0 17.9 17"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  trophy: '<path d="M7 3h10v7a5 5 0 0 1-10 0zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 4v6m-4 0h8"/>',
  comment: '<path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-6 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm3 5h10m-10 4h7"/>',
  opinion: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
  home: '<path d="m2 11 10-8 10 8M5 10v11h5v-6h4v6h5V10"/>',
  megaphone: '<path d="M3 9h5l11-5v16L8 15H3zM7 15l2 6h3l-2-5M22 9v6"/>',
  rank: '<path fill="currentColor" stroke="none" d="M2 14h5v8H2zm7-5h5v13H9zm7-7h6v20h-6z"/>',
  layers: '<path d="m12 2 10 6-10 6L2 8zm-10 11 10 6 10-6M2 17l10 6 10-6"/>',
  location: '<path d="M12 22s7-8 7-13a7 7 0 1 0-14 0c0 5 7 13 7 13Z"/><circle cx="12" cy="9" r="2.5"/>',
  region: '<path fill="currentColor" stroke="none" d="m2 7 4-3 3 2 4-1 4 3 5-1-1 5-3 2-1 4-5 1-4-2-5 2v-5l-2-2z"/>',
  india: '<path fill="currentColor" stroke="none" d="m7 1 4 2 2 4 4 2-1 3-3 2-1 5-3 4-2-4-1-5-3-2 1-5 3-1-2-3zm11 9 2-3 3 1-1 3-3 2-2-1z"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M3 22v-2a9 9 0 0 1 18 0v2z"/>',
  send: '<path d="M2 10 22 2l-6 20-5-7-5 4 2-7zm6 2L22 2"/>',
  camera: '<path d="M3 6h5l2-3h4l2 3h5a1 1 0 0 1 1 1v13H2V7a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
  leaf: '<path fill="currentColor" d="M3 20C2 9 9 5 22 2c-2 13-6 20-17 19"/><path d="m2 23 12-12" stroke="#0c6a16"/>',
  bolt: '<path fill="currentColor" stroke="none" d="M13 1 3 14h8L9 23l12-14h-9l4-8z"/>',
  sprout: '<path d="M12 22v-8"/><path fill="currentColor" d="M12 15C4 15 2 9 1 4c7 0 11 4 11 11Zm0 0C12 8 17 4 23 4c-1 7-5 11-11 11Z"/>',
  people: '<g fill="currentColor" stroke="none"><circle cx="12" cy="7" r="4"/><circle cx="4" cy="9" r="3"/><circle cx="20" cy="9" r="3"/><path d="M5 22v-3a7 7 0 0 1 14 0v3zm-5-1v-3a5 5 0 0 1 6-5 9 9 0 0 0-3 8zm21 0a9 9 0 0 0-3-8 5 5 0 0 1 6 5v3z"/></g>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  building: '<path d="M3 22V10h5m8 4h5v8H3m5 0V3h8v19M11 7h2m-2 4h2m-2 4h2m-2 4h2"/>',
  road: '<path fill="currentColor" stroke="none" d="M8 2h8l8 20H0z"/><path stroke="#fff" d="M12 4v4m0 4v3m0 3v2"/>',
  trash: '<path d="M2 5h20M5 8h14l-1 14H6zm4-3 1-3h4l1 3m-5 6v8m4-8v8"/>',
  water: '<path fill="currentColor" d="M12 2c4 6 8 10 8 14a8 8 0 0 1-16 0c0-4 4-8 8-14z"/><path stroke="#d8f2fb" d="M8 15c0 3 2 5 5 5"/>',
  light: '<path d="M7 22h5m-3 0V8a5 5 0 0 1 5-5h4"/><path fill="#a64bed" d="m15 7 5-2 2 4-5 2z"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  poll: '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  plus: '<line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  reply: '<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  close: '<line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/>',
  dots: '<circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  copy: '<rect width="13" height="13" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  'check-circle': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  'shield-check': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'
};

window.renderIcons = function(root = document) {
  for (const icon of root.querySelectorAll('[data-icon]')) {
    if (icon.firstElementChild) continue;
    icon.setAttribute('aria-hidden', 'true');
    const svg = icons[icon.dataset.icon];
    if (svg) icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false">${svg}</svg>`;
  }
};
renderIcons();

const header = document.querySelector('.site-header');
if (header) initializeNavigation(header);

function initializeNavigation(header) {
  const navToggle = header.querySelector('.nav-toggle');
  const headerMenu = header.querySelector('.header-menu');
  const mainNav = document.querySelector('#main-nav');
  const navScroll = mainNav.parentElement;
  const navArrows = headerMenu.querySelectorAll('[data-scroll]');

  function updateNavArrows() {
    const left = mainNav.scrollLeft;
    const overflow = mainNav.scrollWidth - mainNav.clientWidth;
    navScroll.classList.toggle('has-overflow', overflow > 1);
    navArrows[0].setAttribute('aria-disabled', String(left <= 1));
    navArrows[1].setAttribute('aria-disabled', String(overflow - left <= 1));
  }

  for (const arrow of navArrows) {
    arrow.addEventListener('click', () => {
      if (arrow.getAttribute('aria-disabled') === 'true') return;
      mainNav.scrollBy({
        left: Number(arrow.dataset.scroll) * Math.max(120, mainNav.clientWidth * .75),
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    });
  }
  mainNav.addEventListener('scroll', updateNavArrows, { passive: true });
  new ResizeObserver(updateNavArrows).observe(mainNav);
  updateNavArrows();

  navToggle.addEventListener('click', () => {
    const expanded = navToggle.getAttribute('aria-expanded') === 'true';
    navToggle.setAttribute('aria-expanded', String(!expanded));
  });

  function closeHeaderMenu(restoreFocus = false) {
    if (navToggle.getAttribute('aria-expanded') !== 'true') return;
    navToggle.setAttribute('aria-expanded', 'false');
    if (restoreFocus && navToggle.getClientRects().length) navToggle.focus();
  }

  header.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeHeaderMenu(true);
  });

  window.addEventListener('hashchange', updateCurrentLink);
  updateCurrentLink();

  function updateCurrentLink() {
    const links = [...headerMenu.querySelectorAll('nav a')];
    const page = location.pathname.split('/').pop() || 'index.html';
    const hash = location.hash || (page === 'index.html' ? '#home' : '');
    const current = links.findLast(link => {
      const target = new URL(link.href);
      return target.pathname.split('/').pop() === page && target.hash === hash;
    });
    for (const link of links) link.removeAttribute('aria-current');
    current?.setAttribute('aria-current', 'page');
  }

  document.addEventListener('click', event => {
    if (headerMenu.contains(event.target) && event.target.closest('nav a, nav button')) closeHeaderMenu(true);
    if (!header.contains(event.target)) closeHeaderMenu();
  });
}

// Close any open modal <dialog> when clicking outside its visible box (on the backdrop)
let backdropDownDialog = null;
document.addEventListener('pointerdown', event => {
  backdropDownDialog = null;
  if (!(event.target instanceof HTMLDialogElement) || !event.target.open) return;
  const rect = event.target.getBoundingClientRect();
  const isOutside =
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom;
  if (isOutside) {
    backdropDownDialog = event.target;
  }
});

document.addEventListener('click', event => {
  const dialog = backdropDownDialog;
  backdropDownDialog = null;
  if (!dialog || event.target !== dialog || !dialog.open || event.detail === 0) return;
  const rect = dialog.getBoundingClientRect();
  const isOutside =
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom;
  if (isOutside) {
    dialog.close();
  }
});

window.getReportRiskInfo = function(report) {
  const levels = ['Unrated', 'Low', 'Medium', 'High', 'Critical'];
  const levelName = report?.risk || 'Unrated';
  const level = Math.max(0, levels.indexOf(levelName));
  const score = report?.riskAssessment?.score;
  const isPending = report?.riskAssessment?.status === 'pending';
  const rawReason = String(report?.riskAssessment?.reason || '').trim();
  const fallbackByRisk = {
    Critical: 'Immediate public safety hazard requiring urgent action.',
    High: 'Serious civic hazard needing prompt attention.',
    Medium: 'Moderate civic hazard needing scheduled repair.',
    Low: 'Minor civic issue with low immediate safety risk.'
  };
  const label = isPending
    ? 'Assessing risk'
    : levelName + (Number.isInteger(score) ? ` · ${score}/10` : '');
  const explanation = isPending
    ? 'Analyzing photo to evaluate hazard severity…'
    : (rawReason || fallbackByRisk[levelName] || '');
  return { level, levelName, score, isPending, label, explanation };
};
