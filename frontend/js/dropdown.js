/**
 * EBFK-PUBLIC — Universal Accessible Custom Dropdown Component
 * Automatically enhances all native <select> elements across the website
 * with the Dark Forest Green theme, animated directional arrow (⌄ / ⌃),
 * keyboard navigation, and seamless two-way sync with native elements.
 */

(function () {
  'use strict';

  // Downward Chevron SVG icon (closed state: points down ⌄)
  const CHEVRON_SVG = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9"></polyline>
    </svg>
  `;

  // Active open dropdown tracker
  let activeDropdown = null;

  function closeActiveDropdown() {
    if (!activeDropdown) return;
    const trigger = activeDropdown.querySelector('.ebfk-select-trigger');
    const menu = activeDropdown.querySelector('.ebfk-select-menu');
    if (trigger && menu) {
      trigger.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      menu.hidden = true;
      menu.classList.remove('opens-up');
    }
    activeDropdown = null;
  }

  function openDropdown(dropdown) {
    if (activeDropdown && activeDropdown !== dropdown) {
      closeActiveDropdown();
    }
    const trigger = dropdown.querySelector('.ebfk-select-trigger');
    const menu = dropdown.querySelector('.ebfk-select-menu');
    if (trigger && trigger.disabled) return;
    if (trigger && menu) {
      trigger.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      menu.hidden = false;
      activeDropdown = dropdown;

      // Smart viewport collision detection (opens upwards if near bottom of screen)
      const rect = trigger.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < 220 && rect.top > 220) {
        menu.classList.add('opens-up');
      } else {
        menu.classList.remove('opens-up');
      }

      // Smart right-edge detection (align to right if menu would overflow right viewport edge)
      if (rect.left + 240 > window.innerWidth && rect.right >= 200) {
        menu.classList.add('align-right');
      } else {
        menu.classList.remove('align-right');
      }

      // Scroll selected option into view
      const selected = menu.querySelector('.ebfk-select-option.is-selected');
      if (selected) {
        selected.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function toggleDropdown(dropdown) {
    const trigger = dropdown.querySelector('.ebfk-select-trigger');
    const isOpen = trigger && trigger.classList.contains('is-open');
    if (isOpen) {
      closeActiveDropdown();
    } else {
      openDropdown(dropdown);
    }
  }

  function syncDropdownFromSelect(select, dropdown) {
    const trigger = dropdown.querySelector('.ebfk-select-trigger');
    const triggerLabel = dropdown.querySelector('.ebfk-select-label');
    const menu = dropdown.querySelector('.ebfk-select-menu');
    if (!triggerLabel || !menu) return;

    const isDisabled = Boolean(select.disabled);
    if (trigger) trigger.disabled = isDisabled;
    dropdown.classList.toggle('is-disabled', isDisabled);
    if (isDisabled && activeDropdown === dropdown) closeActiveDropdown();

    const curIndex = select.selectedIndex;
    const selectedOption = (curIndex >= 0 && select.options[curIndex]) || select.options[0];
    const selectedText = selectedOption ? selectedOption.text : '';
    triggerLabel.textContent = selectedText;

    // Rebuild options in menu
    const optionsHtml = Array.from(select.options).map((opt, idx) => {
      const isSelected = idx === curIndex || (curIndex === -1 && opt.value === select.value);
      const val = opt.value;
      const text = opt.text;
      return `
        <div class="ebfk-select-option ${isSelected ? 'is-selected' : ''}"
             role="option"
             data-value="${escapeAttr(val)}"
             data-index="${idx}"
             aria-selected="${String(isSelected)}">
          <span class="ebfk-option-text">${escapeHtml(text)}</span>
          <span class="ebfk-select-check" aria-hidden="true">✓</span>
        </div>
      `;
    }).join('');

    menu.innerHTML = optionsHtml;
  }

  function enhanceSelect(select) {
    if (!select || select.dataset.ebfkEnhanced === 'true') return;
    select.dataset.ebfkEnhanced = 'true';

    // Hide native select visually while keeping it fully accessible to forms
    select.classList.add('ebfk-native-hidden');

    // Create custom dropdown container
    const dropdown = document.createElement('div');
    dropdown.className = 'ebfk-custom-select';
    if (select.id) dropdown.dataset.selectId = select.id;
    if (select.className) {
      if (select.classList.contains('opinion-select')) dropdown.classList.add('opinion-select-custom');
      if (select.classList.contains('form-select')) dropdown.classList.add('form-select-custom');
    }

    const selectId = select.id || ('select-' + Math.random().toString(36).substr(2, 9));
    const menuId = 'menu-' + selectId;

    dropdown.innerHTML = `
      <button type="button"
              class="ebfk-select-trigger"
              aria-haspopup="listbox"
              aria-expanded="false"
              aria-controls="${menuId}"
              aria-label="${select.getAttribute('aria-label') || select.name || 'Select option'}">
        <span class="ebfk-select-label"></span>
        <span class="ebfk-select-arrow" aria-hidden="true">${CHEVRON_SVG}</span>
      </button>
      <div class="ebfk-select-menu" id="${menuId}" role="listbox" hidden></div>
    `;

    // Insert custom dropdown right after native select
    select.insertAdjacentElement('afterend', dropdown);
    const trigger = dropdown.querySelector('.ebfk-select-trigger');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    select.addEventListener('invalid', event => {
      event.preventDefault();
      trigger.focus();
      openDropdown(dropdown);
    });
    for (const label of select.labels ?? []) {
      if (!select.hasAttribute('aria-label')) {
        const caption = [...label.childNodes].filter(node => node !== select && node !== dropdown)
          .map(node => node.textContent.trim()).filter(Boolean).join(' ');
        if (caption) trigger.setAttribute('aria-label', caption);
      }
      label.addEventListener('click', event => {
        if (event.target.closest('button, a, input, select, textarea, .ebfk-custom-select')) return;
        event.preventDefault();
        event.stopPropagation();
        trigger.focus();
        trigger.click();
      });
    }
    if (select.dataset.dropdownPrefix) {
      const prefix = document.createElement('span');
      prefix.className = 'ebfk-select-prefix';
      prefix.textContent = select.dataset.dropdownPrefix;
      prefix.setAttribute('aria-hidden', 'true');
      trigger.prepend(prefix);
    }

    // Initial sync
    syncDropdownFromSelect(select, dropdown);

    // Event listener on trigger button
    trigger.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      toggleDropdown(dropdown);
    });

    // Keyboard navigation on trigger
    trigger.addEventListener('keydown', event => {
      const menu = dropdown.querySelector('.ebfk-select-menu');
      const isOpen = trigger.classList.contains('is-open');

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!isOpen) {
          openDropdown(dropdown);
        } else {
          const options = Array.from(menu.querySelectorAll('.ebfk-select-option'));
          if (!options.length) return;
          const focused = menu.querySelector('.ebfk-select-option.is-focused') || menu.querySelector('.ebfk-select-option.is-selected');
          let nextIndex = 0;
          if (focused) {
            const curIndex = options.indexOf(focused);
            nextIndex = event.key === 'ArrowDown'
              ? (curIndex + 1) % options.length
              : (curIndex - 1 + options.length) % options.length;
          }
          options.forEach(o => o.classList.remove('is-focused'));
          options[nextIndex].classList.add('is-focused');
          options[nextIndex].scrollIntoView({ block: 'nearest' });
        }
      } else if (event.key === 'Enter' || event.key === ' ') {
        if (isOpen) {
          event.preventDefault();
          const focused = menu.querySelector('.ebfk-select-option.is-focused') || menu.querySelector('.ebfk-select-option.is-selected');
          if (focused) {
            selectOption(select, dropdown, focused.dataset.value);
            closeActiveDropdown();
          }
        } else if (event.key === ' ') {
          event.preventDefault();
          openDropdown(dropdown);
        }
      } else if (event.key === 'Escape') {
        if (isOpen) {
          event.preventDefault();
          closeActiveDropdown();
        }
      } else if (event.key === 'Tab') {
        closeActiveDropdown();
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        clearTimeout(trigger._typeTimer);
        trigger._typeQuery = (trigger._typeQuery || '') + event.key.toLowerCase();
        trigger._typeTimer = setTimeout(() => { trigger._typeQuery = ''; }, 700);
        const options = Array.from(menu.querySelectorAll('.ebfk-select-option'));
        const match = options.find(o => o.textContent.trim().toLowerCase().startsWith(trigger._typeQuery))
          || options.find(o => o.textContent.trim().toLowerCase().startsWith(event.key.toLowerCase()));
        if (match) {
          options.forEach(o => o.classList.remove('is-focused'));
          match.classList.add('is-focused');
          if (isOpen) {
            match.scrollIntoView({ block: 'nearest' });
          } else {
            selectOption(select, dropdown, match.dataset.value);
          }
        }
      }
    });

    // Option selection delegation
    dropdown.addEventListener('click', event => {
      const optEl = event.target.closest('.ebfk-select-option');
      if (!optEl) return;
      event.preventDefault();
      event.stopPropagation();
      const val = optEl.dataset.value;
      selectOption(select, dropdown, val);
      closeActiveDropdown();
      trigger.focus();
    });

    // Intercept property changes to value and selectedIndex on this select element
    // so any programmatic update (e.g. select.value = '...') immediately updates the UI
    const valDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    if (valDesc && !select._hasEbfkDescriptor) {
      select._hasEbfkDescriptor = true;
      Object.defineProperty(select, 'value', {
        get() {
          return valDesc.get.call(this);
        },
        set(newVal) {
          valDesc.set.call(this, newVal);
          syncDropdownFromSelect(this, dropdown);
        },
        configurable: true
      });
    }

    const idxDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
    if (idxDesc && !select._hasEbfkIdxDescriptor) {
      select._hasEbfkIdxDescriptor = true;
      Object.defineProperty(select, 'selectedIndex', {
        get() {
          return idxDesc.get.call(this);
        },
        set(newIdx) {
          idxDesc.set.call(this, newIdx);
          syncDropdownFromSelect(this, dropdown);
        },
        configurable: true
      });
    }

    // Sync when native select fires 'change'
    select.addEventListener('change', () => {
      syncDropdownFromSelect(select, dropdown);
    });

    // Sync on form reset
    if (select.form) {
      select.form.addEventListener('reset', () => {
        setTimeout(() => syncDropdownFromSelect(select, dropdown), 0);
      });
    }

    // MutationObserver to watch for dynamic option changes (e.g. state/city population)
    const observer = new MutationObserver(() => {
      syncDropdownFromSelect(select, dropdown);
    });
    observer.observe(select, { childList: true, subtree: true, attributes: true });
  }

  function selectOption(select, dropdown, val) {
    const changed = select.value !== val;
    select.value = val;
    syncDropdownFromSelect(select, dropdown);
    if (changed) {
      select.dispatchEvent(new Event('change', { bubbles: true }));
      select.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function escapeAttr(str) {
    return String(str ?? '')
      .replace(/"/g, '&quot;');
  }

  // Global outside click listener
  document.addEventListener('click', event => {
    if (!event.target.closest('.ebfk-custom-select')) {
      closeActiveDropdown();
    }
  });

  // Global Escape key listener
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeDropdown) {
      event.preventDefault();
      closeActiveDropdown();
    }
  });

  // Sync function for dynamically updated select elements
  window.syncCustomDropdown = function (select) {
    if (!select) return;
    const dropdown = select.nextElementSibling;
    if (dropdown && dropdown.classList.contains('ebfk-custom-select')) {
      syncDropdownFromSelect(select, dropdown);
    } else {
      enhanceSelect(select);
    }
  };

  // Init function for document or container
  window.initCustomDropdowns = function (root = document) {
    const selects = root.querySelectorAll('select:not([data-ebfk-enhanced="true"])');
    for (const select of selects) {
      enhanceSelect(select);
    }
  };

  // Run automatically on DOMContentLoaded or immediately if already loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.initCustomDropdowns());
  } else {
    window.initCustomDropdowns();
  }
})();
