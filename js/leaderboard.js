const riskLevels = ['Unrated', 'Low', 'Medium', 'High', 'Critical'];
const pollutionCategories = ['Air pollution', 'Water pollution', 'Noise pollution', 'Waste'];
const rankAreaButtons = document.querySelectorAll('[data-rank-area]');
const rankCategory = document.querySelector('#rank-category');
const rankDescription = document.querySelector('#rank-description');
const rankResults = document.querySelector('#ranking');
const rankSummary = document.querySelector('#rank-summary');
const rankMap = document.querySelector('#rank-map');
const rankDetails = document.querySelector('#rank-details-heading');
const rankDetailsContent = document.querySelector('#rank-details-content');
const rankDetailsEmpty = document.querySelector('#rank-details-empty');
const rankDetailsDescription = document.querySelector('#rank-details-description');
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
let showDemo = false;
let leaderboardRequest = 0;
let selectedReport;
let rankArea = 'city';

const demoLocations = [
  ['Boring Road', 25.6133, 85.1129], ['Ashok Rajpath', 25.6212, 85.1646],
  ['Kankarbagh', 25.5962, 85.1518], ['Bailey Road', 25.6062, 85.0818],
  ['Rajendra Nagar', 25.6069, 85.1638], ['Gandhi Maidan', 25.6198, 85.1439],
  ['Patliputra Colony', 25.6304, 85.1131], ['Anisabad', 25.5921, 85.0926],
  ['Digha', 25.6511, 85.1039], ['Danapur', 25.6371, 85.0475]
];
const demoProblems = [
  ['Roads', 'Deep potholes along the main road'], ['Waste', 'Uncollected roadside garbage'],
  ['Water', 'Waterlogging near a crossing'], ['Air pollution', 'Smoke from open waste burning'],
  ['Streetlights', 'Dark stretch near a pedestrian crossing'], ['Water pollution', 'Discharge into a roadside drain'],
  ['Noise pollution', 'Persistent late-night construction noise'], ['Roads', 'Damaged pavement near a junction'],
  ['Air pollution', 'Construction dust affecting nearby homes'], ['Water', 'Blocked stormwater drain']
];
const demoReports = demoLocations.flatMap(([location, lat, lon], area) =>
  demoProblems.map(([category, description], index) => ({
    location, coordinates: { lat, lon }, category, description, city: 'Patna', state: 'Bihar',
    risk: riskLevels[4 - ((area * 3 + index) % 4)]
  }))
);

function currentReports() {
  return showDemo ? demoReports : savedReports;
}

function matchesRankArea(report) {
  if (rankArea === 'india') return true;
  const city = report.city?.trim().toLowerCase();
  const state = report.state?.trim().toLowerCase();
  const inBihar = state ? state === 'bihar' : city === 'patna';
  return inBihar && (rankArea === 'state' || city === 'patna');
}

function riskScore(report) {
  return Math.max(0, riskLevels.indexOf(report.risk));
}

function renderMap(report) {
  rankMap.replaceChildren();
  if (!report) return;
  const place = [report.location, report.city, report.state].filter(Boolean).join(', ');
  const title = document.createElement('p');
  title.className = 'rank-map-place';
  title.textContent = place;
  rankMap.append(title);

  const link = document.createElement('a');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const query = report.coordinates ? `${report.coordinates.lat},${report.coordinates.lon}` : place;
  const base = 'https://www.google.com/maps';
  const map = document.createElement('iframe');
  map.title = `Google Maps location for ${place}`;
  map.src = `${base}?${new URLSearchParams({ q: query, z: '15', output: 'embed' })}`;
  map.loading = 'lazy';
  map.allowFullscreen = true;
  link.href = `${base}/search/?${new URLSearchParams({ api: '1', query })}`;
  link.textContent = 'Open in Google Maps ↗';
  rankMap.append(map, link);
}

function reportEvidence(report) {
  const uploads = Array.isArray(report.evidence) ? report.evidence : [];
  const isMedia = file => file instanceof Blob && /^(image|video)\//.test(file.type);
  const files = uploads.filter(isMedia);
  return !files.length && isMedia(report.media) ? [report.media] : files;
}

function reporterBadge(report) {
  const name = report.reporter?.name || (showDemo ? 'Patna demo' : 'Community reporter');
  const profile = document.createElement('span');
  profile.className = 'rank-reporter';
  const avatar = document.createElement('span');
  avatar.className = 'rank-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = Array.from(name)[0].toUpperCase();
  const photo = report.reporter?.photo;
  if (photo instanceof Blob && ['image/jpeg', 'image/png', 'image/webp'].includes(photo.type)) {
    if (!profileUrls.has(photo)) profileUrls.set(photo, URL.createObjectURL(photo));
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = profileUrls.get(photo);
    avatar.append(image);
  }
  profile.append(avatar, name);
  return profile;
}

function showProblemDetails(report) {
  rankEvidence.replaceChildren();
  rankReporter.replaceChildren();
  evidenceUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
  rankDetailsContent.hidden = !report;
  rankDetailsEmpty.hidden = !!report;
  rankDetails.textContent = report?.title || report?.description || report?.category || 'Problem details';
  rankDetailsDescription.textContent = report?.title ? report.description || '' : '';
  renderMap(report);
  if (!report) return;
  rankReporter.append(reporterBadge(report));

  const files = reportEvidence(report);
  if (!files.length) {
    rankEvidence.textContent = 'No photos or videos attached to this report.';
    return;
  }
  const gallery = document.createElement('div');
  gallery.className = 'rank-gallery';
  files.forEach((file, index) => {
    const url = URL.createObjectURL(file);
    evidenceUrls.push(url);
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
    gallery.append(media);
  });
  rankEvidence.append(gallery);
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
  const areaReports = currentReports().filter(matchesRankArea);
  rankTopicsArea.textContent = `(${{ city: 'My City', state: 'My State', india: 'India' }[rankArea]})`;
  for (const { categories, count } of rankTopics) {
    const total = areaReports.filter(report => categories.includes(report.category) ||
      categories.includes(report.categoryDetail)).length;
    count.textContent = reportLoadFailed ? '—' : `(${topicNumber.format(total)})`;
  }
  const reports = areaReports.filter(report => !category ||
    report.category === category || report.categoryDetail === category);
  const pollution = reports.filter(report => pollutionCategories.includes(report.category));
  reports.sort((a, b) => riskScore(b) - riskScore(a) || (b.createdAt || 0) - (a.createdAt || 0));
  const top = reports.slice(0, 100);
  const showing = `Showing ${top.length} of ${reports.length} reports in this area.`;
  if (showDemo) rankDescription.textContent = `Illustrative Patna reports with approximate map pins. ${showing}`;
  else if (reportLoadFailed) rankDescription.textContent = 'Saved reports could not be loaded. Reopen the leaderboard to retry.';
  else rankDescription.textContent = `Reports saved on this device. Risk is selected by the reporter. ${showing}`;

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

  const nextSelection = top.includes(selectedReport) ? selectedReport
    : showDemo ? top[0] : undefined;
  if (nextSelection !== selectedReport) showProblemDetails(nextSelection);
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
    rank.textContent = index + 1;
    const info = document.createElement('span');
    const problem = document.createElement('strong');
    problem.textContent = report.title || report.description || report.category;
    const detail = document.createElement('small');
    detail.textContent = [report.location, report.city, report.category].filter(Boolean).join(' · ');
    info.append(problem, detail, reporterBadge(report));
    const risk = document.createElement('span');
    risk.className = 'rank-risk';
    risk.dataset.level = riskScore(report);
    risk.textContent = riskLevels[riskScore(report)];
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
    for (const areaButton of rankAreaButtons) {
      areaButton.setAttribute('aria-pressed', String(areaButton === button));
    }
    renderLeaderboard();
  });
}
rankCategory.addEventListener('change', renderLeaderboard);

async function openRiskLeaderboard(loadReports) {
  const request = ++leaderboardRequest;
  selectedReport = undefined;
  rankDescription.textContent = 'Loading saved reports…';
  rankResults.replaceChildren();
  rankSummary.replaceChildren();
  showProblemDetails(null);
  const reports = await loadReports().catch(() => null);
  if (request !== leaderboardRequest) return;
  savedReports = reports ?? [];
  reportLoadFailed = reports === null;
  showDemo = !reportLoadFailed && savedReports.length === 0;
  renderLeaderboard();
}

function loadLeaderboard() {
  return openRiskLeaderboard(async () => {
    const reports = await useReports('readonly', store => store.getAll());
    return reports.filter(report => report.visibility !== 'private');
  });
}

document.addEventListener('DOMContentLoaded', loadLeaderboard);
window.addEventListener('pagehide', closeRiskLeaderboard);
window.addEventListener('pageshow', event => {
  if (event.persisted) loadLeaderboard();
});
