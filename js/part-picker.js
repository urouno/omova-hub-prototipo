// Selector inteligente de Número de parte: filtro opcional de Categoría + buscador instantáneo (clave, OEM, descripción)
(function (global) {
  'use strict';

  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const pickerState = {}; // { [id]: { cat: '', query: '' } }
  const callbacks = {};   // { [id]: fn(np) }
  let activeId = null;
  let highlightedIdx = 0;
  let floatingEl = null;

  function getPartsCatalog(currentValue) {
    const base = (global.HubDB && global.HubDB.state && global.HubDB.state.derived && global.HubDB.state.derived.numerosDeParte) || [];
    if (currentValue && !base.some((p) => p.np === currentValue)) {
      return [{ np: currentValue, oem: 'N/A', desc: 'Pieza registrada actualmente', cat: 'En registro', existencia: 0 }, ...base];
    }
    return base;
  }

  function getCategories(parts) {
    return [...new Set(parts.map((p) => p.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  }

  function filterParts(id, currentValue) {
    const parts = getPartsCatalog(currentValue);
    const st = pickerState[id] || { cat: '', query: '' };
    const q = norm(st.query);
    const cat = st.cat || '';

    const matched = parts.filter((p) => {
      if (cat && p.cat !== cat) return false;
      if (!q) return true;
      return norm(p.np).includes(q) || norm(p.oem).includes(q) || norm(p.desc).includes(q);
    });

    if (q) {
      matched.sort((a, b) => {
        const an = norm(a.np);
        const bn = norm(b.np);
        const aStarts = an.startsWith(q) ? 0 : an.includes(q) ? 1 : norm(a.oem).includes(q) ? 2 : 3;
        const bStarts = bn.startsWith(q) ? 0 : bn.includes(q) ? 1 : norm(b.oem).includes(q) ? 2 : 3;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return an.localeCompare(bn);
      });
    }
    return matched;
  }

  function ensureFloating() {
    if (floatingEl && document.body.contains(floatingEl)) return floatingEl;
    floatingEl = document.createElement('ul');
    floatingEl.id = 'hub-smart-picker-floating';
    floatingEl.className = 'part-picker-list';
    floatingEl.style.display = 'none';
    document.body.appendChild(floatingEl);
    return floatingEl;
  }

  function positionFloating(inputEl) {
    const el = ensureFloating();
    const rect = inputEl.getBoundingClientRect();
    const width = Math.max(rect.width, 360);
    const maxRight = window.innerWidth - 16;
    const left = Math.max(12, Math.min(rect.left, maxRight - width));
    const spaceBelow = window.innerHeight - rect.bottom - 14;
    const spaceAbove = rect.top - 14;

    el.style.width = `${Math.min(width, window.innerWidth - 24)}px`;
    el.style.left = `${left}px`;

    if (spaceBelow >= 220 || spaceBelow >= spaceAbove) {
      el.style.top = `${rect.bottom + 4}px`;
      el.style.bottom = 'auto';
      el.style.maxHeight = `${Math.max(180, Math.min(320, spaceBelow))}px`;
    } else {
      el.style.top = 'auto';
      el.style.bottom = `${window.innerHeight - rect.top + 4}px`;
      el.style.maxHeight = `${Math.max(180, Math.min(320, spaceAbove))}px`;
    }
  }

  function renderDropdownList(id) {
    const inputEl = document.getElementById(`hub-sp-inp-${id}`);
    if (!inputEl) { close(); return; }
    const currentValue = inputEl.getAttribute('data-current') || '';
    const el = ensureFloating();
    positionFloating(inputEl);

    const allMatches = filterParts(id, currentValue);
    const limit = 25;
    const shown = allMatches.slice(0, limit);
    if (highlightedIdx >= shown.length) highlightedIdx = Math.max(0, shown.length - 1);

    const hidden = allMatches.length - shown.length;
    const itemsHtml = shown
      .map((p, idx) => {
        const stock = Number(p.existencia || 0);
        const oem = p.oem && p.oem !== 'N/A' ? `<small> · OEM ${esc(p.oem)}</small>` : '';
        return `<li class="${idx === highlightedIdx ? 'highlighted' : ''} ${p.np === currentValue ? 'selected' : ''}" role="option" data-np="${esc(p.np)}" onmousedown="event.preventDefault(); HubPartPicker.select('${esc(id)}', '${esc(p.np)}')"><strong>${esc(p.np)}</strong><span>${esc(p.desc || '')}${oem}</span><em class="part-picker-stock ${stock <= 0 ? 'no-stock' : ''}">${stock} disp.</em></li>`;
      })
      .join('');

    el.innerHTML =
      (allMatches.length ? '' : '<li class="part-picker-empty">Sin coincidencias</li>') +
      itemsHtml +
      (hidden > 0 ? `<li class="part-picker-empty">Escribe para ver ${hidden} más…</li>` : '');
    el.style.display = 'block';
  }

  function open(id) {
    activeId = id;
    highlightedIdx = 0;
    renderDropdownList(id);
  }

  function close() {
    activeId = null;
    if (floatingEl) floatingEl.style.display = 'none';
  }

  function select(id, np) {
    const inputEl = document.getElementById(`hub-sp-inp-${id}`);
    if (inputEl) {
      const cat = (pickerState[id] && pickerState[id].cat) || '';
      pickerState[id] = { cat, query: '' };
      const parts = getPartsCatalog(np);
      const chosen = parts.find((p) => p.np === np);
      inputEl.value = chosen ? `${chosen.np}${chosen.desc ? ' · ' + chosen.desc : ''}` : np;
      inputEl.setAttribute('data-current', np);
      inputEl.blur();
    }
    close();
    if (typeof callbacks[id] === 'function') {
      callbacks[id](np);
    }
  }

  function registerCallback(id, fn) {
    callbacks[id] = fn;
  }

  function render({ id, value, placeholder, compact }) {
    const parts = getPartsCatalog(value);
    const cats = getCategories(parts);
    const st = pickerState[id] || { cat: '', query: '' };
    pickerState[id] = st;

    const currentPart = parts.find((p) => p.np === value);
    const displayText = activeId === id
      ? st.query
      : currentPart
      ? `${currentPart.np}${currentPart.desc ? ' · ' + currentPart.desc : ''}`
      : (value || '');

    return `
      <div class="part-picker ${cats.length ? 'has-category' : ''}" data-picker-id="${esc(id)}">
        ${cats.length ? `<select class="part-picker-category" title="Filtrar por categoría (opcional)" onchange="HubPartPicker.onCatChange('${esc(id)}', this.value)">
          <option value="">Todas las categorías</option>
          ${cats.map((c) => `<option value="${esc(c)}" ${st.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>` : ''}
        <input id="hub-sp-inp-${esc(id)}" type="text" autocomplete="off" spellcheck="false" data-current="${esc(value || '')}" placeholder="${esc(placeholder || 'Escribe la clave o descripción…')}" value="${esc(displayText)}" onfocus="HubPartPicker.onFocus('${esc(id)}', this)" oninput="HubPartPicker.onInput('${esc(id)}', this.value)" onkeydown="HubPartPicker.onKeyDown(event, '${esc(id)}')" onblur="HubPartPicker.onBlur('${esc(id)}')">
      </div>`;
  }

  const HubPartPicker = {
    render,
    registerCallback,
    open,
    close,
    select,
    onCatChange(id, cat) {
      if (!pickerState[id]) pickerState[id] = { cat: '', query: '' };
      pickerState[id].cat = cat;
      pickerState[id].query = '';
      const inp = document.getElementById(`hub-sp-inp-${id}`);
      if (inp) {
        inp.value = '';
        inp.focus();
      }
      open(id);
    },
    onFocus(id, inputEl) {
      if (!pickerState[id]) pickerState[id] = { cat: '', query: '' };
      pickerState[id].query = '';
      inputEl.value = '';
      open(id);
    },
    onInput(id, val) {
      if (!pickerState[id]) pickerState[id] = { cat: '', query: '' };
      pickerState[id].query = val;
      activeId = id;
      highlightedIdx = 0;
      renderDropdownList(id);
    },
    clear(id) {
      if (!pickerState[id]) pickerState[id] = { cat: '', query: '' };
      pickerState[id].query = '';
      const inp = document.getElementById(`hub-sp-inp-${id}`);
      if (inp) {
        inp.value = '';
        inp.focus();
      }
      open(id);
    },
    onKeyDown(e, id) {
      if (activeId !== id) return;
      const inputEl = document.getElementById(`hub-sp-inp-${id}`);
      const currentValue = inputEl ? (inputEl.getAttribute('data-current') || '') : '';
      const shown = filterParts(id, currentValue).slice(0, 25);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (shown.length) highlightedIdx = (highlightedIdx + 1) % shown.length;
        renderDropdownList(id);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (shown.length) highlightedIdx = (highlightedIdx - 1 + shown.length) % shown.length;
        renderDropdownList(id);
      } else if (e.key === 'Enter') {
        if (shown[highlightedIdx]) {
          e.preventDefault();
          select(id, shown[highlightedIdx].np);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
        if (inputEl) inputEl.blur();
      }
    },
    onBlur(id) {
      setTimeout(() => {
        if (activeId === id) {
          const inp = document.getElementById(`hub-sp-inp-${id}`);
          if (inp) {
            const val = inp.getAttribute('data-current') || '';
            const parts = getPartsCatalog(val);
            const cur = parts.find((p) => p.np === val);
            inp.value = cur ? `${cur.np}${cur.desc ? ' · ' + cur.desc : ''}` : val;
          }
          close();
        }
      }, 120);
    }
  };

  document.addEventListener('mousedown', (e) => {
    if (!activeId) return;
    if (floatingEl && floatingEl.contains(e.target)) return;
    if (e.target && e.target.closest && e.target.closest('.part-picker')) return;
    close();
  });

  window.addEventListener('resize', () => {
    if (activeId) renderDropdownList(activeId);
  });

  global.HubPartPicker = HubPartPicker;
})(window);
