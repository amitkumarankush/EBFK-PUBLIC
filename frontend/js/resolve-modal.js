(() => {
  // Reusable Issue Resolution Modal Component
  let modalDialog = null;
  let currentReport = null;
  let resolveCallback = null;
  let selectedPhotoFile = null;

  function ensureModal() {
    if (modalDialog && document.body.contains(modalDialog)) return modalDialog;

    modalDialog = document.createElement('dialog');
    modalDialog.id = 'resolve-issue-dialog';
    modalDialog.className = 'resolve-dialog';
    modalDialog.setAttribute('aria-labelledby', 'resolve-dialog-title');

    modalDialog.innerHTML = `
      <div class="resolve-dialog-content">
        <div class="resolve-dialog-header">
          <div class="resolve-title-row">
            <h2 id="resolve-dialog-title"><i data-icon="check-circle"></i> Mark Issue as Resolved</h2>
            <button class="close" type="button" data-resolve-close aria-label="Close">×</button>
          </div>
          <p class="resolve-dialog-subtext">Submit "After" proof photo and authority details to mark this civic problem as solved.</p>
          <div class="resolve-target-preview" id="resolve-target-preview"></div>
        </div>

        <form id="resolve-issue-form" class="resolve-dialog-form">
          <!-- 1. After Proof Photo Upload -->
          <div class="resolve-field-group">
            <label class="resolve-field-label">
              <span><strong>"After" Proof Photo *</strong> (Solved condition)</span>
            </label>
            <div class="resolve-upload-box" id="resolve-upload-box">
              <input type="file" id="resolve-proof-photo" accept="image/jpeg,image/png,image/webp" class="visually-hidden" required>
              <div class="resolve-upload-prompt" id="resolve-upload-prompt">
                <i data-icon="camera"></i>
                <span class="prompt-text">Click or drag &amp; drop to upload "After" proof photo</span>
                <span class="prompt-sub">JPEG, PNG, or WebP (max 10 MB)</span>
              </div>
              <div class="resolve-preview-container" id="resolve-preview-container" hidden>
                <img id="resolve-preview-img" alt="After resolution proof preview">
                <button type="button" class="resolve-remove-photo-btn" id="resolve-remove-photo" aria-label="Remove photo">✕</button>
              </div>
            </div>
          </div>

          <!-- 2. Solved By (Authority/Department) -->
          <div class="resolve-field-group">
            <label for="resolve-solved-by" class="resolve-field-label">
              <strong>Solved By (Authority / Department) *</strong>
            </label>
            <input list="authority-list" id="resolve-solved-by" name="solvedBy" class="resolve-input" placeholder="e.g. Patna Municipal Corporation, PWD, Traffic Police" required maxlength="120">
            <datalist id="authority-list">
              <option value="Municipal Corporation">
              <option value="Public Works Department (PWD)">
              <option value="Electricity Board">
              <option value="Traffic Police">
              <option value="Water & Sewerage Board">
              <option value="Urban Development Authority">
              <option value="Citizen Initiative">
              <option value="Contractor / Private Agency">
            </datalist>
          </div>

          <!-- 3. Resolution Date -->
          <div class="resolve-field-group">
            <label for="resolve-date" class="resolve-field-label">
              <strong>Resolution Date *</strong>
            </label>
            <input type="date" id="resolve-date" name="resolvedDate" class="resolve-input" required>
          </div>

          <!-- 4. Resolution Notes / Summary -->
          <div class="resolve-field-group">
            <label for="resolve-notes" class="resolve-field-label">
              <strong>Resolution Notes / Summary *</strong>
            </label>
            <textarea id="resolve-notes" name="remarks" class="resolve-textarea" rows="3" placeholder="Describe the resolution work completed (e.g. Large pothole near Pillar 32 has been repaired and blacktopped)" required maxlength="500"></textarea>
          </div>

          <p id="resolve-form-status" class="form-status" role="status"></p>

          <div class="resolve-form-actions">
            <button type="submit" class="pill bright" id="resolve-submit-btn">
              <i data-icon="check-circle"></i> Submit Proof &amp; Mark Resolved
            </button>
            <button type="button" class="pill outline" data-resolve-close>Cancel</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modalDialog);
    if (window.renderIcons) window.renderIcons(modalDialog);

    // Wire events
    const closeBtns = modalDialog.querySelectorAll('[data-resolve-close]');
    closeBtns.forEach(btn => btn.addEventListener('click', () => modalDialog.close()));

    const uploadBox = modalDialog.querySelector('#resolve-upload-box');
    const photoInput = modalDialog.querySelector('#resolve-proof-photo');
    const uploadPrompt = modalDialog.querySelector('#resolve-upload-prompt');
    const previewContainer = modalDialog.querySelector('#resolve-preview-container');
    const previewImg = modalDialog.querySelector('#resolve-preview-img');
    const removeBtn = modalDialog.querySelector('#resolve-remove-photo');
    const form = modalDialog.querySelector('#resolve-issue-form');
    const statusMsg = modalDialog.querySelector('#resolve-form-status');
    const submitBtn = modalDialog.querySelector('#resolve-submit-btn');

    uploadPrompt.addEventListener('click', () => photoInput.click());

    // Drag and drop support
    uploadBox.addEventListener('dragover', e => {
      e.preventDefault();
      uploadBox.classList.add('is-dragging');
    });
    uploadBox.addEventListener('dragleave', () => uploadBox.classList.remove('is-dragging'));
    uploadBox.addEventListener('drop', e => {
      e.preventDefault();
      uploadBox.classList.remove('is-dragging');
      if (e.dataTransfer.files?.[0]) {
        handlePhotoFile(e.dataTransfer.files[0]);
      }
    });

    photoInput.addEventListener('change', () => {
      if (photoInput.files?.[0]) {
        handlePhotoFile(photoInput.files[0]);
      }
    });

    removeBtn.addEventListener('click', e => {
      e.stopPropagation();
      selectedPhotoFile = null;
      photoInput.value = '';
      previewImg.src = '';
      previewContainer.hidden = true;
      uploadPrompt.hidden = false;
    });

    function handlePhotoFile(file) {
      if (!file.type.startsWith('image/')) {
        statusMsg.textContent = 'Please choose a valid image file (JPEG, PNG, WebP).';
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        statusMsg.textContent = 'Proof photo exceeds 10 MB limit. Please select a smaller photo.';
        return;
      }
      selectedPhotoFile = file;
      statusMsg.textContent = '';
      const reader = new FileReader();
      reader.onload = () => {
        previewImg.src = reader.result;
        uploadPrompt.hidden = true;
        previewContainer.hidden = false;
      };
      reader.readAsDataURL(file);
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!currentReport) return;
      if (!selectedPhotoFile) {
        statusMsg.textContent = 'Please upload an "After" proof photo to proceed.';
        return;
      }

      submitBtn.disabled = true;
      statusMsg.textContent = 'Submitting resolution proof…';

      try {
        const solvedBy = form.elements.solvedBy.value.trim();
        const resolvedDate = form.elements.resolvedDate.value;
        const remarks = form.elements.remarks.value.trim();
        const resolvedAt = resolvedDate ? new Date(resolvedDate).getTime() : Date.now();

        // Convert and optimize photo file using canvas
        const photoData = await new Promise((resolve, reject) => {
          const img = new Image();
          const reader = new FileReader();
          reader.onload = () => {
            img.onload = () => {
              const maxDim = 1600;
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
              const canvas = document.createElement('canvas');
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0, width, height);
              const format = selectedPhotoFile.type === 'image/png' ? 'image/png' : 'image/jpeg';
              const dataUrl = canvas.toDataURL(format, 0.85);
              const base64 = dataUrl.split(',')[1];
              resolve({ type: format, data: base64, preview: dataUrl });
            };
            img.onerror = () => {
              // Fallback to original file
              const result = reader.result;
              resolve({ type: selectedPhotoFile.type, data: result.split(',')[1], preview: result });
            };
            img.src = reader.result;
          };
          reader.onerror = reject;
          reader.readAsDataURL(selectedPhotoFile);
        });

        const payload = {
          afterPhoto: {
            type: photoData.type,
            data: photoData.data
          },
          afterImage: photoData.preview,
          solvedBy,
          resolvedAt,
          remarks
        };

        const res = await fetch('/api/reports/' + currentReport.id + '/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to mark issue as resolved.');
        }

        const resolvedReport = data.report || {
          ...currentReport,
          status: 'resolved',
          resolvedData: {
            afterImage: data.report?.resolvedData?.afterImage || photoData.preview,
            solvedBy,
            resolvedAt,
            remarks
          }
        };

        statusMsg.textContent = 'Issue successfully resolved! ✓';
        
        // Dispatch global event so feeds/profiles react immediately
        window.dispatchEvent(new CustomEvent('ebfk-report-resolved', {
          detail: { id: currentReport.id, report: resolvedReport }
        }));

        if (typeof resolveCallback === 'function') {
          resolveCallback(resolvedReport);
        }

        setTimeout(() => {
          modalDialog.close();
        }, 600);

      } catch (err) {
        statusMsg.textContent = err.message || 'Could not complete resolution.';
      } finally {
        submitBtn.disabled = false;
      }
    });

    return modalDialog;
  }

  window.openResolutionModal = function(report, onResolved) {
    if (!report) return;
    currentReport = report;
    resolveCallback = onResolved;
    selectedPhotoFile = null;

    const dialog = ensureModal();
    const targetPreview = dialog.querySelector('#resolve-target-preview');
    const photoInput = dialog.querySelector('#resolve-proof-photo');
    const previewContainer = dialog.querySelector('#resolve-preview-container');
    const uploadPrompt = dialog.querySelector('#resolve-upload-prompt');
    const previewImg = dialog.querySelector('#resolve-preview-img');
    const dateInput = dialog.querySelector('#resolve-date');
    const statusMsg = dialog.querySelector('#resolve-form-status');
    const form = dialog.querySelector('#resolve-issue-form');

    form.reset();
    statusMsg.textContent = '';
    selectedPhotoFile = null;
    photoInput.value = '';
    previewImg.src = '';
    previewContainer.hidden = true;
    uploadPrompt.hidden = false;

    // Today's date default
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;

    // Set target issue summary
    const beforePhoto = report.evidence?.[0]?.url || 'assets/images/landscape.jpg';
    targetPreview.innerHTML = `
      <div class="target-card-mini">
        <img src="${beforePhoto}" alt="Original Issue" class="target-thumb">
        <div class="target-info">
          <span class="target-category">${report.category || 'Civic Issue'}</span>
          <h4 class="target-title">${report.title || 'Reported Issue'}</h4>
          <span class="target-loc"><i data-icon="location"></i> ${report.location || report.city || 'Local area'}</span>
        </div>
      </div>
    `;
    if (window.renderIcons) window.renderIcons(targetPreview);

    dialog.showModal();
  };
})();
