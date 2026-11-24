const riskLevels = ['Unrated', 'Low', 'Medium', 'High', 'Critical'];
const pollutionCategories = ['Air pollution', 'Water pollution', 'Noise pollution', 'Waste'];
const rankAreaButtons = document.querySelectorAll('[data-rank-area]');
const rankCategory = document.querySelector('#rank-category');
const rankDescription = document.querySelector('#rank-description');
const rankResults = document.querySelector('#ranking');
const rankRefresh = document.querySelector('#rank-refresh');
const rankSummary = document.querySelector('#rank-summary');
const rankMap = document.querySelector('#rank-map');
const rankMapDialog = document.querySelector('#rank-map-dialog');
const rankMapTitle = document.querySelector('#rank-map-title');
const rankDetails = document.querySelector('#rank-details-heading');
const rankDetailsContent = document.querySelector('#rank-details-content');
const rankDetailsEmpty = document.querySelector('#rank-details-empty');
const rankDetailsLocation = document.querySelector('#rank-details-location');
const rankDetailsDescription = document.querySelector('#rank-details-description');
const rankDetailsAssessment = document.querySelector('#rank-details-assessment');
const rankEvidence = document.querySelector('#rank-evidence');
const rankReporter = document.querySelector('#rank-reporter');
const rankTopicsArea = document.querySelector('#rank-topics-area');
const rankTopics = [...document.querySelectorAll('[data-topic]')].map(tile => ({
  categories: tile.dataset.topic.split('|'),
  count: tile.querySelector('.rank-topic-count')
}));
const topicNumber = new Intl.NumberFormat('en-IN');
const evidenceUrls = [];
const profileUrls = new Map();
let savedReports = [];
let reportLoadFailed = false;
let leaderboardRequest = 0;
let selectedReport;
let stopPhotoRotation;
const rankPageSize = 100;
let rankLimit = rankPageSize;
let canShowMoreReports = false;
let rankArea = 'india';
let rankCity = '';
let rankState = '';
const areaKey = value => String(value ?? '').trim().toLowerCase().replaceAll('&','and').replace(/\s+/g,' ');

function loadRankLocation() {
  const profile = window.getCommunityAccount?.();
  rankCity = profile?.city?.trim() || '';
  rankState = profile?.state?.trim() || '';
  if ((rankArea === 'city' && !rankCity) || (rankArea === 'state' && !rankState)) rankArea = 'india';
  for (const button of rankAreaButtons) {
    const area = button.dataset.rankArea;
    const label = button.querySelector('small');
    if (label) {
      label.textContent = area === 'city' ? rankCity : rankState;
      label.hidden = !label.textContent;
      button.disabled = label.hidden;
    }
    button.setAttribute('aria-pressed', String(area === rankArea));
  }
}

function summarizeRankRegions(reports, byState) {
  const groups = new Map();
  const add = name => {
    const key = areaKey(name);
    if (!groups.has(key)) groups.set(key,{name,total:0,critical:0,high:0,categories:new Map()});
    return groups.get(key);
  };
  for (const report of reports) {
    const name = (byState ? report.state : report.city)?.trim();
    if (!name) continue;
    const group = add(name);
    group.total++;
    if (report.risk === 'Critical') {
      group.critical++;
      const category = report.categoryDetail || report.category || 'Other';
      group.categories.set(category,(group.categories.get(category) || 0) + 1);
    }
    if (report.risk === 'High') group.high++;
  }
  return [...groups.values()].sort((a,b)=>b.critical-a.critical || b.high-a.high || b.total-a.total || a.name.localeCompare(b.name));
}

function renderRankRegions(reports) {
  const panel = document.querySelector('#rank-regions');
  const list = document.querySelector('#rank-region-list');
  panel.hidden = rankArea === 'city' || reportLoadFailed;
  if (panel.hidden) return;
  const byState = rankArea === 'india';
  document.querySelector('#rank-regions-title').textContent = byState ? 'States and territories by critical reports' : 'Cities in ' + rankState + ' by critical reports';
  const rows = summarizeRankRegions(reports, byState);
  list.replaceChildren(...rows.map(group => {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = group.name;
    const detail = document.createElement('span');
    const primary = [...group.categories].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]))[0];
    detail.textContent = group.total
      ? group.critical + ' critical · ' + group.high + ' high · ' + group.total + ' total' + (primary ? ' · Top critical issue: ' + primary[0] : '')
      : 'No reports';
    item.append(name,detail);
    return item;
  }));
  if (!rows.length) list.textContent = 'No city reports yet.';
}

function matchesRankArea(report) {
  if (rankArea === 'india') return true;
  const city = areaKey(report.city);
  const state = areaKey(report.state);
  if (rankArea === 'state') return Boolean(rankState && state === areaKey(rankState));
  return Boolean(rankCity && city === areaKey(rankCity) &&
    (!rankState || !state || state === areaKey(rankState)));
}

function weightedReportScore(report) {
  const likes = Math.max(0, Number(report.likeCount) || 0);
  const score = report.riskAssessment?.score ?? [0,1,4,7,9][riskScore(report)];
  return score * 8 + 20 * (likes / (likes + 20));
}

function riskScore(report) {
  return Math.max(0, riskLevels.indexOf(report.risk));
}

function reportPlace(report) {
  const labels = new Map();
  for (const part of [report.location, report.city, report.state]) {
    const label = part?.trim();
    if (label && !labels.has(label.toLowerCase())) labels.set(label.toLowerCase(), label);
  }
  return [...labels.values()].join(', ');
}

function openRankMap(report) {
  if (!report || rankMapDialog.open) return;
  const place = reportPlace(report);

  const link = document.createElement('a');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const query = report.coordinates ? `${report.coordinates.lat},${report.coordinates.lon}` : place;
  if (!query) return;
  rankMapDialog.dataset.reportId = String(report.id);
  rankMapTitle.textContent = place || 'Reported location';
  const base = 'https://www.google.com/maps';
  const map = document.createElement('iframe');
  map.title = 'Google Maps for ' + rankMapTitle.textContent;
  map.src = `${base}?${new URLSearchParams({ q: query, z: '15', output: 'embed' })}`;
  map.loading = 'lazy';
  map.allowFullscreen = true;
  link.href = `${base}/search/?${new URLSearchParams({ api: '1', query })}`;
  link.textContent = 'Open in Google Maps ↗';
  rankMap.replaceChildren(map, link);
  rankMapDialog.showModal();
}

rankDetailsLocation.addEventListener('click', () => openRankMap(selectedReport));
rankMapDialog.addEventListener('close', () => rankMap.replaceChildren());

function reportEvidence(report) {
  const uploads = Array.isArray(report.evidence) ? report.evidence : [];
  const isMedia = file => file && /^(image|video)\//.test(file.type) && (file instanceof Blob || /^\/api\/media\/\d+$/.test(file.url));
  const files = uploads.filter(isMedia);
  return !files.length && isMedia(report.media) ? [report.media] : files;
}

function reporterBadge(report) {
  const name = report.reporter?.name || 'Community reporter';
  const profile = document.createElement('span');
  profile.className = 'rank-reporter';
  const avatar = document.createElement('span');
  avatar.className = 'rank-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = Array.from(name)[0].toUpperCase();
  const photo = report.reporter?.photo;
  let photoUrl = typeof photo === 'string' && photo.startsWith('https://') ? photo : '';
  if (photo instanceof Blob && ['image/jpeg', 'image/png', 'image/webp'].includes(photo.type)) {
    if (!profileUrls.has(photo)) profileUrls.set(photo, URL.createObjectURL(photo));
    photoUrl = profileUrls.get(photo);
  }
  if (photoUrl) {
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.referrerPolicy = 'no-referrer';
    image.src = photoUrl;
    avatar.append(image);
  }
  profile.append(avatar, name);
  return profile;
}

function createRankPhotoSlider(photos) {
  const slider = document.createElement('div');
  slider.className = 'rank-photo-slider';
  slider.setAttribute('role', 'region');
  slider.setAttribute('aria-label', 'Report photos');
  slider.innerHTML = `<div class="rank-photo-stage"></div>
    <div class="rank-photo-controls">
      <button type="button" aria-label="Previous photo">‹</button>
      <span></span>
      <button type="button" aria-label="Next photo">›</button>
      <button type="button">Pause</button>
    </div>`;
  const stage = slider.querySelector('.rank-photo-stage');
  const count = slider.querySelector('.rank-photo-controls span');
  const [previous, next, toggle] = slider.querySelectorAll('button');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let paused = reducedMotion.matches;
  let hovered = false;
  let touchStart;

  function move(step) {
    current = (current + step + photos.length) % photos.length;
    photos.forEach((photo, index) => {
      const offset = (index - current + photos.length) % photos.length;
      photo.dataset.position = offset === 0 ? 'active' : offset === 1 ? 'next' : offset === photos.length - 1 ? 'previous' : 'off';
      photo.setAttribute('aria-hidden', String(offset !== 0));
    });
    count.textContent = (current + 1) + ' / ' + photos.length;
  }

  function updateToggle() {
    toggle.textContent = paused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-label', paused ? 'Play photo slideshow' : 'Pause photo slideshow');
  }

  stage.append(...photos);
  move(0);
  updateToggle();
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  toggle.addEventListener('click', () => { paused = !paused; updateToggle(); });
  slider.addEventListener('pointerenter', event => { hovered = event.pointerType === 'mouse'; });
  slider.addEventListener('pointerleave', () => { hovered = false; });
  stage.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') touchStart = event.clientX;
  });
  stage.addEventListener('pointercancel', () => { touchStart = undefined; });
  stage.addEventListener('pointerup', event => {
    if (touchStart === undefined) return;
    const distance = event.clientX - touchStart;
    touchStart = undefined;
    if (Math.abs(distance) > 35) move(distance < 0 ? 1 : -1);
  });
  const timer = setInterval(() => {
    if (!paused && !hovered && !document.hidden && !rankMapDialog.open && !slider.contains(document.activeElement)) move(1);
  }, 4000);
  stopPhotoRotation = () => clearInterval(timer);
  return slider;
}

function showProblemDetails(report) {
  stopPhotoRotation?.();
  stopPhotoRotation = undefined;
  if (rankMapDialog.open && rankMapDialog.dataset.reportId !== String(report?.id)) rankMapDialog.close();
  rankEvidence.replaceChildren();
  rankReporter.replaceChildren();
  evidenceUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
  rankDetailsContent.hidden = !report;
  rankDetailsEmpty.hidden = !!report;
  rankDetailsLocation.textContent = report ? reportPlace(report) || (report.coordinates ? 'View reported location' : '') : '';
  rankDetailsLocation.hidden = !rankDetailsLocation.textContent;
  rankDetails.textContent = report?.title || report?.description || report?.category || 'Problem details';
  rankDetailsDescription.textContent = report?.title ? report.description || '' : '';
  const reason = report?.riskAssessment?.reason;
  rankDetailsAssessment.hidden = !reason;
  rankDetailsAssessment.textContent = reason ? 'AI assessment: ' + reason : '';
  if (!report) return;
  rankReporter.append(reporterBadge(report));

  const files = reportEvidence(report);
  if (!files.length) {
    rankEvidence.textContent = 'No photos or videos attached to this report.';
    return;
  }
  const gallery = document.createElement('div');
  gallery.className = 'rank-gallery';
  const photos = [];
  files.forEach((file, index) => {
    const url = file instanceof Blob ? URL.createObjectURL(file) : file.url;
    if (file instanceof Blob) evidenceUrls.push(url);
    const isImage = file.type.startsWith('image/');
    const media = document.createElement(isImage ? 'img' : 'video');
    const label = `${isImage ? 'Photo' : 'Video'} ${index + 1} for ${rankDetails.textContent}`;
    if (isImage) media.alt = label;
    else {
      media.controls = true;
      media.preload = 'metadata';
      media.setAttribute('aria-label', label);
    }
    media.src = url;
    if (isImage) photos.push(media);
    else gallery.append(media);
  });
  if (photos.length > 1) rankEvidence.append(createRankPhotoSlider(photos));
  else if (photos.length) gallery.prepend(photos[0]);
  if (gallery.childElementCount) rankEvidence.append(gallery);
}

function closeRiskLeaderboard() {
  leaderboardRequest++;
  selectedReport = undefined;
  showProblemDetails(null);
  rankResults.replaceChildren();
  for (const url of profileUrls.values()) URL.revokeObjectURL(url);
  profileUrls.clear();
}

function renderLeaderboard() {
  const category = rankCategory.value;
  const areaReports = savedReports.filter(matchesRankArea);
  rankTopicsArea.textContent = `(${{ city: 'My City', state: 'My State', india: 'All Reports' }[rankArea]})`;
  for (const { categories, count } of rankTopics) {
    const total = areaReports.filter(report => categories.includes(report.category) ||
      categories.includes(report.categoryDetail)).length;
    count.textContent = reportLoadFailed ? '—' : `(${topicNumber.format(total)})`;
  }
  const reports = areaReports.filter(report => !category ||
    report.category === category || report.categoryDetail === category);
  renderRankRegions(reports);
  const pollution = reports.filter(report => pollutionCategories.includes(report.category));
  reports.sort((a, b) => riskScore(b) - riskScore(a) || weightedReportScore(b) - weightedReportScore(a) ||
    (b.createdAt || 0) - (a.createdAt || 0));
  const top = reports.slice(0, rankLimit);
  canShowMoreReports = top.length < reports.length;
  const showing = `Showing ${top.length} of ${reports.length} open reports in this area.`;
  if (reportLoadFailed) rankDescription.textContent = 'Reports could not be loaded. Reopen the leaderboard to retry.';
  else rankDescription.textContent = `Reported issues and their risk levels. ${showing}`;

  rankSummary.replaceChildren(...[
    ['Total reports', reports.length],
    ['Critical risk', reports.filter(report => report.risk === 'Critical').length],
    ['High risk', reports.filter(report => report.risk === 'High').length],
    ['Pollution-related', pollution.length]
  ].map(([label, value]) => {
    const card = document.createElement('div');
    const count = document.createElement('strong');
    count.textContent = value;
    card.append(count, label);
    return card;
  }));

  const nextSelection = top.find(report => selectedReport && report.id === selectedReport.id);
  if (JSON.stringify(nextSelection) !== JSON.stringify(selectedReport)) showProblemDetails(nextSelection);
  selectedReport = nextSelection;
  if (!top.length) {
    rankResults.textContent = category ? 'No reports in this category and area.' : 'No reports in this area.';
    return;
  }
  const list = document.createElement('ol');
  top.forEach((report, index) => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-controls', 'rank-details');
    button.setAttribute('aria-pressed', String(report === selectedReport));
    const rank = document.createElement('span');
    rank.className = 'rank-position';
    rank.textContent = '#' + (index + 1);
    const info = document.createElement('span');
    const problem = document.createElement('strong');
    problem.textContent = report.title || report.description || report.category;
    const detail = document.createElement('small');
    detail.textContent = reportPlace(report) || 'Location unavailable';
    info.append(reporterBadge(report), detail, problem);
    const risk = document.createElement('span');
    risk.className = 'rank-risk';
    risk.dataset.level = riskScore(report);
    const score = report.riskAssessment?.score;
    risk.textContent = riskLevels[riskScore(report)] + (Number.isInteger(score) ? ' · ' + score + '/10' : '');
    if (report.riskAssessment?.reason) risk.title = report.riskAssessment.reason;
    const arrow = document.createElement('span');
    arrow.className = 'rank-row-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '›';
    button.append(rank, info, risk, arrow);
    button.addEventListener('click', () => {
      if (report !== selectedReport) {
        list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        selectedReport = report;
        showProblemDetails(report);
      }
      rankDetails.focus({ preventScroll: true });
      if (matchMedia('(max-width: 620px)').matches) {
        rankDetails.scrollIntoView({ block: 'start' });
      }
    });
    row.append(button);
    list.append(row);
  });
  rankResults.replaceChildren(list);
}

for (const button of rankAreaButtons) {
  button.addEventListener('click', () => {
    rankArea = button.dataset.rankArea;
    rankLimit = rankPageSize;
    for (const areaButton of rankAreaButtons) {
      areaButton.setAttribute('aria-pressed', String(areaButton === button));
    }
    renderLeaderboard();
  });
}
rankCategory.addEventListener('change', () => {
  rankLimit = rankPageSize;
  renderLeaderboard();
});
rankResults.addEventListener('scroll', () => {
  if (!canShowMoreReports || rankResults.scrollHeight - rankResults.scrollTop - rankResults.clientHeight > 200) return;
  const scrollTop = rankResults.scrollTop;
  rankLimit += rankPageSize;
  renderLeaderboard();
  rankResults.scrollTop = scrollTop;
}, {passive:true});

async function openRiskLeaderboard(loadReports) {
  const request = ++leaderboardRequest;
  const reports = await loadReports().catch(() => null);
  if (request !== leaderboardRequest) return;
  if (reports === null && savedReports.length) return false;
  savedReports = reports ?? [];
  reportLoadFailed = reports === null;
  renderLeaderboard();
  return reports !== null;
}

function loadLeaderboard() {
  return openRiskLeaderboard(async () => {
    const reports = await loadSharedReports();
    return reports.filter(report => report.visibility !== 'private' && report.status !== 'resolved');
  });
}

rankRefresh.addEventListener('click', async () => {
  rankRefresh.disabled = true;
  try {
    if (await loadLeaderboard() === false) rankDescription.textContent = 'Could not refresh the leaderboard. Try again.';
  } finally {
    rankRefresh.disabled = false;
  }
});

document.addEventListener('DOMContentLoaded', () => {
  loadRankLocation();
  loadLeaderboard();
  subscribeToReports(loadLeaderboard, 15000);
});
window.addEventListener('ebfk-account-change', () => { loadRankLocation(); renderLeaderboard(); });
window.addEventListener('pagehide', closeRiskLeaderboard);
window.addEventListener('pageshow', event => {
  if (event.persisted) loadLeaderboard();
});
