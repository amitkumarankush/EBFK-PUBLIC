(() => {
  const feedContainer = document.querySelector('#resolved-feed-list');
  const cityFilter = document.querySelector('#resolve-filter-city');
  const timeframeFilter = document.querySelector('#resolve-filter-timeframe');
  const countBadge = document.querySelector('#resolved-count-badge');
  const statusMessage = document.querySelector('#resolved-feed-status');

  let currentCity = 'all';
  let currentTimeframe = 'all-time';
  let resolvedReports = [];

  // Default mock resolved items if database has no resolved reports yet
  const fallbackResolvedReports = [
    {
      id: 101,
      title: 'Road Pothole Repaired & Blacktopped',
      category: 'Roads & Footpaths',
      location: 'Boring Road, Pillar 32',
      city: 'Patna',
      state: 'Bihar',
      createdAt: Date.now() - 14 * 86400000,
      evidence: [{ url: 'assets/images/explore-road-close.jpg' }],
      resolvedData: {
        afterImage: 'assets/images/explore-road-wide.jpg',
        solvedBy: 'Patna Municipal Corporation',
        resolvedAt: Date.now() - 3 * 86400000,
        remarks: 'Deep pothole filled with bitumen mix, steamrolled, and surface level restored.'
      }
    },
    {
      id: 102,
      title: 'Illegal Garbage Dump Cleared & Sanitized',
      category: 'Sanitation & Garbage',
      location: 'Kankarbagh Main Market',
      city: 'Patna',
      state: 'Bihar',
      createdAt: Date.now() - 20 * 86400000,
      evidence: [{ url: 'assets/images/landscape.jpg' }],
      resolvedData: {
        afterImage: 'assets/images/account-park.jpg',
        solvedBy: 'Urban Sanitation Cell',
        resolvedAt: Date.now() - 6 * 86400000,
        remarks: 'Waste piles cleared with JCB, ground disinfected with lime, and community warning sign installed.'
      }
    },
    {
      id: 103,
      title: 'Faulty Streetlights & Wiring Replaced',
      category: 'Streetlights & Electricity',
      location: 'Rajendra Nagar Sector 4',
      city: 'Patna',
      state: 'Bihar',
      createdAt: Date.now() - 25 * 86400000,
      evidence: [{ url: 'assets/images/explore-road-wide.jpg' }],
      resolvedData: {
        afterImage: 'assets/images/explore-road-close.jpg',
        solvedBy: 'Electricity Board (BSPHCL)',
        resolvedAt: Date.now() - 8 * 86400000,
        remarks: 'Replaced defective 90W LED luminaires and insulated damaged overhead cable.'
      }
    }
  ];

  function formatDate(timestamp) {
    if (!timestamp) return 'Recently';
    const date = new Date(Number(timestamp));
    if (isNaN(date.getTime())) return 'Recently';
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function makeResolvedCard(report) {
    const card = document.createElement('article');
    card.className = 'resolved-card';
    card.id = 'resolved-' + report.id;

    const beforeImg = report.evidence?.[0]?.url || 'assets/images/landscape.jpg';
    const afterImg = report.resolvedData?.afterImage || report.evidence?.[1]?.url || beforeImg;
    const solvedBy = report.resolvedData?.solvedBy || 'Local Municipal Authority';
    const remarks = report.resolvedData?.remarks || report.description || 'Issue successfully resolved.';
    const reportedDateStr = formatDate(report.createdAt);
    const resolvedDateStr = formatDate(report.resolvedData?.resolvedAt || report.updatedAt || report.createdAt);
    const locationStr = [report.location, report.city].filter(Boolean).join(', ') || 'City Area';

    card.innerHTML = `
      <!-- Left: Dual Before & After Images -->
      <div class="resolved-duo-media">
        <div class="resolved-photo-wrap" title="Original problem photo">
          <img src="${escapeHtml(beforeImg)}" alt="Before: ${escapeHtml(report.title)}" loading="lazy">
          <span class="badge-before">Before</span>
        </div>
        <div class="resolved-photo-wrap" title="Verified resolution proof">
          <img src="${escapeHtml(afterImg)}" alt="After: ${escapeHtml(report.title)}" loading="lazy">
          <span class="badge-after">After</span>
        </div>
      </div>

      <!-- Right: Content & Metadata -->
      <div class="resolved-card-content">
        <div class="resolved-title-row">
          <div class="resolved-title-left">
            <i data-icon="check-circle"></i>
            <h3>${escapeHtml(report.title)}</h3>
          </div>
          <span class="resolved-status-pill"><i data-icon="check"></i> Resolved</span>
        </div>

        <div class="resolved-location-row">
          <i data-icon="location"></i>
          <span>${escapeHtml(locationStr)}</span>
        </div>

        <p class="resolved-desc-row">${escapeHtml(remarks)}</p>

        <div class="resolved-authority-tag">
          <i data-icon="shield-check"></i>
          <span>Solved by: <strong>${escapeHtml(solvedBy)}</strong></span>
        </div>

        <div class="resolved-footer-row">
          <div class="resolved-meta-dates">
            <span class="resolved-date-reported">
              <i data-icon="calendar"></i> Reported: ${reportedDateStr}
            </span>
            <span class="resolved-date-solved">
              <i data-icon="check-circle"></i> Resolved: ${resolvedDateStr}
            </span>
          </div>
          <button type="button" class="resolved-view-details-btn" data-view-id="${report.id}">
            View Details &rarr;
          </button>
        </div>
      </div>
    `;

    if (window.renderIcons) window.renderIcons(card);

    // Clicking thumbnails or View Details opens full detail modal
    card.querySelectorAll('img, .resolved-view-details-btn').forEach(el => {
      el.addEventListener('click', () => openDetailModal(report));
    });

    return card;
  }

  function openDetailModal(report) {
    let dialog = document.querySelector('#resolved-detail-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'resolved-detail-dialog';
      dialog.className = 'resolve-detail-dialog';
      document.body.appendChild(dialog);
    }

    const beforeImg = report.evidence?.[0]?.url || 'assets/images/landscape.jpg';
    const afterImg = report.resolvedData?.afterImage || report.evidence?.[1]?.url || beforeImg;
    const solvedBy = report.resolvedData?.solvedBy || 'Local Municipal Authority';
    const remarks = report.resolvedData?.remarks || report.description || 'Issue successfully resolved.';
    const reportedDateStr = formatDate(report.createdAt);
    const resolvedDateStr = formatDate(report.resolvedData?.resolvedAt || report.updatedAt || report.createdAt);
    const locationStr = [report.location, report.city, report.state].filter(Boolean).join(', ') || 'Local area';

    dialog.innerHTML = `
      <div class="resolve-dialog-header">
        <div class="resolve-title-row">
          <h2><i data-icon="check-circle"></i> ${escapeHtml(report.title)}</h2>
          <button class="close" type="button" aria-label="Close">×</button>
        </div>
        <div class="resolved-location-row" style="margin-top:.4rem;">
          <i data-icon="location"></i>
          <span>${escapeHtml(locationStr)}</span>
          <span class="resolved-status-pill" style="margin-left:.65rem;"><i data-icon="check"></i> Verified Resolved</span>
        </div>
      </div>

      <div class="detail-duo-grid">
        <div class="resolved-photo-wrap">
          <img src="${escapeHtml(beforeImg)}" alt="Before: ${escapeHtml(report.title)}">
          <span class="badge-before">Before Photo</span>
        </div>
        <div class="resolved-photo-wrap">
          <img src="${escapeHtml(afterImg)}" alt="After: ${escapeHtml(report.title)}">
          <span class="badge-after">After (Proof)</span>
        </div>
      </div>

      <div style="background:#092415; border:1px solid #1f5e36; border-radius:.75rem; padding:1rem; margin-bottom:1.25rem;">
        <h4 style="margin:0 0 .35rem; color:#86efac; font-size:.88rem; text-transform:uppercase; letter-spacing:.04em;">Resolution Summary &amp; Remarks</h4>
        <p style="margin:0; font-size:.95rem; line-height:1.5; color:#d1e7d4;">${escapeHtml(remarks)}</p>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:.75rem; padding-top:.65rem; border-top:1px solid #184227; font-size:.84rem; flex-wrap:wrap; gap:.5rem;">
          <span style="color:#86efac;"><strong>Authority:</strong> ${escapeHtml(solvedBy)}</span>
          <span style="color:#8da995;">Reported: ${reportedDateStr} &bull; <strong style="color:#4ade80;">Resolved: ${resolvedDateStr}</strong></span>
        </div>
      </div>

      <div style="text-align:right;">
        <button type="button" class="pill bright close-detail">Done</button>
      </div>
    `;

    if (window.renderIcons) window.renderIcons(dialog);
    dialog.querySelectorAll('.close, .close-detail').forEach(b => b.addEventListener('click', () => dialog.close()));
    dialog.showModal();
  }

  function getUserProfileCity() {
    try {
      const acct = typeof window.getCommunityAccount === 'function' ? window.getCommunityAccount() : null;
      if (acct?.city?.trim()) return acct.city.trim();

      const sessionEmail = sessionStorage.getItem('ebfk-public:signed-in-email') || localStorage.getItem('ebfk-public:signed-in-email');
      if (sessionEmail) {
        const saved = JSON.parse(localStorage.getItem('ebfk-public:account:' + sessionEmail) || 'null');
        if (saved?.city?.trim()) return saved.city.trim();
      }

      const preview = JSON.parse(sessionStorage.getItem('ebfk-public:preview-profile') || localStorage.getItem('ebfk-public:preview-profile') || 'null');
      if (preview?.city?.trim()) return preview.city.trim();
    } catch {}
    return null;
  }

  function syncMyCityOption() {
    const userCity = getUserProfileCity();
    const myCityOpt = cityFilter?.querySelector('option[value="my-city"]');
    if (myCityOpt) {
      myCityOpt.textContent = userCity ? `My City (${userCity})` : 'My City';
      window.syncCustomDropdown?.(cityFilter);
    }
    if (cityFilter?.value === 'my-city' && userCity && currentCity !== userCity) {
      currentCity = userCity;
      loadResolvedFeed();
    }
  }

  async function loadResolvedFeed() {
    if (statusMessage) statusMessage.textContent = 'Loading resolved issues…';
    feedContainer.innerHTML = '';

    try {
      const params = new URLSearchParams();
      if (currentCity && currentCity !== 'all') params.set('city', currentCity);
      if (currentTimeframe && currentTimeframe !== 'all-time') params.set('timeframe', currentTimeframe);

      const res = await fetch('/api/resolved-feed?' + params.toString());
      if (res.ok) {
        const data = await res.json();
        resolvedReports = Array.isArray(data.items) ? data.items : [];
      } else {
        resolvedReports = [];
      }
    } catch {
      resolvedReports = [];
    }

    // Merge fallback sample items if server has fewer than 1 resolved report
    let displayList = [...resolvedReports];
    if (displayList.length === 0) {
      displayList = fallbackResolvedReports.filter(rep => {
        if (currentCity && currentCity !== 'all' && rep.city.toLowerCase() !== currentCity.toLowerCase()) return false;
        return true;
      });
    }

    if (countBadge) {
      countBadge.textContent = displayList.length + ' Resolved';
    }

    if (displayList.length === 0) {
      if (statusMessage) statusMessage.textContent = '';
      feedContainer.innerHTML = `
        <div class="resolved-empty-state">
          <i data-icon="check-circle"></i>
          <h3>No Resolved Issues Found</h3>
          <p>No civic issues match your selected filters yet.</p>
        </div>
      `;
      if (window.renderIcons) window.renderIcons(feedContainer);
      return;
    }

    if (statusMessage) statusMessage.textContent = '';
    displayList.forEach(report => {
      feedContainer.appendChild(makeResolvedCard(report));
    });
  }

  // Filter Event Listeners
  if (cityFilter) {
    cityFilter.addEventListener('change', () => {
      const val = cityFilter.value;
      if (val === 'my-city') {
        const userCity = getUserProfileCity();
        if (userCity) {
          currentCity = userCity;
        } else {
          if (typeof window.ensureReadyToPost === 'function') {
            window.ensureReadyToPost('view resolutions for your city');
          } else {
            document.querySelector('#auth-dialog')?.showModal();
          }
          cityFilter.value = 'all';
          currentCity = 'all';
        }
      } else {
        currentCity = val;
      }
      loadResolvedFeed();
    });
  }

  if (timeframeFilter) {
    timeframeFilter.addEventListener('change', () => {
      currentTimeframe = timeframeFilter.value;
      loadResolvedFeed();
    });
  }

  // Listen for resolution & reopen events from other tabs/pages
  window.addEventListener('ebfk-report-resolved', () => {
    loadResolvedFeed();
  });
  window.addEventListener('ebfk-report-reopened', () => {
    loadResolvedFeed();
  });
  window.addEventListener('ebfk-reports-stream-update', () => {
    loadResolvedFeed();
  });

  // Check user profile city on load and sync
  syncMyCityOption();
  window.addEventListener('storage', syncMyCityOption);
  window.addEventListener('ebfk-account-change', syncMyCityOption);

  loadResolvedFeed();
})();
