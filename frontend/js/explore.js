const exploreMap = document.querySelector('#explore-map');
const exploreMap3D = document.querySelector('#explore-map-3d');
const exploreMapFrame = document.querySelector('#explore-map-frame');
const exploreMapAddress = document.querySelector('#explore-map-address');
const exploreMapLink = document.querySelector('#explore-map-link');
let exploreMapSession = 0;
let exploreMapHandle = null;
const exploreState = document.querySelector('#explore-state');
const exploreCity = document.querySelector('#explore-city');
const exploreLocationEmpty = document.querySelector('#explore-location-empty');
const exploreLocationPosts = () => [...document.querySelectorAll('#shared-explore-feed .explore-post')];
const exploreReportStatus = document.querySelector('#explore-report-status');

function setExploreLocationOptions(select, values, allLabel) {
  const previous = select.value;
  const options = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  select.replaceChildren(new Option(allLabel, ''), ...options.map(value => new Option(value, value)));
  if (options.includes(previous)) select.value = previous;
  else select.value = '';
  if (window.syncCustomDropdown) window.syncCustomDropdown(select);
}

function filterExploreLocations() {
  let visible = 0;
  for (const post of exploreLocationPosts()) {
    post.hidden = !matchesExploreLocation(post);
    if (!post.hidden) visible++;
  }
  exploreLocationEmpty.hidden = visible > 0 || (!exploreState.value && !exploreCity.value);
}

function matchesExploreLocation(post) {
  return (!exploreState.value || post.dataset.state === exploreState.value) &&
    (!exploreCity.value || post.dataset.city === exploreCity.value);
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

function showExploreMap(address, coordinates) {
  const session = ++exploreMapSession;
  exploreMapHandle?.destroy();
  exploreMapHandle = null;
  const hasPin = Number.isFinite(coordinates?.lat) && Number.isFinite(coordinates?.lon);
  const pin = hasPin ? coordinates.lat + ', ' + coordinates.lon : '';
  const query = encodeURIComponent(pin || address);
  exploreMapAddress.textContent = address || pin;
  exploreMapFrame.title = 'Google Maps preview for ' + (address || 'the reported location');
  const fallbackSrc = 'https://maps.google.com/maps?q=' + query + '&z=16&output=embed';
  exploreMapFrame.src = fallbackSrc;
  exploreMapFrame.hidden = false;
  if (exploreMap3D) {
    exploreMap3D.hidden = true;
    exploreMap3D.replaceChildren();
  }
  exploreMapLink.href = 'https://www.google.com/maps/search/?api=1&query=' + query;
  exploreMap.showModal();

  if (exploreMap3D && window.EbfkGoogleMaps) {
    window.EbfkGoogleMaps.mountViewerMap(exploreMap3D, {
      lat: coordinates?.lat,
      lon: coordinates?.lon,
      address,
      onAuthError() {
        if (session !== exploreMapSession || !exploreMap.open) return;
        exploreMap3D.hidden = true;
        exploreMap3D.replaceChildren();
        exploreMapFrame.src = fallbackSrc;
        exploreMapFrame.hidden = false;
      }
    }).then(handle => {
      if (session !== exploreMapSession || !exploreMap.open) {
        handle?.destroy();
        return;
      }
      if (handle) {
        exploreMapHandle = handle;
        exploreMapFrame.hidden = true;
        exploreMapFrame.removeAttribute('src');
        exploreMap3D.hidden = false;
      }
    }).catch(() => {});
  }
}

exploreMap.addEventListener('close', () => {
  exploreMapSession++;
  exploreMapHandle?.destroy();
  exploreMapHandle = null;
  if (exploreMap3D) {
    exploreMap3D.hidden = true;
    exploreMap3D.replaceChildren();
  }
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
  const removedReports = new Set();
  let cursor = null;
  let hasLoadedMore = false;
  let busy = false;
  let refreshQueued = false;

  async function manageReport(id, method, changes) {
    const response = await fetch('/api/reports/' + id, {
      method,
      ...(changes && {headers:{'Content-Type':'application/json'},body:JSON.stringify(changes)})
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not update the report.');
  }

  function closeOpenReportMenus(except = null) {
    document.querySelectorAll('.live-report-menu[open]').forEach(menu => {
      if (menu !== except) menu.open = false;
    });
  }
  document.addEventListener('click', ev => {
    const insideMenu = ev.target.closest('.live-report-menu');
    if (!insideMenu) closeOpenReportMenus();
  });

  function ensureFlagReportDialog() {
    let dialog = document.querySelector('#explore-flag-dialog');
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'explore-flag-dialog';
    dialog.className = 'live-report-editor';
    dialog.setAttribute('aria-label', 'Report post');
    dialog.innerHTML = `
      <form id="explore-flag-form">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.5rem;">
          <h2>Report Issue Post</h2>
          <button type="button" class="close" data-close-flag aria-label="Close" style="position:static;width:32px;height:32px;font-size:1.3rem;">×</button>
        </div>
        <p style="color:#bed2c0;font-size:.9rem;margin-bottom:.5rem;">Why are you reporting this post?</p>
        <div style="display:grid;gap:.45rem;margin-bottom:.75rem;">
          <label style="display:flex;align-items:center;gap:.5rem;font-size:.9rem;cursor:pointer;"><input type="radio" name="flag-reason" value="False or misleading report" checked style="width:auto;"> False or misleading report</label>
          <label style="display:flex;align-items:center;gap:.5rem;font-size:.9rem;cursor:pointer;"><input type="radio" name="flag-reason" value="Duplicate or spam" style="width:auto;"> Duplicate or spam</label>
          <label style="display:flex;align-items:center;gap:.5rem;font-size:.9rem;cursor:pointer;"><input type="radio" name="flag-reason" value="Already resolved" style="width:auto;"> Already resolved issue</label>
          <label style="display:flex;align-items:center;gap:.5rem;font-size:.9rem;cursor:pointer;"><input type="radio" name="flag-reason" value="Inappropriate content" style="width:auto;"> Inappropriate or abusive content</label>
          <label style="display:flex;align-items:center;gap:.5rem;font-size:.9rem;cursor:pointer;"><input type="radio" name="flag-reason" value="Wrong location" style="width:auto;"> Wrong city / off-topic</label>
        </div>
        <p role="status" id="explore-flag-status" style="color:#86efac;font-size:.85rem;"></p>
        <div class="live-report-tags" style="justify-content:flex-end;">
          <button type="button" class="pill outline" data-close-flag>Cancel</button>
          <button type="submit" class="pill bright">Submit Report</button>
        </div>
      </form>
    `;
    document.body.append(dialog);
    dialog.querySelectorAll('[data-close-flag]').forEach(btn => btn.addEventListener('click', () => dialog.close()));
    return dialog;
  }

  function openFlagReportDialog(record, cardStatusEl) {
    if (typeof window.ensureReadyToPost === 'function') {
      if (!window.ensureReadyToPost('report this post')) return;
    } else if (!window.isSignedIn || !window.isSignedIn()) {
      document.querySelector('#auth-dialog')?.showModal();
      return;
    }
    const dialog = ensureFlagReportDialog();
    const form = dialog.querySelector('#explore-flag-form');
    const flagStatus = dialog.querySelector('#explore-flag-status');
    const submitBtn = form.querySelector('[type="submit"]');
    flagStatus.textContent = '';
    submitBtn.disabled = false;
    form.onsubmit = async ev => {
      ev.preventDefault();
      submitBtn.disabled = true;
      const reason = form.querySelector('input[name="flag-reason"]:checked')?.value || 'Inappropriate content';
      flagStatus.style.color = '#86efac';
      flagStatus.textContent = 'Submitting report…';
      try {
        const res = await fetch('/api/reports/' + record.id + '/flag', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not report this post.');
        if (cardStatusEl) cardStatusEl.textContent = 'Post reported for moderation review.';
        dialog.close();
      } catch (err) {
        flagStatus.style.color = '#ff6b6b';
        flagStatus.textContent = err.message || 'Could not submit report.';
        submitBtn.disabled = false;
      }
    };
    dialog.showModal();
  }

  function reportMenu(record, card, cardStatusEl) {
    const menu = document.createElement('details');
    menu.className = 'live-report-menu';
    menu.addEventListener('toggle', () => {
      if (menu.open) closeOpenReportMenus(menu);
    });

    if (record.canManage) {
      menu.innerHTML = '<summary aria-label="Report actions" title="Report actions"><i data-icon="dots"></i></summary><div><button type="button" class="menu-action-resolve" style="color:#6ee7b7;font-weight:600;"><i data-icon="check-circle"></i> Mark as Resolved</button><button type="button" class="menu-action-edit"><i data-icon="edit"></i> Edit report</button><button type="button" class="menu-action-delete" style="color:#ffb7ae;"><i data-icon="trash"></i> Delete report</button></div>';
      window.renderIcons?.(menu);
      const resolveBtn = menu.querySelector('.menu-action-resolve');
      const editBtn = menu.querySelector('.menu-action-edit');
      const deleteBtn = menu.querySelector('.menu-action-delete');

      resolveBtn.addEventListener('click', () => {
        menu.open = false;
        if (typeof window.openResolutionModal === 'function') {
          window.openResolutionModal(record, () => {
            const currentCard = displayed.get(record.id)?.card ?? card;
            currentCard?.remove();
            displayed.delete(record.id);
            loadExploreBatch();
            status.textContent = 'Report marked as resolved! ✓';
          });
        }
      });

      editBtn.addEventListener('click', () => {
        menu.open = false;
        if (typeof window.openEditReportModal === 'function') {
          window.openEditReportModal(record, updated => {
            const replacement = makeLiveCard(updated);
            const currentCard = displayed.get(record.id)?.card ?? card;
            if (currentCard?.isConnected) {
              currentCard.replaceWith(replacement);
              displayed.set(record.id, { card: replacement, version: JSON.stringify(updated) });
              replacement.querySelector('summary')?.focus();
            }
            loadExploreBatch();
          });
        }
      });

      deleteBtn.addEventListener('click', async () => {
        menu.open = false;
        const confirmed = typeof window.ebfkConfirm === 'function'
          ? await window.ebfkConfirm({
              title: 'Delete Report?',
              message: 'Delete this report from the Community Feed and Leaderboard? This action cannot be undone.',
              confirmText: 'Delete Report',
              danger: true
            })
          : window.confirm('Delete this report from the Community Feed and Leaderboard?');
        if (!confirmed) return;
        deleteBtn.disabled = true;
        try {
          await manageReport(record.id, 'DELETE');
          removedReports.add(record.id);
          displayed.get(record.id)?.card.remove();
          displayed.delete(record.id);
          await loadExploreBatch();
          status.textContent = 'Report deleted.';
        } catch (error) {
          if (cardStatusEl) cardStatusEl.textContent = error.message;
        } finally { deleteBtn.disabled = false; }
      });
    } else {
      menu.innerHTML = '<summary aria-label="Post options" title="Post options"><i data-icon="dots"></i></summary><div><button type="button" class="menu-action-flag" style="color:#ffb7ae;"><i data-icon="flag"></i> Report</button></div>';
      window.renderIcons?.(menu);
      const flagBtn = menu.querySelector('.menu-action-flag');
      flagBtn.addEventListener('click', () => {
        menu.open = false;
        openFlagReportDialog(record, cardStatusEl);
      });
    }
    return menu;
  }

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
  location.className = 'author-location live-report-location';
  location.setAttribute('aria-haspopup', 'dialog');
  const city = record.city?.trim();
  const state = record.state?.trim();
  const area = [city, city?.toLowerCase() === state?.toLowerCase() ? '' : state].filter(Boolean);
  const detail = record.location?.trim();
  const address = [...new Set([detail,...area].filter(Boolean))].join(', ');
  const pinIcon = document.createElement('i');
  pinIcon.dataset.icon = 'pin';
  const locationLabel = document.createElement('span');
  locationLabel.textContent = area.join(', ') || 'View location';
  location.append(pinIcon,locationLabel);
  window.renderIcons?.(location);
  location.hidden = !address && !record.coordinates;
  location.addEventListener('click', () => showExploreMap(address,record.coordinates));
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
  const riskInfo = typeof window.getReportRiskInfo === 'function'
    ? window.getReportRiskInfo(record)
    : {
        level: Math.max(0, ['Unrated', 'Low', 'Medium', 'High', 'Critical'].indexOf(record.risk || 'Unrated')),
        label: record.riskAssessment?.status === 'pending' ? 'Assessing risk' : (record.risk || 'Unrated'),
        explanation: record.riskAssessment?.reason || '',
        isPending: record.riskAssessment?.status === 'pending'
      };
  const risk = document.createElement('span');
  risk.className = 'post-severity severity-' + (record.risk || 'unrated').toLowerCase();
  risk.textContent = riskInfo.label;
  if (riskInfo.explanation) risk.title = riskInfo.explanation;

  const riskNote = document.createElement('p');
  riskNote.className = 'report-risk-note';
  riskNote.dataset.level = String(riskInfo.level);
  if (riskInfo.explanation) {
    const riskStrong = document.createElement('strong');
    riskStrong.textContent = riskInfo.isPending ? 'Risk Check: ' : 'Risk Reason: ';
    riskNote.append(riskStrong, riskInfo.explanation);
  } else {
    riskNote.hidden = true;
  }

  const copy = document.createElement('div');
  copy.className = 'live-report-copy';
  const author = document.createElement('div');
  author.className = 'live-report-author';
  const authorName = document.createElement('strong');
  authorName.textContent = record.reporter?.name || 'Community member';
  const avatar = document.createElement('span');
  avatar.className = 'post-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = Array.from(authorName.textContent.trim())[0]?.toUpperCase() || '?';
  const photo = record.reporter?.photo;
  if (typeof photo === 'string' && photo.startsWith('https://')) {
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => image.remove(), {once:true});
    image.src = photo;
    avatar.append(image);
  }
  const authorInfo = document.createElement('div');
  authorInfo.className = 'live-report-author-info';
  authorInfo.append(authorName,location);
  author.append(avatar,authorInfo);
  const tags = document.createElement('div');
  tags.className = 'live-report-tags';
  tags.append(badge,risk);
  const cardStatus = document.createElement('p');
  cardStatus.className = 'live-card-status';
  cardStatus.setAttribute('role', 'status');

  const byline = document.createElement('header');
  byline.className = 'live-report-header';
  byline.append(author, reportMenu(record, card, cardStatus));
  copy.append(title, tags, riskNote, description);
  card.append(byline,copy);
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
    const slides = photos.map((photo,index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'photo-open';
      button.setAttribute('aria-label', 'Enlarge photo ' + (index + 1) + ' of ' + photos.length);
      photo.draggable = false;
      button.append(photo);
      button.addEventListener('click', () => showExplorePhotos(photos,index));
      return button;
    });
    if (slides.length === 1) {
      gallery.prepend(slides[0]);
    } else {
      const slider = document.createElement('div');
      slider.className = 'live-photo-slider';
      slider.innerHTML = '<div class="post-slides" tabindex="0" role="region" aria-label="Report photos"></div><div class="gallery-controls"><button type="button" data-gallery-step="-1" aria-label="Previous photo">‹</button><span class="gallery-count"></span><button type="button" data-gallery-step="1" aria-label="Next photo">›</button></div>';
      slider.querySelector('.post-slides').append(...slides);
      gallery.prepend(slider);
      setupExploreGallery(slider);
    }
  }
  if (gallery.childElementCount) card.append(gallery);
  card.append(actions, cardStatus);
    const like = document.createElement('button');
    like.type = 'button';
    like.className = 'pill outline live-like live-like-heart';
    like.title = 'Like this report';
    function showLikes(value) {
      const count = value.likeCount ?? 0;
      const pressed = Boolean(value.liked);
      like.innerHTML = `<i data-icon="heart"></i><span class="engage-count">${count}</span>`;
      like.setAttribute('aria-pressed', String(pressed));
      like.setAttribute('aria-label', `${pressed ? 'Unlike' : 'Like'} report, ${count} likes`);
      window.renderIcons?.(like);
    }
    showLikes(record);
    let likeInFlight = false;
    like.addEventListener('click', async () => {
      if (typeof window.ensureReadyToPost === 'function') {
        if (!window.ensureReadyToPost('like this report')) return;
      } else if (!window.isSignedIn || !window.isSignedIn()) {
        document.querySelector('#auth-dialog')?.showModal();
        return;
      }
      if (likeInFlight) return;
      likeInFlight = true;
      const prevLiked = Boolean(record.liked);
      const prevCount = Number(record.likeCount ?? 0);
      record.liked = !prevLiked;
      record.likeCount = Math.max(0, prevCount + (record.liked ? 1 : -1));
      showLikes(record);
      cardStatus.textContent = '';

      try {
        const response = await fetch('/api/reports/' + record.id + '/like', {
          method: 'POST', headers: { 'X-EBFK-Action': 'like' }
        });
        if (response.status === 401) {
          record.liked = prevLiked;
          record.likeCount = prevCount;
          showLikes(record);
          if (typeof window.ensureReadyToPost === 'function') window.ensureReadyToPost('like this report');
          else document.querySelector('#auth-dialog')?.showModal();
          return;
        }
        if (!response.ok) throw new Error('Like unavailable');
        const serverVal = await response.json();
        record.liked = Boolean(serverVal.liked);
        record.likeCount = Number(serverVal.likeCount ?? record.likeCount);
        showLikes(record);
      } catch {
        record.liked = prevLiked;
        record.likeCount = prevCount;
        showLikes(record);
        cardStatus.textContent = 'Could not update this like.';
      } finally {
        likeInFlight = false;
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
    const unmarkConfirmed = () => {
      confirmReport.textContent = 'I can confirm';
      confirmReport.disabled = false;
    };
    if (record.confirmed) markConfirmed();
    confirmReport.addEventListener('click', async () => {
      if (typeof window.ensureReadyToPost === 'function') {
        if (!window.ensureReadyToPost('confirm this report')) return;
      } else if (!window.isSignedIn || !window.isSignedIn()) {
        document.querySelector('#auth-dialog')?.showModal();
        return;
      }
      if (record.canManage) {
        cardStatus.textContent = 'You cannot confirm your own report.';
        return;
      }
      const acct = typeof window.getCommunityAccount === 'function' ? window.getCommunityAccount() : null;
      const locKey = v => (v || '').trim().toLowerCase();
      if (acct && (locKey(acct.city) !== locKey(record.city) || locKey(acct.state) !== locKey(record.state))) {
        cardStatus.textContent = 'Only accounts with matching city and state (' + [record.city, record.state].filter(Boolean).join(', ') + ') can confirm this report.';
        return;
      }

      cardStatus.textContent = '';
      const prevCount = record.communityConfirmations ?? 0;
      record.confirmed = true;
      record.communityConfirmations = prevCount + 1;
      showVerification(record.communityConfirmations);
      markConfirmed();

      try {
        const result = await requestCommunity('confirmations',{reportId:record.id});
        record.communityConfirmations = result.communityConfirmations ?? record.communityConfirmations;
        showVerification(record.communityConfirmations);
      } catch (error) {
        record.confirmed = false;
        record.communityConfirmations = prevCount;
        showVerification(prevCount);
        unmarkConfirmed();
        cardStatus.textContent = error.message;
      }
    });
    actions.append(confirmReport);
    const share = document.createElement('button');
    share.type = 'button';
    share.className = 'pill outline live-like';
    share.textContent = 'Share Post';
    let shareResetTimer = null;
    share.addEventListener('click', async () => {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = card.id;
      const showCopiedFeedback = () => {
        share.textContent = '✓ Link Copied';
        cardStatus.textContent = 'Post link copied.';
        clearTimeout(shareResetTimer);
        shareResetTimer = setTimeout(() => {
          share.textContent = 'Share Post';
          if (cardStatus.textContent === 'Post link copied.') cardStatus.textContent = '';
        }, 1800);
      };

      const isMobileShare = navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
      if (isMobileShare) {
        try {
          await navigator.share({ title: record.title, url: url.href });
          return;
        } catch (err) {
          if (err.name === 'AbortError') return;
        }
      }

      try {
        await navigator.clipboard.writeText(url.href);
        showCopiedFeedback();
      } catch {
        cardStatus.textContent = 'Unable to copy link. Copy from address bar: ' + url.href;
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
      const response = await fetch(path, {credentials:'include'});
      if (!response.ok) throw new Error('Feed unavailable');
      const {items,next} = await response.json();
      const firstPage = !displayed.size;
      let rendered = false;
      for (const record of items) {
        const version = JSON.stringify(record);
        const existing = displayed.get(record.id);
        if (removedReports.has(record.id) || (existing && (append || existing.version === version))) continue;
        if (rendered && (append || firstPage)) await new Promise(resolve => setTimeout(resolve, 24));
        const latest = displayed.get(record.id);
        if (removedReports.has(record.id) || (latest && latest !== existing)) continue;
        const card = makeLiveCard(record);
        card.hidden = !matchesExploreLocation(card);
        if (latest) latest.card.replaceWith(card);
        else liveFeed.append(card);
        displayed.set(record.id,{card,version});
        liveFeed.hidden = false;
        status.textContent = '';
        rendered = true;
      }
      if (append) {
        hasLoadedMore = true;
        cursor = next;
      } else if (!hasLoadedMore) cursor = next;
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
  async function openLinkedReport(id, fresh = false) {
    if (!Number.isSafeInteger(id) || id <= 0 || removedReports.has(id)) return false;
    try {
      let linked = displayed.get(id);
      if (fresh || !linked) {
        const response = await fetch('/api/reports/' + id, {cache:'no-store'});
        if (!response.ok) throw new Error('Report unavailable');
        const record = await response.json();
        if (removedReports.has(record.id)) return false;
        linked = displayed.get(record.id);
        const card = makeLiveCard(record);
        if (linked) linked.card.replaceWith(card);
        else liveFeed.prepend(card);
        linked = {card, version:JSON.stringify(record)};
        displayed.set(record.id,linked);
      }
      liveFeed.hidden = false;
      setExploreLocationOptions(exploreState, exploreLocationPosts().map(post => post.dataset.state), 'All states');
      updateExploreCities();
      if (linked.card.hidden) {
        exploreState.value = '';
        exploreCity.value = '';
        window.syncCustomDropdown?.(exploreState);
        updateExploreCities();
      }
      if (fresh) {
        linked.card.tabIndex = -1;
        linked.card.focus({preventScroll:true});
      }
      linked.card.scrollIntoView({ block: 'start' });
      return true;
    } catch {
      status.textContent = 'This report is unavailable.';
      return false;
    }
  }
  loadExploreBatch().then(() => openLinkedReport(Number(location.hash.match(/^#report-(\d+)$/)?.[1])));
  if (exploreReportStatus) {
    window.addEventListener('ebfk-report-published', async ({detail:publication}) => {
      const shown = await openLinkedReport(publication.id, true);
      exploreReportStatus.textContent = shown
        ? publication.merged ? 'Report added to the existing issue.' : 'Your report is live in the Community Feed.'
        : 'Report published. The feed could not display it yet.';
      loadExploreBatch();
    });
  }
  window.addEventListener('ebfk-report-resolved', ({ detail }) => {
    if (detail?.id) {
      const entry = displayed.get(detail.id);
      entry?.card?.remove();
      displayed.delete(detail.id);
      updateExploreCities();
    }
  });
  window.addEventListener('ebfk-report-reopened', () => {
    loadExploreBatch();
  });
  window.addEventListener('ebfk-account-change', event => {
    // The first feed request already uses the session cookie checked during account restore.
    if (!event.detail?.initialSync) loadExploreBatch();
  });
  subscribeToReports(() => loadExploreBatch());
} else {
  document.querySelector('#shared-feed-status').textContent = 'Open this site through the project server to view reports.';
}
