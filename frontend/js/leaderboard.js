const riskLevels = ['Unrated', 'Low', 'Medium', 'High', 'Critical'];
const pollutionCategories = ['Air pollution', 'Water pollution', 'Noise pollution', 'Waste'];
const rankAreaButtons = document.querySelectorAll('[data-rank-area]');
const rankCategory = document.querySelector('#rank-category');
const rankDescription = document.querySelector('#rank-description');
const rankResults = document.querySelector('#ranking');
const rankMore = document.querySelector('#rank-more');
const rankSummary = document.querySelector('#rank-summary');
const rankMap = document.querySelector('#rank-map');
const rankDetails = document.querySelector('#rank-details-heading');
const rankDetailsContent = document.querySelector('#rank-details-content');
const rankDetailsEmpty = document.querySelector('#rank-details-empty');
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
let showDemo = false;
let leaderboardRequest = 0;
let selectedReport;
const rankPageSize = 100;
let rankLimit = rankPageSize;
let rankArea = 'city';
let rankCity = 'Patna';
let rankState = 'Bihar';
const indianRegions = 'Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|Andaman and Nicobar Islands|Chandigarh|Dadra and Nagar Haveli and Daman and Diu|Delhi|Jammu and Kashmir|Ladakh|Lakshadweep|Puducherry'.split('|');
const areaKey = value => String(value ?? '').trim().toLowerCase().replaceAll('&','and').replace(/\s+/g,' ');

function loadRankLocation() {
  rankCity = 'Patna';
  rankState = 'Bihar';
  try {
    const email = getSignedInAccountEmail();
    const profile = email ? JSON.parse(localStorage.getItem(accountKey(email))) : null;
    rankCity = profile?.city?.trim() || rankCity;
    rankState = profile?.state?.trim() || rankState;
  } catch {}
  document.querySelector('[data-rank-area="city"] small').textContent = rankCity;
  document.querySelector('[data-rank-area="state"] small').textContent = rankState;
}

function summarizeRankRegions(reports, byState) {
  const groups = new Map();
  const add = name => {
    const key = areaKey(name);
    if (!groups.has(key)) groups.set(key,{name,total:0,critical:0,high:0,categories:new Map()});
    return groups.get(key);
  };
  if (byState) indianRegions.forEach(add);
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
  const city = areaKey(report.city);
  const state = areaKey(report.state);
  const withinState = state ? state === areaKey(rankState) : city === areaKey(rankCity);
  return withinState && (rankArea === 'state' || city === areaKey(rankCity));
}

function weightedReportScore(report) {
  const likes = Math.max(0, Number(report.likeCount) || 0);
  const score = report.riskAssessment?.score ?? [0,1,4,7,9][riskScore(report)];
  return score * 8 + 20 * (likes / (likes + 20));
}

function riskScore(report) {
  return Math.max(0, riskLevels.indexOf(report.risk));
}

function renderMap(report) {
  rankMap.replaceChildren();
  if (!report) return;
  const labels = new Map();
  for (const part of [report.location, report.city, report.state]) {
    const label = part?.trim();
    if (label && !labels.has(label.toLowerCase())) labels.set(label.toLowerCase(), label);
  }
  const place = [...labels.values()].join(', ');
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
  const isMedia = file => file && /^(image|video)\//.test(file.type) && (file instanceof Blob || /^\/api\/media\/\d+$/.test(file.url));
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
  const reason = report?.riskAssessment?.reason;
  rankDetailsAssessment.hidden = !reason;
  rankDetailsAssessment.textContent = reason ? 'AI assessment: ' + reason : '';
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
    const url = file instanceof Blob ? URL.createObjectURL(file) : file.url;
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
  renderRankRegions(reports);
  const pollution = reports.filter(report => pollutionCategories.includes(report.category));
  reports.sort((a, b) => riskScore(b) - riskScore(a) || weightedReportScore(b) - weightedReportScore(a) ||
    (b.createdAt || 0) - (a.createdAt || 0));
  const top = reports.slice(0, rankLimit);
  rankMore.hidden = top.length === reports.length;
  const showing = `Showing ${top.length} of ${reports.length} open reports in this area.`;
  if (showDemo) rankDescription.textContent = `Illustrative Patna reports with approximate map pins. ${showing}`;
  else if (reportLoadFailed) rankDescription.textContent = 'Saved reports could not be loaded. Reopen the leaderboard to retry.';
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

  const nextSelection = top.find(report => selectedReport && report.id === selectedReport.id)
    ?? (showDemo ? top[0] : undefined);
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
    const location = report.location?.trim();
    const city = report.city?.trim();
    const distinctCity = location?.toLowerCase() === city?.toLowerCase() ? '' : city;
    detail.textContent = [location, distinctCity, report.category].filter(Boolean).join(' · ');
    info.append(problem, detail, reporterBadge(report));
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
rankMore.addEventListener('click', () => {
  const firstNewReport = rankLimit;
  rankLimit += rankPageSize;
  renderLeaderboard();
  rankResults.querySelectorAll('button')[firstNewReport]?.focus();
});

async function openRiskLeaderboard(loadReports) {
  const request = ++leaderboardRequest;
  const reports = await loadReports().catch(() => null);
  if (request !== leaderboardRequest) return;
  if (reports === null && savedReports.length) return;
  savedReports = reports ?? [];
  reportLoadFailed = reports === null;
  showDemo = !sharedReportsEnabled && !reportLoadFailed && savedReports.length === 0;
  renderLeaderboard();
}

function loadLeaderboard() {
  return openRiskLeaderboard(async () => {
    const reports = await (sharedReportsEnabled ? loadSharedReports() : useReports('readonly', store => store.getAll()));
    return reports.filter(report => report.visibility !== 'private' && report.status !== 'resolved');
  });
}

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
