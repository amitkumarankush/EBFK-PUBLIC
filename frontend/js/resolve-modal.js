(() => {
  // Reusable Issue Resolution Modal Component
  let modalDialog = null;
  let currentReport = null;
  let resolveCallback = null;
  let selectedPhotoFile = null;

  function toLocalDateInputValue(value = Date.now()) {
    const ts = typeof value === 'number' ? value : Date.parse(value);
    if (!Number.isFinite(ts) || ts <= 0) return '';
    const d = new Date(ts);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatDisplayDate(value) {
    const ts = typeof value === 'number' ? value : Date.parse(value);
    if (!Number.isFinite(ts) || ts <= 0) return '';
    return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function toResolvedTimestamp(dateStr, reportedAt) {
    const todayStr = toLocalDateInputValue(Date.now());
    const minTs = Number(reportedAt);
    let ts;
    if (!dateStr || dateStr === todayStr) {
      ts = Date.now();
    } else {
      const [y, m, d] = dateStr.split('-').map(Number);
      ts = y && m && d ? new Date(y, m - 1, d, 12, 0, 0).getTime() : Date.now();
    }
    if (Number.isFinite(minTs) && minTs > 0 && ts < minTs && dateStr === toLocalDateInputValue(minTs)) {
      ts = minTs;
    }
    return ts;
  }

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
            <small id="resolve-date-hint" class="resolve-field-hint" style="color:#8da995;font-size:.78rem;line-height:1.35;" hidden></small>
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
    const dateInput = modalDialog.querySelector('#resolve-date');
    const statusMsg = modalDialog.querySelector('#resolve-form-status');
    const submitBtn = modalDialog.querySelector('#resolve-submit-btn');

    const syncResolveDateValidity = () => {
      const minDate = dateInput.min;
      const val = dateInput.value;
      if (minDate && val && val < minDate) {
        const reportedAt = currentReport?.createdAt || currentReport?.created_at;
        const minLabel = formatDisplayDate(reportedAt) || minDate;
        const msg = `Resolution date cannot be before the report date (${minLabel}).`;
        dateInput.setCustomValidity(msg);
        statusMsg.textContent = msg;
        return false;
      }
      dateInput.setCustomValidity('');
      if (statusMsg.textContent.startsWith('Resolution date cannot be before')) {
        statusMsg.textContent = '';
      }
      return true;
    };
    dateInput.addEventListener('input', syncResolveDateValidity);
    dateInput.addEventListener('change', syncResolveDateValidity);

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
      if (!syncResolveDateValidity()) {
        dateInput.focus();
        return;
      }

      submitBtn.disabled = true;
      statusMsg.textContent = 'Submitting resolution proof…';

      try {
        const reportedAt = currentReport.createdAt || currentReport.created_at;
        const solvedBy = form.elements.solvedBy.value.trim();
        const resolvedDate = form.elements.resolvedDate.value;
        const remarks = form.elements.remarks.value.trim();
        const resolvedAt = toResolvedTimestamp(resolvedDate, reportedAt);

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
          resolvedDate,
          tzOffsetMinutes: new Date().getTimezoneOffset(),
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
    const dateHint = dialog.querySelector('#resolve-date-hint');
    const statusMsg = dialog.querySelector('#resolve-form-status');
    const form = dialog.querySelector('#resolve-issue-form');

    form.reset();
    statusMsg.textContent = '';
    selectedPhotoFile = null;
    photoInput.value = '';
    previewImg.src = '';
    previewContainer.hidden = true;
    uploadPrompt.hidden = false;

    const reportedAt = report.createdAt || report.created_at;
    const minDateStr = toLocalDateInputValue(reportedAt);
    const todayStr = toLocalDateInputValue(Date.now());
    dateInput.setCustomValidity('');
    if (minDateStr) {
      dateInput.min = minDateStr;
      if (dateHint) {
        dateHint.textContent = `Reported on ${formatDisplayDate(reportedAt)}. Choose a date on or after this date.`;
        dateHint.hidden = false;
      }
    } else {
      dateInput.removeAttribute('min');
      if (dateHint) {
        dateHint.textContent = '';
        dateHint.hidden = true;
      }
    }
    dateInput.value = minDateStr && minDateStr > todayStr ? minDateStr : todayStr;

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

  // Reusable Full Report Editor Modal (Title, Description, Category, Location & Photos)
  let editReportDialog = null;
  let editingReport = null;
  let editSavedCallback = null;
  let keptUrls = [];
  let pendingNewPhotos = []; // { type, data, preview }

  function ensureEditReportModal() {
    if (editReportDialog && document.body.contains(editReportDialog)) return editReportDialog;

    editReportDialog = document.createElement('dialog');
    editReportDialog.id = 'edit-report-full-dialog';
    editReportDialog.className = 'resolve-dialog';
    editReportDialog.setAttribute('aria-labelledby', 'edit-report-full-title');

    editReportDialog.innerHTML = `
      <div class="resolve-dialog-content">
        <div class="resolve-dialog-header">
          <div class="resolve-title-row">
            <h2 id="edit-report-full-title"><i data-icon="edit"></i> Edit Report</h2>
            <button class="close" type="button" data-edit-report-close aria-label="Close">×</button>
          </div>
          <p class="resolve-dialog-subtext">Update report title, description, category, location details, or photos.</p>
        </div>

        <form id="edit-report-full-form" class="resolve-dialog-form">
          <div class="resolve-field-group">
            <label for="edit-report-title-input" class="resolve-field-label"><strong>Title *</strong></label>
            <input type="text" id="edit-report-title-input" name="title" class="resolve-input" maxlength="200" required>
          </div>

          <div class="resolve-field-group">
            <label for="edit-report-desc-input" class="resolve-field-label"><strong>Description *</strong></label>
            <textarea id="edit-report-desc-input" name="description" class="resolve-textarea" rows="4" maxlength="5000" required></textarea>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.75rem;">
            <div class="resolve-field-group">
              <label for="edit-report-category-input" class="resolve-field-label"><strong>Category</strong></label>
              <select id="edit-report-category-input" name="category" class="resolve-input">
                <option value="Roads">Roads (Pothole / Damage)</option>
                <option value="Waste">Garbage / Waste</option>
                <option value="Waterlogging">Waterlogging (Flood)</option>
                <option value="Sewer / Drainage">Sewer / Drainage</option>
                <option value="Streetlights">Streetlight</option>
                <option value="Water">Water Supply</option>
                <option value="Air pollution">Air Pollution</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div class="resolve-field-group">
              <label for="edit-report-location-input" class="resolve-field-label"><strong>Area / Landmark</strong></label>
              <input type="text" id="edit-report-location-input" name="location" class="resolve-input" maxlength="120" placeholder="Street, landmark, colony">
            </div>
          </div>

          <div class="resolve-field-group" id="edit-report-custom-category-wrap" hidden style="display:none;">
            <label for="edit-report-custom-category-input" class="resolve-field-label"><strong>Custom Category *</strong></label>
            <input type="text" id="edit-report-custom-category-input" name="customCategory" class="resolve-input" maxlength="80" placeholder="Write custom category">
          </div>

          <div class="resolve-field-group">
            <label class="resolve-field-label"><strong>Photos *</strong></label>
            <div id="edit-report-photos-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(95px,1fr));gap:.55rem;margin-bottom:.5rem;"></div>
            <label class="pill outline" for="edit-report-add-photo" style="display:inline-flex;align-items:center;gap:.4rem;width:fit-content;cursor:pointer;font-size:.84rem;">
              <i data-icon="camera"></i> Add / Replace Photo
              <input type="file" id="edit-report-add-photo" accept="image/jpeg,image/png,image/webp" multiple class="visually-hidden">
            </label>
          </div>

          <p id="edit-report-full-status" class="form-status" role="status"></p>

          <div class="resolve-form-actions">
            <button type="submit" class="pill bright" id="edit-report-save-btn">
              <i data-icon="check"></i> Save Changes
            </button>
            <button type="button" class="pill outline" data-edit-report-close>Cancel</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(editReportDialog);
    window.renderIcons?.(editReportDialog);

    editReportDialog.querySelectorAll('[data-edit-report-close]').forEach(btn => {
      btn.addEventListener('click', () => editReportDialog.close());
    });

    const photosGrid = editReportDialog.querySelector('#edit-report-photos-grid');
    const photoInput = editReportDialog.querySelector('#edit-report-add-photo');
    const form = editReportDialog.querySelector('#edit-report-full-form');
    const statusMsg = editReportDialog.querySelector('#edit-report-full-status');
    const saveBtn = editReportDialog.querySelector('#edit-report-save-btn');

    function renderEditPhotosGrid() {
      photosGrid.innerHTML = '';
      const allPreviews = [
        ...keptUrls.map((url, idx) => ({ kind: 'kept', idx, src: url })),
        ...pendingNewPhotos.map((p, idx) => ({ kind: 'new', idx, src: p.preview }))
      ];
      for (const item of allPreviews) {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'position:relative;border-radius:.55rem;overflow:hidden;border:1px solid #366d42;aspect-ratio:4/3;background:#05140b;';
        wrap.innerHTML = `
          <img src="${item.src}" alt="Report photo preview" style="width:100%;height:100%;object-fit:cover;display:block;">
          <button type="button" aria-label="Remove photo" style="position:absolute;top:4px;right:4px;width:22px;height:22px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.78);color:#fff;font-size:11px;cursor:pointer;display:grid;place-items:center;">✕</button>
        `;
        wrap.querySelector('button').addEventListener('click', () => {
          if (item.kind === 'kept') keptUrls.splice(item.idx, 1);
          else pendingNewPhotos.splice(item.idx, 1);
          renderEditPhotosGrid();
        });
        photosGrid.appendChild(wrap);
      }
    }

    editReportDialog._renderPhotos = renderEditPhotosGrid;

    photoInput.addEventListener('change', async () => {
      const files = [...photoInput.files];
      photoInput.value = '';
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        if (keptUrls.length + pendingNewPhotos.length >= 6) {
          statusMsg.textContent = 'Maximum 6 photos allowed.';
          break;
        }
        try {
          const optimized = await new Promise((resolve, reject) => {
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
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                const format = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
                const dataUrl = canvas.toDataURL(format, 0.85);
                resolve({ type: format, data: dataUrl.split(',')[1], preview: dataUrl });
              };
              img.onerror = reject;
              img.src = reader.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          pendingNewPhotos.push(optimized);
          renderEditPhotosGrid();
          statusMsg.textContent = '';
        } catch {
          statusMsg.textContent = 'Could not read one of the selected photos.';
        }
      }
    });

    const customCatWrap = editReportDialog.querySelector('#edit-report-custom-category-wrap');
    const customCatInput = editReportDialog.querySelector('#edit-report-custom-category-input');

    function syncEditCustomCategory({ focus = false } = {}) {
      const isOther = form.elements.category?.value === 'Other';
      if (customCatWrap) {
        customCatWrap.hidden = !isOther;
        customCatWrap.style.display = isOther ? '' : 'none';
      }
      if (customCatInput) {
        customCatInput.required = isOther;
        if (!isOther) customCatInput.value = '';
        else if (focus) customCatInput.focus();
      }
    }

    form.elements.category?.addEventListener('change', () => syncEditCustomCategory({ focus: true }));
    editReportDialog._syncCustomCategory = syncEditCustomCategory;

    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (!editingReport || saveBtn.disabled) return;
      const title = form.elements.title.value.trim();
      const description = form.elements.description.value.trim();
      const selectedCategory = form.elements.category.value;
      const customCategory = (customCatInput?.value || '').trim();
      const category = selectedCategory === 'Other' ? customCategory : selectedCategory;
      const location = form.elements.location.value.trim();

      if (!title || !description) {
        statusMsg.textContent = 'Title and description are required.';
        return;
      }
      if (selectedCategory === 'Other' && !customCategory) {
        statusMsg.style.color = '#ff6b6b';
        statusMsg.textContent = 'Please enter a custom category.';
        customCatInput?.focus();
        return;
      }
      if (keptUrls.length === 0 && pendingNewPhotos.length === 0) {
        statusMsg.textContent = 'Please keep or upload at least one photo.';
        return;
      }

      saveBtn.disabled = true;
      statusMsg.style.color = '#86efac';
      statusMsg.textContent = 'Saving changes…';

      try {
        const res = await fetch('/api/reports/' + editingReport.id, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            description,
            category,
            location,
            keptEvidenceUrls: keptUrls,
            newPhotos: pendingNewPhotos.map(p => ({ type: p.type, data: p.data }))
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not save report changes.');

        const updatedReport = data.report || {
          ...editingReport,
          title,
          description,
          category,
          location,
          evidence: [
            ...keptUrls.map(url => ({ type: 'image/jpeg', url })),
            ...pendingNewPhotos.map(p => ({ type: p.type, url: p.preview }))
          ]
        };

        if (typeof editSavedCallback === 'function') {
          editSavedCallback(updatedReport);
        }
        window.dispatchEvent(new CustomEvent('ebfk-report-updated', { detail: { report: updatedReport } }));
        editReportDialog.close();
      } catch (err) {
        statusMsg.style.color = '#ff6b6b';
        statusMsg.textContent = err.message || 'Could not update report.';
      } finally {
        saveBtn.disabled = false;
      }
    });

    return editReportDialog;
  }

  window.openEditReportModal = function(report, onSaved) {
    if (!report) return;
    editingReport = report;
    editSavedCallback = onSaved;
    keptUrls = (report.evidence || []).filter(e => e.type?.startsWith('image/') && e.url).map(e => e.url);
    pendingNewPhotos = [];

    const dialog = ensureEditReportModal();
    const form = dialog.querySelector('#edit-report-full-form');
    const statusMsg = dialog.querySelector('#edit-report-full-status');

    form.elements.title.value = report.title || '';
    form.elements.description.value = report.description || '';
    const catSelect = form.elements.category;
    const customCatInput = form.querySelector('#edit-report-custom-category-input');
    if (catSelect) {
      const hasOption = [...catSelect.options].some(o => o.value === report.category);
      if (hasOption && report.category !== 'Other') {
        catSelect.value = report.category;
        if (customCatInput) customCatInput.value = '';
      } else {
        catSelect.value = 'Other';
        if (customCatInput) customCatInput.value = report.category && report.category !== 'Other' ? report.category : '';
      }
    }
    dialog._syncCustomCategory?.();
    form.elements.location.value = report.location || '';
    statusMsg.textContent = '';

    dialog._renderPhotos?.();
    window.renderIcons?.(dialog);
    dialog.showModal();
  };
})();
