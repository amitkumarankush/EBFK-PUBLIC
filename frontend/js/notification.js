(() => {
  const feedContainer = document.querySelector('#notification-feed-list');
  const feedStatus = document.querySelector('#notification-feed-status');
  const filterBtns = document.querySelectorAll('.notif-filter-btn');
  const pendingCountEl = document.querySelector('#pending-filter-count');
  const refreshBtn = document.querySelector('#refresh-notifications-btn');

  const disputeDialog = document.querySelector('#dispute-dialog');
  const disputeForm = document.querySelector('#dispute-form');
  const disputeUploadBox = document.querySelector('#dispute-upload-box');
  const disputePhotoInput = document.querySelector('#dispute-photo-file');
  const disputeUploadPrompt = document.querySelector('#dispute-upload-prompt');
  const disputePreviewWrap = document.querySelector('#dispute-preview-wrap');
  const disputePreviewImg = document.querySelector('#dispute-preview-img');
  const disputeRemarks = document.querySelector('#dispute-remarks');
  const disputeStatus = document.querySelector('#dispute-status');
  const disputeSubmitBtn = document.querySelector('#dispute-submit-btn');

  let notifications = [];
  let currentFilter = 'all';
  let activeDisputeNotifId = null;
  let activeDisputePhotoData = null;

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

  // Fallback notifications for demo/offline preview if user has none
  const mockNotifications = [
    {
      _id: 'sample-notif-1',
      type: 'issue-resolved-verify',
      reportId: 101,
      reportTitle: 'Dangerous Pothole on Main Road',
      location: 'Boring Road, Pillar 32, Patna',
      solvedBy: 'Patna Municipal Corporation',
      remarks: 'Filled with bitumen mix and steamrolled to level.',
      beforeImage: 'assets/images/explore-road-close.jpg',
      afterImage: 'assets/images/explore-road-wide.jpg',
      createdAt: Date.now() - 3600000,
      resolutionStatus: 'pending'
    }
  ];

  async function loadNotifications() {
    if (feedStatus) feedStatus.textContent = 'Loading notifications…';
    feedContainer.innerHTML = '';

    try {
      const res = await fetch('/api/community/notifications');
      if (res.ok) {
        const data = await res.json();
        notifications = Array.isArray(data.items) ? data.items : [];
      } else {
        notifications = [];
      }
    } catch {
      notifications = [];
    }

    // Merge mock notifications if empty and not in active backend session
    if (notifications.length === 0 && (!window.isSignedIn || !window.isSignedIn())) {
      notifications = [...mockNotifications];
    }

    renderNotifications();
    updatePendingBadge();
  }

  function updatePendingBadge() {
    const pendingList = notifications.filter(n => n.type === 'issue-resolved-verify' && n.resolutionStatus === 'pending');
    if (pendingCountEl) {
      if (pendingList.length > 0) {
        pendingCountEl.textContent = pendingList.length;
        pendingCountEl.hidden = false;
      } else {
        pendingCountEl.hidden = true;
      }
    }
    const headerBadge = document.querySelector('#header-notification-badge');
    if (headerBadge) {
      const hasUnread = notifications.some(n => n.read === false);
      headerBadge.textContent = '';
      headerBadge.hidden = !hasUnread;
    }
  }

  function renderNotifications() {
    feedContainer.innerHTML = '';
    if (feedStatus) feedStatus.textContent = '';

    let displayList = notifications;
    if (currentFilter === 'action-required') {
      displayList = notifications.filter(n => n.type === 'issue-resolved-verify' && n.resolutionStatus === 'pending');
    }

    if (displayList.length === 0) {
      feedContainer.innerHTML = `
        <div class="notif-empty">
          <i data-icon="bell"></i>
          <h3>No Notifications</h3>
          <p>${currentFilter === 'action-required' ? 'No pending verification requests at this time.' : 'You have no notifications yet.'}</p>
        </div>
      `;
      if (window.renderIcons) window.renderIcons(feedContainer);
      return;
    }

    displayList.forEach(notif => {
      feedContainer.appendChild(makeNotificationCard(notif));
    });

    if (window.renderIcons) window.renderIcons(feedContainer);
  }

  function makeNotificationCard(notif) {
    const card = document.createElement('article');
    card.className = 'notif-card' + (notif.resolutionStatus === 'pending' ? ' is-pending' : '');
    card.id = 'notif-' + notif._id;

    if (notif.type === 'issue-resolved-verify') {
      const beforeImg = notif.beforeImage || 'assets/images/landscape.jpg';
      const afterImg = notif.afterImage || beforeImg;
      const solvedBy = notif.solvedBy || 'Local Authority';
      const remarks = notif.remarks || 'Issue reported as fixed.';
      const title = notif.reportTitle || 'Civic Issue';
      const locStr = notif.location || 'Local Area';
      const dateStr = formatDate(notif.createdAt);

      let actionHtml = '';
      if (notif.resolutionStatus === 'verified') {
        actionHtml = `
          <div class="notif-status-badge verified">
            <i data-icon="check"></i> You verified this resolution. Thank you for validating civic work!
          </div>
        `;
      } else if (notif.resolutionStatus === 'disputed') {
        actionHtml = `
          <div class="notif-status-badge disputed">
            <i data-icon="close"></i> You disputed this resolution. Proof submitted: "${escapeHtml(notif.disputeRemarks || '')}"
          </div>
        `;
      } else {
        actionHtml = `
          <div class="notif-action-box">
            <h4><i data-icon="shield-check"></i> Has this issue actually been resolved?</h4>
            <div class="notif-action-buttons">
              <button type="button" class="pill bright btn-confirm-resolution" data-notif-id="${notif._id}">
                <i data-icon="check"></i> Yes, Confirmed Resolved
              </button>
              <button type="button" class="pill outline btn-dispute-resolution" data-notif-id="${notif._id}" style="color:#fca5a5; border-color:#ef4444;">
                <i data-icon="close"></i> No, Not Resolved (Dispute)
              </button>
            </div>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="notif-meta-top">
          <span class="notif-tag verify"><i data-icon="check-circle"></i> Verification Request</span>
          <span class="notif-date">${dateStr}</span>
        </div>

        <h3 class="notif-title">${escapeHtml(title)}</h3>
        <div class="notif-location"><i data-icon="location"></i> ${escapeHtml(locStr)}</div>

        <div class="notif-remarks-box">
          <strong>Solved by:</strong> ${escapeHtml(solvedBy)}<br>
          <strong>Authority Summary:</strong> ${escapeHtml(remarks)}
        </div>

        <div class="notif-duo-photos">
          <div class="notif-photo-wrap" title="Problem Before Photo">
            <img src="${escapeHtml(beforeImg)}" alt="Before" loading="lazy">
            <span class="badge-before">Before</span>
          </div>
          <div class="notif-photo-wrap" title="Resolution Proof Photo">
            <img src="${escapeHtml(afterImg)}" alt="After" loading="lazy">
            <span class="badge-after">After</span>
          </div>
        </div>

        ${actionHtml}
      `;

      // Wire verification button
      const confirmBtn = card.querySelector('.btn-confirm-resolution');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', () => handleVerifyResolution(notif._id));
      }

      // Wire dispute button
      const disputeBtn = card.querySelector('.btn-dispute-resolution');
      if (disputeBtn) {
        disputeBtn.addEventListener('click', () => openDisputeModal(notif._id));
      }

      return card;
    }

    // Generic notification card
    card.innerHTML = `
      <div class="notif-meta-top">
        <span class="notif-tag info"><i data-icon="bell"></i> Update</span>
        <span class="notif-date">${formatDate(notif.createdAt)}</span>
      </div>
      <h3 class="notif-title">${escapeHtml(notif.title || 'Community Update')}</h3>
      <p style="color:#bed2c0; margin:0;">${escapeHtml(notif.message || 'New update regarding your community activity.')}</p>
    `;
    return card;
  }

  async function handleVerifyResolution(notifId) {
    const card = document.querySelector('#notif-' + notifId);
    const confirmBtn = card?.querySelector('.btn-confirm-resolution');
    if (confirmBtn) confirmBtn.disabled = true;

    try {
      const res = await fetch(`/api/community/notifications/${notifId}/response`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'verified' })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to submit verification.');
      }

      // Update in memory
      const target = notifications.find(n => String(n._id) === String(notifId));
      if (target) target.resolutionStatus = 'verified';

      renderNotifications();
      updatePendingBadge();
    } catch (err) {
      alert(err.message || 'Could not verify resolution.');
      if (confirmBtn) confirmBtn.disabled = false;
    }
  }

  function openDisputeModal(notifId) {
    activeDisputeNotifId = notifId;
    activeDisputePhotoData = null;

    if (disputeForm) disputeForm.reset();
    if (disputeUploadPrompt) disputeUploadPrompt.hidden = false;
    if (disputePreviewWrap) disputePreviewWrap.hidden = true;
    if (disputePreviewImg) disputePreviewImg.removeAttribute('src');
    if (disputeStatus) disputeStatus.textContent = '';
    if (disputeSubmitBtn) disputeSubmitBtn.disabled = false;

    if (window.renderIcons) window.renderIcons(disputeDialog);
    disputeDialog.showModal();
  }

  // Dispute photo upload with canvas compression
  if (disputeUploadBox && disputePhotoInput) {
    disputeUploadBox.addEventListener('click', () => disputePhotoInput.click());

    disputePhotoInput.addEventListener('change', () => {
      const file = disputePhotoInput.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 1200;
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
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          activeDisputePhotoData = dataUrl;

          if (disputePreviewImg) disputePreviewImg.src = dataUrl;
          if (disputeUploadPrompt) disputeUploadPrompt.hidden = true;
          if (disputePreviewWrap) disputePreviewWrap.hidden = false;
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // Dispute Form Submit
  if (disputeForm) {
    disputeForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!activeDisputeNotifId) return;

      if (!activeDisputePhotoData) {
        if (disputeStatus) {
          disputeStatus.textContent = 'Please provide a proof photo showing the problem still exists.';
          disputeStatus.style.color = '#ff6b6b';
        }
        return;
      }

      const remarks = disputeRemarks ? disputeRemarks.value.trim() : '';
      if (!remarks) {
        if (disputeStatus) {
          disputeStatus.textContent = 'Please explain why the issue is not resolved.';
          disputeStatus.style.color = '#ff6b6b';
        }
        return;
      }

      if (disputeSubmitBtn) disputeSubmitBtn.disabled = true;
      if (disputeStatus) {
        disputeStatus.textContent = 'Submitting dispute proof…';
        disputeStatus.style.color = '#86efac';
      }

      try {
        const res = await fetch(`/api/community/notifications/${activeDisputeNotifId}/response`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: 'disputed',
            remarks,
            proofPhoto: activeDisputePhotoData
          })
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to submit dispute.');
        }

        const target = notifications.find(n => String(n._id) === String(activeDisputeNotifId));
        if (target) {
          target.resolutionStatus = 'disputed';
          target.disputeRemarks = remarks;
        }

        if (disputeStatus) disputeStatus.textContent = 'Dispute submitted. Issue reopened! ✓';
        window.dispatchEvent(new CustomEvent('ebfk-report-reopened', { detail: { reportId: target?.reportId } }));
        setTimeout(() => {
          disputeDialog.close();
          renderNotifications();
          updatePendingBadge();
        }, 600);
      } catch (err) {
        if (disputeStatus) {
          disputeStatus.textContent = err.message || 'Error submitting dispute.';
          disputeStatus.style.color = '#ff6b6b';
        }
        if (disputeSubmitBtn) disputeSubmitBtn.disabled = false;
      }
    });
  }

  // Close dispute dialog
  if (disputeDialog) {
    disputeDialog.querySelectorAll('[data-close-dispute]').forEach(btn => {
      btn.addEventListener('click', () => disputeDialog.close());
    });
  }

  // Filter Buttons
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      currentFilter = btn.dataset.filter;
      renderNotifications();
    });
  });

  // Refresh Button
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => loadNotifications());
  }

  loadNotifications();
})();
