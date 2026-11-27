const riskLevels = ['Unrated', 'Low', 'Medium', 'High', 'Critical'];
const pollutionCategories = ['Air pollution', 'Water pollution', 'Noise pollution', 'Waste'];
const rankAreaButtons = document.querySelectorAll('[data-rank-area]');
const rankStateFilter = document.querySelector('#rank-state-filter');
const rankCityFilter = document.querySelector('#rank-city-filter');
const rankCategory = document.querySelector('#rank-category');
const rankDescription = document.querySelector('#rank-description');
const rankResults = document.querySelector('#ranking');
const rankResolvedResults = document.querySelector('#ranking-resolved');
const rankOpenCount = document.querySelector('#rank-open-count');
const rankResolvedCount = document.querySelector('#rank-resolved-count');
const rankRefresh = document.querySelector('#rank-refresh');
const rankSummary = document.querySelector('#rank-summary');
const rankMap = document.querySelector('#rank-map');
const rankMapDialog = document.querySelector('#rank-map-dialog');
const rankMapTitle = document.querySelector('#rank-map-title');
const rankDetailsDialog = document.querySelector('#rank-details-dialog');
const rankDetails = document.querySelector('#rank-details-heading');
const rankDetailsContent = document.querySelector('#rank-details-content');
const rankDetailsLocation = document.querySelector('#rank-details-location');
const rankDetailsDescription = document.querySelector('#rank-details-description');
const rankDetailsAssessment = document.querySelector('#rank-details-assessment');
const rankDetailsRisk = document.querySelector('#rank-details-risk');
const rankDetailsStatus = document.querySelector('#rank-details-status');
const rankDetailsResolution = document.querySelector('#rank-details-resolution');
const rankDetailsFeedLink = document.querySelector('#rank-details-feed-link');
const rankEvidenceHeading = document.querySelector('#rank-evidence-heading');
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
let savedResolvedReports = [];
let reportLoadFailed = false;
let leaderboardRequest = 0;
let selectedReport;
let stopPhotoRotation;
const rankPageSize = 100;
let rankLimit = rankPageSize;
let resolvedLimit = rankPageSize;
let canShowMoreReports = false;
let canShowMoreResolved = false;
let rankArea = 'india';
let rankCity = '';
let rankState = '';
const areaKey = value => String(value ?? '').trim().toLowerCase().replaceAll('&', 'and').replace(/\s+/g, ' ');

function canonicalStateName(rawState) {
  const trimmed = String(rawState ?? '').trim();
  if (!trimmed) return '';
  return window.EbfkLocations?.resolveState(trimmed) || trimmed;
}

function canonicalCityName(rawCity, rawState) {
  const trimmed = String(rawCity ?? '').trim();
  if (!trimmed) return '';
  const norm = window.EbfkLocations?.normalizeLocation(trimmed, rawState);
  return norm?.city || trimmed;
}

function cityBelongsToDifferentState(cityName, stateName) {
  if (!window.EbfkLocations || !cityName || !stateName) return false;
  const canonicalState = canonicalStateName(stateName);
  const canonicalCity = canonicalCityName(cityName, canonicalState);
  const citiesInState = window.EbfkLocations.getCities(canonicalState);
  if (citiesInState.some(c => areaKey(c) === areaKey(canonicalCity))) return false;
  const otherState = window.EbfkLocations.findStateForCity(canonicalCity);
  return Boolean(otherState && areaKey(otherState) !== areaKey(canonicalState));
}

function readFallbackProfile() {
  const acct = window.getCommunityAccount?.();
  if (acct) return acct;
  try {
    const email = sessionStorage.getItem('ebfk-public:signed-in-email') || localStorage.getItem('ebfk-public:signed-in-email');
    if (email) {
      return JSON.parse(localStorage.getItem('ebfk-public:account:' + email) || 'null');
    }
  } catch {}
  return null;
}

function loadRankLocation() {
  const profile = readFallbackProfile();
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

function setFilterOptions(select, values, allLabel) {
  if (!select) return;
  const previous = select.value;
  const options = [...new Set(values.map(v => v?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  select.replaceChildren(new Option(allLabel, ''), ...options.map(value => new Option(value, value)));
  const matched = options.find(opt => areaKey(opt) === areaKey(previous));
  select.value = matched || '';
  window.syncCustomDropdown?.(select);
}

function syncLocationDropdowns() {
  const allCombined = [...savedReports, ...savedResolvedReports];
  setFilterOptions(rankStateFilter, allCombined.map(r => canonicalStateName(r.state)), 'All states');
  const selectedStateKey = areaKey(canonicalStateName(rankStateFilter?.value));
  const cityPool = allCombined
    .filter(r => !selectedStateKey || (areaKey(canonicalStateName(r.state)) === selectedStateKey && !cityBelongsToDifferentState(r.city, selectedStateKey)))
    .map(r => canonicalCityName(r.city, r.state));
  setFilterOptions(rankCityFilter, cityPool, 'All cities');
}

function summarizeRankRegions(reports, byState, expectedState = '') {
  const groups = new Map();
  const add = name => {
    const key = areaKey(name);
    if (!groups.has(key)) groups.set(key, { name, total: 0, critical: 0, high: 0, categories: new Map() });
    return groups.get(key);
  };
  for (const report of reports) {
    const cleanState = canonicalStateName(report.state);
    const name = byState ? cleanState : canonicalCityName(report.city, cleanState);
    if (!name) continue;
    if (!byState && expectedState) {
      if (areaKey(cleanState) !== areaKey(expectedState)) continue;
      if (cityBelongsToDifferentState(name, expectedState)) continue;
    }
    const group = add(name);
    group.total++;
    if (report.risk === 'Critical') {
      group.critical++;
      const category = report.categoryDetail || report.category || 'Other';
      group.categories.set(category, (group.categories.get(category) || 0) + 1);
    }
    if (report.risk === 'High') group.high++;
  }
  return [...groups.values()].sort((a, b) => b.critical - a.critical || b.high - a.high || b.total - a.total || a.name.localeCompare(b.name));
}

function renderRankRegions(reports) {
  const panel = document.querySelector('#rank-regions');
  const list = document.querySelector('#rank-region-list');
  const selectedCity = rankCityFilter?.value || '';
  panel.hidden = rankArea === 'city' || Boolean(selectedCity) || reportLoadFailed;
  if (panel.hidden) return;
  const chosenState = canonicalStateName(rankStateFilter?.value || '');
  const activeState = chosenState || (rankArea !== 'india' ? canonicalStateName(rankState) : '');
  const byState = !activeState;
  document.querySelector('#rank-regions-title').textContent = byState
    ? 'States and territories by critical reports'
    : 'Cities in ' + activeState + ' by critical reports';
  const rows = summarizeRankRegions(reports, byState, activeState);
  list.replaceChildren(...rows.map(group => {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = group.name;
    const detail = document.createElement('span');
    const primary = [...group.categories].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    detail.textContent = group.total
      ? group.critical + ' critical · ' + group.high + ' high · ' + group.total + ' total' + (primary ? ' · Top critical issue: ' + primary[0] : '')
      : 'No reports';
    item.append(name, detail);
    return item;
  }));
  if (!rows.length) list.textContent = byState ? 'No state reports yet.' : `No city reports in ${activeState} yet.`;
}

function matchesRankFilters(report) {
  const cleanState = canonicalStateName(report.state);
  const cleanCity = canonicalCityName(report.city, cleanState);
  const city = areaKey(cleanCity);
  const state = areaKey(cleanState);
  const targetState = areaKey(canonicalStateName(rankState));
  const targetCity = areaKey(canonicalCityName(rankCity, rankState));
  if (rankArea === 'state') {
    if (!targetState || state !== targetState) return false;
  } else if (rankArea === 'city') {
    if (!targetCity || city !== targetCity || (targetState && state && state !== targetState)) return false;
  }
  const chosenState = areaKey(canonicalStateName(rankStateFilter?.value));
  const chosenCity = areaKey(canonicalCityName(rankCityFilter?.value, rankStateFilter?.value || cleanState));
  if (chosenState && state !== chosenState) return false;
  if (chosenCity && city !== chosenCity) return false;
  return true;
}

function weightedReportScore(report) {
  const likes = Math.max(0, Number(report.likeCount) || 0);
  const score = report.riskAssessment?.score ?? [0, 1, 4, 7, 9][riskScore(report)];
  return score * 8 + 20 * (likes / (likes + 20));
}

function riskScore(report) {
  return Math.max(0, riskLevels.indexOf(report.risk));
}

function sortByRisk(list, resolved = false) {
  return [...list].sort((a, b) =>
    riskScore(b) - riskScore(a) ||
    weightedReportScore(b) - weightedReportScore(a) ||
    (resolved
      ? ((b.resolvedData?.resolvedAt || b.createdAt || 0) - (a.resolvedData?.resolvedAt || a.createdAt || 0))
      : ((b.createdAt || 0) - (a.createdAt || 0)))
  );
}

function reportPlace(report) {
  const labels = new Map();
  for (const part of [report.location, report.city, report.state]) {
    const label = part?.trim();
    if (label && !labels.has(label.toLowerCase())) labels.set(label.toLowerCase(), label);
  }
  return [...labels.values()].join(', ');
}

function formatDate(timestamp) {
  if (!timestamp) return 'Recently';
  const date = new Date(Number(timestamp));
  if (isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

let rankMapSession = 0;
let rankMapHandle = null;

function openRankMap(report) {
  if (!report || rankMapDialog.open) return;
  const session = ++rankMapSession;
  rankMapHandle?.destroy();
  rankMapHandle = null;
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

  if (window.EbfkGoogleMaps) {
    const viewerBox = document.createElement('div');
    viewerBox.className = 'ebfk-gmap-viewer';
    window.EbfkGoogleMaps.mountViewerMap(viewerBox, {
      lat: report.coordinates?.lat,
      lon: report.coordinates?.lon,
      address: place,
      onAuthError() {
        if (session !== rankMapSession || !rankMapDialog.open) return;
        viewerBox.remove();
        if (!map.isConnected) rankMap.prepend(map);
        map.hidden = false;
      }
    }).then(handle => {
      if (session !== rankMapSession || !rankMapDialog.open) {
        handle?.destroy();
        return;
      }
      if (handle) {
        rankMapHandle = handle;
        map.hidden = true;
        rankMap.prepend(viewerBox);
      }
    }).catch(() => {});
  }
}

rankDetailsLocation.addEventListener('click', () => openRankMap(selectedReport));
rankMapDialog.addEventListener('close', () => {
  rankMapSession++;
  rankMapHandle?.destroy();
  rankMapHandle = null;
  rankMap.replaceChildren();
});
rankDetailsDialog?.addEventListener('close', () => {
  stopPhotoRotation?.();
  stopPhotoRotation = undefined;
});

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

function showProblemDetails(report, { openModal = false } = {}) {
  stopPhotoRotation?.();
  stopPhotoRotation = undefined;
  if (rankMapDialog.open && rankMapDialog.dataset.reportId !== String(report?.id)) rankMapDialog.close();
  rankEvidence.replaceChildren();
  rankReporter.replaceChildren();
  if (rankDetailsResolution) rankDetailsResolution.replaceChildren();
  evidenceUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
  rankDetailsContent.hidden = !report;
  if (!report) {
    if (rankDetailsRisk) rankDetailsRisk.hidden = true;
    if (rankDetailsStatus) rankDetailsStatus.hidden = true;
    if (rankDetailsLocation) rankDetailsLocation.hidden = true;
    if (rankDetailsResolution) rankDetailsResolution.hidden = true;
    if (rankDetailsFeedLink) rankDetailsFeedLink.hidden = true;
    return;
  }

  const isResolved = report.status === 'resolved';
  const riskInfo = typeof window.getReportRiskInfo === 'function'
    ? window.getReportRiskInfo(report)
    : {
        level: riskScore(report),
        label: riskLevels[riskScore(report)] + (Number.isInteger(report.riskAssessment?.score) ? ' · ' + report.riskAssessment.score + '/10' : ''),
        explanation: report.riskAssessment?.reason || '',
        isPending: report.riskAssessment?.status === 'pending'
      };
  const level = riskInfo.level;

  if (rankDetailsRisk) {
    rankDetailsRisk.textContent = riskInfo.label;
    rankDetailsRisk.dataset.level = level;
    rankDetailsRisk.hidden = false;
  }

  if (rankDetailsStatus) {
    rankDetailsStatus.textContent = isResolved ? '✓ Resolved' : 'Open Issue';
    rankDetailsStatus.classList.toggle('is-resolved', isResolved);
    rankDetailsStatus.hidden = false;
  }

  const placeText = reportPlace(report) || (report.coordinates ? 'View reported location' : '');
  rankDetailsLocation.textContent = placeText ? '📍 ' + placeText : '';
  rankDetailsLocation.hidden = !placeText;
  rankDetails.textContent = report.title || report.description || report.category || 'Problem details';
  rankDetailsDescription.textContent = report.title ? report.description || '' : '';

  rankDetailsAssessment.hidden = !riskInfo.explanation;
  rankDetailsAssessment.dataset.level = String(level);
  rankDetailsAssessment.replaceChildren();
  if (riskInfo.explanation) {
    const strong = document.createElement('strong');
    strong.textContent = riskInfo.isPending ? 'Risk Check: ' : 'Risk Reason: ';
    rankDetailsAssessment.append(strong, riskInfo.explanation);
  }
  rankReporter.append(reporterBadge(report));

  if (rankDetailsResolution) {
    if (isResolved) {
      const boxTitle = document.createElement('h3');
      boxTitle.textContent = 'Resolution Verification Details';
      const meta = document.createElement('div');
      meta.className = 'rank-resolution-meta';
      const solvedBy = document.createElement('span');
      const strongAuth = document.createElement('strong');
      strongAuth.textContent = report.resolvedData?.solvedBy || 'Municipal Authority';
      solvedBy.append('Solved by: ', strongAuth);
      const dateSpan = document.createElement('span');
      dateSpan.textContent = 'Resolved on: ' + formatDate(report.resolvedData?.resolvedAt || report.updatedAt);
      meta.append(solvedBy, dateSpan);

      const notes = document.createElement('p');
      notes.style.cssText = 'margin:0 0 .7rem;font-size:.9rem;color:#bed2c0;line-height:1.45;';
      notes.textContent = report.resolvedData?.remarks || 'Problem fixed and proof verified.';

      rankDetailsResolution.append(boxTitle, meta, notes);

      const beforeUrl = reportEvidence(report).find(f => f.type?.startsWith('image/'))?.url || report.evidence?.[0]?.url || '';
      const afterUrl = report.resolvedData?.afterImage || '';
      if (beforeUrl || afterUrl) {
        const duo = document.createElement('div');
        duo.className = 'rank-resolution-duo';
        if (beforeUrl) {
          const wrapB = document.createElement('div');
          wrapB.className = 'rank-resolution-shot';
          const imgB = document.createElement('img');
          imgB.src = beforeUrl;
          imgB.alt = 'Before photo';
          const tagB = document.createElement('span');
          tagB.className = 'tag-before';
          tagB.textContent = 'Before';
          wrapB.append(imgB, tagB);
          duo.append(wrapB);
        }
        if (afterUrl) {
          const wrapA = document.createElement('div');
          wrapA.className = 'rank-resolution-shot';
          const imgA = document.createElement('img');
          imgA.src = afterUrl;
          imgA.alt = 'After proof photo';
          const tagA = document.createElement('span');
          tagA.className = 'tag-after';
          tagA.textContent = 'After';
          wrapA.append(imgA, tagA);
          duo.append(wrapA);
        }
        rankDetailsResolution.append(duo);
      }
      rankDetailsResolution.hidden = false;
    } else {
      rankDetailsResolution.hidden = true;
    }
  }

  if (rankDetailsFeedLink) {
    rankDetailsFeedLink.href = isResolved ? `resolve.html#resolved-${report.id}` : `explore.html#report-${report.id}`;
    rankDetailsFeedLink.textContent = isResolved ? 'View in Resolved Feed →' : 'View in City Problems →';
    rankDetailsFeedLink.hidden = false;
  }

  const files = reportEvidence(report);
  if (rankEvidenceHeading) {
    rankEvidenceHeading.hidden = isResolved && files.length <= 1;
  }
  if (!files.length) {
    if (!isResolved) rankEvidence.textContent = 'No photos or videos attached to this report.';
  } else if (!(isResolved && files.length === 1 && files[0].type?.startsWith('image/'))) {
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

  if (openModal && rankDetailsDialog) {
    window.renderIcons?.(rankDetailsDialog);
    if (!rankDetailsDialog.open) rankDetailsDialog.showModal();
    rankDetails.focus({ preventScroll: true });
  }
}

function renderRankingList({ container, items, emptyMessage, isResolved = false }) {
  if (!container) return;
  if (!items.length) {
    container.textContent = emptyMessage;
    return;
  }
  const list = document.createElement('ol');
  items.forEach((report, index) => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-pressed', String(Boolean(selectedReport && selectedReport.id === report.id && Boolean(selectedReport.status === 'resolved') === isResolved)));

    const rank = document.createElement('span');
    rank.className = 'rank-position';
    rank.textContent = '#' + (index + 1);

    const info = document.createElement('span');
    const problem = document.createElement('strong');
    problem.textContent = report.title || report.description || report.category;

    const riskInfo = typeof window.getReportRiskInfo === 'function' ? window.getReportRiskInfo(report) : null;
    const riskSummaryText = riskInfo?.explanation || report.riskAssessment?.reason || '';

    const detail = document.createElement('small');
    const placeStr = reportPlace(report) || 'Location unavailable';
    detail.textContent = isResolved
      ? `${placeStr} · ✓ ${report.resolvedData?.solvedBy || 'Resolved'}`
      : placeStr;

    info.append(reporterBadge(report), detail, problem);
    if (riskSummaryText) {
      const riskPreview = document.createElement('small');
      riskPreview.className = 'rank-risk-snippet';
      riskPreview.textContent = riskSummaryText;
      info.append(riskPreview);
    }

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
      document.querySelectorAll('#ranking [aria-pressed="true"], #ranking-resolved [aria-pressed="true"]').forEach(el => {
        el.setAttribute('aria-pressed', 'false');
      });
      button.setAttribute('aria-pressed', 'true');
      selectedReport = report;
      showProblemDetails(report, { openModal: true });
    });

    row.append(button);
    list.append(row);
  });
  container.replaceChildren(list);
}

function closeRiskLeaderboard() {
  leaderboardRequest++;
  selectedReport = undefined;
  showProblemDetails(null);
  if (rankDetailsDialog?.open) rankDetailsDialog.close();
  rankResults?.replaceChildren();
  rankResolvedResults?.replaceChildren();
  for (const url of profileUrls.values()) URL.revokeObjectURL(url);
  profileUrls.clear();
}

function renderLeaderboard() {
  const category = rankCategory.value;
  const openAreaReports = savedReports.filter(matchesRankFilters);
  const resolvedAreaReports = savedResolvedReports.filter(matchesRankFilters);

  const activeStateText = rankCityFilter?.value || rankStateFilter?.value ||
    { city: 'My City', state: 'My State', india: 'All Reports' }[rankArea];
  rankTopicsArea.textContent = `(${activeStateText})`;

  for (const { categories, count } of rankTopics) {
    const total = [...openAreaReports, ...resolvedAreaReports].filter(report =>
      categories.includes(report.category) || categories.includes(report.categoryDetail)
    ).length;
    count.textContent = reportLoadFailed ? '—' : `(${topicNumber.format(total)})`;
  }

  const openFiltered = openAreaReports.filter(report => !category ||
    report.category === category || report.categoryDetail === category);
  const resolvedFiltered = resolvedAreaReports.filter(report => !category ||
    report.category === category || report.categoryDetail === category);

  renderRankRegions([...openFiltered, ...resolvedFiltered]);

  const sortedOpen = sortByRisk(openFiltered, false);
  const sortedResolved = sortByRisk(resolvedFiltered, true);

  const topOpen = sortedOpen.slice(0, rankLimit);
  const topResolved = sortedResolved.slice(0, resolvedLimit);

  canShowMoreReports = topOpen.length < sortedOpen.length;
  canShowMoreResolved = topResolved.length < sortedResolved.length;

  if (rankOpenCount) rankOpenCount.textContent = String(sortedOpen.length);
  if (rankResolvedCount) rankResolvedCount.textContent = String(sortedResolved.length);

  if (reportLoadFailed) {
    rankDescription.textContent = 'Reports could not be loaded. Reopen the leaderboard to retry.';
  } else {
    rankDescription.textContent = `Active critical problems (${sortedOpen.length}) vs resolved critical problems (${sortedResolved.length}) in this view.`;
  }

  rankSummary.replaceChildren(...[
    ['Open reports', sortedOpen.length],
    ['Critical risk', sortedOpen.filter(report => report.risk === 'Critical').length],
    ['High risk', sortedOpen.filter(report => report.risk === 'High').length],
    ['Resolved fixed', sortedResolved.length]
  ].map(([label, value]) => {
    const card = document.createElement('div');
    const count = document.createElement('strong');
    count.textContent = value;
    card.append(count, label);
    return card;
  }));

  if (selectedReport) {
    const nextMatch = [...topOpen, ...topResolved].find(r => r.id === selectedReport.id);
    if (nextMatch && JSON.stringify(nextMatch) !== JSON.stringify(selectedReport)) {
      selectedReport = nextMatch;
      if (rankDetailsDialog?.open) showProblemDetails(nextMatch, { openModal: false });
    }
  }

  renderRankingList({
    container: rankResults,
    items: topOpen,
    emptyMessage: category ? 'No open reports in this category and location.' : 'No open reports in this location.',
    isResolved: false
  });

  renderRankingList({
    container: rankResolvedResults,
    items: topResolved,
    emptyMessage: category ? 'No resolved reports in this category and location.' : 'No resolved reports in this location.',
    isResolved: true
  });
}

for (const button of rankAreaButtons) {
  button.addEventListener('click', () => {
    rankArea = button.dataset.rankArea;
    rankLimit = rankPageSize;
    resolvedLimit = rankPageSize;
    for (const areaButton of rankAreaButtons) {
      areaButton.setAttribute('aria-pressed', String(areaButton === button));
    }
    if (rankStateFilter) { rankStateFilter.value = ''; syncLocationDropdowns(); }
    if (rankCityFilter) { rankCityFilter.value = ''; window.syncCustomDropdown?.(rankCityFilter); }
    renderLeaderboard();
  });
}

rankStateFilter?.addEventListener('change', () => {
  rankLimit = rankPageSize;
  resolvedLimit = rankPageSize;
  const allCombined = [...savedReports, ...savedResolvedReports];
  const stKey = areaKey(rankStateFilter.value);
  const cities = allCombined.filter(r => !stKey || areaKey(r.state) === stKey).map(r => r.city);
  setFilterOptions(rankCityFilter, cities, 'All cities');
  if (stKey) {
    rankArea = 'india';
    for (const b of rankAreaButtons) b.setAttribute('aria-pressed', String(b.dataset.rankArea === 'india'));
  }
  renderLeaderboard();
});

rankCityFilter?.addEventListener('change', () => {
  rankLimit = rankPageSize;
  resolvedLimit = rankPageSize;
  if (rankCityFilter.value) {
    rankArea = 'india';
    for (const b of rankAreaButtons) b.setAttribute('aria-pressed', String(b.dataset.rankArea === 'india'));
  }
  renderLeaderboard();
});

rankCategory.addEventListener('change', () => {
  rankLimit = rankPageSize;
  resolvedLimit = rankPageSize;
  renderLeaderboard();
});

rankResults?.addEventListener('scroll', () => {
  if (!canShowMoreReports || rankResults.scrollHeight - rankResults.scrollTop - rankResults.clientHeight > 200) return;
  const scrollTop = rankResults.scrollTop;
  rankLimit += rankPageSize;
  renderLeaderboard();
  rankResults.scrollTop = scrollTop;
}, { passive: true });

rankResolvedResults?.addEventListener('scroll', () => {
  if (!canShowMoreResolved || rankResolvedResults.scrollHeight - rankResolvedResults.scrollTop - rankResolvedResults.clientHeight > 200) return;
  const scrollTop = rankResolvedResults.scrollTop;
  resolvedLimit += rankPageSize;
  renderLeaderboard();
  rankResolvedResults.scrollTop = scrollTop;
}, { passive: true });

async function loadLeaderboard() {
  const request = ++leaderboardRequest;
  const [activeRes, resolvedRes] = await Promise.all([
    loadSharedReports().catch(() => null),
    (typeof loadSharedResolvedReports === 'function' ? loadSharedResolvedReports() : Promise.resolve([])).catch(() => [])
  ]);
  if (request !== leaderboardRequest) return false;
  if (activeRes === null && savedReports.length) return false;
  savedReports = (activeRes ?? []).filter(report => report.visibility !== 'private' && report.status !== 'resolved');
  savedResolvedReports = (Array.isArray(resolvedRes) ? resolvedRes : []).filter(report => report.visibility !== 'private');
  reportLoadFailed = activeRes === null;
  syncLocationDropdowns();
  renderLeaderboard();
  return activeRes !== null;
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
window.addEventListener('ebfk-report-resolved', () => loadLeaderboard());
window.addEventListener('ebfk-report-reopened', () => loadLeaderboard());
window.addEventListener('pagehide', closeRiskLeaderboard);
window.addEventListener('pageshow', event => {
  if (event.persisted) loadLeaderboard();
});
