(() => {
  const profileNameEl = document.querySelector('#profile-user-name');
  const profileEmailEl = document.querySelector('#profile-user-email');
  const profileLocationEl = document.querySelector('#profile-user-location');
  const profileAvatarEl = document.querySelector('#profile-avatar-img');
  const profileAvatarPlaceholder = document.querySelector('#profile-avatar-placeholder');
  const editProfileBtn = document.querySelector('#profile-edit-btn');
  const editProfileDialog = document.querySelector('#edit-profile-dialog');
  const editProfileForm = document.querySelector('#edit-profile-form');
  const editPhotoInput = document.querySelector('#edit-photo-input');
  const editAvatarImg = document.querySelector('#edit-avatar-img');
  const editAvatarPlaceholder = document.querySelector('#edit-avatar-placeholder');
  const editInputName = document.querySelector('#edit-input-name');
  const editInputCity = document.querySelector('#edit-input-city');
  const editInputState = document.querySelector('#edit-input-state');
  const editDetectLocBtn = document.querySelector('#edit-detect-loc-btn');
  const editProfileStatus = document.querySelector('#edit-profile-status');
  let pendingPhotoData = null;

  function populateStateDropdown(selectedState = '') {
    if (!editInputState) return;
    const locApi = window.EbfkLocations;
    const states = locApi ? locApi.getStates() : [];
    const normalizedState = locApi && selectedState ? (locApi.resolveState(selectedState) || selectedState.trim()) : selectedState.trim();

    editInputState.replaceChildren(new Option('-- Select State --', ''));
    for (const st of states) {
      editInputState.append(new Option(st, st));
    }
    if (normalizedState && !states.includes(normalizedState)) {
      editInputState.append(new Option(normalizedState, normalizedState));
    }
    editInputState.value = normalizedState || '';
    window.syncCustomDropdown?.(editInputState);
  }

  function populateCityDropdown(stateValue = '', selectedCity = '', { allowSavedExtra = false } = {}) {
    if (!editInputCity) return;
    const locApi = window.EbfkLocations;
    const cleanState = String(stateValue || '').trim();

    if (!cleanState) {
      editInputCity.replaceChildren(new Option('-- Select State first --', ''));
      editInputCity.value = '';
      editInputCity.disabled = true;
      window.syncCustomDropdown?.(editInputCity);
      return;
    }

    const cities = locApi ? locApi.getCities(cleanState) : [];
    let resolvedCity = String(selectedCity || '').trim();
    if (locApi && resolvedCity) {
      resolvedCity = locApi.resolveCity(resolvedCity, cleanState) || resolvedCity;
    }

    const optionList = [...cities];
    if (resolvedCity && !optionList.some(c => c.toLowerCase() === resolvedCity.toLowerCase())) {
      const canonicalState = locApi ? (locApi.resolveState(cleanState) || cleanState) : cleanState;
      const otherState = locApi ? locApi.findStateForCity(resolvedCity) : '';
      const belongsElsewhere = Boolean(otherState && otherState.toLowerCase() !== canonicalState.toLowerCase());
      // Only include an unlisted town/city if it came from auto-detect or saved profile and does not belong to a different state
      if (allowSavedExtra && !belongsElsewhere) {
        optionList.push(resolvedCity);
        optionList.sort((a, b) => a.localeCompare(b));
      } else {
        resolvedCity = '';
      }
    }

    editInputCity.disabled = false;
    editInputCity.replaceChildren(new Option('-- Select City --', ''));
    for (const city of optionList) {
      editInputCity.append(new Option(city, city));
    }

    const exactMatch = optionList.find(c => c.toLowerCase() === resolvedCity.toLowerCase());
    editInputCity.value = exactMatch || '';
    window.syncCustomDropdown?.(editInputCity);
  }

  const statReportsEl = document.querySelector('#stat-reports-count');
  const statOpinionsEl = document.querySelector('#stat-opinions-count');
  const statResolvedEl = document.querySelector('#stat-resolved-count');

  const tabBtns = document.querySelectorAll('.profile-tab-btn');
  const tabPanes = document.querySelectorAll('.profile-tab-pane');

  const badgeReportsEl = document.querySelector('#badge-tab-reports');
  const badgeOpinionsEl = document.querySelector('#badge-tab-opinions');
  const badgeResolvedEl = document.querySelector('#badge-tab-resolved');

  const paneReportsList = document.querySelector('#profile-reports-list');
  const paneOpinionsList = document.querySelector('#profile-opinions-list');
  const paneResolvedList = document.querySelector('#profile-resolved-list');

  let activeUserData = null;
  let userReports = [];
  let userOpinions = [];
  let userResolved = [];

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(timestamp) {
    if (!timestamp) return 'Recently';
    const date = new Date(Number(timestamp));
    if (isNaN(date.getTime())) return 'Recently';
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // Tab switching
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetPaneId = btn.dataset.tabTarget;
      tabBtns.forEach(b => b.classList.toggle('is-active', b === btn));
      tabPanes.forEach(p => p.classList.toggle('is-active', p.id === targetPaneId));
    });
  });

  // Close open 3-dot report menus when clicking outside or opening another
  document.addEventListener('click', (e) => {
    const clickedMenu = e.target.closest('.live-report-menu');
    document.querySelectorAll('.live-report-menu[open]').forEach((menu) => {
      if (menu !== clickedMenu) menu.open = false;
    });
  });

  // Edit Profile Modal Wiring
  if (editProfileBtn && editProfileDialog) {
    editInputState?.addEventListener('change', () => {
      populateCityDropdown(editInputState.value, '', { allowSavedExtra: false });
      if (editProfileStatus) editProfileStatus.textContent = '';
    });

    editDetectLocBtn?.addEventListener('click', async () => {
      if (!window.EbfkLocations?.detectCurrentLocation) return;
      editDetectLocBtn.disabled = true;
      if (editProfileStatus) {
        editProfileStatus.textContent = 'Detecting your current location…';
        editProfileStatus.style.color = '#86efac';
      }
      try {
        const detected = await window.EbfkLocations.detectCurrentLocation();
        populateStateDropdown(detected.state);
        populateCityDropdown(editInputState?.value || detected.state, detected.city, { allowSavedExtra: true });
        if (editProfileStatus) {
          editProfileStatus.textContent = `Detected: ${editInputCity?.value || detected.city}, ${editInputState?.value || detected.state}`;
          editProfileStatus.style.color = '#86efac';
        }
      } catch (err) {
        if (editProfileStatus) {
          editProfileStatus.textContent = err?.code === 1
            ? 'Location permission denied. Please select your State & City manually.'
            : (err?.message || 'Could not detect location automatically.');
          editProfileStatus.style.color = '#ff6b6b';
        }
      } finally {
        editDetectLocBtn.disabled = false;
      }
    });

    editProfileBtn.addEventListener('click', () => {
      pendingPhotoData = null;
      if (editInputName) editInputName.value = activeUserData?.name || '';
      const rawCity = activeUserData?.city || '';
      const rawState = activeUserData?.state || '';
      const norm = window.EbfkLocations ? window.EbfkLocations.normalizeLocation(rawCity, rawState) : { city: rawCity, state: rawState };
      populateStateDropdown(norm.state);
      populateCityDropdown(editInputState?.value || '', norm.city, { allowSavedExtra: Boolean(norm.city) });
      if (editProfileStatus) editProfileStatus.textContent = '';

      const photo = activeUserData?.photo;
      if (photo && editAvatarImg) {
        editAvatarImg.src = photo;
        editAvatarImg.hidden = false;
        if (editAvatarPlaceholder) editAvatarPlaceholder.hidden = true;
      } else {
        if (editAvatarImg) { editAvatarImg.hidden = true; editAvatarImg.removeAttribute('src'); }
        if (editAvatarPlaceholder) {
          editAvatarPlaceholder.hidden = false;
          editAvatarPlaceholder.textContent = (activeUserData?.name?.[0] || 'C').toUpperCase();
        }
      }

      if (window.renderIcons) window.renderIcons(editProfileDialog);
      editProfileDialog.showModal();
    });

    editProfileDialog.querySelectorAll('[data-close-edit]').forEach(btn => {
      btn.addEventListener('click', () => editProfileDialog.close());
    });

    if (editPhotoInput) {
      editPhotoInput.addEventListener('change', () => {
        const file = editPhotoInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const maxDim = 512;
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/webp', 0.85);
            pendingPhotoData = dataUrl;
            if (editAvatarImg) {
              editAvatarImg.src = dataUrl;
              editAvatarImg.hidden = false;
            }
            if (editAvatarPlaceholder) editAvatarPlaceholder.hidden = true;
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    if (editProfileForm) {
      editProfileForm.addEventListener('submit', async event => {
        event.preventDefault();
        const submitBtn = editProfileForm.querySelector('#edit-profile-save-btn');
        if (submitBtn) submitBtn.disabled = true;
        if (editProfileStatus) {
          editProfileStatus.textContent = 'Saving profile changes…';
          editProfileStatus.style.color = '#86efac';
        }

        try {
          const name = editInputName.value.trim();
          const state = editInputState.value.trim();
          const city = editInputCity.value.trim();
          const photo = pendingPhotoData || activeUserData?.photo;

          if (!state || !city) {
            throw new Error('Please select both your State and City.');
          }

          const payload = { name, city, state };
          if (photo) payload.photo = photo;

          const res = await fetch('/api/community/account/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Failed to update profile.');
          }

          const updatedAcct = data.account || { name, city, state, ...(photo ? { photo } : {}) };
          if (activeUserData) {
            activeUserData.name = updatedAcct.name || name;
            activeUserData.city = updatedAcct.city || city;
            activeUserData.state = updatedAcct.state || state;
            if (updatedAcct.photo || photo) activeUserData.photo = updatedAcct.photo || photo;
          }

          // Update sessionStorage / localStorage & global account cache
          const sessionEmail = sessionStorage.getItem('ebfk-public:signed-in-email') || localStorage.getItem('ebfk-public:signed-in-email');
          if (sessionEmail) {
            const saved = JSON.parse(localStorage.getItem('ebfk-public:account:' + sessionEmail) || '{}');
            saved.name = activeUserData?.name || name;
            saved.city = activeUserData?.city || city;
            saved.state = activeUserData?.state || state;
            if (photo) saved.photo = photo;
            localStorage.setItem('ebfk-public:account:' + sessionEmail, JSON.stringify(saved));
          }
          window.syncCommunityAccountCache?.({
            email: activeUserData?.email || sessionEmail || '',
            name: activeUserData?.name || name,
            city: activeUserData?.city || city,
            state: activeUserData?.state || state,
            ...(activeUserData?.photo ? { photo: activeUserData.photo } : {})
          });

          // Update header / page UI
          renderUserProfile();

          // Also trigger account sync event so header avatar & location listeners update
          window.dispatchEvent(new CustomEvent('ebfk-account-change', { detail: { updated: true, fromProfilePage: true } }));

          if (editProfileStatus) {
            editProfileStatus.textContent = 'Profile updated successfully! ✓';
          }

          setTimeout(() => {
            editProfileDialog.close();
          }, 550);
        } catch (err) {
          if (editProfileStatus) {
            editProfileStatus.textContent = err.message || 'Error updating profile.';
            editProfileStatus.style.color = '#ff6b6b';
          }
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  }

  const signOutBtn = document.querySelector('#profile-sign-out-btn');
  if (signOutBtn) {
    signOutBtn.addEventListener('click', async () => {
      try {
        await fetch('/api/community/account/logout', { method: 'POST' });
      } catch {}
      try {
        localStorage.removeItem('ebfk-public:signed-in-email');
        sessionStorage.removeItem('ebfk-public:signed-in-email');
        sessionStorage.removeItem('ebfk-public:auto-loc-tried');
      } catch {}
      location.href = 'index.html';
    });
  }

  function updateCounts() {
    if (statReportsEl) statReportsEl.textContent = userReports.length + userResolved.length;
    if (statOpinionsEl) statOpinionsEl.textContent = userOpinions.length;
    if (statResolvedEl) statResolvedEl.textContent = userResolved.length;

    if (badgeReportsEl) badgeReportsEl.textContent = userReports.length;
    if (badgeOpinionsEl) badgeOpinionsEl.textContent = userOpinions.length;
    if (badgeResolvedEl) badgeResolvedEl.textContent = userResolved.length;
  }

  // 1. Render Active Reports with 3-dot Menu
  function renderReports() {
    paneReportsList.innerHTML = '';
    if (userReports.length === 0) {
      paneReportsList.innerHTML = `
        <div class="profile-empty-state">
          <i data-icon="layers"></i>
          <h3>No Active Reports</h3>
          <p>You have not submitted any open civic issues yet.</p>
        </div>
      `;
      if (window.renderIcons) window.renderIcons(paneReportsList);
      return;
    }

    userReports.forEach(report => {
      const card = document.createElement('article');
      card.className = 'profile-report-card';
      card.id = 'report-' + report.id;

      const img = report.evidence?.[0]?.url || 'assets/images/landscape.jpg';
      const locStr = [report.location, report.city].filter(Boolean).join(', ') || 'Local area';
      const dateStr = formatDate(report.createdAt);
      const riskInfo = typeof window.getReportRiskInfo === 'function'
        ? window.getReportRiskInfo(report)
        : {
            level: Math.max(0, ['Unrated', 'Low', 'Medium', 'High', 'Critical'].indexOf(report.risk || 'Unrated')),
            label: report.risk || 'Unrated',
            explanation: report.riskAssessment?.reason || '',
            isPending: report.riskAssessment?.status === 'pending'
          };
      const riskExplainHtml = riskInfo.explanation
        ? `<p class="report-risk-note" data-level="${riskInfo.level}"><strong>${riskInfo.isPending ? 'Risk Check: ' : 'Risk Reason: '}</strong>${escapeHtml(riskInfo.explanation)}</p>`
        : '';

      card.innerHTML = `
        <div class="report-thumb-wrap">
          <img src="${escapeHtml(img)}" alt="${escapeHtml(report.title)}" loading="lazy">
        </div>
        <div class="profile-report-content">
          <div class="profile-report-top">
            <div>
              <div style="display:flex;align-items:center;gap:.45rem;flex-wrap:wrap;margin-bottom:.25rem;">
                <span class="profile-report-category" style="margin-bottom:0;">${escapeHtml(report.category || 'Civic Issue')}</span>
                <span class="profile-risk-pill" data-level="${riskInfo.level}">${escapeHtml(riskInfo.label)}</span>
              </div>
              <h3>${escapeHtml(report.title)}</h3>
              <div class="profile-report-loc"><i data-icon="location"></i> ${escapeHtml(locStr)}</div>
            </div>
            <!-- 3-Dot Action Menu -->
            <details class="live-report-menu">
              <summary aria-label="Report actions" title="Report actions"><i data-icon="dots"></i></summary>
              <div>
                <button type="button" class="action-resolve" style="color:#6ee7b7;font-weight:600;"><i data-icon="check-circle"></i> Mark as Resolved</button>
                <button type="button" class="action-edit"><i data-icon="edit"></i> Edit report</button>
                <button type="button" class="action-delete" style="color:#ffb7ae;"><i data-icon="trash"></i> Delete report</button>
              </div>
            </details>
          </div>
          ${riskExplainHtml}
          <p class="profile-report-desc">${escapeHtml(report.description || '')}</p>
          <div class="profile-report-bottom">
            <span>Reported on: ${dateStr}</span>
            <span style="color:#4ade80;">Active</span>
          </div>
        </div>
      `;

      if (window.renderIcons) window.renderIcons(card);

      const menu = card.querySelector('.live-report-menu');
      const resolveBtn = card.querySelector('.action-resolve');
      const editBtn = card.querySelector('.action-edit');
      const deleteBtn = card.querySelector('.action-delete');

      // Mark as Resolved Action
      resolveBtn.addEventListener('click', () => {
        menu.open = false;
        if (typeof window.openResolutionModal === 'function') {
          window.openResolutionModal(report, resolvedReport => {
            // Remove from userReports and add to userResolved
            userReports = userReports.filter(r => r.id !== report.id);
            userResolved.unshift(resolvedReport);
            updateCounts();
            renderReports();
            renderResolved();
          });
        }
      });

      // Edit Report Action (Full Editor)
      editBtn.addEventListener('click', async () => {
        menu.open = false;
        if (typeof window.openEditReportModal === 'function') {
          window.openEditReportModal(report, updated => {
            const idx = userReports.findIndex(r => r.id === report.id);
            if (idx !== -1) userReports[idx] = { ...userReports[idx], ...updated };
            renderReports();
          });
          return;
        }
        const newTitle = prompt('Edit Title:', report.title);
        if (newTitle === null) return;
        const newDesc = prompt('Edit Description:', report.description);
        if (newDesc === null) return;
        try {
          const res = await fetch('/api/reports/' + report.id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: newTitle.trim(), description: newDesc.trim() })
          });
          if (res.ok) {
            report.title = newTitle.trim();
            report.description = newDesc.trim();
            renderReports();
          }
        } catch {}
      });

      // Delete Report Action
      deleteBtn.addEventListener('click', async () => {
        menu.open = false;
        const confirmed = typeof window.ebfkConfirm === 'function'
          ? await window.ebfkConfirm({
              title: 'Delete Report?',
              message: 'Are you sure you want to delete this report? This action cannot be undone.',
              confirmText: 'Delete Report',
              danger: true
            })
          : confirm('Are you sure you want to delete this report?');
        if (!confirmed) return;
        try {
          const res = await fetch('/api/reports/' + report.id, {
            method: 'DELETE',
            headers: { 'X-EBFK-Source': 'profile' }
          });
          if (res.ok) {
            userReports = userReports.filter(r => r.id !== report.id);
            updateCounts();
            renderReports();
            window.ebfkShowToast?.('Report deleted.');
          } else {
            const data = await res.json().catch(() => ({}));
            window.ebfkShowToast?.(data.error || 'Could not delete this report.', 'error');
          }
        } catch {
          window.ebfkShowToast?.('Network error while deleting report.', 'error');
        }
      });

      paneReportsList.appendChild(card);
    });
  }

  // 2. Render User Opinions
  function renderOpinions() {
    paneOpinionsList.innerHTML = '';
    if (userOpinions.length === 0) {
      paneOpinionsList.innerHTML = `
        <div class="profile-empty-state">
          <i data-icon="opinion"></i>
          <h3>No Opinions Shared</h3>
          <p>Join civic discussions or propose solutions for trending city issues.</p>
          <a href="opinion.html" class="pill bright"><i data-icon="plus"></i> Share an Opinion</a>
        </div>
      `;
      if (window.renderIcons) window.renderIcons(paneOpinionsList);
      return;
    }

    userOpinions.forEach(op => {
      const card = document.createElement('article');
      card.className = 'profile-opinion-card';

      const tagsHtml = (op.tags || []).map(t => `<span style="color:#84cc16;font-size:.78rem;font-weight:700;">#${escapeHtml(t)}</span>`).join(' ');
      const dateStr = formatDate(op.createdAt);

      card.innerHTML = `
        <div class="profile-opinion-header">
          <div>
            <h3>${escapeHtml(op.title)}</h3>
            <div style="margin-top:.2rem;">${tagsHtml}</div>
          </div>
          <span style="font-size:.8rem;color:#8da995;">${escapeHtml(op.city || '')}</span>
        </div>
        <p style="margin:0 0 .5rem;color:#d1e7d4;font-size:.92rem;line-height:1.45;">${escapeHtml(op.content)}</p>
        <div class="profile-opinion-meta">
          <span><i data-icon="heart"></i> ${op.supportsCount || 0} Supports</span>
          <span><i data-icon="comment"></i> ${op.commentsCount || 0} Discussion</span>
          <span>Shared on: ${dateStr}</span>
        </div>
      `;

      if (window.renderIcons) window.renderIcons(card);
      paneOpinionsList.appendChild(card);
    });
  }

  // 3. Render Resolved Issues (Before/After Layout)
  function renderResolved() {
    paneResolvedList.innerHTML = '';
    if (userResolved.length === 0) {
      paneResolvedList.innerHTML = `
        <div class="profile-empty-state">
          <i data-icon="check-circle"></i>
          <h3>No Resolved Issues Yet</h3>
          <p>When an issue you reported has been fixed, mark it as resolved with proof to see it here.</p>
        </div>
      `;
      if (window.renderIcons) window.renderIcons(paneResolvedList);
      return;
    }

    userResolved.forEach(report => {
      const card = document.createElement('article');
      card.className = 'resolved-card';
      card.id = 'resolved-profile-' + report.id;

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
            <div style="display:flex;align-items:center;gap:.45rem;flex:none;">
              <span class="resolved-status-pill"><i data-icon="check"></i> Resolved</span>
              <details class="live-report-menu">
                <summary aria-label="Resolved report actions" title="Resolved report actions"><i data-icon="dots"></i></summary>
                <div>
                  <button type="button" class="action-delete-resolved" style="color:#ffb7ae;"><i data-icon="trash"></i> Delete report</button>
                </div>
              </details>
            </div>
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
            <a href="resolve.html#resolved-${report.id}" class="resolved-view-details-btn">
              View Public Feed &rarr;
            </a>
          </div>
        </div>
      `;

      if (window.renderIcons) window.renderIcons(card);

      const menu = card.querySelector('.live-report-menu');
      const deleteResolvedBtn = card.querySelector('.action-delete-resolved');
      if (deleteResolvedBtn && menu) {
        deleteResolvedBtn.addEventListener('click', async () => {
          menu.open = false;
          const confirmed = typeof window.ebfkConfirm === 'function'
            ? await window.ebfkConfirm({
                title: 'Delete Resolved Report?',
                message: 'Are you sure you want to delete this resolved report? It will be removed from your profile and the public Resolved feed.',
                confirmText: 'Delete Report',
                danger: true
              })
            : confirm('Are you sure you want to delete this resolved report? It will be removed from your profile and the public Resolved feed.');
          if (!confirmed) return;
          deleteResolvedBtn.disabled = true;
          try {
            const res = await fetch('/api/reports/' + report.id, {
              method: 'DELETE',
              headers: { 'X-EBFK-Source': 'profile' }
            });
            if (res.ok) {
              userResolved = userResolved.filter(r => r.id !== report.id);
              updateCounts();
              renderResolved();
              window.dispatchEvent(new CustomEvent('ebfk-report-deleted', { detail: { id: report.id } }));
              window.ebfkShowToast?.('Resolved report deleted.');
            } else {
              const data = await res.json().catch(() => ({}));
              if (typeof window.ebfkShowToast === 'function') {
                window.ebfkShowToast(data.error || 'Could not delete this resolved report.', 'error');
              } else {
                alert(data.error || 'Could not delete this resolved report.');
              }
            }
          } catch {
            if (typeof window.ebfkShowToast === 'function') {
              window.ebfkShowToast('Network error while deleting report.', 'error');
            } else {
              alert('Network error while deleting report.');
            }
          } finally {
            deleteResolvedBtn.disabled = false;
          }
        });
      }

      paneResolvedList.appendChild(card);
    });
  }

  // Load User Data & Activity from Backend
  async function loadProfile() {
    try {
      const res = await fetch('/api/user/me/activity');
      if (res.ok) {
        const data = await res.json();
        activeUserData = data.user;
        userReports = data.reports || [];
        userOpinions = data.opinions || [];
        userResolved = data.resolved || [];

        renderUserProfile();
        updateCounts();
        renderReports();
        renderOpinions();
        renderResolved();
        return;
      }
    } catch {}

    // Fallback: Check sessionStorage / localStorage session
    const sessionEmail = sessionStorage.getItem('ebfk-public:signed-in-email') || localStorage.getItem('ebfk-public:signed-in-email');
    if (sessionEmail) {
      const saved = JSON.parse(localStorage.getItem('ebfk-public:account:' + sessionEmail) || 'null');
      if (saved) {
        activeUserData = {
          name: saved.name || 'Citizen User',
          email: sessionEmail,
          photo: saved.photo || '',
          city: saved.city || '',
          state: saved.state || ''
        };
      }
    }

    if (!activeUserData) {
      activeUserData = {
        name: 'Citizen Contributor',
        email: 'citizen.patna@gmail.com',
        photo: '',
        city: 'Patna',
        state: 'Bihar'
      };
    }

    // Default sample reports for demonstration if no live data
    userReports = [
      {
        id: 201,
        title: 'Open Drainage Overflowing onto Pedestrian Path',
        category: 'Water & Drainage',
        location: 'Fraser Road, Near Overbridge',
        city: 'Patna',
        state: 'Bihar',
        createdAt: Date.now() - 5 * 86400000,
        description: 'Blackwater backing up due to clogged storm drain, causing foul smell and health hazard.',
        evidence: [{ url: 'assets/images/landscape.jpg' }]
      }
    ];

    userOpinions = [
      {
        id: 'op-1',
        title: 'Need Dedicated Bi-Weekly Medical Screening in Slum Clusters',
        content: 'Mobile diagnostic vans offering basic health checks can improve public health resilience in high-density urban wards.',
        city: 'Patna',
        tags: ['PublicHealth', 'HealthcareAccess'],
        supportsCount: 29,
        commentsCount: 3,
        createdAt: Date.now() - 3 * 86400000
      }
    ];

    userResolved = [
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
      }
    ];

    renderUserProfile();
    updateCounts();
    renderReports();
    renderOpinions();
    renderResolved();
  }

  function renderUserProfile() {
    if (!activeUserData) return;
    if (profileNameEl) profileNameEl.textContent = activeUserData.name || 'Citizen User';
    if (profileEmailEl) profileEmailEl.textContent = activeUserData.email || '';
    if (profileLocationEl) {
      const loc = [activeUserData.city, activeUserData.state].filter(Boolean).join(', ') || 'Location not set — click Edit Profile';
      profileLocationEl.innerHTML = `<i data-icon="location"></i> ${escapeHtml(loc)}`;
      if (window.renderIcons) window.renderIcons(profileLocationEl);
    }
    if (activeUserData.photo && profileAvatarEl) {
      profileAvatarEl.src = activeUserData.photo;
      profileAvatarEl.hidden = false;
      if (profileAvatarPlaceholder) profileAvatarPlaceholder.hidden = true;
    } else if (profileAvatarPlaceholder) {
      const initials = (activeUserData.name || 'C').slice(0, 1).toUpperCase();
      profileAvatarPlaceholder.textContent = initials;
      profileAvatarPlaceholder.hidden = false;
      if (profileAvatarEl) profileAvatarEl.hidden = true;
    }
  }

  // Listen for resolution, reopen, and account location/login events
  window.addEventListener('ebfk-account-change', event => {
    if (event.detail?.fromProfilePage) return;
    const latest = window.getCommunityAccount?.();
    if (event.detail?.newSignIn) {
      loadProfile();
      return;
    }
    if (latest) {
      activeUserData = {
        ...(activeUserData || {}),
        name: latest.name || activeUserData?.name || 'Citizen User',
        email: latest.email || activeUserData?.email || '',
        photo: latest.photo || activeUserData?.photo || '',
        city: latest.city ?? activeUserData?.city ?? '',
        state: latest.state ?? activeUserData?.state ?? ''
      };
      renderUserProfile();
      if (editProfileDialog?.open) {
        const norm = window.EbfkLocations
          ? window.EbfkLocations.normalizeLocation(activeUserData.city, activeUserData.state)
          : { city: activeUserData.city, state: activeUserData.state };
        populateStateDropdown(norm.state);
        populateCityDropdown(editInputState?.value || '', norm.city, { allowSavedExtra: Boolean(norm.city) });
      }
    }
  });
  window.addEventListener('ebfk-report-resolved', ({ detail }) => {
    if (detail?.id) {
      userReports = userReports.filter(r => r.id !== detail.id);
      if (detail.report) {
        userResolved.unshift(detail.report);
      }
      updateCounts();
      renderReports();
      renderResolved();
    }
  });
  window.addEventListener('ebfk-report-reopened', () => {
    loadProfile();
  });
  window.addEventListener('ebfk-reports-stream-update', () => {
    loadProfile();
  });

  loadProfile();
})();
