const exploreMap = document.querySelector('#explore-map');
const exploreMapFrame = document.querySelector('#explore-map-frame');
const exploreMapAddress = document.querySelector('#explore-map-address');
const exploreMapLink = document.querySelector('#explore-map-link');
const exploreState = document.querySelector('#explore-state');
const exploreCity = document.querySelector('#explore-city');
const exploreLocationEmpty = document.querySelector('#explore-location-empty');
const exploreLocationPosts = [...document.querySelectorAll('[data-post-id]')];

function setExploreLocationOptions(select, values, allLabel) {
  const previous = select.value;
  const options = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  select.replaceChildren(new Option(allLabel, ''), ...options.map(value => new Option(value, value)));
  if (options.includes(previous)) select.value = previous;
}

function filterExploreLocations() {
  const state = exploreState.value;
  const city = exploreCity.value;
  let visible = 0;
  for (const post of exploreLocationPosts) {
    post.hidden = Boolean((state && post.dataset.state !== state) || (city && post.dataset.city !== city));
    if (!post.hidden) visible++;
  }
  exploreLocationEmpty.hidden = visible > 0;
}

function updateExploreCities() {
  const state = exploreState.value;
  const cities = exploreLocationPosts
    .filter(post => !state || post.dataset.state === state)
    .map(post => post.dataset.city);
  setExploreLocationOptions(exploreCity, cities, 'All cities');
  filterExploreLocations();
}

setExploreLocationOptions(exploreState, exploreLocationPosts.map(post => post.dataset.state), 'All states');
exploreState.addEventListener('change', updateExploreCities);
exploreCity.addEventListener('change', filterExploreLocations);
updateExploreCities();

for (const button of document.querySelectorAll('[data-map-location]')) {
  button.addEventListener('click', () => {
    const address = button.dataset.mapLocation;
    const query = encodeURIComponent(address);
    exploreMapAddress.textContent = address;
    exploreMapFrame.title = `Google Maps preview for ${address}`;
    exploreMapFrame.src = `https://maps.google.com/maps?q=${query}&z=16&output=embed`;
    exploreMapLink.href = `https://www.google.com/maps/search/?api=1&query=${query}`;
    exploreMap.showModal();
  });
}

exploreMap.addEventListener('close', () => {
  exploreMapFrame.removeAttribute('src');
});

const feedbackTemplate = document.querySelector('#post-feedback-template');

for (const post of document.querySelectorAll('[data-post-id]')) {
  const key = `ebfk-public:feedback:${post.dataset.postId}`;
  const feedback = feedbackTemplate.content.cloneNode(true);
  const buttons = [...feedback.querySelectorAll('[data-reaction]')];
  const confirm = buttons.find(button => button.dataset.reaction === 'confirm');
  const review = buttons.find(button => button.dataset.reaction === 'review');
  const share = feedback.querySelector('.share-post');
  const shareLink = feedback.querySelector('.share-post-link');
  const status = feedback.querySelector('.feedback-status');

  function readFeedback() {
    return JSON.parse(localStorage.getItem(key) ?? '{"reaction":null}');
  }

  function confirmationKey(email) {
    return `${key}:confirmed:${email}`;
  }

  function renderFeedback(entry) {
    const email = getSignedInAccountEmail();
    const confirmed = Boolean(email && localStorage.getItem(confirmationKey(email)));
    confirm.setAttribute('aria-pressed', String(confirmed));
    confirm.setAttribute('aria-disabled', String(confirmed));
    confirm.textContent = confirmed ? 'Confirmed' : 'I can confirm';
    review.setAttribute('aria-pressed', String(entry.reaction === 'review'));
  }

  function saveFeedback(change, success) {
    try {
      const entry = readFeedback();
      change(entry);
      localStorage.setItem(key, JSON.stringify(entry));
      renderFeedback(entry);
      status.textContent = success;
    } catch {
      status.textContent = 'Feedback could not be saved in this browser.';
    }
  }

  confirm.addEventListener('click', () => {
    const email = getSignedInAccountEmail();
    if (!email) {
      showAccountPanel('login');
      document.querySelector('#login-form .form-status').textContent = 'Log in with an account to confirm this report.';
      return;
    }
    try {
      const accountKey = confirmationKey(email);
      if (localStorage.getItem(accountKey)) return;
      localStorage.setItem(accountKey, '1');
      renderFeedback(readFeedback());
      status.textContent = 'Confirmation saved in this browser.';
    } catch {
      status.textContent = 'Confirmation could not be saved in this browser.';
    }
  });

  review.addEventListener('click', () => {
    saveFeedback(entry => {
      entry.reaction = entry.reaction === 'review' ? null : 'review';
    }, 'Response updated in this browser.');
  });

  share.addEventListener('click', async () => {
    shareLink.hidden = true;
    status.textContent = '';
    const url = new URL(location.href);
    url.search = '';
    url.hash = post.id;
    if (!['http:', 'https:'].includes(url.protocol)) {
      shareLink.value = `${location.pathname.split('/').pop() || 'city-problems.html'}${url.hash}`;
      shareLink.hidden = false;
      shareLink.select();
      status.textContent = 'Local preview link. Host the site to share this post with others.';
      return;
    }

    const title = post.querySelector('h3').textContent;
    if (navigator.share) {
      try {
        await navigator.share({ title, url: url.href });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = 'Post link copied.';
    } catch {
      shareLink.value = url.href;
      shareLink.hidden = false;
      shareLink.focus();
      shareLink.select();
      status.textContent = 'Copy the link to share this post.';
    }
  });

  function refreshFeedback() {
    try {
      renderFeedback(readFeedback());
    } catch {
      status.textContent = 'Saved feedback is unavailable.';
    }
  }
  refreshFeedback();
  window.addEventListener('ebfk-account-change', refreshFeedback);
  window.addEventListener('storage', event => {
    if (!event.key || event.key === key || event.key === confirmationKey(getSignedInAccountEmail())) refreshFeedback();
  });
  post.append(feedback);
}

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

for (const gallery of document.querySelectorAll('[data-gallery]')) {
  setupExploreGallery(gallery);
  const thumbnails = [...gallery.querySelectorAll('.photo-open')];
  thumbnails.forEach((thumbnail, index) => {
    thumbnail.addEventListener('click', () => {
      const photos = thumbnails.map(button => {
        const photo = button.querySelector('img').cloneNode(false);
        photo.draggable = false;
        return photo;
      });
      photoViewerStrip.replaceChildren(...photos);
      photoViewer.showModal();
      photoViewerGallery.showPhoto(index);
    });
  });
}

if (sharedReportsEnabled) {
  const liveFeed = document.querySelector('#shared-explore-feed');
  const sampleFeed = document.querySelector('#sample-explore-feed');
  const more = document.querySelector('#shared-feed-more');
  const status = document.querySelector('#shared-feed-status');
  const displayed = new Map();
  let cursor = null;
  let hasLoadedMore = false;
  let busy = false;
  let refreshQueued = false;

  function makeLiveCard(record) {
  const card = document.createElement('article');
    card.className = 'explore-post post-body';
    card.id = 'report-' + record.id;
  const title = document.createElement('h3');
  title.textContent = record.title;
  const location = document.createElement('p');
  location.textContent = [record.location, record.city, record.state, record.category].filter(Boolean).join(' · ');
  const description = document.createElement('p');
  description.textContent = record.description;
  const badge = document.createElement('span');
  const matched = record.verification?.status === 'verified';
  badge.className = 'post-category';
  badge.textContent = matched ? 'Verified · GPS match' : 'Not verified';
  const risk = document.createElement('span');
  risk.className = 'post-severity severity-' + (record.risk || 'unrated').toLowerCase();
  risk.textContent = record.riskAssessment?.status === 'pending' ? 'Assessing risk' : (record.risk || 'Unrated');
  if (record.riskAssessment?.reason) risk.title = record.riskAssessment.reason;
  card.append(title, badge, risk, location, description);
  for (const attachment of record.evidence ?? []) {
    const video = attachment.type.startsWith('video/');
    const media = document.createElement(video ? 'video' : 'img');
    media.src = attachment.url;
    if (video) { media.controls = true; media.preload = 'metadata'; }
    else { media.alt = 'Report photo'; media.loading = 'lazy'; }
    media.style.cssText = 'width:min(100%,300px);max-height:200px;object-fit:contain;margin:.4rem';
    card.append(media);
  }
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
    card.append(like);
    const confirmReport = document.createElement('button');
    confirmReport.type = 'button';
    confirmReport.className = 'pill outline live-like';
    confirmReport.textContent = 'I can confirm';
    confirmReport.hidden = true;
    const markConfirmed = () => {
      confirmReport.textContent = 'Confirmed';
      confirmReport.disabled = true;
    };
    requestCommunity('confirmations?reportId=' + record.id).then(result => {
      confirmReport.hidden = false;
      if (result.confirmed) markConfirmed();
    }).catch(() => {});
    confirmReport.addEventListener('click', async () => {
      confirmReport.disabled = true;
      try {
        await requestCommunity('confirmations',{reportId:record.id});
        markConfirmed();
      } catch (error) {
        status.textContent = error.message;
        confirmReport.disabled = false;
      }
    });
    card.append(confirmReport);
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
      sampleFeed.hidden = true;
      liveFeed.hidden = !displayed.size;
      more.hidden = !cursor;
      status.textContent = displayed.size ? '' : 'No reports have been posted yet.';
    } catch {
      sampleFeed.hidden = true;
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
      sampleFeed.hidden = true;
      liveFeed.hidden = false;
      linked.card.scrollIntoView({ block: 'start' });
    } catch {
      status.textContent = 'This report is unavailable.';
    }
  }
  loadExploreBatch().then(openLinkedReport);
  subscribeToReports(() => loadExploreBatch());
}
