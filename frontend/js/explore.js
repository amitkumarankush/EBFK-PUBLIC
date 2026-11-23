const exploreMap = document.querySelector('#explore-map');
const exploreMapFrame = document.querySelector('#explore-map-frame');
const exploreMapAddress = document.querySelector('#explore-map-address');
const exploreMapLink = document.querySelector('#explore-map-link');
const exploreState = document.querySelector('#explore-state');
const exploreCity = document.querySelector('#explore-city');
const exploreLocationEmpty = document.querySelector('#explore-location-empty');
const exploreLocationPosts = () => [...document.querySelectorAll('#shared-explore-feed .explore-post')];

function setExploreLocationOptions(select, values, allLabel) {
  const previous = select.value;
  const options = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  select.replaceChildren(new Option(allLabel, ''), ...options.map(value => new Option(value, value)));
  if (options.includes(previous)) select.value = previous;
  else select.value = '';
  if (window.syncCustomDropdown) window.syncCustomDropdown(select);
}

function filterExploreLocations() {
  const state = exploreState.value;
  const city = exploreCity.value;
  let visible = 0;
  for (const post of exploreLocationPosts()) {
    post.hidden = Boolean((state && post.dataset.state !== state) || (city && post.dataset.city !== city));
    if (!post.hidden) visible++;
  }
  exploreLocationEmpty.hidden = visible > 0 || (!state && !city);
}

function updateExploreCities() {
  const state = exploreState.value;
  const cities = exploreLocationPosts()
    .filter(post => !state || post.dataset.state === state)
    .map(post => post.dataset.city);
  setExploreLocationOptions(exploreCity, cities, 'All cities');
  filterExploreLocations();
}

setExploreLocationOptions(exploreState, exploreLocationPosts().map(post => post.dataset.state), 'All states');
exploreState.addEventListener('change', updateExploreCities);
exploreCity.addEventListener('change', filterExploreLocations);
updateExploreCities();

function showExploreMap(address) {
  const query = encodeURIComponent(address);
  exploreMapAddress.textContent = address;
  exploreMapFrame.title = 'Google Maps preview for ' + address;
  exploreMapFrame.src = 'https://maps.google.com/maps?q=' + query + '&z=16&output=embed';
  exploreMapLink.href = 'https://www.google.com/maps/search/?api=1&query=' + query;
  exploreMap.showModal();
}

exploreMap.addEventListener('close', () => {
  exploreMapFrame.removeAttribute('src');
});

function setupExploreGallery(gallery) {
  const strip = gallery.querySelector('.post-slides');
  const count = gallery.querySelector('.gallery-count');
  const previous = gallery.querySelector('[data-gallery-step="-1"]');
  const next = gallery.querySelector('[data-gallery-step="1"]');
  let active = 0;

  function updateGallery() {
    const total = strip.children.length;
    if (!total) return;
    if (strip.clientWidth) active = Math.max(0, Math.min(total - 1, Math.round(strip.scrollLeft / strip.clientWidth)));
    const label = `${active + 1} / ${total}`;
    if (count.textContent !== label) count.textContent = label;
    previous.setAttribute('aria-disabled', String(active === 0));
    next.setAttribute('aria-disabled', String(active === total - 1));
  }

  function stepGallery(direction) {
    const target = Math.max(0, Math.min(strip.children.length - 1, active + direction));
    if (target !== active) strip.scrollTo({ left: target * strip.clientWidth });
  }

  previous.addEventListener('click', () => stepGallery(-1));
  next.addEventListener('click', () => stepGallery(1));
  strip.addEventListener('scroll', updateGallery, { passive: true });
  strip.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    stepGallery(event.key === 'ArrowLeft' ? -1 : 1);
  });
  updateGallery();
  return {
    showPhoto(index) {
      strip.scrollTo({ left: index * strip.clientWidth, behavior: 'instant' });
      updateGallery();
    }
  };
}

const photoViewer = document.querySelector('#photo-viewer');
const photoViewerStrip = photoViewer.querySelector('.post-slides');
const photoViewerGallery = setupExploreGallery(photoViewer);

function showExplorePhotos(photos,index) {
  photoViewerStrip.replaceChildren(...photos.map(photo => {
    const image = photo.cloneNode(false);
    image.draggable = false;
    return image;
  }));
  photoViewer.showModal();
  photoViewerGallery.showPhoto(index);
}

if (sharedReportsEnabled) {
  const liveFeed = document.querySelector('#shared-explore-feed');
  const more = document.querySelector('#shared-feed-more');
  const status = document.querySelector('#shared-feed-status');
  const displayed = new Map();
  let cursor = null;
  let hasLoadedMore = false;
  let busy = false;
  let refreshQueued = false;

  function makeLiveCard(record) {
  const card = document.createElement('article');
    card.className = 'explore-post post-body live-report-card';
    card.id = 'report-' + record.id;
    card.dataset.risk = ['Unrated','Low','Medium','High','Critical'].indexOf(record.risk);
    card.dataset.gps = Number(record.verification?.status === 'verified');
    card.dataset.reportId = record.id;
    card.dataset.city = record.city || '';
    card.dataset.state = record.state || '';
  const title = document.createElement('h3');
  title.textContent = record.title;
  const location = document.createElement('button');
  location.type = 'button';
  location.className = 'post-location';
  const address = [...new Set([record.location,record.city,record.state].filter(Boolean))].join(', ');
  location.textContent = address;
  location.addEventListener('click', () => showExploreMap(address));
  const description = document.createElement('p');
  description.textContent = record.description;
  const badge = document.createElement('span');
  const matched = record.verification?.status === 'verified';
  badge.className = 'post-category';
  function showVerification(count) {
    badge.textContent = matched ? 'Verified · GPS match'
      : count >= 3 ? 'Verified · Community'
      : 'Not verified · ' + count + '/3 local confirmations';
  }
  showVerification(record.communityConfirmations ?? 0);
  const risk = document.createElement('span');
  risk.className = 'post-severity severity-' + (record.risk || 'unrated').toLowerCase();
  risk.textContent = record.riskAssessment?.status === 'pending' ? 'Assessing risk' : (record.risk || 'Unrated');
  if (record.riskAssessment?.reason) risk.title = record.riskAssessment.reason;
  const copy = document.createElement('div');
  copy.className = 'live-report-copy';
  const author = document.createElement('strong');
  author.className = 'live-report-author';
  author.textContent = record.reporter?.name || 'Community member';
  const tags = document.createElement('div');
  tags.className = 'live-report-tags';
  tags.append(badge,risk);
  copy.append(author,location,title,tags,description);
  card.append(copy);
  const gallery = document.createElement('div');
  gallery.className = 'live-report-media';
  const actions = document.createElement('div');
  actions.className = 'live-report-actions';
  const photos = [];
  for (const attachment of record.evidence ?? []) {
    const video = attachment.type.startsWith('video/');
    const media = document.createElement(video ? 'video' : 'img');
    if (video) { media.controls = true; media.preload = 'none'; }
    else { media.alt = 'Report photo'; media.loading = 'lazy'; media.decoding = 'async'; }
    media.src = attachment.url;
    if (video) {
      gallery.append(media);
    } else {
      photos.push(media);
    }
  }
  if (photos.length) {
      const button=document.createElement('button');
      button.type='button';
      button.className='live-photo-button';
      button.setAttribute('aria-label','View report photos (' + photos.length + ')');
      button.append(photos[0]);
      if (photos.length > 1) {
        const count = document.createElement('span');
        count.textContent = photos.length + ' photos';
        button.append(count);
      }
      button.addEventListener('click',()=>showExplorePhotos(photos,0));
      gallery.prepend(button);
  }
  if (gallery.childElementCount) card.append(gallery);
  card.append(actions);
    const like = document.createElement('button');
    like.type = 'button';
    like.className = 'pill outline live-like';
    function showLikes(value) {
      like.textContent = 'Like · ' + value.likeCount;
      like.setAttribute('aria-pressed', String(value.liked));
    }
    showLikes(record);
    like.addEventListener('click', async () => {
      like.disabled = true;
      try {
        const response = await fetch('/api/reports/' + record.id + '/like', {
          method: 'POST', headers: { 'X-EBFK-Action': 'like' }
        });
        if (!response.ok) throw new Error('Like unavailable');
        showLikes(await response.json());
      } catch {
        status.textContent = 'Could not update this like.';
      } finally {
        like.disabled = false;
      }
    });
    actions.append(like);
    const confirmReport = document.createElement('button');
    confirmReport.type = 'button';
    confirmReport.className = 'pill outline live-like';
    confirmReport.textContent = 'I can confirm';
    const markConfirmed = () => {
      confirmReport.textContent = 'Confirmed';
      confirmReport.disabled = true;
    };
    if (record.confirmed) markConfirmed();
    confirmReport.addEventListener('click', async () => {
      confirmReport.disabled = true;
      try {
        const result = await requestCommunity('confirmations',{reportId:record.id});
        showVerification(result.communityConfirmations ?? 0);
        markConfirmed();
      } catch (error) {
        status.textContent = error.message;
        confirmReport.disabled = false;
      }
    });
    actions.append(confirmReport);
    const share = document.createElement('button');
    share.type = 'button';
    share.className = 'pill outline live-like';
    share.textContent = 'Share Post';
    share.addEventListener('click', async () => {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = card.id;
      try {
        if (navigator.share) await navigator.share({title:record.title,url:url.href});
        else {
          await navigator.clipboard.writeText(url.href);
          status.textContent = 'Post link copied.';
        }
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Unable to share this post. Open its link from the address bar after selecting the report.';
      }
    });
    actions.append(share);
    return card;
  }

  async function loadExploreBatch(append = false) {
    if (busy) {
      if (!append) refreshQueued = true;
      return;
    }
    if (append && !cursor) return;
    busy = more.disabled = true;
    try {
      const path = '/api/feed' + (append ? '?before=' + encodeURIComponent(cursor) : '');
      const response = await fetch(path);
      if (!response.ok) throw new Error('Feed unavailable');
      const {items,next} = await response.json();
      if (!append && items.length) {
        for (const record of items.slice().reverse()) {
          const existing = displayed.get(record.id);
          if (existing && existing.version === JSON.stringify(record)) continue;
          const card = makeLiveCard(record);
          if (existing) existing.card.replaceWith(card);
          else liveFeed.prepend(card);
          displayed.set(record.id,{card,version:JSON.stringify(record)});
        }
        if (!hasLoadedMore) cursor = next;
      } else if (append) {
        hasLoadedMore = true;
        for (const record of items) {
          if (displayed.has(record.id)) continue;
          const card = makeLiveCard(record);
          displayed.set(record.id,{card,version:JSON.stringify(record)});
          liveFeed.append(card);
        }
        cursor = next;
      }
      liveFeed.hidden = !displayed.size;
      const ordered = [...liveFeed.children].sort((a,b) =>
        Number(b.dataset.risk) - Number(a.dataset.risk) ||
        Number(b.dataset.gps) - Number(a.dataset.gps) ||
        Number(b.dataset.reportId) - Number(a.dataset.reportId));
      ordered.forEach((card,index) => {
        if (liveFeed.children[index] !== card) liveFeed.insertBefore(card,liveFeed.children[index] ?? null);
      });
      more.hidden = !cursor;
      setExploreLocationOptions(exploreState, exploreLocationPosts().map(post => post.dataset.state), 'All states');
      updateExploreCities();
      status.textContent = displayed.size ? '' : 'No reports have been posted yet.';
    } catch {
      status.textContent = 'Shared reports are unavailable right now.';
    } finally {
      busy = more.disabled = false;
      if (refreshQueued) {
        refreshQueued = false;
        loadExploreBatch();
      }
    }
  }

  more.addEventListener('click', () => loadExploreBatch(true));
  new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) loadExploreBatch(true);
  }, {rootMargin:'240px'}).observe(more);
  async function openLinkedReport() {
    const match = location.hash.match(/^#report-(\d+)$/);
    if (!match) return;
    try {
      let linked = displayed.get(Number(match[1]));
      if (!linked) {
        const response = await fetch('/api/reports/' + match[1]);
        if (!response.ok) throw new Error('Report unavailable');
        const record = await response.json();
        linked = displayed.get(record.id);
        if (!linked) {
          linked = {card:makeLiveCard(record), version: JSON.stringify(record)};
          displayed.set(record.id, linked);
          liveFeed.prepend(linked.card);
        }
      }
      liveFeed.hidden = false;
      linked.card.scrollIntoView({ block: 'start' });
    } catch {
      status.textContent = 'This report is unavailable.';
    }
  }
  loadExploreBatch().then(openLinkedReport);
  window.addEventListener('ebfk-account-change', () => loadExploreBatch());
  subscribeToReports(() => loadExploreBatch());
} else {
  document.querySelector('#shared-feed-status').textContent = 'Open this site through the project server to view reports.';
}
