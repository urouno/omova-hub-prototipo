// Vistas de las 9 pantallas de Inventario — 1:1 con Omova HUB en línea (sin data-v-*)
(function (global) {
  'use strict';

  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const money = (n) =>
    '$' +
    Number(n || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  const downloadSvg =
    '<svg viewBox="0 0 24 24" aria-hidden="true" class="download-icon"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"></path></svg>';

  const chevronSvg =
    '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 7.5 10 12l4.5-4.5"></path></svg>';

  // Fecha como la muestra el HUB en línea: 24 Dec 2026, 15:43
  const fmtDate = (v) => {
    const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
    if (!m) return String(v || '—');
    const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m[2]) - 1];
    return `${Number(m[3])} ${mon} ${m[1]}${m[4] ? `, ${m[4]}` : ''}`;
  };
  const partDesc = (db, np) => {
    const p = ((db.derived && db.derived.numerosDeParte) || []).find((x) => x.np === np);
    return p ? p.desc : '';
  };

  const invState = {
    listadosTab: 'Entidades fiscales',
    listadosLoading: false,
    listingError: '',
    editingListingId: null,
    partsQuery: '',
    partsCat: '',
    partsMode: 'all', // all | incomplete
    partsPage: 1,
    partsPerPage: 25,
    movQuery: '',
    movType: '',
    movWh: '',
    movOwner: '',
    movFrom: '',
    movTo: '',
    movPage: 1,
    movPerPage: 25,
    initialPreview: null,
    expandedOrders: {},
    ordQuery: '',
    ordStatus: '',
    ordOwner: '',
    ordPage: 1,
    ordPerPage: 25,
    expandedReleases: {},
    receptionStage: 'to_receive',
    receptionOwner: '',
    ingressStage: 'to_ingress',
    ingressOwner: '',
    ingressQuery: '',
    ingressPage: 1,
    ingressPerPage: 25,
    stockQuery: '',
    stockWh: '',
    stockOwner: '',
    stockCat: '',
    expandedStock: {},
    trQuery: '',
    trWh: '',
    trStatus: '',
    trPage: 1,
    trPerPage: 25,
    modal: null, // { type, payload }
    modalError: '',
    tempLines: [],
    tempCostLines: [],
    partPickerQuery: '',
    partPickerSelected: '',
    historicPartNp: ''
  };

  // Cambio #43: detectar pedimentos dañados por notación científica de Excel (ej. 2.616186160037E+14)
  function isScientificPedimento(val) {
    return /^\s*\d+(?:[.,]\d+)?e[+-]?\d+\s*$/i.test(String(val || '').trim());
  }

  // Persona de la sesión: con roles apagados siempre es GOD, como en línea
  function currentUser() {
    return (global.HubRoles && HubRoles.isEnabled() && HubRoles.activeUserName()) || 'GOD';
  }
  const isoStamp = (v) => esc(String(v || '').replace(/^(\d{4}-\d\d-\d\d \d\d:\d\d)$/, '$1:00') || '—');
  const adjustText = (a) => a.lines.map((l) => `${esc(l.np)} −${l.qty.toLocaleString('es-MX')}`).join(', ');

  function renderPedimentoValue(val, pending) {
    const txt = String(val || '').trim();
    if (!txt) return '—';
    if (pending && isScientificPedimento(txt)) {
      return `<span class="pedimento-value">${esc(txt)}<b class="pedimento-damaged" title="Excel guardó este pedimento en notación científica y perdió sus últimos dígitos. Hay que corregirlo con el número real.">⚠ Notación científica · corregir</b></span>`;
    }
    return esc(txt);
  }

  // Cambio #42: clasificar si un número de parte se cuenta en piezas (PZA) o se mide (cm² / g)
  function getPartUnitBucket(db, np) {
    const ocf = global.HubDB && HubDB.ocf;
    if (ocf) {
      const u = ocf.getStockUnit(np);
      if (u === 'CM2' || u === 'CM3') return 'cm2';
      if (u === 'GR') return 'g';
      if (ocf.isSingleScanPart && ocf.isSingleScanPart(np, u)) return 'cm2';
    }
    const part = ((db && db.derived && db.derived.numerosDeParte) || []).find((x) => String(x.np || '').toUpperCase() === String(np || '').toUpperCase());
    const raw = String((part && (part.unidad || part.unit)) || 'PZA').trim().toUpperCase();
    if (raw === 'CM2' || raw === 'CM3' || raw === 'M2' || raw === 'M LINEAL') return 'cm2';
    if (raw === 'GR' || raw === 'G' || raw === 'KG' || raw === 'KILOS') return 'g';
    return 'pza';
  }

  function exportXlsxOrCsv(filename, headers, rows) {
    if (typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      // Cambio #43: forzar columna Pedimento (y códigos largos de 12+ dígitos) como texto para que Excel no los convierta a E+14
      if (global.HubDB && HubDB.state && HubDB.state.requestedChangesEnabled) {
        const pedCols = headers.map((h, i) => (/pedimento/i.test(String(h || '')) ? i : -1)).filter((i) => i >= 0);
        rows.forEach((r, rIdx) => {
          r.forEach((v, cIdx) => {
            const s = String(v == null ? '' : v).trim();
            if (pedCols.includes(cIdx) || /^\d{12,}$/.test(s)) {
              const ref = XLSX.utils.encode_cell({ r: rIdx + 1, c: cIdx });
              if (ws[ref]) {
                ws[ref].t = 's';
                ws[ref].v = s;
                ws[ref].z = '@';
              }
            }
          });
        });
      }
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Datos');
      XLSX.writeFile(wb, `${filename}.xlsx`);
      return;
    }
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${filename}.csv`;
    a.click();
  }

  // =========================================================================
  // 1. LISTADOS BASE (/inventario/entidades-fiscales)
  // =========================================================================
  function renderListadosBase(db) {
    const d = db.derived || {};
    const tab = invState.listadosTab;
    const listingPermission = {
      'Entidades fiscales': 'fiscal', Proveedores: 'suppliers', Almacenes: 'warehouses', 'Números de importación': 'imports'
    }[tab];
    const tabs = ['Entidades fiscales', 'Proveedores', 'Almacenes', 'Números de importación'];

    let formHtml = '';
    let headers = [];
    let rowsHtml = '';

    if (tab === 'Entidades fiscales') {
      const list = d.fiscalEntities || [];
      formHtml = `
        <form data-hub-permission="${listingPermission}" class="supplier-form" onsubmit="event.preventDefault(); HubViewsInv.submitListing(this);">
          <input name="col1" placeholder="RFC (12 o 13 caracteres)" maxlength="13" required>
          <input name="col2" placeholder="Nombre o razón social" required>
          <select name="col3">
            <option value="own">Entidad propia</option>
            <option value="customer">Cliente</option>
            <option value="supplier">Proveedor</option>
          </select>
          <button type="submit" class="upload">${invState.editingListingId ? 'Guardar cambios' : 'Agregar'}</button>
          ${invState.editingListingId ? '<button type="button" onclick="HubViewsInv.cancelEditListing()">Cancelar</button>' : ''}
        </form>`;
      headers = ['RFC', 'NOMBRE / RAZÓN SOCIAL', 'RELACIÓN', 'ESTADO', ''];
      const relLabel = { own: 'Entidad propia', customer: 'Cliente', supplier: 'Proveedor' };
      rowsHtml = list.length
        ? list
            .map((it) => {
              return `<tr>
                <td><strong>${esc(it.rfc)}</strong></td>
                <td><span>${esc(it.name)}</span></td>
                <td><span>${esc(relLabel[it.relationship] || it.relationship)}</span></td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  <button type="button" data-hub-permission="${listingPermission}" onclick="HubViewsInv.startEditListing(${it.id})">Editar</button>
                       <button type="button" data-hub-permission="fiscal" onclick="HubDB.actions.toggleListing('Entidades fiscales', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                       <button type="button" title="Eliminar" class="delete-record" data-hub-permission="listingDelete" onclick="HubViewsInv.confirmRemove('fiscalEntities', ${it.id}, 'Entidades fiscales')">Eliminar</button>
                </td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="5" class="empty">Aún no hay registros.</td></tr>';
    } else if (tab === 'Proveedores') {
      const list = d.suppliers || [];
      const reqOn = !!db.requestedChangesEnabled;
      const taxCounts = {};
      list.forEach((s) => {
        const k = String(s.taxId || '').replace(/\s+/g, '').toUpperCase();
        if (k) taxCounts[k] = (taxCounts[k] || 0) + 1;
      });
      formHtml = `
        <form data-hub-permission="${listingPermission}" class="supplier-form" onsubmit="event.preventDefault(); HubViewsInv.submitListing(this);">
          <input name="col1" placeholder="${reqOn ? 'RFC (12-13 chars) o ID fiscal único' : 'ID fiscal'}" required>
          <input name="col2" placeholder="Proveedor" required>
          <select name="col3">
            <option value="Nacional">Nacional</option>
            <option value="Internacional">Internacional</option>
          </select>
          <input name="col4" placeholder="Condiciones">
          <button type="submit" class="upload">${invState.editingListingId ? 'Guardar cambios' : 'Agregar'}</button>
          ${invState.editingListingId ? '<button type="button" onclick="HubViewsInv.cancelEditListing()">Cancelar</button>' : ''}
        </form>`;
      headers = ['ID FISCAL', 'PROVEEDOR', 'ORIGEN', 'CONDICIONES', 'ESTADO', ''];
      rowsHtml = list.length
        ? list
            .map((it) => {
              const k = String(it.taxId || '').replace(/\s+/g, '').toUpperCase();
              const isDup = reqOn && taxCounts[k] > 1;
              return `<tr>
                <td><strong>${esc(it.taxId)}</strong>${isDup ? ' <span class="pedimento-sci-badge" title="RFC / ID fiscal duplicado en proveedores">⚠ RFC duplicado</span>' : ''}</td>
                <td><span>${esc(it.name)}</span></td>
                <td><span>${esc(it.origin)}</span></td>
                <td><span>${esc(it.terms || '—')}</span></td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  <button type="button" data-hub-permission="${listingPermission}" onclick="HubViewsInv.startEditListing(${it.id})">Editar</button>
                       <button type="button" data-hub-permission="suppliers" onclick="HubDB.actions.toggleListing('Proveedores', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                       <button type="button" title="Eliminar" class="delete-record" data-hub-permission="listingDelete" onclick="HubViewsInv.confirmRemove('suppliers', ${it.id}, 'Proveedores')">Eliminar</button>
                </td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="6" class="empty">Aún no hay registros.</td></tr>';
    } else if (tab === 'Almacenes') {
      const list = d.warehouses || [];
      formHtml = `
        <form data-hub-permission="${listingPermission}" class="supplier-form" onsubmit="event.preventDefault(); HubViewsInv.submitListing(this);">
          <input name="col1" placeholder="Clave" required>
          <input name="col2" placeholder="Nombre del almacén" required>
          <button type="submit" class="upload">${invState.editingListingId ? 'Guardar cambios' : 'Agregar'}</button>
          ${invState.editingListingId ? '<button type="button" onclick="HubViewsInv.cancelEditListing()">Cancelar</button>' : ''}
        </form>`;
      headers = ['CLAVE', 'ALMACÉN', 'ESTADO', ''];
      rowsHtml = list.length
        ? list
            .map((it) => {
              return `<tr>
                <td><strong>${esc(it.code)}</strong></td>
                <td><span>${esc(it.name)}</span></td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  <button type="button" data-hub-permission="${listingPermission}" onclick="HubViewsInv.startEditListing(${it.id})">Editar</button>
                       <button type="button" data-hub-permission="warehouses" onclick="HubDB.actions.toggleListing('Almacenes', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                       <button type="button" title="Eliminar" class="delete-record" data-hub-permission="listingDelete" onclick="HubViewsInv.confirmRemove('warehouses', ${it.id}, 'Almacenes')">Eliminar</button>
                </td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="4" class="empty">Aún no hay registros.</td></tr>';
    } else {
      const list = d.importNumbers || [];
      const reqOn = !!db.requestedChangesEnabled;
      const pedCounts = {};
      list.forEach((it) => {
        const pk = String(it.pedimento || '').replace(/\s+/g, '');
        if (pk) pedCounts[pk] = (pedCounts[pk] || 0) + 1;
      });
      formHtml = `
        <form data-hub-permission="${listingPermission}" class="supplier-form" onsubmit="event.preventDefault(); HubViewsInv.submitListing(this);">
          <input name="col1" placeholder="Número de importación" required>
          <input name="col2" placeholder="${reqOn ? 'Pedimento (solo dígitos, sin E+ ni duplicados)' : 'Pedimento'}" required>
          <input name="col3" placeholder="Descripción">
          <button type="submit" class="upload">${invState.editingListingId ? 'Guardar cambios' : 'Agregar'}</button>
          ${invState.editingListingId ? '<button type="button" onclick="HubViewsInv.cancelEditListing()">Cancelar</button>' : ''}
        </form>`;
      headers = ['NÚMERO DE IMPORTACIÓN', 'PEDIMENTO', 'DESCRIPCIÓN', 'ESTADO', ''];
      rowsHtml = list.length
        ? list
            .map((it) => {
              const pk = String(it.pedimento || '').replace(/\s+/g, '');
              const isDupPed = reqOn && pk && pedCounts[pk] > 1;
              const hasDoubleSpace = reqOn && /\s{2,}/.test(String(it.pedimento || ''));
              return `<tr>
                <td><strong>${esc(it.number)}</strong></td>
                <td><span>${renderPedimentoValue(it.pedimento, true)}${isDupPed ? ' <span class="pedimento-sci-badge" title="Este pedimento aparece repetido en otra importación">⚠ Pedimento duplicado</span>' : ''}${hasDoubleSpace ? ' <small style="color:#b45309;font-weight:600;">(espacios dobles)</small>' : ''}</span></td>
                <td><span>${esc(it.description || '—')}</span></td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  <button type="button" data-hub-permission="${listingPermission}" onclick="HubViewsInv.startEditListing(${it.id})">Editar</button>
                       <button type="button" data-hub-permission="imports" onclick="HubDB.actions.toggleListing('Números de importación', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                       <button type="button" title="Eliminar" class="delete-record" data-hub-permission="listingDelete" onclick="HubViewsInv.confirmRemove('importNumbers', ${it.id}, 'Números de importación')">Eliminar</button>
                </td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="5" class="empty">Aún no hay registros.</td></tr>';
    }

    // Al editar, los valores aparecen en el formulario de arriba
    const editKeys = { 'Entidades fiscales': ['fiscalEntities', 'rfc', 'name', 'relationship'], Proveedores: ['suppliers', 'taxId', 'name', 'origin', 'terms'], Almacenes: ['warehouses', 'code', 'name'], 'Números de importación': ['importNumbers', 'number', 'pedimento', 'description'] }[tab];
    const editing = editKeys && (d[editKeys[0]] || []).find((x) => x.id === invState.editingListingId);
    if (editing) {
      editKeys.slice(1).forEach((key, idx) => {
        const val = esc(editing[key] || '');
        formHtml = formHtml.replace(`name="col${idx + 1}"`, `name="col${idx + 1}" value="${val}"`).replace(`<option value="${val}">`, `<option value="${val}" selected>`);
      });
    }

    // Cambio #44 verificado en línea (29-dic-2026): carga limpia sin fila fantasma en ambos modos
    if (invState.listadosLoading) {
      rowsHtml = `<tr><td colspan="${headers.length}" class="empty">Cargando registros…</td></tr>`;
    }

    return `
      <main class="inventory-page fiscal-entities-page">
        <header class="catalog-header">
          <div>
            <h1>Listados base</h1>
            <p>Catálogos oficiales que alimentan los demás paneles.</p>
          </div>
        </header>
        <div class="base-listing-tabs">
          ${tabs.map((t) => `<button type="button" class="${t === tab ? 'active' : ''}" onclick="HubViewsInv.setListadosTab('${esc(t)}')">${esc(t)}</button>`).join('')}
        </div>
        <section class="catalog-card fiscal-entities-card">
          ${formHtml}
          ${invState.listingError ? `<div class="listing-inline-error" role="alert">${esc(invState.listingError)}</div>` : ''}
          <div class="table-wrap">
            <table>
              <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 2. NÚMEROS DE PARTE (/inventario/numeros-de-parte)
  // =========================================================================
  function renderNumerosDeParte(db) {
    const all = (db.derived && db.derived.numerosDeParte) || [];
    const cats = [...new Set(all.map((p) => p.cat).filter(Boolean))].sort();
    const q = invState.partsQuery.trim().toLowerCase();

    const ocf = HubDB.ocf;
    const ocfCount = all.filter((p) => p.ocfCatalog || (ocf && ocf.PARTS_MAP[String(p.np || '').toUpperCase()])).length;
    const filtered = all.filter((p) => {
      const matchQ = !q || p.np.toLowerCase().includes(q) || p.oem.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q);
      const matchC = !invState.partsCat || p.cat === invState.partsCat;
      const isOcfPart = !!(p.ocfCatalog || (ocf && ocf.PARTS_MAP[String(p.np || '').toUpperCase()]));
      const matchM = invState.partsMode === 'all'
        ? true
        : invState.partsMode === 'ocf21'
        ? isOcfPart
        : (!p.oem || p.oem === 'N/A' || !p.cat);
      return matchQ && matchC && matchM;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / invState.partsPerPage));
    if (invState.partsPage > totalPages) invState.partsPage = totalPages;
    const start = (invState.partsPage - 1) * invState.partsPerPage;
    const pageRows = filtered.slice(start, start + invState.partsPerPage);

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Números de parte</h1>
            <p>Base oficial de claves operativas.</p>
          </div>
          <div class="header-actions">
            <button type="button" onclick="HubViewsInv.exportParts()">${downloadSvg}Descargar XLSX</button>
            <label class="upload">
              <input type="file" accept=".xlsx,.csv" onchange="HubViewsInv.uploadPartsFile(this)">
              ↑ Subir archivo
            </label>
            <button type="button" class="upload" onclick="HubViewsInv.openPartModal()">＋ Nuevo número de parte</button>
          </div>
        </header>

        <section class="catalog-card">
          <div class="catalog-controls">
            <input id="inv-parts-search" type="search" class="catalog-search" placeholder="Buscar por clave, OEM o descripción" value="${esc(invState.partsQuery)}" oninput="HubViewsInv.setPartsQuery(this.value)">
            <select onchange="HubViewsInv.setPartsCat(this.value)">
              <option value="">Todas las categorías</option>
              ${cats.map((c) => `<option value="${esc(c)}" ${c === invState.partsCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
            <div class="filter-buttons">
              <button type="button" class="${invState.partsMode === 'all' ? 'active' : ''}" onclick="HubViewsInv.setPartsMode('all')">Todos</button>
              <button type="button" class="${invState.partsMode === 'incomplete' ? 'active' : ''}" onclick="HubViewsInv.setPartsMode('incomplete')">Por completar</button>
            </div>
            <span>${filtered.length} números de parte</span>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>NÚMERO DE PARTE</th>
                  <th>OEM NUMBER</th>
                  <th>DESCRIPCIÓN</th>
                  <th>CATEGORÍA</th>
                  <th>UNIDAD</th>
                  <th>EXISTENCIA TOTAL</th>
                  <th>RITMO 1M</th>
                  <th>RITMO 3M</th>
                  <th>RITMO 6M</th>
                  <th>RITMO 12M</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${pageRows.length
                  ? pageRows
                      .map((p) => {
                        const reqOn = !!db.requestedChangesEnabled;
                        const unitRaw = ocf ? ocf.getStockUnit(p.np) : String(p.unidad || p.unit || 'PZA').trim().toUpperCase();
                        const unitTxt = ocf ? ocf.unitShort(unitRaw) : unitRaw.toLowerCase();
                        const legacyUnit = unitRaw === 'CM2' ? 'M LINEAL' : unitRaw === 'GR' ? 'KILOS' : unitRaw;
                        const shownUnitCol = reqOn ? unitRaw : legacyUnit;
                        const pCfg = ocf && reqOn ? ocf.getPurchaseConfig(p.np) : null;
                        const purchaseBadge = pCfg && pCfg.purchase_unit
                          ? `<div style="margin-top:3px;font-size:11px;color:#0369a1;font-weight:600;">Compra: ${esc(pCfg.purchase_unit)} × ${pCfg.purchase_factor.toLocaleString('es-MX')} → ${esc(pCfg.stock_unit_short)}</div>`
                          : '';
                        const histTitle = reqOn
                          ? `Historial real: ${p.historyMonths || 2} mes(es). 3M divide entre meses reales; 6M y 12M muestran — hasta cumplir el periodo.`
                          : 'Dividido entre 1, 3, 6 y 12 fijos (modo en línea).';
                        return `<tr>
                          <td><strong>${esc(p.np)}</strong></td>
                          <td>${esc(p.oem)}</td>
                          <td>${esc(p.desc)}</td>
                          <td>${esc(p.cat)}</td>
                          <td>${esc(shownUnitCol)}${purchaseBadge}</td>
                          <td><strong>${p.existencia.toLocaleString('es-MX')}</strong>${reqOn ? ` <small class="unit-tag">${esc(unitTxt)}</small>` : ''}</td>
                          <td ${reqOn ? `title="${esc(histTitle)}"` : ''}>${esc(p.r1Eff != null ? p.r1Eff : p.r1)}</td>
                          <td ${reqOn ? `title="${esc(histTitle)}"` : ''}>${esc(p.r3Eff != null ? p.r3Eff : p.r3)}${reqOn && (p.historyMonths || 2) < 3 ? `<small style="display:block;font-size:10px;color:#64748b;">(${p.historyMonths || 2}m reales)</small>` : ''}</td>
                          <td ${reqOn ? `title="${esc(histTitle)}"` : ''}>${esc(p.r6Eff != null ? p.r6Eff : p.r6)}</td>
                          <td ${reqOn ? `title="${esc(histTitle)}"` : ''}>${esc(p.r12Eff != null ? p.r12Eff : p.r12)}</td>
                          <td class="row-actions">
                            <button type="button" onclick="HubViewsInv.openPartDetail('${esc(p.np)}')">Detalle</button>
                            <button type="button" onclick="HubViewsInv.openPartModal('${esc(p.np)}')">Editar</button>
                            <button type="button" class="delete-record" title="Eliminar" data-hub-permission="partDelete" onclick="HubViewsInv.confirmRemove('parts', '${esc(p.np)}')">Eliminar</button>
                          </td>
                        </tr>`;
                      })
                      .join('')
                  : '<tr><td colspan="11" class="empty">Sin números de parte que coincidan con el filtro.</td></tr>'}
              </tbody>
            </table>
          </div>

          <div class="catalog-pagination">
            <span>Mostrando ${filtered.length ? `${start + 1}–${start + pageRows.length}` : '0'} de ${filtered.length}</span>
            <div>
              <label class="per-page-control">
                Por página
                <select onchange="HubViewsInv.setPartsPerPage(this.value)">
                  <option value="25" ${invState.partsPerPage === 25 ? 'selected' : ''}>25</option>
                  <option value="50" ${invState.partsPerPage === 50 ? 'selected' : ''}>50</option>
                  <option value="100" ${invState.partsPerPage === 100 ? 'selected' : ''}>100</option>
                </select>
              </label>
              <button type="button" ${invState.partsPage <= 1 ? 'disabled' : ''} onclick="HubViewsInv.setPartsPage(${invState.partsPage - 1})">Anterior</button>
              <span>Página ${invState.partsPage} de ${totalPages}</span>
              <button type="button" ${invState.partsPage >= totalPages ? 'disabled' : ''} onclick="HubViewsInv.setPartsPage(${invState.partsPage + 1})">Siguiente</button>
            </div>
          </div>
        </section>
        ${renderInventoryModal(db)}
      </main>`;
  }

  // =========================================================================
  // 3. MOVIMIENTOS (/inventario/movimientos)
  // =========================================================================
  function renderMovimientos(db) {
    const all = (db.derived && db.derived.movimientos) || [];
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((o) => o.active);
    const activeWhs = ((db.derived && db.derived.warehouses) || []).filter((w) => w.active);
    const q = invState.movQuery.trim().toLowerCase();

    const filtered = all.filter((m) => {
      const matchQ = !q || m.np.toLowerCase().includes(q) || m.origin.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) || m.entryNumber.toLowerCase().includes(q);
      const matchT = !invState.movType || m.type === invState.movType;
      const matchW = !invState.movWh || m.wh === invState.movWh;
      const matchO = !invState.movOwner || m.owner === invState.movOwner;
      const dStr = String(m.date || '').slice(0, 10);
      const matchFrom = !invState.movFrom || dStr >= invState.movFrom;
      const matchTo = !invState.movTo || dStr <= invState.movTo;
      return matchQ && matchT && matchW && matchO && matchFrom && matchTo;
    });

    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;
    const rolesActive = !!(global.HubRoles && typeof global.HubRoles.isEnabled === 'function' && global.HubRoles.isEnabled());
    const perPage = reqEnabled ? (invState.movPerPage || 25) : 25;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    if (invState.movPage > totalPages) invState.movPage = totalPages;
    const page = reqEnabled ? invState.movPage : 1;
    const start = (page - 1) * perPage;
    const pageRows = filtered.slice(start, start + perPage);

    return `
      <main class="inventory-page movements-page">
        <header class="catalog-header">
          <div>
            <h1>Movimientos</h1>
            <p>Kardex de inventario generado por las operaciones del HUB.</p>
          </div>
          <button type="button" class="upload" onclick="HubViewsInv.exportMovements()">${downloadSvg}Descargar XLSX</button>
        </header>

        <section class="catalog-card catalog-controls filter-bar">
          <input id="inv-mov-search" placeholder="Parte, venta, release, folio u orden" value="${esc(invState.movQuery)}" oninput="HubViewsInv.setMovFilter('movQuery', this.value)">
          <select onchange="HubViewsInv.setMovFilter('movType', this.value)">
            <option value="">Todos los tipos</option>
            ${(pending ? ['AJUSTE', 'CANCELACIÓN', 'CARGA INICIAL', 'DEVOLUCIÓN', 'INGRESO', 'TRASLADO', 'VENTA'] : ['CANCELACIÓN', 'CARGA INICIAL', 'DEVOLUCIÓN', 'INGRESO', 'TRASLADO', 'VENTA'])
              .map((t) => `<option value="${t}" ${invState.movType === t ? 'selected' : ''}>${t}</option>`)
              .join('')}
          </select>
          <select onchange="HubViewsInv.setMovFilter('movWh', this.value)">
            <option value="">Todos los almacenes</option>
            ${activeWhs.map((w) => `<option value="${esc(w.code)}" ${invState.movWh === w.code ? 'selected' : ''}>${esc(w.code)}</option>`).join('')}
          </select>
          <select onchange="HubViewsInv.setMovFilter('movOwner', this.value)">
            <option value="">Todos los propietarios</option>
            ${owners.map((o) => `<option value="${esc(o.rfc)}" ${invState.movOwner === o.rfc ? 'selected' : ''}>${esc(o.rfc)}</option>`).join('')}
          </select>
          <label>Desde<input type="date" value="${esc(invState.movFrom)}" onchange="HubViewsInv.setMovFilter('movFrom', this.value)"></label>
          <label>Hasta<input type="date" value="${esc(invState.movTo)}" onchange="HubViewsInv.setMovFilter('movTo', this.value)"></label>
          <button type="button" onclick="HubApp.render()">Buscar</button>
        </section>

        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Fecha</th><th>Tipo</th><th>Parte</th><th>Entrada · Propietario</th><th>Almacén</th><th>Cantidad</th><th>Saldo entrada</th><th>Origen</th><th></th>
                </tr>
              </thead>
              <tbody>
                ${pageRows.length
                  ? pageRows
                      .map((m) => {
                        const cls = m.type === 'VENTA' ? 'movement-venta' : (m.type === 'CANCELACIÓN' || m.type === 'AJUSTE') ? 'movement-ajuste' : '';
                        const qtyTxt = m.qty > 0 ? `+${m.qty}` : `${m.qty}`;
                        return `<tr>
                          <td><strong>${esc(m.id)}</strong></td>
                          <td>${fmtDate(m.date)}</td>
                          <td><b class="status-badge movement-type ${cls}">${esc(m.type)}</b></td>
                          <td><strong>${esc(m.np)}</strong><small>${esc(partDesc(db, m.np))}</small></td>
                          <td>${esc(m.entryNumber)}<small>${esc(m.owner)} · ${esc(String(m.condition || 'Nuevo').toLowerCase())}</small></td>
                          <td>${esc(m.wh)}</td>
                          <td class="${m.qty >= 0 ? 'positive' : 'negative'}">${qtyTxt}</td>
                          <td>${m.balanceBefore} → <b>${m.balanceAfter}</b></td>
                          <td>${esc(m.origin)}</td>
                          <td class="row-actions">
                            <button type="button" onclick="HubViewsInv.openMovDetail('${esc(m.id)}')">Detalle</button>
                            ${m.entryNumber ? `<button type="button" onclick="HubViewsInv.openTrace('${esc(m.entryNumber)}')">Trazabilidad</button>` : ''}
                            ${!rolesActive ? `<button type="button" class="delete-record" data-hub-permission="movementDelete" onclick="HubViewsInv.deleteMovement('${esc(m.id)}')">Eliminar</button>` : ''}
                          </td>
                        </tr>`;
                      })
                      .join('')
                  : '<tr><td colspan="10" class="empty">Aún no hay movimientos.</td></tr>'}
              </tbody>
            </table>
          </div>
          ${reqEnabled
            ? `<div class="catalog-pagination">
                <span>Mostrando ${filtered.length ? `${start + 1}–${start + pageRows.length}` : '0'} de ${filtered.length}</span>
                <div>
                  <label class="per-page-control">
                    Por página
                    <select onchange="HubViewsInv.setMovPerPage(this.value)">
                      ${[25, 50, 100].map((n) => `<option value="${n}" ${perPage === n ? 'selected' : ''}>${n}</option>`).join('')}
                    </select>
                  </label>
                  <button type="button" ${page <= 1 ? 'disabled' : ''} onclick="HubViewsInv.setMovPage(${page - 1})">Anterior</button>
                  <span>Página ${page} de ${totalPages}</span>
                  <button type="button" ${page >= totalPages ? 'disabled' : ''} onclick="HubViewsInv.setMovPage(${page + 1})">Siguiente</button>
                </div>
              </div>`
            : `<div class="catalog-pagination">
                <span>Mostrando últimos ${pageRows.length} de ${filtered.length} (en línea solo muestra los últimos 25 sin paginación)</span>
              </div>`}
        </section>
        ${renderInventoryModal(db)}
      </main>`;
  }

  // =========================================================================
  // 4. CARGA INICIAL (/inventario/carga-inicial)
  // =========================================================================
  function renderCargaInicial(db) {
    const history = (db.derived && db.derived.initialImports) || [];
    const prev = invState.initialPreview;

    const previewHtml = prev
      ? `<section class="catalog-card initial-import-result" style="margin-bottom:18px;padding:18px;">
          <h2 style="margin:0 0 4px 0;font-size:18px;">${esc(prev.fileName)}</h2>
          <p style="margin:0 0 14px 0;">${prev.totalRows} filas leídas · ${prev.validRows} válidas · ${prev.invalidRows} con error</p>
          ${db.requestedChangesEnabled && prev.sciPedRows > 0
            ? `<div class="listing-inline-error" role="alert" style="margin:0 0 12px;">⚠ Se detectaron ${prev.sciPedRows} fila(s) con Pedimento en notación científica (ej. 2.61E+14). En Excel da formato de <strong>Texto</strong> a la columna Pedimento y captura los 15 dígitos completos antes de importar.</div>`
            : ''}
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin-bottom:14px;align-items:end;">
            <label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#60718a;">Hoja
              <select style="border:1px solid #dbe3ec;border-radius:8px;padding:8px 10px;" onchange="HubViewsInv.changeInitialSheet(this.value)">
                ${prev.sheets.map((s) => `<option value="${esc(s)}" ${s === prev.sheetName ? 'selected' : ''}>${esc(s)}</option>`).join('')}
              </select>
            </label>
            <label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#60718a;">Fila de encabezados
              <input type="number" min="1" max="100" value="${prev.headerRow}" style="border:1px solid #dbe3ec;border-radius:8px;padding:8px 10px;width:110px;">
            </label>
            <button type="button" class="hub-btn-sm" onclick="HubApp.render()">Actualizar vista previa</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>CAMPO EN EL HUB</th><th>COLUMNA DETECTADA EN ARCHIVO</th><th>MUESTRA (FILA 1)</th></tr></thead>
              <tbody>
                ${prev.headers
                  .slice(0, 12)
                  .map(
                    (h) => `<tr>
                      <td><strong>${esc(h)}</strong></td>
                      <td>
                        <select style="border:1px solid #dbe3ec;border-radius:7px;padding:6px 8px;">
                          <option value="">No cargar</option>
                          ${prev.headers.map((opt) => `<option value="${esc(opt)}" ${opt === h ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
                        </select>
                      </td>
                      <td>${esc(prev.sampleRow[h] || '—')}</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>`
      : '';

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Carga inicial</h1>
            <p>Valida cada archivo antes de que cualquier dato entre al HUB.</p>
          </div>
        </header>

        <section class="catalog-card initial-import-card">
          <form onsubmit="event.preventDefault(); HubViewsInv.validateInitialFile(this);"><label>Archivo<select name="type"><option value="Releases · Hoja 6 (Base inicial)">Releases · Hoja 6 (Base inicial)</option><option value="Números de parte">Números de parte</option><option value="Recetario">Recetario</option><option value="Existencias iniciales">Existencias iniciales</option></select></label><label>Archivo XLSX<input name="file" type="file" accept=".xlsx" required></label><button type="submit" class="upload">Validar archivo</button></form>
          <p class="hint">Esta etapa solo lee, detecta encabezados y muestra una vista previa. No importa datos. Puedes volver a subir el archivo actualizado: las filas que ya se cargaron se omiten y solo entra lo nuevo.</p>
          ${db.requestedChangesEnabled ? `<p class="hint">Existencias iniciales siempre se capturan en unidad base (cm², g, pza): no aplica la conversión de compra. La columna <strong>Pedimento</strong> se lee como texto y rechaza filas en notación científica (<code>E+</code>).</p>` : ''}
        </section>
        ${previewHtml}

        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead><tr><th>ARCHIVO</th><th>TIPO</th><th>ESTADO</th><th>FILAS</th><th>FECHA</th><th></th></tr></thead>
              <tbody>
                ${history
                  .map(
                    (f) => `<tr>
                      <td><strong>${esc(f.fileName)}</strong></td>
                      <td>${esc(f.type)}</td>
                      <td>${esc(f.status)}</td>
                      <td>${f.rows}</td>
                      <td>${esc(String(f.date || '').replace(' ', 'T'))}${f.date ? ':00-06:00' : ''}</td>
                      <td>${f.status === 'READY_TO_CONFIRM' ? `<button type="button" class="link-danger" onclick="HubViewsInv.removeInitialImport(${f.id})">Eliminar</button>` : ''}</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 5. ÓRDENES Y RELEASES (/inventario/ordenes-de-compra)
  // =========================================================================
  function renderOrdenes(db) {
    // Cambio #40 verificado en código en línea (29-dic-2026): activo en ambos modos
    const reqEnabled = true; const showPendingChanges = true;
    const orders = (db.derived && db.derived.ordenes) || [];
    const releases = (db.derived && db.derived.releases) || [];
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((o) => o.active);

    const abiertas = orders.filter((o) => o.status === 'ABIERTA' || o.status === 'PARCIAL').length;
    const autorizadas = orders.reduce((s, o) => s + o.lines.reduce((a, l) => a + l.authorized, 0), 0);
    const porPedir = orders.reduce((s, o) => s + o.lines.reduce((a, l) => a + Math.max(0, l.authorized - l.ordered - l.closedShort), 0), 0);
    const montoTotal = orders.reduce((s, o) => s + o.lines.reduce((a, l) => a + l.authorized * l.costMxn, 0), 0);

    const oq = reqEnabled ? (invState.ordQuery || '').trim().toLowerCase() : '';
    const filtered = reqEnabled
      ? orders.filter((o) => {
          const matchQ =
            !oq ||
            String(o.oc || '').toLowerCase().includes(oq) ||
            String(o.op || '').toLowerCase().includes(oq) ||
            String(o.supplier || '').toLowerCase().includes(oq) ||
            String(o.owner || '').toLowerCase().includes(oq) ||
            (o.lines || []).some((l) => String(l.np || '').toLowerCase().includes(oq));
          const matchS = !invState.ordStatus || o.status === invState.ordStatus;
          const matchO = !invState.ordOwner || o.owner === invState.ordOwner;
          return matchQ && matchS && matchO;
        })
      : orders;

    // Con datos de ejemplo, las órdenes de pocas partidas van primero para que la tabla se vea como en línea
    const isLong = (o) => (new Set(o.lines.map((l) => l.np)).size > 3 ? 1 : 0);
    const listed = [...filtered].sort((x, y) => isLong(x) - isLong(y));
    const perPage = invState.ordPerPage || 25;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    if (invState.ordPage > totalPages) invState.ordPage = totalPages;
    const start = reqEnabled ? (invState.ordPage - 1) * perPage : 0;
    const pageRows = reqEnabled ? listed.slice(start, start + perPage) : listed;

    const rowsHtml = pageRows.length
      ? pageRows
          .map((o) => {
            const auth = o.lines.reduce((a, l) => a + l.authorized, 0);
            const ped = o.lines.reduce((a, l) => a + l.ordered, 0);
            const oRels = releases.filter((r) => r.oc === o.oc);
            const ing = oRels.reduce((s, r) => s + r.lines.reduce((a, l) => a + l.ingressed, 0), 0);
            const monto = o.lines.reduce((a, l) => a + l.authorized * l.costMxn, 0);
            const pending = o.lines.reduce((a, l) => a + Math.max(0, l.authorized - l.ordered - l.closedShort), 0);
            const isExp = !!invState.expandedOrders[o.id];
            
            const onlyOp = String(o.oc).startsWith('OP-');
            const missingCost = o.lines.some((l) => !l.costMxn);
            const dash = (n) => (n ? n : '—');
            const detailRow = isExp
              ? `<tr class="entry-row"><td colspan="10"><div class="purchase-order-form"><div class="lines full"><table>
                  <thead><tr><th>Partida</th><th class="num">Autorizadas</th><th class="num">Costo neto</th><th class="num">Importe</th><th class="num">Pedidas</th><th class="num">Por pedir</th><th class="num">Faltante cerrado</th></tr></thead>
                  <tbody>${o.lines.map((l) => `<tr><td><strong>${esc(l.np)}</strong>${l.amended ? '<span class="amended-tag">ampliada</span>' : ''}</td><td class="num">${l.authorized}</td><td class="num">${l.costMxn ? money(l.costMxn) : '—'}</td><td class="num">${l.costMxn ? money(l.authorized * l.costMxn) : '—'}</td><td class="num">${l.ordered}</td><td class="num">${Math.max(0, l.authorized - l.ordered - l.closedShort)}</td><td class="num">${dash(l.closedShort)}</td></tr>`).join('')}</tbody>
                </table></div></div>
                ${o.notes ? `<div><strong>Notas:</strong> ${esc(o.notes)}</div>` : ''}
                ${o.closedReason ? `<div class="closed-order-note"><strong>Cerrada</strong>${o.closedAt ? ` el ${esc(o.closedAt)}` : ''}${o.closedBy ? ` por ${esc(o.closedBy)}` : ''}: ${esc(o.closedReason)}</div>` : ''}
                ${oRels
                  .map((r) => `<div><strong>Release ${esc(r.number)}</strong> · ${esc(r.supplier || 'Sin proveedor')} · ${r.stage === 'complete' ? 'COMPLETO' : r.stage === 'to_ingress' ? 'POR INGRESAR' : 'POR RECIBIR'} · pedidas ${r.lines.reduce((a, x) => a + x.ordered, 0).toLocaleString('es-MX')} · ingresadas ${r.lines.reduce((a, x) => a + x.ingressed, 0).toLocaleString('es-MX')}
                    ${o.status !== 'CERRADA' && !r.pendingAdjust && r.lines.some((x) => x.ordered > x.ingressed) ? `<button type="button" class="adjust-button" title="Quitar piezas que ya no llegarán" onclick="HubViewsInv.openAdjustModal(${r.id})">− Ajustar</button>` : ''}
                    ${!r.arrivedAt && r.lines.every((x) => x.ingressed === 0) ? `<button type="button" class="delete-record" data-hub-permission="orderDelete" onclick="HubViewsInv.confirmRemove('releases', ${r.id})">Eliminar</button>` : ''}
                    ${r.pendingAdjust
                      ? `<div class="adjust-line is-pending"><strong>Ajuste por confirmar:</strong> ${adjustText(r.pendingAdjust)} · ${esc(r.pendingAdjust.reason)} · solicitó ${esc(r.pendingAdjust.by)} · ${esc(r.pendingAdjust.at)} ${r.pendingAdjust.by === currentUser() ? '<em>Lo debe confirmar otra persona.</em>' : `<button type="button" class="adjust-button" onclick="HubViewsInv.openResolveAdjustModal(${r.id})">Revisar</button>`}</div>`
                      : ''}
                    ${(r.adjustments || []).map((a) => `<div class="adjust-line">Ajuste ${a.status === 'CONFIRMADO' ? 'confirmado' : 'rechazado'}: ${adjustText(a)} · ${esc(a.reason)} · solicitó ${esc(a.by)} · ${a.status === 'CONFIRMADO' ? 'confirmó' : 'rechazó'} ${esc(a.resolvedBy || '—')} · ${esc(a.resolvedAt)}</div>`).join('')}
                  </div>`)
                  .join('')}
                </td></tr>`
              : '';
            return `<tr>
              <td>
                <strong class="order-number">${esc(o.oc)}</strong>
                ${db.requestedChangesEnabled && o.isDuplicateCode ? '<span class="pedimento-sci-badge" style="margin-left:4px;">⚠ Folio duplicado</span>' : ''}
                <small>${onlyOp ? 'Sin orden de compra' : o.op ? esc(o.op) : 'Sin orden de pago'}</small>
                ${o.status !== 'CERRADA' && (onlyOp || !o.op) ? `<span class="add-number">${onlyOp ? `<button type="button" onclick="HubDB.actions.assignOrderNumber(${o.id}, 'oc')">＋ OC</button>` : `<button type="button" data-hub-permission="orderOp" onclick="HubDB.actions.assignOrderNumber(${o.id}, 'op')">＋ OP</button>`}</span>` : ''}
              </td>
              <td>${esc(o.supplier)}</td>
              <td>${esc(o.owner)}</td>
              <td>${[...new Set(o.lines.map((l) => l.np))].map((np) => `<div>${esc(np)}</div>`).join('')}</td>
              <td>${auth.toLocaleString('es-MX')}</td>
              <td>${ped.toLocaleString('es-MX')}</td>
              <td>${ing.toLocaleString('es-MX')}</td>
              <td>${monto ? money(monto) : 'Sin costo'}${monto && missingCost ? '<small>costo parcial</small>' : ''}</td>
              <td><span class="purchase-order-status">${esc(o.status)}</span>${db.requestedChangesEnabled && o.hasOpenReleases ? '<small style="display:block;color:#0369a1;font-weight:600;">Release abierto (no CONSUMIDA)</small>' : ''}${oRels.some((r) => r.pendingAdjust) ? '<small class="adjust-pending">Ajuste por confirmar</small>' : ''}</td>
              <td class="row-actions">
                <button type="button" onclick="HubViewsInv.toggleOrderDetail(${o.id})">${isExp ? 'Cerrar' : 'Detalle'}</button>
                ${pending > 0 && o.status !== 'CERRADA' ? `<button type="button" onclick="HubViewsInv.openNewReleaseModal(${o.id})">Release</button>` : ''}
                ${o.status !== 'CERRADA' ? `<button type="button" title="Agregar partidas sin editar las anteriores" onclick="HubViewsInv.openAmendModal(${o.id})">＋ Ampliar</button>` : ''}
                <button type="button" title="Editar costo unitario por partida" onclick="HubViewsInv.openEditOrderCostsModal(${o.id})">✎ Costos</button>
                ${o.status !== 'CERRADA' && o.status !== 'CONSUMIDA' ? `<button type="button" title="Lo que falta ya no llegará" onclick="HubViewsInv.openCloseOrderModal(${o.id})">Cerrar orden</button>` : ''}
                <button type="button" class="delete-record" data-hub-permission="orderDelete" onclick="HubViewsInv.confirmRemove('orders', ${o.id})">Eliminar</button>
              </td>
            </tr>${detailRow}`;
          })
          .join('')
      : `<tr><td colspan="10" class="empty">${orders.length ? 'No hay órdenes con esta búsqueda o filtros.' : 'Aún no hay órdenes.'}</td></tr>`;

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Órdenes y releases</h1>
            <p>Control de partidas, saldos y releases por orden.</p>
          </div>
          <div class="header-actions">
            ${reqEnabled ? `<button type="button" onclick="HubViewsInv.exportOrders()">${downloadSvg}Descargar XLSX</button>` : ''}
            <button type="button" class="upload" onclick="HubViewsInv.openNewOrderModal()">＋ Nueva orden</button>
          </div>
        </header>

        <section class="purchase-summary">
          <article><span>ÓRDENES ABIERTAS</span><strong>${abiertas}</strong></article>
          <article><span>PIEZAS AUTORIZADAS</span><strong>${autorizadas.toLocaleString('es-MX')}</strong></article>
          <article><span>POR PEDIR</span><strong>${porPedir.toLocaleString('es-MX')}</strong></article>
          <article><span>MONTO COMPROMETIDO MXN</span><strong>${money(montoTotal)}</strong></article>
        </section>

        <section class="catalog-card">
          ${reqEnabled
            ? `<div class="catalog-controls">
                <input id="inv-ord-search" type="search" class="table-search" placeholder="Buscar orden, OC, OP, proveedor o número de parte" value="${esc(invState.ordQuery)}" oninput="HubViewsInv.setOrdFilter('ordQuery', this.value)">
                <select onchange="HubViewsInv.setOrdFilter('ordStatus', this.value)">
                  <option value="">Todos los estados</option>
                  ${[...new Set(orders.map((o) => o.status))].sort().map((st) => `<option value="${st}" ${invState.ordStatus === st ? 'selected' : ''}>${st}</option>`).join('')}
                </select>
                <select onchange="HubViewsInv.setOrdFilter('ordOwner', this.value)">
                  <option value="">Todos los propietarios</option>
                  ${owners.map((o) => `<option value="${esc(o.rfc)}" ${invState.ordOwner === o.rfc ? 'selected' : ''}>${esc(o.rfc)}</option>`).join('')}
                </select>
                <span>${filtered.length} órdenes</span>
              </div>`
            : ''}
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ORDEN</th><th>PROVEEDOR PREVISTO</th><th>PROPIETARIO</th><th>PARTIDAS</th><th>AUTORIZADAS</th><th>PEDIDAS</th><th>INGRESADAS</th><th>MONTO MXN</th><th>ESTADO</th><th></th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
          ${reqEnabled
            ? `<div class="catalog-pagination">
                <span>Mostrando ${filtered.length ? `${start + 1}–${start + pageRows.length}` : '0'} de ${filtered.length}</span>
                <div>
                  <label class="per-page-control">
                    Por página
                    <select onchange="HubViewsInv.setOrdPerPage(this.value)">
                      ${[25, 50, 100].map((n) => `<option value="${n}" ${perPage === n ? 'selected' : ''}>${n}</option>`).join('')}
                    </select>
                  </label>
                  <button type="button" ${invState.ordPage <= 1 ? 'disabled' : ''} onclick="HubViewsInv.setOrdPage(${invState.ordPage - 1})">Anterior</button>
                  <span>Página ${invState.ordPage} de ${totalPages}</span>
                  <button type="button" ${invState.ordPage >= totalPages ? 'disabled' : ''} onclick="HubViewsInv.setOrdPage(${invState.ordPage + 1})">Siguiente</button>
                </div>
              </div>`
            : ''}
        </section>
        ${renderInventoryModal(db)}
      </main>`;
  }

  // =========================================================================
  // 6 & 7. RECEPCIÓN DE MATERIAL E INGRESOS
  // =========================================================================
  function renderReleasesScreen(db, mode) {
    const isReception = mode === 'recepcion';
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;
    const releases = (db.derived && db.derived.releases) || [];
    const entries = (db.derived && db.derived.entries) || [];
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((o) => o.active);

    const stageFilter = isReception ? invState.receptionStage : invState.ingressStage;
    const ownerFilter = isReception ? invState.receptionOwner : invState.ingressOwner;
    const iq = reqEnabled ? (invState.ingressQuery || '').trim().toLowerCase() : '';

    const porRecibir = releases.filter((r) => r.stage === 'to_receive').length;
    const porIngresar = releases.filter((r) => r.stage === 'to_ingress').length;
    let pendientes = 0;
    let ingresadas = 0;
    let exclPendCm2 = 0, exclPendG = 0, exclIngCm2 = 0, exclIngG = 0;
    // Cambio #42 parcial (29-dic-2026): el contador ya excluye cm² y g en línea; solo queda corregir la etiqueta de la sublínea (hoy dice "kilos · m lineal" en vez de "g · cm²")
    releases.forEach((r) => {
      (r.lines || []).forEach((l) => {
        const pQty = Math.max(0, l.ordered - l.ingressed);
        const iQty = Number(l.ingressed) || 0;
        const bucket = getPartUnitBucket(db, l.np);
        if (bucket === 'pza') {
          pendientes += pQty;
          ingresadas += iQty;
        } else if (bucket === 'cm2') {
          exclPendCm2 += pQty;
          exclIngCm2 += iQty;
        } else {
          exclPendG += pQty;
          exclIngG += iQty;
        }
      });
    });
    const fmtExcl = (cm2, g) => {
      const parts = [];
      if (pending) {
        if (cm2 > 0) parts.push(`${cm2.toLocaleString('es-MX')} cm²`);
        if (g > 0) parts.push(`${g.toLocaleString('es-MX')} g`);
      } else {
        if (g > 0) parts.push(`${g.toLocaleString('es-MX')} kilos`);
        if (cm2 > 0) parts.push(`${cm2.toLocaleString('es-MX')} m lineal`);
      }
      return parts.length ? `<small class="excluded-note">No suma ${parts.join(' · ')}</small>` : '';
    };

    const filtered = releases.filter((r) => {
      const mStage = !stageFilter || r.stage === stageFilter;
      const mOwner = !ownerFilter || r.owner === ownerFilter;
      const mQuery =
        !iq ||
        String(r.number || '').toLowerCase().includes(iq) ||
        String(r.oc || '').toLowerCase().includes(iq) ||
        String(r.supplier || '').toLowerCase().includes(iq) ||
        String(r.owner || '').toLowerCase().includes(iq) ||
        String(r.pedimento || '').toLowerCase().includes(iq) ||
        String(r.invoiceFolio || '').toLowerCase().includes(iq) ||
        (r.lines || []).some((l) => String(l.np || '').toLowerCase().includes(iq));
      return mStage && mOwner && mQuery;
    });

    const useIngPagination = filtered.length > 0;
    const ingPerPage = invState.ingressPerPage || 25;
    const ingTotalPages = Math.max(1, Math.ceil(filtered.length / ingPerPage));
    if (invState.ingressPage > ingTotalPages) invState.ingressPage = ingTotalPages;
    const ingStart = useIngPagination ? (invState.ingressPage - 1) * ingPerPage : 0;
    const pageReleases = useIngPagination ? filtered.slice(ingStart, ingStart + ingPerPage) : filtered;

    const stageLabels = { to_receive: 'Por recibir', to_ingress: 'Por ingresar', complete: 'Completo' };

    const condLabel = (c) => c || 'Nuevo';
    const rowsHtml = pageReleases.length
      ? pageReleases
          .map((r) => {
            const ped = r.lines.reduce((a, l) => a + l.ordered, 0);
            const ing = r.lines.reduce((a, l) => a + l.ingressed, 0);
            const pend = Math.max(0, ped - ing);
            const relEntries = entries.filter((e) => e.releaseNumber === r.number);
            const recRow = r.arrivedAt
              ? `<tr class="entry-row"><td>Recepción</td><td colspan="8">${esc(r.arrivedAt)} · ${esc(r.warehouse)} · ${r.pedimento ? `Pedimento ${renderPedimentoValue(r.pedimento, true)}` : r.invoiceFolio ? `Folio ${esc(r.invoiceFolio)}` : 'Sin folio'}</td></tr>`
              : '';
            const entryRows = relEntries
              .map((e) => `<tr class="entry-row">
                  <td>${esc(e.entryNumber)}</td>
                  <td colspan="2">${esc(e.np)} · ${esc(r.warehouse || 'AZ')} · ${esc(condLabel(e.condition))}</td>
                  <td>${esc(e.receivedAt)}</td>
                  <td>${e.qtyInitial.toLocaleString('es-MX')}</td>
                  <td>${e.costMxn ? money(e.costMxn) : '—'}</td>
                  <td colspan="2">${e.status === 'CANCELADA' ? 'CANCELADA' : `Disponible ${(e.stock.AZ + e.stock.FULL + e.stock.DEV).toLocaleString('es-MX')}`}</td>
                  <td class="row-actions">
                    ${e.status !== 'CANCELADA' ? `<button type="button" onclick="HubViewsInv.openEditEntryModal(${e.id})">Editar</button>` : ''}
                    <button type="button" class="delete-record" data-hub-permission="${e.status === 'CANCELADA' ? 'movementDelete' : 'entryCancel'}" onclick="HubViewsInv.${e.status === 'CANCELADA' ? `purgeEntry(${e.id}, '${esc(e.entryNumber)}')` : `confirmRemove('entries', ${e.id})`}">Eliminar</button>
                  </td>
                </tr>`)
              .join('');
            return `<tr>
              <td><b>${esc(r.number)}</b><small>${esc(String(r.confirmedAt || r.orderedAt || r.date || r.arrivedAt || '').slice(0, 10))}</small></td>
              <td>${esc(r.oc)} · ${esc(r.owner)}</td>
              <td>${esc(r.supplier || '—')}${r.importNumber ? `<small>Importación ${esc(r.importNumber)}</small>` : ''}</td>
              <td>${r.lines.map((l) => `<div>${esc(l.np)}</div>`).join('')}</td>
              <td>${ped.toLocaleString('es-MX')}${r.closedWithShortage && pend ? `<small>faltante ${pend.toLocaleString('es-MX')}</small>` : ''}</td>
              <td>${ing.toLocaleString('es-MX')}</td>
              <td>${pend.toLocaleString('es-MX')}</td>
              <td><span class="purchase-order-status">${stageLabels[r.stage] || esc(r.stage)}</span></td>
              <td class="row-actions">
                ${r.stage === 'to_receive' ? `<button type="button" onclick="HubViewsInv.openReceiveModal(${r.id})">Recibir</button>` : ''}
                ${r.stage === 'to_ingress' ? `<button type="button" onclick="HubViewsInv.openIngressModal(${r.id})">Ingresar</button>` : ''}
                ${r.arrivedAt && !relEntries.length ? `<button type="button" class="delete-record" data-hub-permission="receiveRemove" onclick="HubViewsInv.confirmRemove('receptions', ${r.id})">Quitar recepción</button>` : ''}
                ${!r.arrivedAt && !relEntries.length ? `<button type="button" class="delete-record" data-hub-permission="orderDelete" onclick="HubViewsInv.confirmRemove('releases', ${r.id})">Eliminar</button>` : ''}
              </td>
            </tr>${recRow}${entryRows}`;
          })
          .join('')
      : `<tr><td colspan="9" class="empty">${iq ? 'No hay releases con esta búsqueda.' : 'No hay releases en esta etapa.'}</td></tr>`;

    return `
      <main class="inventory-page ingress-page">
        <header class="catalog-header">
          <div>
            <h1>${isReception ? 'Recepción de material' : 'Ingresos'}</h1>
            <p>${isReception
              ? 'Llegada física del release. No crea existencias: eso se hace en Ingresos.'
              : 'Sube a stock lo recibido. Proveedor, costo y pedimento o folio se heredan.'}</p>
          </div>
          <div class="header-actions">
            ${isReception
              ? `<button type="button" class="upload" onclick="HubViewsInv.openReceiveModal()">＋ Recibir material</button>`
              : `<button type="button" onclick="HubViewsInv.exportIngress()">${downloadSvg}Descargar XLSX</button>
                 <button type="button" onclick="HubViewsInv.openHistoricIngressModal()">＋ Carga histórica</button>
                 <button type="button" class="upload" onclick="HubViewsInv.openIngressModal()">＋ Ingresar a stock</button>`}
          </div>
        </header>

        <section class="purchase-summary">
          <article><span>POR RECIBIR</span><strong>${porRecibir}</strong></article>
          <article><span>POR INGRESAR</span><strong>${porIngresar}</strong></article>
          <article><span>PIEZAS PENDIENTES</span><strong>${pendientes.toLocaleString('es-MX')}</strong>${fmtExcl(exclPendCm2, exclPendG)}</article>
          <article><span>PIEZAS INGRESADAS</span><strong>${ingresadas.toLocaleString('es-MX')}</strong>${fmtExcl(exclIngCm2, exclIngG)}</article>
        </section>

        <section class="catalog-card">
          <div class="catalog-controls">
            ${true
              ? `<input id="inv-ing-search" type="search" class="table-search" placeholder="Buscar release, orden, proveedor, pedimento o número de parte" value="${esc(invState.ingressQuery)}" oninput="HubViewsInv.setIngressQuery(this.value)">`
              : ''}
            <select onchange="HubViewsInv.setReleaseStage('${mode}', this.value)">
              <option value="" ${stageFilter === '' ? 'selected' : ''}>Todas las etapas</option>
              <option value="to_receive" ${stageFilter === 'to_receive' ? 'selected' : ''}>Por recibir</option>
              <option value="to_ingress" ${stageFilter === 'to_ingress' ? 'selected' : ''}>Por ingresar</option>
              <option value="complete" ${stageFilter === 'complete' ? 'selected' : ''}>Completos</option>
            </select>
            <select onchange="HubViewsInv.setReleaseOwner('${mode}', this.value)">
              <option value="">Todos los propietarios</option>
              ${owners.map((o) => `<option value="${esc(o.rfc)}" ${ownerFilter === o.rfc ? 'selected' : ''}>${esc(o.rfc)}</option>`).join('')}
            </select>
            <span>${filtered.length} releases</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>RELEASE</th><th>ORDEN · PROPIETARIO</th><th>PROVEEDOR</th><th>PARTIDAS</th><th>PEDIDAS</th><th>INGRESADAS</th><th>PENDIENTES</th><th>ETAPA</th><th></th></tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
          ${useIngPagination
            ? `<div class="catalog-pagination">
                <span>Mostrando ${filtered.length ? `${ingStart + 1}–${ingStart + pageReleases.length}` : '0'} de ${filtered.length}</span>
                <div>
                  <label class="per-page-control">
                    Por página
                    <select onchange="HubViewsInv.setIngressPerPage(this.value)">
                      ${[25, 50, 100].map((n) => `<option value="${n}" ${ingPerPage === n ? 'selected' : ''}>${n}</option>`).join('')}
                    </select>
                  </label>
                  <button type="button" ${invState.ingressPage <= 1 ? 'disabled' : ''} onclick="HubViewsInv.setIngressPage(${invState.ingressPage - 1})">Anterior</button>
                  <span>Página ${invState.ingressPage} de ${ingTotalPages}</span>
                  <button type="button" ${invState.ingressPage >= ingTotalPages ? 'disabled' : ''} onclick="HubViewsInv.setIngressPage(${invState.ingressPage + 1})">Siguiente</button>
                </div>
              </div>`
            : ''}
        </section>
        ${renderInventoryModal(db)}
      </main>`;
  }

  // =========================================================================
  // 8. EXISTENCIAS (/inventario/existencias)
  // =========================================================================
  function renderExistencias(db) {
    const all = (db.derived && db.derived.existencias) || [];
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((o) => o.active);
    const activeWhs = ((db.derived && db.derived.warehouses) || []).filter((w) => w.active);
    const cats = [...new Set(all.map((s) => s.cat).filter(Boolean))].sort();
    const q = invState.stockQuery.trim().toLowerCase();

    const filtered = all.filter((s) => {
      const mQ = !q || s.np.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q);
      const mW = !invState.stockWh || (invState.stockWh === 'AZ' ? s.AZ > 0 : invState.stockWh === 'FULL' ? s.FULL > 0 : s.DEV > 0);
      const mO = !invState.stockOwner || s.owner === invState.stockOwner;
      const mC = !invState.stockCat || s.cat === invState.stockCat;
      return mQ && mW && mO && mC;
    });

    // Cambio #42: en Existencias, separar piezas (pza), cm² y g en las tarjetas AZ/FULL/DEV y en el total general
    const splitWh = (list, wh) => {
      const b = { pza: 0, cm2: 0, g: 0 };
      list.forEach((s) => {
        const bucket = getPartUnitBucket(db, s.np);
        b[bucket] += Number(s[wh] || 0);
      });
      return b;
    };
    const splitTotal = (list) => {
      const b = { pza: 0, cm2: 0, g: 0 };
      list.forEach((s) => {
        const bucket = getPartUnitBucket(db, s.np);
        b[bucket] += Number(s.total || 0);
      });
      return b;
    };
    const azB = splitWh(all, 'AZ');
    const fullB = splitWh(all, 'FULL');
    const devB = splitWh(all, 'DEV');
    const filtB = splitTotal(filtered);
    const fmtExtraUnits = (b) => {
      const parts = [];
      if (b.cm2 > 0) parts.push(`${b.cm2.toLocaleString('es-MX')} cm²`);
      if (b.g > 0) parts.push(`${b.g.toLocaleString('es-MX')} g`);
      return parts.length ? `<small class="kpi-excluded-note">${parts.join(' · ')}</small>` : '';
    };
    const az = all.reduce((a, s) => a + s.AZ, 0);
    const full = all.reduce((a, s) => a + s.FULL, 0);
    const dev = all.reduce((a, s) => a + s.DEV, 0);
    const surtidasSinSalida = (db.derived && db.derived.surtidasSinSalida) || 0;
    const showPending = !!db.requestedChangesEnabled;
    const stockAdjusts = (db.derived && db.derived.stockAdjustments) || [];
    const pendingStockAdjusts = stockAdjusts.filter((a) => a.status === 'PENDIENTE');
    const resolvedStockAdjusts = stockAdjusts.filter((a) => a.status !== 'PENDIENTE').slice(0, 6);

    const ocf = HubDB.ocf;
    const unitForNp = (np) => {
      const u = ocf ? ocf.unitShort(ocf.getStockUnit(np)) : 'pza';
      return u || 'pza';
    };
    const rowsHtml = filtered.length
      ? filtered
          .map((s) => {
            const key = `${s.np}__${s.owner}`;
            const isExp = !!invState.expandedStock[key];
            const stockUnit = ocf ? ocf.getStockUnit(s.np) : String(s.unit || 'PZA').toUpperCase();
            const uShort = ocf ? ocf.unitShort(stockUnit) : 'pza';
            const fmtU = (v) => (ocf ? ocf.formatNumberSmart(v) : v.toLocaleString('es-MX'));
            const tag = uShort === 'pza' ? '' : uShort;
            const subRows = isExp
              ? `<tr class="entry-row"><td colspan="7">
                  <table class="nested-table">
                    <thead>
                      <tr><th>ENTRADA</th><th>RECEPCIÓN</th><th>DISPONIBLE POR ALMACÉN</th><th>CONDICIÓN</th><th>PROVEEDOR</th><th>DISPONIBLE</th><th></th></tr>
                    </thead>
                    <tbody>
                      ${s.entries
                        .filter((e) => e.total > 0)
                        .map(
                          (e, i) => `<tr>
                            <td><strong>${esc(e.entryNumber)}</strong>${i === 0 ? '<span class="next-entry-badge">Primera para tomar</span>' : ''}</td>
                            <td>${esc(e.receivedAt)}</td>
                            <td>${['AZ', 'FULL', 'DEV'].filter((c) => e.stock[c] > 0).map((c) => `${c} ${ocf ? ocf.formatNumberSmart(e.stock[c]) : e.stock[c]}`).join(' · ')}</td>
                            <td>${esc(String(e.condition || 'Nuevo').toLowerCase())}</td>
                            <td>${esc(e.supplier)}</td>
                            <td>${ocf ? ocf.formatNumberSmart(e.total) : e.total}</td>
                            <td class="row-actions">
                              <button type="button" onclick="HubViewsInv.openTrace('${esc(e.entryNumber)}')">Trazabilidad</button>
                              ${showPending && e.total > 0 ? `<button type="button" class="hub-btn-sm" data-hub-permission="stockAdjustRequest" onclick="HubViewsInv.openStockAdjustModal('${esc(s.np)}', '${esc(s.owner)}', '${esc(e.entryNumber)}')">− Ajustar</button>` : ''}
                            </td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </td></tr>`
              : '';

            return `<tr>
              <td><strong>${esc(s.np)}</strong><small>${esc(s.desc)}</small></td>
              <td>${esc(s.owner)}</td>
              <td>${fmtU(s.AZ)}</td>
              <td>${fmtU(s.FULL)}</td>
              <td>${fmtU(s.DEV)}</td>
              <td><strong>${fmtU(s.total)}</strong>${tag ? ` <small class="unit-tag">${esc(tag)}</small>` : ''}</td>
              <td class="row-actions">
                <button type="button" onclick="HubViewsInv.toggleStock('${esc(key)}')">${isExp ? 'Ocultar' : 'Entradas'}</button>
                ${showPending && s.total > 0 ? `<button type="button" class="hub-btn-sm" data-hub-permission="stockAdjustRequest" onclick="HubViewsInv.openStockAdjustModal('${esc(s.np)}', '${esc(s.owner)}', 'PEPS')">− Ajustar</button>` : ''}
              </td>
            </tr>${subRows}`;
          })
          .join('')
      : '<tr><td colspan="7" class="empty">No hay existencias para este filtro.</td></tr>';

    const stockAdjustPanelHtml = showPending && (pendingStockAdjusts.length || resolvedStockAdjusts.length)
      ? `<section class="catalog-card" style="padding:14px 16px;margin-bottom:16px;border-left:4px solid ${pendingStockAdjusts.length ? '#ea580c' : '#16a34a'};">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:${pendingStockAdjusts.length ? '10px' : '6px'};">
            <div>
              <strong style="color:#0f172a;font-size:14px;">Ajustes a la baja de existencias · Cambio #47</strong>
              <span style="margin-left:8px;font-size:12px;color:#64748b;">Solo a la baja (hacia arriba entra por release) · Confirma Coordinación (BIZOP)</span>
            </div>
            ${pendingStockAdjusts.length ? `<span style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;">${pendingStockAdjusts.length} por confirmar</span>` : ''}
          </div>
          ${pendingStockAdjusts.map((a) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:8px 10px;margin-bottom:6px;color:#9a3412;font-size:13px;">
              <div>
                <strong>${esc(a.code)} · Ajuste por confirmar:</strong>
                <code>${esc(a.np)}</code> <strong>−${a.qty.toLocaleString('es-MX')} ${esc(unitForNp(a.np))}</strong> en <strong>${esc(a.warehouse)}</strong>
                (${a.entryNumber === 'PEPS' ? 'PEPS automático' : esc(a.entryNumber)}) ·
                Motivo: <em>${esc(a.reason)}</em> ·
                Solicitó <strong>${esc(a.requestedBy)}</strong> (${esc(a.requestedAt)})
              </div>
              <button type="button" class="hub-btn-sm primary" data-hub-permission="stockAdjustConfirm" onclick="HubViewsInv.openResolveStockAdjustModal(${a.id})">Revisar (BIZOP)</button>
            </div>
          `).join('')}
          ${resolvedStockAdjusts.length ? `
            <div style="font-size:12px;color:#64748b;margin-top:6px;display:grid;gap:4px;">
              ${resolvedStockAdjusts.map((a) => `
                <div>
                  <strong style="color:${a.status === 'CONFIRMADO' ? '#15803d' : '#b91c1c'};">${esc(a.code)} · ${a.status === 'CONFIRMADO' ? 'CONFIRMADO' : 'RECHAZADO'}:</strong>
                  <code>${esc(a.np)}</code> −${a.qty.toLocaleString('es-MX')} ${esc(unitForNp(a.np))} en ${esc(a.warehouse)}
                  ${a.allocations && a.allocations.length ? `(${a.allocations.map((al) => `${esc(al.entryNumber)}: −${al.qty}`).join(', ')})` : ''} ·
                  ${esc(a.reason)} · solicitó ${esc(a.requestedBy)} · ${a.status === 'CONFIRMADO' ? 'confirmó' : 'rechazó'} ${esc(a.resolvedBy)} (${esc(a.resolvedAt)})
                </div>
              `).join('')}
            </div>` : ''}
        </section>`
      : '';

    return `
      <main class="inventory-page stock-page">
        <header class="catalog-header">
          <div>
            <h1>Existencias</h1>
            <p>Existencia por número de parte, propietario y almacén. Lo de compras se consulta en la ventana de trazabilidad.</p>
          </div>
          <div class="header-actions">
            ${showPending ? `<button type="button" data-hub-permission="stockAdjustRequest" onclick="HubViewsInv.openStockAdjustModal()">− Ajustar existencia</button>` : ''}
            <button type="button" class="upload" onclick="HubViewsInv.exportStock()">${downloadSvg}Descargar XLSX</button>
          </div>
        </header>

        <section class="summary-grid">
          <article class="summary-card"><small>AZ</small><strong>${(showPending ? azB.pza : az).toLocaleString('es-MX')}${showPending ? ' <small style="font-size:12px;font-weight:600;color:#64748b;">pza</small>' : ''}</strong><span>Almacén principal</span>${showPending ? fmtExtraUnits(azB) : ''}</article>
          <article class="summary-card"><small>FULL</small><strong>${(showPending ? fullB.pza : full).toLocaleString('es-MX')}${showPending ? ' <small style="font-size:12px;font-weight:600;color:#64748b;">pza</small>' : ''}</strong><span>Mercado Libre Full</span>${showPending ? fmtExtraUnits(fullB) : ''}</article>
          <article class="summary-card"><small>DEV</small><strong>${(showPending ? devB.pza : dev).toLocaleString('es-MX')}${showPending ? ' <small style="font-size:12px;font-weight:600;color:#64748b;">pza</small>' : ''}</strong><span>Devoluciones</span>${showPending ? fmtExtraUnits(devB) : ''}</article>
          <article class="summary-card"><small>SURTIDAS SIN SALIDA</small><strong>${surtidasSinSalida.toLocaleString('es-MX')}</strong><span>Ventas surtidas que faltan por salir</span></article>
        </section>

        ${stockAdjustPanelHtml}

        <section class="catalog-card filters">
          <label>Buscar<input id="inv-stock-search" placeholder="Clave o descripción" value="${esc(invState.stockQuery)}" oninput="HubViewsInv.setStockFilter('stockQuery', this.value)"></label>
          <label>Almacén
            <select onchange="HubViewsInv.setStockFilter('stockWh', this.value)">
              <option value="">Todos</option>
              ${activeWhs.map((w) => `<option value="${esc(w.code)}" ${invState.stockWh === w.code ? 'selected' : ''}>${esc(w.code)}</option>`).join('')}
            </select>
          </label>
          <label>Propietario
            <select onchange="HubViewsInv.setStockFilter('stockOwner', this.value)">
              <option value="">Todos</option>
              ${owners.map((o) => `<option value="${esc(o.rfc)}" ${invState.stockOwner === o.rfc ? 'selected' : ''}>${esc(o.rfc)}</option>`).join('')}
            </select>
          </label>
          <label>Categoría
            <select onchange="HubViewsInv.setStockFilter('stockCat', this.value)">
              <option value="">Todas</option>
              ${cats.map((c) => `<option value="${esc(c)}" ${invState.stockCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </label>
          <span>${showPending
            ? `${filtered.length} números de parte · ${filtB.pza.toLocaleString('es-MX')} piezas${filtB.cm2 > 0 ? ` · ${filtB.cm2.toLocaleString('es-MX')} cm²` : ''}${filtB.g > 0 ? ` · ${filtB.g.toLocaleString('es-MX')} g` : ''}`
            : `${filtered.length} números de parte · ${filtered.reduce((t, x) => t + Number(x.total || 0), 0).toLocaleString('es-MX')} piezas`}</span>
        </section>

        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>NÚMERO DE PARTE</th><th>PROPIETARIO</th><th>AZ</th><th>FULL</th><th>DEV</th><th>EXISTENCIA</th><th></th></tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
        ${renderInventoryModal(db)}
      </main>`;
  }

  // =========================================================================
  // 9. TRASLADOS (/inventario/traslados)
  // =========================================================================
  function renderTraslados(db) {
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;
    const rolesActive = !!(global.HubRoles && typeof global.HubRoles.isEnabled === 'function' && global.HubRoles.isEnabled());
    const list = (db.derived && db.derived.transfers) || [];
    const activeWhs = ((db.derived && db.derived.warehouses) || []).filter((w) => w.active);

    const tq = reqEnabled ? (invState.trQuery || '').trim().toLowerCase() : '';
    const filtered = reqEnabled
      ? list.filter((t) => {
          const matchQ =
            !tq ||
            String(t.code || '').toLowerCase().includes(tq) ||
            String(t.np || '').toLowerCase().includes(tq) ||
            String(t.entriesText || '').toLowerCase().includes(tq) ||
            String(t.reason || '').toLowerCase().includes(tq) ||
            String(t.user || '').toLowerCase().includes(tq);
          const matchWh = !invState.trWh || t.from === invState.trWh || t.to === invState.trWh;
          const matchSt =
            !invState.trStatus ||
            (invState.trStatus === 'active' && !t.cancelled) ||
            (invState.trStatus === 'cancelled' && !!t.cancelled);
          return matchQ && matchWh && matchSt;
        })
      : list;

    const perPage = invState.trPerPage || 25;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    if (invState.trPage > totalPages) invState.trPage = totalPages;
    const start = reqEnabled ? (invState.trPage - 1) * perPage : 0;
    const pageRows = reqEnabled ? filtered.slice(start, start + perPage) : filtered;

    const rowsHtml = pageRows.length
      ? pageRows
          .map(
            (t) => `<tr class="${t.cancelled ? 'is-cancelled' : ''}">
              <td><strong>${esc(t.code)}</strong>${t.cancelled ? '<small>CANCELADO</small>' : ''}</td>
              <td>${isoStamp(t.date)}</td>
              <td><strong>${esc(t.np)}</strong><small>${esc(partDesc(db, t.np))}</small></td>
              <td>${esc(t.from)} → ${esc(t.to)}</td>
              <td>${t.qty.toLocaleString('es-MX')}</td>
              <td>${esc(String(t.entriesText || '').replace(/ \([\d.,]+\)/g, ''))}</td>
              <td>${esc(t.reason)}</td>
              <td>${esc(t.user || '—')}</td>
              <td class="row-actions">
                ${t.cancelled ? '' : `<button type="button" class="delete-record" onclick="HubViewsInv.cancelTransfer(${t.id}, '${esc(t.code)}', '${esc(t.from)}')">Cancelar</button>`}
                ${!rolesActive ? `<button type="button" class="delete-record" data-hub-permission="movementDelete" onclick="HubViewsInv.deleteTransfer(${t.id}, '${esc(t.code)}')">Eliminar</button>` : ''}
              </td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="9" class="empty">Aún no hay traslados.</td></tr>';

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Traslados</h1>
            <p>Mueve piezas entre AZ, FULL y DEV. Cada pieza conserva su entrada, su release y su costo.</p>
          </div>
          <div class="header-actions">
            ${reqEnabled ? `<button type="button" onclick="HubViewsInv.exportTransfers()">${downloadSvg}Descargar XLSX</button>` : ''}
            <button type="button" class="upload" onclick="HubViewsInv.openTransferModal()">＋ Nuevo traslado</button>
          </div>
        </header>

        <section class="catalog-card">
          ${reqEnabled
            ? `<div class="catalog-controls">
                <input id="inv-tr-search" type="search" class="table-search" placeholder="Buscar traslado, número de parte, entrada, motivo o usuario" value="${esc(invState.trQuery)}" oninput="HubViewsInv.setTrFilter('trQuery', this.value)">
                <select onchange="HubViewsInv.setTrFilter('trWh', this.value)">
                  <option value="">Todos los almacenes</option>
                  ${activeWhs.map((w) => `<option value="${esc(w.code)}" ${invState.trWh === w.code ? 'selected' : ''}>${esc(w.code)}</option>`).join('')}
                </select>
                <select onchange="HubViewsInv.setTrFilter('trStatus', this.value)">
                  <option value="">Todos los estados</option>
                  <option value="active" ${invState.trStatus === 'active' ? 'selected' : ''}>Activos</option>
                  <option value="cancelled" ${invState.trStatus === 'cancelled' ? 'selected' : ''}>Cancelados</option>
                </select>
                <span>${filtered.length} traslados</span>
              </div>`
            : ''}
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>TRASLADO</th><th>FECHA</th><th>NÚMERO DE PARTE</th><th>DE → A</th><th>PIEZAS</th><th>ENTRADAS</th><th>MOTIVO</th><th>USUARIO</th><th></th></tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
          ${reqEnabled
            ? `<div class="catalog-pagination">
                <span>Mostrando ${filtered.length ? `${start + 1}–${start + pageRows.length}` : '0'} de ${filtered.length}</span>
                <div>
                  <label class="per-page-control">
                    Por página
                    <select onchange="HubViewsInv.setTrPerPage(this.value)">
                      ${[25, 50, 100].map((n) => `<option value="${n}" ${perPage === n ? 'selected' : ''}>${n}</option>`).join('')}
                    </select>
                  </label>
                  <button type="button" ${invState.trPage <= 1 ? 'disabled' : ''} onclick="HubViewsInv.setTrPage(${invState.trPage - 1})">Anterior</button>
                  <span>Página ${invState.trPage} de ${totalPages}</span>
                  <button type="button" ${invState.trPage >= totalPages ? 'disabled' : ''} onclick="HubViewsInv.setTrPage(${invState.trPage + 1})">Siguiente</button>
                </div>
              </div>`
            : ''}
        </section>
        ${renderInventoryModal(db)}
      </main>`;
  }

  // =========================================================================
  // MODALES DE INVENTARIO (dentro de <main class="inventory-page">)
  // =========================================================================
  function renderInventoryModal(db) {
    if (!invState.modal) return '';
    const { type, payload } = invState.modal;
    const d = db.derived || {};
    const errHtml = invState.modalError ? `<p class="modal-error">${esc(invState.modalError)}</p>` : '';

    if (type === 'part_form') {
      const p = payload || {};
      const isEdit = !!p.np;
      const reqOn = !!db.requestedChangesEnabled;
      const officialCats = [...new Set([
        ...((global.HubDB && HubDB.OFFICIAL_CATEGORIES) || []),
        ...((d.numerosDeParte || []).map((x) => x.cat).filter(Boolean))
      ])].sort();
      const curCat = reqOn && global.HubDB && HubDB.normalizeCategory ? HubDB.normalizeCategory(p.cat || '') : (p.cat || '');
      const curPurchaseUnit = (p.purchase_unit || (HubDB.ocf && p.np ? (HubDB.ocf.getPurchaseConfig(p.np) || {}).purchase_unit : null) || '');
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" onsubmit="event.preventDefault(); HubViewsInv.submitPartForm(this, ${isEdit});">
            <header>
              <h2>${isEdit ? 'Editar número de parte' : 'Nuevo número de parte'}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <label>Número de parte *<input name="np" required value="${esc(p.np || '')}" ${isEdit ? 'disabled' : ''}></label>
              <label>OEM number<input name="oem" value="${esc(p.oem || '')}"></label>
              <label>Descripción *<input name="desc" required value="${esc(p.desc || '')}"></label>
              <label>Categoría${reqOn ? ' (catálogo controlado)' : ''}
                ${reqOn
                  ? `<select name="cat" required>
                      <option value="">Selecciona una categoría…</option>
                      ${officialCats.map((c) => `<option value="${esc(c)}" ${c === curCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                    </select>`
                  : `<input name="cat" value="${esc(p.cat || '')}">`}
              </label>
              <label>${reqOn ? 'Unidad base de inventario' : 'Unidad'}
                ${reqOn ? `<select name="unit">
                  ${[...new Set(['PZA', 'LTS', 'CM2', 'GR', 'GARRAFA', String(p.unit || p.unidad || 'PZA').toUpperCase()])].map((u) => `<option value="${esc(u)}" ${u === String(p.unit || p.unidad || 'PZA').toUpperCase() ? 'selected' : ''}>${esc(u)}${u === 'CM2' ? ' (Fibra en rollo · cm²)' : u === 'GR' ? ' (Fibra forjada / Resina · g)' : u === 'PZA' ? ' (Pieza / Flakes · pza)' : ''}</option>`).join('')}
                </select>` : `<input name="unit" value="${esc(payload.unit || payload.unidad || 'PZA')}">`}
              </label>
              ${reqOn ? `
              <label>Unidad de compra (purchase_unit)
                <select name="purchase_unit">
                  <option value="" ${!curPurchaseUnit ? 'selected' : ''}>Ninguna (misma que inventario)</option>
                  <option value="M2" ${curPurchaseUnit === 'M2' ? 'selected' : ''}>M2 (m² → × 10,000 cm²)</option>
                  <option value="KILOS" ${curPurchaseUnit === 'KILOS' ? 'selected' : ''}>KILOS (kg → × 1,000 g)</option>
                </select>
              </label>` : ''}
            </div>
            ${errHtml}
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Guardar</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'part_detail') {
      const p = payload;
      const reqOn = !!db.requestedChangesEnabled;
      const entries = (d.entries || []).filter((e) => e.np === p.np);
      const az = entries.reduce((a, e) => a + e.stock.AZ, 0);
      const full = entries.reduce((a, e) => a + e.stock.FULL, 0);
      const dev = entries.reduce((a, e) => a + e.stock.DEV, 0);
      const usedIn = (d.recetas || []).filter((r) => String(r.RECETA || '').includes(p.np)).map((r) => r.ID_Omova).join(', ') || 'Ninguna';
      const uShort = HubDB.ocf ? HubDB.ocf.unitShort(HubDB.ocf.getStockUnit(p.np)) : 'pza';
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <section class="purchase-order-modal">
            <header>
              <h2>${esc(p.np)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <label class="full">Descripción<input readonly value="${esc(p.desc)}"></label>
              <label>OEM number<input readonly value="${esc(p.oem)}"></label>
              <label>Categoría · unidad<input readonly value="${esc(p.cat)} · ${esc(reqOn ? uShort : (p.unit || p.unidad || 'PZA'))}"></label>
              <label>Existencia total<input readonly value="${p.existencia.toLocaleString('es-MX')}${reqOn ? ` ${uShort}` : ''}"></label>
              <label>Por almacén<input readonly value="AZ ${az} · FULL ${full} · DEV ${dev}"></label>
              <label>Ritmo 1M / 3M / 6M / 12M<input readonly value="${esc(p.r1Eff != null ? p.r1Eff : p.r1)} / ${esc(p.r3Eff != null ? p.r3Eff : p.r3)} / ${esc(p.r6Eff != null ? p.r6Eff : p.r6)} / ${esc(p.r12Eff != null ? p.r12Eff : p.r12)}"></label>
              <label class="full">Recetas que lo usan<input readonly value="${esc(usedIn)}"></label>
              <p class="full hint">${reqOn
                ? `Ritmo real (Cambio #53): esta pieza cuenta con ${p.historyMonths || 2} mes(es) de historial; 3M divide entre los meses reales disponibles y 6M / 12M muestran «—» hasta cumplir el periodo completo.`
                : 'Ritmo = (salidas de venta − devoluciones) de los últimos 30, 90, 180 y 365 días ÷ 1, 3, 6 y 12. El detalle de entradas y su trazabilidad está en Existencias.'}</p>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cerrar</button>
              <a href="#/inventario/existencias" class="upload" onclick="HubViewsInv.closeModal();">Ver en Existencias</a>
            </footer>
          </section>
        </div>`;
    }

    if (type === 'parts_import_preview') {
      const { fileName, rows } = payload;
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <section class="purchase-order-modal">
            <header>
              <h2>Validación de archivo</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <p>${rows.length} fila(s) listas para importar.</p>
            <ul>${rows.slice(0, 20).map((r) => `<li>${esc(r.np)} · ${(d.numerosDeParte || []).some((x) => x.np === r.np) ? 'actualizar' : 'crear'}</li>`).join('')}</ul>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="button" class="upload" onclick="HubViewsInv.confirmPartsImport()">Confirmar importación</button>
            </footer>
          </section>
        </div>`;
    }

    if (type === 'mov_detail') {
      const m = payload;
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <section class="adjust-modal">
            <header>
              <h2>${esc(m.id)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <label>Parte<strong>${esc(m.np)}</strong></label>
              <label>Entrada<strong>${esc(m.entryNumber)}</strong></label>
              <label>Propietario<strong>${esc(m.owner)}</strong></label>
              <label>Condición<strong>${esc(String(m.condition || 'Nuevo').toLowerCase())}</strong></label>
              <label>Origen<strong>${esc(m.origin)}</strong></label>
              <label>Proveedor<strong>${esc(m.supplier || '—')}</strong></label>
              <label>Motivo<strong>${esc(m.reason || '—')}</strong></label>
              <label>Usuario<strong>${esc(m.user || 'GOD')}</strong></label>
            </div>
          </section>
        </div>`;
    }

    if (type === 'trace') {
      const entry = (d.entries || []).find((e) => e.entryNumber === payload) || (d.entries || [])[0];
      if (!entry) return '';
      const rel = (d.releases || []).find((r) => r.number === entry.releaseNumber) || {};
      const movs = (d.movimientos || []).filter((m) => m.entryNumber === entry.entryNumber);
      const sumOf = (t) => movs.filter((m) => m.type === t).reduce((a, m) => a + Math.abs(m.qty), 0);
      const sold = sumOf('VENTA');
      const ped = rel.pedimento || (rel.invoiceFolio ? '' : entry.pedimento);
      const exits = [
        [sumOf('SALIDA PREVIA'), 'salidas previas (antes del HUB)'],
        [sumOf('DEVOLUCIÓN'), 'devueltas'],
        [sumOf('MERMA'), 'en merma por devolución'],
        [sumOf('CANCELACIÓN'), 'canceladas']
      ].filter(([n]) => n);
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <section class="purchase-order-modal wide trace-modal">
            <header>
              <h2>Trazabilidad · ${esc(entry.entryNumber)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="trace-body">
              <ol class="trace-chain">
                  <li><span>Orden</span><strong>${esc(entry.oc || 'Sin orden')}</strong><small>${esc(entry.owner)} · costo ${entry.costMxn ? money(entry.costMxn) : '—'}</small></li>
                  <li><span>Release</span><strong>${esc(entry.releaseNumber || 'Release histórico')}</strong><small>${esc(entry.supplier || 'Sin proveedor')}${rel.importNumber ? ` · Imp. ${esc(rel.importNumber)}` : ''}</small><small>Confirmado ${esc(rel.confirmedAt || entry.receivedAt)}</small></li>
                  <li><span>Recepción</span><strong>${esc(rel.arrivedAt || entry.receivedAt)} · ${esc(rel.warehouse || 'AZ')}</strong><small>${ped && ped !== 'N/A' ? `Pedimento ${renderPedimentoValue(ped, true)}` : rel.invoiceFolio ? `Folio ${esc(rel.invoiceFolio)}` : 'Sin folio'}</small></li>
                  <li><span>Entrada</span><strong>${esc(entry.entryNumber)} · ${esc(entry.np)}</strong><small>${entry.qtyInitial.toLocaleString('es-MX')} pz · disponible ${(entry.stock.AZ + entry.stock.FULL + entry.stock.DEV).toLocaleString('es-MX')} · ${esc(String(entry.condition || 'Nuevo').toLowerCase())}</small><small>Costo ${entry.costMxn ? money(entry.costMxn) : '—'} · ${['AZ', 'FULL', 'DEV'].filter((c) => entry.stock[c] > 0).map((c) => `${c} ${entry.stock[c]}`).join(' · ')}</small></li>
                  <li><span>Salidas</span><strong>${sold.toLocaleString('es-MX')} vendidas</strong>${exits.map(([n, t]) => `<small>${n.toLocaleString('es-MX')} ${t}</small>`).join('')}</li>
                </ol>
                <div class="table-wrap">
                <table>
                  <thead><tr><th>MOVIMIENTO</th><th>FECHA</th><th>TIPO</th><th>ALMACÉN</th><th>CANTIDAD</th><th>REFERENCIA</th><th>USUARIO</th></tr></thead>
                  <tbody>
                    ${movs
                      .map(
                        (m) => `<tr>
                          <td>${esc(m.id)}</td>
                          <td>${isoStamp(m.date)}</td>
                          <td>${esc(m.type)}</td>
                          <td>${esc(m.wh)}</td>
                          ${m.type === 'MERMA' ? `<td title="No suma a existencias">${m.qty}</td>` : `<td class="${m.qty >= 0 ? 'positive' : 'negative'}">${m.qty > 0 ? `+${m.qty}` : m.qty}</td>`}
                          <td>${esc(m.origin)}</td>
                          <td>${esc(m.user || '—')}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>`;
    }

    if (type === 'new_order') {
      const parts = d.numerosDeParte || [];
      const sups = (d.suppliers || []).filter((s) => s.active);
      const owners = (d.fiscalEntities || []).filter((f) => f.active);
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal wide" onsubmit="event.preventDefault(); HubViewsInv.submitNewOrder(this);">
            <header>
              <h2>Nueva orden de compra</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <div class="full order-series">
                <label class="checkbox-line"><input type="checkbox" id="with-purchase-order" name="withOc" checked> Orden de compra (OC)</label>
                <label class="checkbox-line"><input type="checkbox" id="with-payment-order" name="withOp" checked> Orden de pago (OP)</label>
              </div>
              <p class="full hint">Marca al menos una. El HUB asigna el número consecutivo al guardar (OC-000001, OP-000001).</p>
              <label>Proveedor previsto (opcional)
                <select name="supplier">
                  <option value="">Sin definir</option>
                  ${sups.map((s) => `<option value="${esc(s.name)}">${esc(s.taxId || s.id)} · ${esc(s.name)}</option>`).join('')}
                </select>
              </label>
              <label>Propietario *
                <select name="owner" required>
                    <option value="">Selecciona…</option>
                  ${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)} · ${esc(o.name)}</option>`).join('')}
                </select>
              </label>
              <label class="full">Notas<textarea name="notes" rows="2"></textarea></label>
              <div class="full lines">
                <table>
                  <thead><tr><th>Número de parte *</th><th class="num">Cantidad autorizada *</th><th class="num">Costo neto MXN (por pieza, m² o kg) *</th><th class="num">Importe</th><th></th></tr></thead>
                  <tbody>
                    ${invState.tempLines
                      .map(
                        (l, i) => {
                          const reqOn = !!db.requestedChangesEnabled;
                          const ocf = HubDB.ocf;
                          const cfg = ocf ? ocf.getPurchaseConfig(l.np) : null;
                          const useConv = !!(reqOn && cfg && cfg.purchase_unit && cfg.purchase_factor > 1);
                          const stockEq = useConv ? ocf.toStockQty(l.authorized, l.np) : null;
                          const hist = reqOn && HubDB.getHistoricalUnitCost ? HubDB.getHistoricalUnitCost(l.np) : null;
                          const costDiff = hist && hist.costMxn > 0 && Number(l.costMxn) > 0 && (Number(l.costMxn) >= hist.costMxn * 1.5 || Number(l.costMxn) <= hist.costMxn * 0.5);
                          if (true && global.HubPartPicker) {
                            HubPartPicker.registerCallback(`ord-line-${i}`, (np) => {
                              HubViewsInv.updateTempLine(i, 'np', np);
                              HubApp.render();
                            });
                          }
                          return `<tr>
                          <td class="part-cell">
                            ${true && global.HubPartPicker
                              ? HubPartPicker.render({ id: `ord-line-${i}`, value: l.np, compact: true })
                              : `<select onchange="HubViewsInv.updateTempLine(${i}, 'np', this.value)">
                                  ${parts.map((p) => `<option value="${esc(p.np)}" ${l.np === p.np ? 'selected' : ''}>${esc(p.np)} · ${esc(p.desc)}</option>`).join('')}
                                </select>`}
                            ${useConv ? `<small class="unit-hint" style="display:block;color:#0369a1;">Compra en ${esc(cfg.purchase_unit_short)} (× ${cfg.purchase_factor.toLocaleString('es-MX')} → ${esc(cfg.stock_unit_short)})</small>` : ''}
                          </td>
                          <td>
                            <input type="number" min="${useConv ? '0.001' : '1'}" step="${useConv ? '0.001' : '1'}" required value="${l.authorized}" oninput="HubViewsInv.updateTempLine(${i}, 'authorized', this.value)">
                            ${useConv ? `<small id="ord-line-eq-${i}" style="display:block;font-size:11px;color:#15803d;font-weight:700;">= ${ocf.formatNumberSmart(stockEq)} ${esc(cfg.stock_unit_short)}</small>` : ''}
                          </td>
                          <td>
                            <input type="number" min="0" step="0.01" value="${l.costMxn}" oninput="HubViewsInv.updateTempLine(${i}, 'costMxn', this.value)">
                            ${hist ? `<small style="display:block;font-size:11px;color:${costDiff ? '#b91c1c' : '#64748b'};font-weight:${costDiff ? '700' : '400'};">${costDiff ? '⚠ ' : ''}Histórico: ${money(hist.costMxn)} (${esc(hist.source)})</small>` : ''}
                          </td>
                          <td class="num">${money(l.authorized * l.costMxn)}</td>
                          <td>${invState.tempLines.length > 1 ? `<button type="button" onclick="HubViewsInv.removeTempLine(${i})">×</button>` : ''}</td>
                        </tr>`;
                        }
                      )
                      .join('')}
                  </tbody>
                  <tfoot>
                    <tr><td colspan="3" class="num">Monto total MXN (calculado)</td><td class="num">${money(invState.tempLines.reduce((a, l) => a + l.authorized * l.costMxn, 0))}</td><td></td></tr>
                  </tfoot>
                </table>
                <button type="button" onclick="HubViewsInv.addTempLine()">＋ Agregar partida</button>
              </div>
              ${db.requestedChangesEnabled && invState.orderNeedsCostConfirm
                ? `<label class="full checkbox-line" style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:8px 10px;color:#92400e;"><input type="checkbox" name="confirmAtipicalCost" value="1"> Confirmo que el costo unitario atípico frente al histórico es correcto.</label>`
                : ''}
            </div>
            ${errHtml}
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Guardar orden</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'amend_order') {
      const o = payload;
      const parts = d.numerosDeParte || [];
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal wide" onsubmit="event.preventDefault(); HubViewsInv.submitAmendOrder(${o.id});">
            <header>
              <h2>Ampliar · ${esc(o.oc)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">Agrega partidas nuevas. Las partidas anteriores no se modifican.</p>
              <div class="full lines">
                <table>
                  <thead><tr><th>Número de parte *</th><th class="num">Cantidad autorizada *</th><th class="num">Costo neto MXN (por pieza, m² o kg) *</th><th class="num">Importe</th><th></th></tr></thead>
                  <tbody>
                    ${invState.tempLines
                      .map(
                        (l, i) => {
                          if (true && global.HubPartPicker) {
                            HubPartPicker.registerCallback(`amend-line-${i}`, (np) => {
                              HubViewsInv.updateTempLine(i, 'np', np);
                              HubApp.render();
                            });
                          }
                          return `<tr>
                          <td class="part-cell">
                            ${true && global.HubPartPicker
                              ? HubPartPicker.render({ id: `amend-line-${i}`, value: l.np, compact: true })
                              : `<select onchange="HubViewsInv.updateTempLine(${i}, 'np', this.value)">
                                  ${parts.map((p) => `<option value="${esc(p.np)}" ${l.np === p.np ? 'selected' : ''}>${esc(p.np)} · ${esc(p.desc)}</option>`).join('')}
                                </select>`}
                          </td>
                          <td><input type="number" min="1" required value="${l.authorized}" oninput="HubViewsInv.updateTempLine(${i}, 'authorized', this.value)"></td>
                          <td><input type="number" min="0" step="0.01" value="${l.costMxn}" oninput="HubViewsInv.updateTempLine(${i}, 'costMxn', this.value)"></td>
                          <td class="num">${money(l.authorized * l.costMxn)}</td>
                        <td>${invState.tempLines.length > 1 ? `<button type="button" onclick="HubViewsInv.removeTempLine(${i})">×</button>` : ''}</td>
                        </tr>`;
                        }
                      )
                      .join('')}
                  </tbody>
                  <tfoot><tr><td colspan="3" class="num">Monto de la ampliación MXN (calculado)</td><td class="num">${money(invState.tempLines.reduce((a, l) => a + l.authorized * l.costMxn, 0))}</td><td></td></tr></tfoot>
                </table>
                <button type="button" onclick="HubViewsInv.addTempLine()">＋ Agregar partida</button>
              </div>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Agregar partidas</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'edit_order_costs') {
      const o = payload;
      const parts = d.numerosDeParte || [];
      const totalNew = invState.tempCostLines.reduce((a, l) => a + l.authorized * l.costMxn, 0);
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal wide" onsubmit="event.preventDefault(); HubViewsInv.submitEditOrderCosts(${o.id});">
            <header>
              <h2>Costos · ${esc(o.oc)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">Ajusta el costo unitario neto en MXN de cada partida. Los releases que aún no se ingresan usan el costo nuevo.</p>
              <div class="full lines">
                <table>
                  <thead>
                    <tr>
                      <th>Partida</th>
                      <th class="num">Autorizadas</th>
                      <th class="num">Costo actual</th>
                      <th class="num">Costo neto MXN (por pieza, m² o kg) *</th>
                      <th class="num">Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${invState.tempCostLines
                      .map((l, i) => {
                        const partObj = parts.find((p) => p.np === l.np);
                        return `<tr>
                          <td>
                            <strong>${esc(l.np)}</strong>
                          </td>
                          <td class="num">${l.authorized}</td>
                          <td class="num">${money(l.oldCostMxn)}</td>
                          <td><input id="ord-cost-${i}" type="number" min="0" step="0.01" required value="${l.costMxn}" oninput="HubViewsInv.updateTempOrderCost(${i}, this.value)"></td>
                          <td class="num" id="ord-cost-sub-${i}">${money(l.authorized * l.costMxn)}</td>
                        </tr>`;
                      })
                      .join('')}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colspan="4" class="num">Monto total MXN (calculado)</td>
                      <td class="num" id="ord-cost-total">${money(totalNew)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <label class="full checkbox-line">
                <input type="checkbox" id="sync-entry-costs">
                Aplicar también a las entradas ya ingresadas de esta orden
              </label>
            </div>
            ${errHtml}
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Guardar costos</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'new_release') {
      const o = payload;
      const sups = (d.suppliers || []).filter((s) => s.active);
      const imps = (d.importNumbers || []).filter((i) => i.active);
      const selectedSupName = invState.modal.selectedSupplier || (sups[0] && sups[0].name) || '';
      const supObj = sups.find((s) => s.name === selectedSupName) || sups[0] || {};
      const isIntl = supObj.origin === 'Internacional';

      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal wide" onsubmit="event.preventDefault(); HubViewsInv.submitNewRelease(this, ${o.id});">
            <header>
              <h2>Registrar release · ${esc(o.oc)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">Pedido formal: se registra cuando el proveedor confirma.</p>
              <label>Proveedor *
                <select name="supplier" required onchange="HubViewsInv.changeReleaseSupplier(this.value)">
                  ${sups.map((s) => `<option value="${esc(s.name)}" ${s.name === selectedSupName ? 'selected' : ''}>${esc(s.taxId)} · ${esc(s.name)}</option>`).join('')}
                </select>
              </label>
              <label>Tipo de proveedor<input readonly value="${esc(supObj.origin || 'Nacional')}"></label>
              <label>Número de importación
                <select name="importNumber" ${isIntl ? '' : 'disabled'}>
                  <option value="">${isIntl ? 'Sin definir' : 'Solo para internacionales'}</option>
                  ${imps.map((i) => `<option value="${esc(i.number)}">${esc(i.number)}</option>`).join('')}
                </select>
              </label>
              <label>Fecha de confirmación del proveedor *<input type="date" name="confirmedAt" required value="${new Date().toISOString().slice(0, 10)}"></label>
              <div class="full lines">
                <table>
                  <thead><tr><th>Partida de la OC</th><th class="num">Autorizadas</th><th class="num">Ya pedidas</th><th class="num">Cantidad de pedido</th></tr></thead>
                  <tbody>
                    ${o.lines
                      .map((l) => {
                        const rem = Math.max(0, l.authorized - l.ordered - l.closedShort);
                        return `<tr>
                          <td><strong>${esc(l.np)}</strong></td>
                          <td class="num">${l.authorized}</td>
                          <td class="num">${l.ordered}</td>
                          <td><input type="number" name="qty_${esc(l.np)}" min="0" max="${rem}" value="${rem}"></td>
                        </tr>`;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
            ${errHtml}
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Registrar release</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'adjust_release' || type === 'resolve_adjust') {
      const r = payload;
      const isRequest = type === 'adjust_release';
      const adj = r.pendingAdjust;
      const n = (x) => Number(x || 0).toLocaleString('es-MX');
      const rows = isRequest
        ? r.lines.filter((l) => l.ordered > l.ingressed).map((l) => `<tr>
            <td><strong>${esc(l.np)}</strong></td><td class="num">${n(l.ordered)}</td><td class="num">${n(l.ingressed)}</td>
            <td><input type="number" data-np="${esc(l.np)}" min="0" max="${l.ordered - l.ingressed}" step="any" placeholder="0" aria-label="Quitar de ${esc(l.np)}"></td>
          </tr>`).join('')
        : adj.lines.map((a) => {
            const l = r.lines.find((x) => x.np === a.np) || { ordered: 0 };
            return `<tr><td><strong>${esc(a.np)}</strong></td><td class="num">${n(l.ordered)}</td><td class="num">−${n(a.qty)}</td><td class="num"><strong>${n(l.ordered - a.qty)}</strong></td></tr>`;
          }).join('');
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" ${isRequest ? 'oninput="HubViewsInv.syncAdjustForm(this)"' : ''} onsubmit="event.preventDefault(); ${isRequest ? `HubViewsInv.submitAdjust(this, ${r.id});` : `HubViewsInv.submitResolveAdjust(this, ${r.id}, true);`}">
            <header>
              <h2>${isRequest ? `Ajustar release ${esc(r.number)} · ${esc(r.oc)}` : `Confirmar ajuste · Release ${esc(r.number)}`}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">${isRequest
                ? 'Solo para quitar piezas. No cambia nada hasta que otra persona lo confirme.'
                : `Solicitó <strong>${esc(adj.by)}</strong> el ${esc(adj.at)}. Motivo: ${esc(adj.reason)}`}</p>
              <div class="full lines">
                <table>
                  <thead><tr>${(isRequest ? ['Partida', 'Pedidas', 'Ingresadas', 'Quitar'] : ['Partida', 'Pedidas hoy', 'Ajuste', 'Quedarán']).map((h, i) => `<th${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
              ${isRequest
                ? '<label class="full">Motivo *<textarea name="reason" rows="2" minlength="3" maxlength="500" required placeholder="Ej. el proveedor ya no surtirá estas piezas"></textarea></label>'
                : '<p class="full hint">Al confirmar, las piezas quitadas vuelven a quedar por pedir en la orden.</p>'}
              <p class="full modal-error" data-error aria-live="polite"></p>
            </div>
            <footer>
              ${isRequest
                ? '<button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>'
                : `<button type="button" onclick="HubViewsInv.submitResolveAdjust(this.form, ${r.id}, false)">Rechazar</button>`}
              <button type="submit" class="upload" ${isRequest ? 'data-submit disabled' : ''}>${isRequest ? 'Solicitar ajuste' : 'Confirmar ajuste'}</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'close_order') {
      const o = payload;
      const received = (np) => (d.releases || []).filter((r) => r.oc === o.oc).reduce((t, r) => t + r.lines.filter((x) => x.np === np).reduce((a, x) => a + x.ingressed, 0), 0);
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" onsubmit="event.preventDefault(); HubViewsInv.submitCloseOrder(this, ${o.id});">
            <header>
              <h2>Cerrar orden · ${esc(o.oc)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">Lo que no se ha recibido queda como faltante y la orden ya no admite releases ni ampliaciones. Lo ya ingresado no cambia.</p>
              <div class="full lines">
                <table>
                  <thead><tr><th>Partida</th><th class="num">Autorizadas</th><th class="num">Recibidas</th><th class="num">Quedan como faltante</th></tr></thead>
                  <tbody>
                    ${o.lines
                      .map((l) => `<tr><td><strong>${esc(l.np)}</strong></td><td class="num">${l.authorized}</td><td class="num">${received(l.np)}</td><td class="num">${Math.max(0, l.authorized - received(l.np))}</td></tr>`)
                      .join('')}
                  </tbody>
                </table>
              </div>
              <label class="full">Motivo del cierre *<textarea name="reason" rows="2" minlength="3" required placeholder="Ej. el proveedor ya no surtirá el resto"></textarea></label>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Cerrar orden</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'receive_release') {
      const toReceive = (d.releases || []).filter((r) => r.stage === 'to_receive');
      const activeWhs = (d.warehouses || []).filter((w) => w.active);
      const rel = toReceive.find((r) => r.id === Number(payload));
      const isIntl = rel && rel.supplierOrigin === 'Internacional';
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" onsubmit="event.preventDefault(); HubViewsInv.submitReceive(this);">
            <header>
              <h2>Recibir material</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              ${errHtml}
              <label class="full">Release *
                <select name="releaseId" required onchange="HubViewsInv.openReceiveModal(Number(this.value))">
                  <option value="">Selecciona…</option>
                  ${toReceive.length
                    ? toReceive.map((r) => `<option value="${r.id}" ${rel && r.id === rel.id ? 'selected' : ''}>${esc(r.number)} · ${esc(r.oc)} · ${esc(r.supplier)} · ${r.importNumber ? 'importación' : 'nacional'}</option>`).join('')
                    : ''}
                </select>
              </label>
              <label>Almacén *
                <select name="warehouse" required>
                  ${activeWhs.map((w) => `<option value="${esc(w.code)}">${esc(w.code)} · ${esc(w.name)}</option>`).join('')}
                </select>
              </label>
              <label>Fecha de llegada *<input type="date" name="arrivedAt" required value="${new Date().toISOString().slice(0, 10)}"></label>
              ${isIntl
                ? `<label class="full">Pedimento *<input name="pedimento" required value="${esc(rel && rel.pedimento ? rel.pedimento : '')}" placeholder="Ej. 261618616003697">${db.requestedChangesEnabled ? '<small class="unit-hint">Captura el número completo de 15 dígitos como texto (sin notación científica E+).</small>' : ''}</label>`
                : `<label class="full">Folio de factura o remisión<input name="invoiceFolio" ${global.HubRoles?.simulating() ? 'required' : ''} placeholder="Ej. F4025"></label>`}
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Confirmar recepción</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'ingress_release') {
      const toIngress = (d.releases || []).filter((r) => r.stage === 'to_ingress');
      const rel = toIngress.find((r) => r.id === Number(payload));
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal wide" onsubmit="event.preventDefault(); HubViewsInv.submitIngress(this);">
            <header>
              <h2>Ingresar a stock</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              ${errHtml}
              <label class="full">Release recibido *
                <select name="releaseId" required onchange="HubViewsInv.openIngressModal(Number(this.value))">
                  <option value="">Selecciona…</option>
                  ${toIngress.length
                    ? toIngress.map((r) => `<option value="${r.id}" ${rel && r.id === rel.id ? 'selected' : ''}>${esc(r.number)} · ${esc(r.supplier || 'Sin proveedor')} · por ingresar ${r.lines.reduce((a, l) => a + Math.max(0, l.ordered - l.ingressed), 0).toLocaleString('es-MX')}</option>`).join('')
                    : ''}
                </select>
              </label>
              ${rel
                ? (() => {
                    const ocf = HubDB.ocf;
                    const reqOn = !!db.requestedChangesEnabled;
                    const hasAnyConv = reqOn && ocf && rel.lines.some((l) => {
                      const c = ocf.getPurchaseConfig(l.np);
                      return c && c.purchase_unit && c.purchase_factor > 1;
                    });
                    return `<label>Heredado de la orden<input readonly value="${esc(rel.oc)} · ${esc(rel.owner)}"></label>
                    <label>Heredado del release y la recepción<input readonly value="${esc(rel.supplier)} · ${esc(rel.pedimento || rel.invoiceFolio || 'N/A')}"></label>
                    ${hasAnyConv
                      ? `<div class="full" style="padding:8px 10px;border:1px solid #bae6fd;background:#f0f9ff;border-radius:8px;font-size:12px;color:#0c4a6e;">
                           <strong>Conversión automática activa (<code>purchase_unit</code> → stock base):</strong> captura en <code>M2</code> (fibra en rollo, sin depender del ancho) o <code>KILOS</code> (fibra forjada y resinas; admite decimales) y el HUB convierte automáticamente a <code>cm²</code> o <code>g</code> enteros al ingresar al almacén.
                         </div>`
                      : ''}
                    <div class="full lines">
                      <table>
                        <thead><tr><th>Número de parte</th><th>Por ingresar</th><th>Cantidad${hasAnyConv ? ' (unidad de compra)' : ''}</th><th>Almacén destino</th><th>Condición</th><th>Costo (de la OC)</th><th></th></tr></thead>
                        <tbody>
                          ${rel.lines
                            .map((l) => {
                              const cfg = ocf ? ocf.getPurchaseConfig(l.np) : null;
                              const useConv = !!(reqOn && cfg && cfg.purchase_unit && cfg.purchase_factor > 1);
                              const initQty = Math.max(0.001, +(l.ordered - l.ingressed).toFixed(3));
                              const stockPreview = useConv ? ocf.toStockQty(initQty, l.np) : Math.round(initQty);
                              const costPreview = useConv ? ocf.toStockUnitCost(l.costMxn, l.np) : Number(l.costMxn || 0);
                              const widthNote = cfg && cfg.rollWidthM ? ` · ancho ${cfg.rollWidthM} m` : '';
                              return `<tr>
                                <td>
                                  <strong>${esc(l.np)}</strong>
                                  ${useConv
                                    ? `<div style="font-size:11px;color:#0369a1;margin-top:2px;">${esc(cfg.purchase_unit)} × ${cfg.purchase_factor.toLocaleString('es-MX')} → ${esc(cfg.stock_unit_short)}${esc(widthNote)}</div>`
                                    : ''}
                                </td>
                                <td>${initQty.toLocaleString('es-MX')}</td>
                                <td>
                                  <input type="number" name="qty_${esc(l.np)}" min="${reqOn ? (useConv ? '0.001' : '1') : '0'}" ${reqOn ? `max="${initQty}"` : ''} step="${useConv ? '0.001' : '1'}" value="${initQty}" ${useConv ? `oninput="HubViewsInv.updateIngressPreview(this, '${esc(l.np)}')"` : ''} >
                                    ${useConv ? `<small class="unit-hint">${esc(cfg.purchase_unit_short)}</small>` : ''}
                                  ${useConv
                                    ? `<div id="ing-qty-prev-${esc(l.np)}" style="font-size:11px;color:#15803d;font-weight:700;margin-top:3px;">= ${ocf.formatNumberSmart(stockPreview)} ${esc(cfg.stock_unit_short)}</div>`
                                    : reqOn ? `<small class="unit-hint" style="display:block;">Mín. 1 · Máx. ${initQty.toLocaleString('es-MX')}</small>` : ''}
                                </td>
                                <td>
                                  <select name="wh_${esc(l.np)}">
                                    <option value="AZ" ${rel.warehouse === 'AZ' ? 'selected' : ''}>AZ</option>
                                    <option value="DEV" ${rel.warehouse === 'DEV' ? 'selected' : ''}>DEV</option>
                                    <option value="FULL" ${rel.warehouse === 'FULL' ? 'selected' : ''}>FULL</option>
                                  </select>
                                </td>
                                <td>
                                  <select name="cond_${esc(l.np)}">
                                    <option value="Nuevo">Nuevo</option>
                                    <option value="Usado">Usado</option>
                                    <option value="Remanufacturado">Remanufacturado</option>
                                  </select>
                                </td>
                                <td>
                                  ${useConv
                                    ? `<input type="number" step="0.01" name="cost_${esc(l.np)}" value="${l.costMxn}" oninput="HubViewsInv.updateIngressCostPreview(this, '${esc(l.np)}')"><div id="ing-cost-prev-${esc(l.np)}" class="unit-hint">= $${costPreview.toFixed(6)} / ${esc(cfg.stock_unit_short)}</div>`
                                    : `${l.costMxn ? money(l.costMxn) : '—'}<input type="hidden" name="cost_${esc(l.np)}" value="${l.costMxn}">`}
                                </td>
                                <td><button type="button" onclick="HubViewsInv.splitIngressRow(this)">＋ almacén</button></td>
                              </tr>`;
                            })
                            .join('')}
                        </tbody>
                      </table>
                    </div>
                    <label class="full checkbox-line"><input type="checkbox" name="closeWithShortage"> Cerrar con faltante: ya no llegará el resto de este release (lo que falte vuelve a quedar por pedir en la orden)</label>`;
                  })()
                : ''}
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload" ${!rel ? 'disabled' : ''}>Guardar ingreso</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'historic_ingress') {
      const owners = (d.fiscalEntities || []).filter((o) => o.active);
      const sups = (d.suppliers || []).filter((s) => s.active);
      const activeWhs = (d.warehouses || []).filter((w) => w.active);
      const parts = d.numerosDeParte || [];
      const reqOn = !!db.requestedChangesEnabled;
      const ocf = HubDB.ocf;
      if (!invState.historicPartNp && parts[0]) invState.historicPartNp = parts[0].np;
      const hCfg = ocf ? ocf.getPurchaseConfig(invState.historicPartNp) : null;
      const useConv = !!(reqOn && hCfg && hCfg.purchase_unit && hCfg.purchase_factor > 1);
      if (true && global.HubPartPicker) {
        HubPartPicker.registerCallback('historic', (np) => {
          invState.historicPartNp = np;
          HubApp.render();
        });
      }
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" onsubmit="event.preventDefault(); HubViewsInv.submitHistoricIngress(this);">
            <header>
              <h2>Carga histórica</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">Para un release que existía antes del HUB. Para muchas filas usa Carga inicial → Hoja 6.</p>
              ${errHtml}
              <label>Propietario *<select name="owner" required><option value="">Selecciona…</option>${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)}</option>`).join('')}</select></label>
              <label>Proveedor<select name="supplier"><option value="">Sin proveedor</option>${sups.map((s) => `<option value="${esc(s.name)}">${esc(s.taxId)} · ${esc(s.name)}</option>`).join('')}</select></label>
              <label>Fecha de recepción *<input type="date" name="date" required value="${new Date().toISOString().slice(0, 10)}"></label>
              <label>Almacén *<select name="warehouse" required><option value="">Selecciona…</option>${activeWhs.map((w) => `<option value="${esc(w.code)}">${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label>
              <label class="full">Pedimento / Folio<input name="pedimento" maxlength="100" placeholder="Ej. 261618616003697 o F-001">${reqOn ? '<small class="unit-hint">Si es pedimento, captúralo como texto completo (15 dígitos), nunca en formato científico E+. Los espacios dobles se limpian al guardar.</small>' : ''}</label>
              <p class="full hint">Las piezas <strong>disponibles</strong> son las que siguen en el almacén; la diferencia con las <strong>recibidas</strong> queda como salidas previas (vendidas antes del HUB), igual que en la Hoja 6.</p>
              ${useConv
                ? `<div class="full" style="padding:8px 10px;border:1px solid #bae6fd;background:#f0f9ff;border-radius:8px;font-size:12px;color:#0c4a6e;">
                     <strong>Conversión automática activa (Cambio #36):</strong> captura en <code>${esc(hCfg.purchase_unit_short)}</code> (hasta 3 decimales) y el HUB convierte automáticamente × ${hCfg.purchase_factor.toLocaleString('es-MX')} a <code>${esc(hCfg.stock_unit_short)}</code> al guardar.
                   </div>`
                : ''}
              <fieldset class="full historical-line">
                <legend>Partida 1</legend>
                <div class="full">
                  <label class="full">Número de parte *</label>
                  ${HubPartPicker.render({ id: 'historic', value: invState.historicPartNp, placeholder: 'Escribe la clave o descripción…' })}
                  <input type="hidden" name="np" value="${esc(invState.historicPartNp)}">
                </div>
                <label>${useConv ? `Recibidas (${esc(hCfg.purchase_unit_short)}) *` : 'Piezas recibidas *'}
                  <input type="number" name="qtyReceived" min="${useConv ? '0.001' : '1'}" step="${useConv ? '0.001' : '1'}" required ${useConv ? `oninput="HubViewsInv.updateHistoricPreview('rec', this.value, '${esc(invState.historicPartNp)}')"` : ''}>
                  ${useConv ? '<small id="hist-prev-rec" style="color:#15803d;font-weight:700;"></small>' : ''}
                </label>
                <label>${useConv ? `Disponibles (${esc(hCfg.purchase_unit_short)}) *` : 'Piezas disponibles *'}
                  <input type="number" name="qtyAvailable" min="0" step="${useConv ? '0.001' : '1'}" required ${useConv ? `oninput="HubViewsInv.updateHistoricPreview('avail', this.value, '${esc(invState.historicPartNp)}')"` : ''}>
                  ${useConv ? '<small id="hist-prev-avail" style="color:#15803d;font-weight:700;"></small>' : ''}
                </label>
                <label>Costo neto MXN ${useConv ? `(por ${esc(hCfg.purchase_unit_short)}) ` : ''}*<input type="number" step="0.0001" min="0" name="costMxn" required></label>
                <label>Condición<select name="condition"><option value="Nuevo">Nuevo</option><option value="Usado">Usado</option><option value="Remanufacturado">Remanufacturado</option></select></label>
              </fieldset>
              <button type="button" onclick="HubViewsInv.addHistoricLine()">＋ Agregar partida</button>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Guardar</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'edit_entry') {
      const e = payload;
      const reqOn = !!db.requestedChangesEnabled;
      const isSci = isScientificPedimento(e.pedimento);
      const pedHist = Array.isArray(e.pedimentoHistory) ? e.pedimentoHistory : [];
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" onsubmit="event.preventDefault(); HubViewsInv.submitEditEntry(this, ${e.id});">
            <header>
              <h2>Entrada ${esc(e.entryNumber)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              ${invState.modalError ? `<div class="full listing-inline-error" role="alert">${esc(invState.modalError)}</div>` : ''}
              <label data-hub-permission="entryCondition">Condición
                <select name="condition">
                  <option value="Nuevo" ${e.condition === 'Nuevo' ? 'selected' : ''}>Nuevo</option>
                  <option value="Usado" ${e.condition === 'Usado' ? 'selected' : ''}>Usado</option>
                  <option value="Remanufacturado" ${e.condition === 'Remanufacturado' ? 'selected' : ''}>Remanufacturado</option>
                </select>
              </label>
              <label data-hub-permission="entryCost">Costo USD por pieza<input type="number" step="0.01" name="costUsd" value="${e.costUsd}"></label>
              ${reqOn ? `
                <label class="full" data-hub-permission="entryPedimento">Pedimento ${isSci ? '<span class="pedimento-sci-badge" style="margin-left:6px;">⚠ Notación científica · corregir</span>' : ''}
                  <input name="pedimento" maxlength="100" value="${esc(e.pedimento || '')}" placeholder="Ej. 261618616003697">
                  <small class="unit-hint">Solo Coordinación y Finanzas pueden corregir el pedimento. Captura los 15 dígitos completos como texto (sin notación científica E+). El cambio queda en bitácora.</small>
                </label>
                ${pedHist.length ? `<div class="full hint" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;"><strong>Historial de pedimento:</strong> ${pedHist.map((h) => `${esc(h.at)} (${esc(h.by)}): <code>${esc(h.from || '—')}</code> → <code>${esc(h.to || '—')}</code>`).join(' · ')}</div>` : ''}
              ` : ''}
              <p class="full hint">Proveedor y costo MXN vienen de la orden y el release${reqOn ? '; el pedimento solo lo corrigen Coordinación o Finanzas con registro en bitácora.' : '; el pedimento o folio viene de la recepción.'}</p>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Guardar</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'adjust_stock') {
      const cfg = payload || {};
      const selNp = cfg.np || invState.partPickerSelected || '';
      const selOwner = cfg.owner || '';
      const selWh = cfg.warehouse || 'AZ';
      const selEntry = cfg.entryNumber || 'PEPS';
      const stockRows = (d.existencias || []).filter((s) => s.total > 0);
      const owners = (d.fiscalEntities || []).filter((o) => o.active);
      const ocf = HubDB.ocf;
      const uShort = selNp && ocf ? (ocf.unitShort(ocf.getStockUnit(selNp)) || 'pza') : 'pza';
      const matchingEntries = (d.entries || []).filter((e) =>
        e.status !== 'CANCELADA' && e.np === selNp && (!selOwner || e.owner === selOwner) && (e.stock[selWh] || 0) > 0
      );
      const availWh = selEntry && selEntry !== 'PEPS'
        ? ((matchingEntries.find((e) => e.entryNumber === selEntry) || {}).stock || {})[selWh] || 0
        : matchingEntries.reduce((acc, e) => acc + (e.stock[selWh] || 0), 0);
      const defaultRequester = (global.HubRoles && typeof global.HubRoles.activeUserName === 'function' && global.HubRoles.isEnabled && global.HubRoles.isEnabled())
        ? global.HubRoles.activeUserName()
        : '';

      if (global.HubPartPicker) {
        HubPartPicker.registerCallback('stockadj-part', (np) => {
          invState.partPickerSelected = np;
          const match = stockRows.find((s) => s.np === np);
          invState.modal = {
            type: 'adjust_stock',
            payload: { np, owner: match ? match.owner : selOwner, warehouse: selWh, entryNumber: 'PEPS' }
          };
          HubApp.render();
        });
      }

      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" oninput="this.querySelector('[data-error]').textContent=''" onsubmit="event.preventDefault(); HubViewsInv.submitStockAdjust(this);">
            <header>
              <h2>Solicitar ajuste a la baja de existencia</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint"><strong>Solo a la baja</strong> por diferencia (conteo físico, merma o daño). Para subir existencias siempre se usa orden de compra y release. No cambia el inventario hasta que <strong>Coordinación (BIZOP)</strong> lo confirme.</p>
              <label class="full">Número de parte *
                ${HubPartPicker.render({ id: 'stockadj', value: selNp, placeholder: 'Escribe la clave o descripción…' })}
              </label>
              <label>Propietario
                <select name="owner" onchange="HubViewsInv.updateStockAdjustField('owner', this.value)">
                  <option value="">Automático</option>
                  ${owners.map((o) => `<option value="${esc(o.rfc)}" ${selOwner === o.rfc ? 'selected' : ''}>${esc(o.rfc)}</option>`).join('')}
                </select>
              </label>
              <label>Almacén *
                <select name="warehouse" onchange="HubViewsInv.updateStockAdjustField('warehouse', this.value)">
                  ${['AZ', 'FULL', 'DEV'].map((w) => {
                    const tot = (d.entries || []).filter((e) => e.status !== 'CANCELADA' && e.np === selNp && (!selOwner || e.owner === selOwner)).reduce((acc, e) => acc + (e.stock[w] || 0), 0);
                    return `<option value="${w}" ${selWh === w ? 'selected' : ''}>${w}${selNp ? ` (disponible: ${tot.toLocaleString('es-MX')} ${esc(uShort)})` : ''}</option>`;
                  }).join('')}
                </select>
              </label>
              <label>Entrada a descontar
                <select name="entryNumber" onchange="HubViewsInv.updateStockAdjustField('entryNumber', this.value)">
                  <option value="PEPS" ${selEntry === 'PEPS' ? 'selected' : ''}>Automático (PEPS · entrada más antigua)</option>
                  ${matchingEntries.map((e) => `<option value="${esc(e.entryNumber)}" ${selEntry === e.entryNumber ? 'selected' : ''}>${esc(e.entryNumber)} · disp. ${(e.stock[selWh] || 0).toLocaleString('es-MX')} ${esc(uShort)} (${esc(e.receivedAt)})</option>`).join('')}
                </select>
              </label>
              <label>Cantidad a descontar (${esc(uShort)}) *
                <input type="number" name="qty" min="1" ${availWh > 0 ? `max="${availWh}"` : ''} step="any" required placeholder="Ej. 2">
                <small class="unit-hint">${selNp ? `Máximo disponible en ${esc(selWh)}: ${availWh.toLocaleString('es-MX')} ${esc(uShort)}` : 'Selecciona un número de parte para ver el disponible.'}</small>
              </label>
              <label class="full">Motivo de la diferencia *
                <input name="reason" required placeholder="Ej. Diferencia en conteo físico, pieza dañada o merma">
              </label>
              <label class="full">Solicita (nombre) *
                <input name="by" required value="${esc(defaultRequester)}" placeholder="Ej. Almacén / Marco">
              </label>
              <p class="full modal-error" data-error aria-live="polite"></p>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Enviar a confirmación (BIZOP)</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'resolve_stock_adjust') {
      const a = payload;
      const ocf = HubDB.ocf;
      const uShort = ocf ? (ocf.unitShort(ocf.getStockUnit(a.np)) || 'pza') : 'pza';
      const activeEntries = (d.entries || []).filter((e) => e.status !== 'CANCELADA' && e.np === a.np && (!a.owner || e.owner === a.owner));
      const availNow = a.entryNumber && a.entryNumber !== 'PEPS'
        ? (((activeEntries.find((e) => e.entryNumber === a.entryNumber) || {}).stock || {})[a.warehouse] || 0)
        : activeEntries.reduce((acc, e) => acc + ((e.stock || {})[a.warehouse] || 0), 0);
      const afterQty = Math.max(0, availNow - a.qty);
      const defaultConfirmer = (global.HubRoles && typeof global.HubRoles.activeUserName === 'function' && global.HubRoles.isEnabled && global.HubRoles.isEnabled())
        ? global.HubRoles.activeUserName()
        : '';

      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" oninput="this.querySelector('[data-error]').textContent=''" onsubmit="event.preventDefault(); HubViewsInv.submitResolveStockAdjust(this, ${a.id}, true);">
            <header>
              <h2>Confirmar ajuste de existencia · ${esc(a.code)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">Solicitó <strong>${esc(a.requestedBy)}</strong> (${esc(a.requestedAt)}) · Motivo: <strong>${esc(a.reason)}</strong>. Al confirmar se descuenta la existencia y se registra movimiento <code>AJUSTE</code> en el Kardex.</p>
              <div class="full lines">
                <table>
                  <thead><tr><th>Número de parte</th><th>Almacén / Entrada</th><th>Disponible hoy</th><th>Ajuste</th><th>Quedará</th></tr></thead>
                  <tbody>
                    <tr>
                      <td><strong>${esc(a.np)}</strong><small style="display:block;color:#64748b;">${esc(a.owner)}</small></td>
                      <td><strong>${esc(a.warehouse)}</strong> · ${a.entryNumber === 'PEPS' ? 'PEPS automático' : esc(a.entryNumber)}</td>
                      <td>${availNow.toLocaleString('es-MX')} ${esc(uShort)}</td>
                      <td style="color:#b91c1c;font-weight:700;">−${a.qty.toLocaleString('es-MX')} ${esc(uShort)}</td>
                      <td><strong>${afterQty.toLocaleString('es-MX')} ${esc(uShort)}</strong></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <label class="full">Confirma o rechaza · Coordinación (BIZOP) *
                <input name="by" required value="${esc(defaultConfirmer)}" placeholder="Nombre de quien autoriza (distinto a quien solicitó)">
              </label>
              <p class="full modal-error" data-error aria-live="polite"></p>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="button" onclick="HubViewsInv.submitResolveStockAdjust(this.form, ${a.id}, false)">Rechazar</button>
              <button type="submit" class="upload">Confirmar ajuste (−)</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'new_transfer') {
      const parts = d.numerosDeParte || [];
      const owners = (d.fiscalEntities || []).filter((o) => o.active);
      const activeWhs = (d.warehouses || []).filter((w) => w.active);
      const reqOn = !!db.requestedChangesEnabled;
      const fromWh = invState.transferFrom || 'AZ';
      let toWh = invState.transferTo || (fromWh === 'FULL' ? 'AZ' : 'FULL');
      if (reqOn && toWh === fromWh) {
        toWh = (activeWhs.find((w) => w.code !== fromWh) || {}).code || 'FULL';
        invState.transferTo = toWh;
      }
      const trOwner = invState.transferOwner !== undefined ? invState.transferOwner : (reqOn && owners[0] ? owners[0].rfc : '');
      const selNp = invState.partPickerSelected || (parts[0] && parts[0].np) || '';
      const availInFrom = (d.entries || [])
        .filter((e) => e.status !== 'CANCELADA' && e.np === selNp && (!trOwner || e.owner === trOwner))
        .reduce((acc, e) => acc + Number((e.stock && e.stock[fromWh]) || 0), 0);
      if (true && global.HubPartPicker) {
        HubPartPicker.registerCallback('transfer', (np) => {
          invState.partPickerSelected = np;
          invState.partPickerQuery = np;
          HubApp.render();
        });
      }
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" onsubmit="event.preventDefault(); HubViewsInv.submitTransfer(this);">
            <header>
              <h2>Nuevo traslado</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <label class="full">Número de parte *
                ${HubPartPicker.render({ id: 'transfer', value: selNp, placeholder: 'Escribe la clave o descripción…' })}
              </label>
              <label>De *
                <select name="from" required onchange="HubViewsInv.updateTransferField('transferFrom', this.value)">
                  ${activeWhs.map((w) => `<option value="${esc(w.code)}" ${w.code === fromWh ? 'selected' : ''}>${esc(w.code)} · ${esc(w.name)}</option>`).join('')}
                </select>
              </label>
              <label>A *
                <select name="to" required onchange="HubViewsInv.updateTransferField('transferTo', this.value)">
                  ${activeWhs.map((w) => `<option value="${esc(w.code)}" ${w.code === toWh ? 'selected' : ''} ${reqOn && w.code === fromWh ? 'disabled' : ''}>${esc(w.code)} · ${esc(w.name)}${reqOn && w.code === fromWh ? ' (mismo origen)' : ''}</option>`).join('')}
                </select>
              </label>
              <label>Piezas *
                <input type="number" name="qty" min="1" ${reqOn ? `step="1" inputmode="numeric"${availInFrom > 0 ? ` max="${availInFrom}"` : ''}` : ''} required value="1">
                ${reqOn ? `<small class="unit-hint" style="color:${availInFrom > 0 ? '#0369a1' : '#b91c1c'};">Disponible en ${esc(fromWh)}${trOwner ? ` (${esc(trOwner)})` : ''}: <strong>${availInFrom.toLocaleString('es-MX')}</strong> · solo enteros</small>` : ''}
              </label>
              <label>Propietario${reqOn ? ' (entidad fiscal) *' : ''}
                <select name="owner" ${reqOn ? 'required' : ''} onchange="HubViewsInv.updateTransferField('transferOwner', this.value)">
                  ${reqOn ? '<option value="">Selecciona entidad fiscal…</option>' : '<option value="">Todos</option>'}
                  ${owners.map((o) => `<option value="${esc(o.rfc)}" ${trOwner === o.rfc ? 'selected' : ''}>${esc(o.rfc)} · ${esc(o.name)}</option>`).join('')}
                </select>
              </label>
              <label class="full">Motivo *<input name="reason" required placeholder="Ej. Envío a Mercado Libre Full"></label>
              <p class="full hint">Se toman primero las piezas de la entrada más antigua del almacén de origen.${reqOn ? ' Solo se permiten traslados dentro de la misma entidad fiscal.' : ''}</p>
            </div>
            ${errHtml}
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Trasladar</button>
            </footer>
          </form>
        </div>`;
    }

    return '';
  }

  // =========================================================================
  // ACCIONES EXPUESTAS
  // =========================================================================
  const HubViewsInv = {
    renderListadosBase,
    renderNumerosDeParte,
    renderMovimientos,
    renderCargaInicial,
    renderOrdenes,
    renderReleasesScreen,
    renderExistencias,
    renderTraslados,

    clearRoleSession() {
      Object.assign(invState, {
        editingListingId: null, listingError: '', initialPreview: null, modal: null, modalError: '',
        tempLines: [], tempCostLines: [], partPickerSelected: '', historicPartNp: ''
      });
    },
    closeModal() { if (global.HubPartPicker) HubPartPicker.close(); invState.modal = null; invState.modalError = ''; HubApp.render(); },
    confirmRemove(entityType, idOrKey, tabName) {
      const check = HubDB.checkCanDelete(entityType, idOrKey);
      if (!check.canDelete) {
        window.alert(`No se puede eliminar ${check.label}.\n\n${check.reason}`);
        return;
      }
      if (!window.confirm(`¿Eliminar ${check.label}?${check.extraConfirm || ''}`)) return;
      if (entityType === 'fiscalEntities' || entityType === 'suppliers' || entityType === 'warehouses' || entityType === 'importNumbers') {
        HubDB.actions.deleteListing(tabName, idOrKey);
      } else if (entityType === 'parts') {
        HubDB.actions.deletePart(idOrKey);
      } else if (entityType === 'orders') {
        HubDB.actions.deleteOrder(idOrKey);
      } else if (entityType === 'releases') {
        HubDB.actions.deleteRelease(idOrKey);
      } else if (entityType === 'receptions') {
        HubDB.actions.removeReception(idOrKey);
      } else if (entityType === 'entries') {
        HubDB.actions.deleteEntry(idOrKey);
      }
    },
    cancelTransfer(id, code, fromWh) {
      if (!window.confirm(`¿Cancelar el traslado ${code}? Las piezas regresan a ${fromWh} y la cancelación queda en el kardex.`)) return;
      const res = HubDB.actions.cancelTransfer(id);
      if (res && !res.ok) window.alert(res.error);
    },
    deleteMovement(movId) {
      if (!window.confirm(`¿Eliminar el movimiento ${movId} del kardex?\n\nEsta acción borra el registro permanentemente.`)) return;
      HubDB.actions.deleteMovement(movId);
    },
    deleteTransfer(id, code) {
      if (!window.confirm(`¿Eliminar definitivamente el traslado ${code}?\n\nSi el traslado seguía activo, las piezas se revertirán al almacén origen y se borrarán sus movimientos.`)) return;
      HubDB.actions.deleteTransfer(id);
    },
    purgeEntry(id, entryNumber) {
      if (!window.confirm(`¿Eliminar definitivamente el registro de entrada ${entryNumber} y sus movimientos asociados?`)) return;
      HubDB.actions.purgeEntry(id);
    },
    setListadosTab(t) {
      invState.listadosTab = t;
      invState.editingListingId = null;
      invState.listingError = '';
      if (global.__hubListadosTimer) clearTimeout(global.__hubListadosTimer);
      if (t === 'Almacenes' || t === 'Números de importación') {
        invState.listadosLoading = true;
        HubApp.render();
        global.__hubListadosTimer = setTimeout(() => {
          invState.listadosLoading = false;
          HubApp.render();
        }, 450);
      } else {
        invState.listadosLoading = false;
        HubApp.render();
      }
    },
    submitListing(form) {
      const fd = new FormData(form);
      invState.listingError = '';
      if (invState.listadosTab === 'Números de importación' && HubDB.state.requestedChangesEnabled && HubDB.validatePedimento) {
        const pedCheck = HubDB.validatePedimento(fd.get('col2'), { allowFolio: false });
        if (!pedCheck.ok) {
          invState.listingError = pedCheck.error;
          HubApp.render();
          return;
        }
      }
      const editId = invState.editingListingId;
      if (editId) {
        const keys = { 'Entidades fiscales': ['rfc', 'name', 'relationship'], Proveedores: ['taxId', 'name', 'origin', 'terms'], Almacenes: ['code', 'name'], 'Números de importación': ['number', 'pedimento', 'description'] }[invState.listadosTab];
        const patch = {};
        keys.forEach((k, idx) => { patch[k] = fd.get(`col${idx + 1}`); });
        const res = HubDB.actions.updateListing(invState.listadosTab, editId, patch);
        if (res && res.ok === false) {
          invState.listingError = res.error;
          HubApp.render();
          return;
        }
        invState.editingListingId = null;
        HubApp.render();
        return;
      }
      const res = HubDB.actions.addListing(invState.listadosTab, {
        col1: fd.get('col1'),
        col2: fd.get('col2'),
        col3: fd.get('col3'),
        col4: fd.get('col4')
      });
      if (res && res.ok === false) {
        invState.listingError = res.error;
        HubApp.render();
        return;
      }
      form.reset();
    },
    startEditListing(id) { invState.editingListingId = id; HubApp.render(); },
    cancelEditListing() { invState.editingListingId = null; HubApp.render(); },
    saveEditListing(id) {
      const val = document.getElementById('edit-list-name').value.trim();
      if (!val) return;
      const key = invState.listadosTab === 'Números de importación' ? 'description' : 'name';
      HubDB.actions.updateListing(invState.listadosTab, id, { [key]: val });
      invState.editingListingId = null;
      HubApp.render();
    },

    setPartsQuery(q) { invState.partsQuery = q; invState.partsPage = 1; HubApp.render(); },
    setPartsCat(c) { invState.partsCat = c; invState.partsPage = 1; HubApp.render(); },
    setPartsMode(m) { invState.partsMode = m; invState.partsPage = 1; HubApp.render(); },
    setPartsPerPage(n) { invState.partsPerPage = Number(n) || 25; invState.partsPage = 1; HubApp.render(); },
    setPartsPage(p) { invState.partsPage = Math.max(1, p); HubApp.render(); },
    openPartModal(np) {
      const p = np ? (HubDB.state.derived.numerosDeParte || []).find((x) => x.np === np) : {};
      invState.modal = { type: 'part_form', payload: p };
      invState.modalError = '';
      HubApp.render();
    },
    submitPartForm(form, isEdit) {
      const fd = new FormData(form);
      const np = isEdit ? invState.modal.payload.np : String(fd.get('np') || '').trim();
      const payload = {
        np,
        oem: String(fd.get('oem') || 'N/A').trim(),
        desc: String(fd.get('desc') || '').trim(),
        cat: String(fd.get('cat') || '').trim(),
        unit: String(fd.get('unit') || 'PZA').trim()
      };
      if (HubDB.state.requestedChangesEnabled && form.querySelector('[name="purchase_unit"]')) {
        payload.purchase_unit = String(fd.get('purchase_unit') || '').trim() || null;
      }
      const res = HubDB.actions.savePart(payload, isEdit);
      if (!res.ok) { invState.modalError = res.error; HubApp.render(); return; }
      invState.modal = null;
      HubApp.render();
    },
    openPartDetail(np) {
      const p = (HubDB.state.derived.numerosDeParte || []).find((x) => x.np === np);
      if (!p) return;
      invState.modal = { type: 'part_detail', payload: p };
      HubApp.render();
    },
    uploadPartsFile(input) {
      const file = input && input.files && input.files[0];
      if (!file || typeof XLSX === 'undefined') return;
      const generation = global.HubRoles?.generation();
      const reader = new FileReader();
      reader.onload = function (e) {
        if (generation !== global.HubRoles?.generation()) return;
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
        const rows = json.map((r) => ({
          np: HubDB.pick(r, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)', 'np', 'SKU']),
          oem: HubDB.pick(r, ['OEM NUMBER', 'OEM', 'oem']) || 'N/A',
          desc: HubDB.pick(r, ['Descripción *', 'Descripción', 'desc']),
          cat: HubDB.pick(r, ['Categoria *', 'Categoría', 'Categoria', 'cat']),
          unit: HubDB.pick(r, ['Unidad *', 'Unidad', 'unit']) || 'PZA'
        })).filter((r) => r.np);
        invState.modal = { type: 'parts_import_preview', payload: { fileName: file.name, rows } };
        HubApp.render();
      };
      reader.readAsArrayBuffer(file);
    },
    confirmPartsImport() {
      if (!invState.modal || !invState.modal.payload) return;
      HubDB.actions.importPartsRows(invState.modal.payload.rows);
      invState.modal = null;
      HubApp.render();
    },
    exportParts() {
      const rows = (HubDB.state.derived.numerosDeParte || []).map((p) => [p.np, p.oem, p.desc, p.cat, p.unit || 'PZA', p.existencia, p.r1, p.r3, p.r6, p.r12]);
      exportXlsxOrCsv('Numeros_de_parte', ['Número de parte', 'OEM', 'Descripción', 'Categoría', 'Unidad', 'Existencia', 'Ritmo 1M', 'Ritmo 3M', 'Ritmo 6M', 'Ritmo 12M'], rows);
    },

    setMovFilter(k, v) { invState[k] = v; invState.movPage = 1; HubApp.render(); },
    setMovPage(p) { invState.movPage = Math.max(1, p); HubApp.render(); },
    openMovDetail(id) {
      const m = (HubDB.state.derived.movimientos || []).find((x) => x.id === id);
      if (m) { invState.modal = { type: 'mov_detail', payload: m }; HubApp.render(); }
    },
    exportMovements() {
      const rows = (HubDB.state.derived.movimientos || []).map((m) => [m.id, m.date, m.type, m.np, m.entryNumber, m.owner, m.wh, m.qty, `${m.balanceBefore}->${m.balanceAfter}`, m.origin]);
      exportXlsxOrCsv('Movimientos_HUB', ['ID', 'Fecha', 'Tipo', 'Parte', 'Entrada', 'Propietario', 'Almacén', 'Cantidad', 'Saldo', 'Origen'], rows);
    },

    validateInitialFile(form) {
      const fileInput = form.querySelector('input[type="file"]');
      const type = form.querySelector('select[name="type"]').value;
      const file = fileInput && fileInput.files && fileInput.files[0];
      if (!file || typeof XLSX === 'undefined') return;
      const generation = global.HubRoles?.generation();
      const reader = new FileReader();
      reader.onload = function (e) {
        if (generation !== global.HubRoles?.generation()) return;
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const sheetName = wb.SheetNames[0];
        const json = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
        const headers = json[0] ? Object.keys(json[0]) : [];
        const pedHeader = headers.find((h) => /pedimento/i.test(String(h || '')));
        const sciPedRows = pedHeader ? json.filter((r) => isScientificPedimento(r[pedHeader])).length : 0;
        const invalidCount = HubDB.state.requestedChangesEnabled ? sciPedRows : 0;
        invState.initialPreview = {
          fileName: file.name,
          sheets: wb.SheetNames,
          sheetName,
          headerRow: 1,
          totalRows: json.length,
          validRows: Math.max(0, json.length - invalidCount),
          invalidRows: invalidCount,
          sciPedRows,
          headers,
          sampleRow: json[0] || {},
          wb
        };
        HubDB.actions.addInitialImportLog(file.name, type, json.length);
        HubApp.render();
      };
      reader.readAsArrayBuffer(file);
    },
    changeInitialSheet(sheetName) {
      const prev = invState.initialPreview;
      if (!prev || !prev.wb) return;
      const json = XLSX.utils.sheet_to_json(prev.wb.Sheets[sheetName], { defval: '' });
      const headers = json[0] ? Object.keys(json[0]) : [];
      const pedHeader = headers.find((h) => /pedimento/i.test(String(h || '')));
      const sciPedRows = pedHeader ? json.filter((r) => isScientificPedimento(r[pedHeader])).length : 0;
      const invalidCount = HubDB.state.requestedChangesEnabled ? sciPedRows : 0;
      prev.sheetName = sheetName;
      prev.totalRows = json.length;
      prev.validRows = Math.max(0, json.length - invalidCount);
      prev.invalidRows = invalidCount;
      prev.sciPedRows = sciPedRows;
      prev.headers = headers;
      prev.sampleRow = json[0] || {};
      HubApp.render();
    },

    removeInitialImport(id) {
      if (window.confirm('¿Eliminar esta validación?')) HubDB.actions.removeInitialImport(id);
    },

    toggleOrderDetail(id) { invState.expandedOrders[id] = !invState.expandedOrders[id]; HubApp.render(); },
    openNewOrderModal() {
      const firstPart = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      invState.tempLines = [{ np: firstPart, authorized: '', costMxn: '' }];
      invState.orderNeedsCostConfirm = false;
      invState.modal = { type: 'new_order', payload: {} };
      invState.modalError = '';
      HubApp.render();
    },
    addTempLine() {
      const firstPart = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      invState.tempLines.push({ np: firstPart, authorized: '', costMxn: '' });
      HubApp.render();
    },
    updateTempLine(idx, field, val) {
      if (!invState.tempLines[idx]) return;
      invState.tempLines[idx][field] = field === 'np' ? val : HubDB.num(val);
      if (field === 'authorized' && HubDB.ocf) {
        const eqEl = document.getElementById(`ord-line-eq-${idx}`);
        const cfg = HubDB.ocf.getPurchaseConfig(invState.tempLines[idx].np);
        if (eqEl && cfg && cfg.purchase_unit) {
          eqEl.textContent = `= ${HubDB.ocf.formatNumberSmart(HubDB.ocf.toStockQty(val, invState.tempLines[idx].np))} ${cfg.stock_unit_short}`;
        }
      }
      if (field !== 'authorized' && field !== 'costMxn') HubApp.render();
    },
    removeTempLine(idx) { invState.tempLines.splice(idx, 1); HubApp.render(); },
    submitNewOrder(form) {
      const fd = new FormData(form);
      const res = HubDB.actions.createOrder({
        withOc: !!form.querySelector('#with-purchase-order').checked,
        withOp: !!form.querySelector('#with-payment-order').checked,
        supplier: fd.get('supplier'),
        owner: fd.get('owner'),
        notes: fd.get('notes'),
        lines: invState.tempLines,
        confirmAtipicalCost: !!fd.get('confirmAtipicalCost')
      });
      if (!res.ok) {
        invState.modalError = res.error;
        if (res.needsCostConfirm) invState.orderNeedsCostConfirm = true;
        HubApp.render();
        return;
      }
      invState.orderNeedsCostConfirm = false;
      invState.modal = null;
      HubApp.render();
    },
    openAmendModal(id) {
      const o = (HubDB.state.derived.ordenes || []).find((x) => x.id === id);
      if (!o) return;
      const firstPart = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      invState.tempLines = [{ np: firstPart, authorized: '', costMxn: '' }];
      invState.modal = { type: 'amend_order', payload: o };
      HubApp.render();
    },
    submitAmendOrder(orderId) {
      HubDB.actions.amendOrder(orderId, invState.tempLines);
      invState.modal = null;
      HubApp.render();
    },
    openEditOrderCostsModal(id) {
      const o = (HubDB.state.derived.ordenes || []).find((x) => x.id === id);
      if (!o) return;
      invState.tempCostLines = o.lines.map((l) => ({
        np: l.np,
        authorized: l.authorized,
        oldCostMxn: l.costMxn,
        costMxn: l.costMxn
      }));
      invState.modal = { type: 'edit_order_costs', payload: o };
      invState.modalError = '';
      HubApp.render();
    },
    updateTempOrderCost(idx, val) {
      const line = invState.tempCostLines[idx];
      if (!line) return;
      line.costMxn = Math.max(0, HubDB.num(val));
      const subEl = document.getElementById(`ord-cost-sub-${idx}`);
      if (subEl) subEl.textContent = money(line.authorized * line.costMxn);
      const totEl = document.getElementById('ord-cost-total');
      if (totEl) {
        const total = invState.tempCostLines.reduce((a, l) => a + l.authorized * l.costMxn, 0);
        totEl.textContent = money(total);
      }
    },
    submitEditOrderCosts(orderId) {
      const costByNp = {};
      invState.tempCostLines.forEach((l) => {
        costByNp[l.np] = l.costMxn;
      });
      const syncEntries = !!(document.getElementById('sync-entry-costs') || {}).checked;
      const res = HubDB.actions.updateOrderCosts(orderId, costByNp, true, syncEntries);
      if (!res.ok) {
        invState.modalError = res.error || 'No se pudo actualizar la orden.';
        HubApp.render();
        return;
      }
      invState.modal = null;
      invState.modalError = '';
      HubApp.render();
    },
    openNewReleaseModal(id) {
      const o = (HubDB.state.derived.ordenes || []).find((x) => x.id === id);
      if (!o) return;
      invState.modal = { type: 'new_release', payload: o, selectedSupplier: o.supplier };
      invState.modalError = '';
      HubApp.render();
    },
    changeReleaseSupplier(sup) {
      if (invState.modal) invState.modal.selectedSupplier = sup;
      HubApp.render();
    },
    submitNewRelease(form, orderId) {
      const o = (HubDB.state.derived.ordenes || []).find((x) => x.id === orderId);
      const fd = new FormData(form);
      const lineQtys = (o ? o.lines : []).map((l) => ({ np: l.np, qty: fd.get(`qty_${l.np}`) }));
      const res = HubDB.actions.createRelease(orderId, {
        supplier: fd.get('supplier'),
        importNumber: fd.get('importNumber'),
        confirmedAt: fd.get('confirmedAt'),
        lineQtys
      });
      if (!res.ok) { invState.modalError = res.error; HubApp.render(); return; }
      invState.modal = null;
      HubApp.render();
    },
    openAdjustModal(id) { HubViewsInv.openReleaseAdjustModal(id, 'adjust_release'); },
    openResolveAdjustModal(id) { HubViewsInv.openReleaseAdjustModal(id, 'resolve_adjust'); },
    openReleaseAdjustModal(id, type) {
      const r = (HubDB.state.derived.releases || []).find((x) => x.id === id);
      if (!r) return;
      invState.modal = { type, payload: r };
      invState.modalError = '';
      HubApp.render();
    },
    syncAdjustForm(form) {
      const qtyOk = [...form.querySelectorAll('input[data-np]')].some((i) => Number(i.value) > 0);
      form.querySelector('[data-submit]').disabled = !qtyOk || form.elements.reason.value.trim().length < 3;
      form.querySelector('[data-error]').textContent = '';
    },
    // Los errores se muestran sin volver a dibujar, para no borrar lo capturado
    submitAdjust(form, id) {
      const data = new FormData(form);
      const res = HubDB.actions.requestReleaseAdjust(id, {
        lines: [...form.querySelectorAll('input[data-np]')].map((i) => ({ np: i.dataset.np, qty: i.value })),
        reason: String(data.get('reason') || '').trim(),
        by: currentUser()
      });
      if (!res.ok) { form.querySelector('[data-error]').textContent = res.error; return; }
      HubViewsInv.closeModal();
    },
    submitResolveAdjust(form, id, approve) {
      const res = HubDB.actions.resolveReleaseAdjust(id, { approve, by: currentUser() });
      if (!res.ok) { form.querySelector('[data-error]').textContent = res.error; return; }
      HubViewsInv.closeModal();
    },
    openStockAdjustModal(np, owner, entryNumber) {
      invState.modalError = '';
      invState.partPickerSelected = np || '';
      invState.modal = {
        type: 'adjust_stock',
        payload: { np: np || '', owner: owner || '', warehouse: 'AZ', entryNumber: entryNumber || 'PEPS' }
      };
      HubApp.render();
    },
    updateStockAdjustField(field, value) {
      if (!invState.modal || invState.modal.type !== 'adjust_stock') return;
      invState.modal.payload[field] = value;
      if (field === 'warehouse' || field === 'owner') invState.modal.payload.entryNumber = 'PEPS';
      HubApp.render();
    },
    submitStockAdjust(form) {
      const fd = new FormData(form);
      const np = invState.partPickerSelected || (invState.modal && invState.modal.payload && invState.modal.payload.np) || '';
      const res = HubDB.actions.requestStockAdjust({
        np,
        owner: fd.get('owner'),
        warehouse: fd.get('warehouse'),
        entryNumber: fd.get('entryNumber'),
        qty: fd.get('qty'),
        reason: fd.get('reason'),
        by: fd.get('by')
      });
      if (!res.ok) {
        const errEl = form.querySelector('[data-error]');
        if (errEl) errEl.textContent = res.error;
        return;
      }
      HubViewsInv.closeModal();
    },
    openResolveStockAdjustModal(id) {
      const a = ((HubDB.state.derived && HubDB.state.derived.stockAdjustments) || []).find((x) => x.id === id);
      if (!a) return;
      invState.modalError = '';
      invState.modal = { type: 'resolve_stock_adjust', payload: a };
      HubApp.render();
    },
    submitResolveStockAdjust(form, id, approve) {
      const by = String(new FormData(form).get('by') || '').trim();
      const res = HubDB.actions.resolveStockAdjust(id, { approve, by });
      if (!res.ok) {
        const errEl = form.querySelector('[data-error]');
        if (errEl) errEl.textContent = res.error;
        return;
      }
      HubViewsInv.closeModal();
    },

    openCloseOrderModal(id) {
      const o = (HubDB.state.derived.ordenes || []).find((x) => x.id === id);
      if (o) { invState.modal = { type: 'close_order', payload: o }; HubApp.render(); }
    },
    submitCloseOrder(form, id) {
      const fd = new FormData(form);
      HubDB.actions.closeOrder(id, fd.get('reason'));
      invState.modal = null;
      HubApp.render();
    },

    toggleRelease(id) { invState.expandedReleases[id] = !invState.expandedReleases[id]; HubApp.render(); },
    setReleaseStage(mode, v) { if (mode === 'recepcion') invState.receptionStage = v; else invState.ingressStage = v; HubApp.render(); },
    setReleaseOwner(mode, v) { if (mode === 'recepcion') invState.receptionOwner = v; else invState.ingressOwner = v; HubApp.render(); },
    openReceiveModal(releaseId) { invState.modalError = ''; invState.modal = { type: 'receive_release', payload: releaseId }; HubApp.render(); },
    submitReceive(form) {
      const fd = new FormData(form);
      const ped = fd.get('pedimento');
      if (HubDB.state.requestedChangesEnabled && ped && HubDB.validatePedimento) {
        const pedCheck = HubDB.validatePedimento(ped, { allowFolio: false });
        if (!pedCheck.ok) {
          invState.modalError = pedCheck.error;
          HubApp.render();
          return;
        }
      }
      const shortInput = form.querySelector('input[name="closeWithShortage"]');
      const res = HubDB.actions.receiveRelease(Number(fd.get('releaseId')), {
        warehouse: fd.get('warehouse'),
        arrivedAt: fd.get('arrivedAt'),
        pedimento: ped,
        invoiceFolio: fd.get('invoiceFolio'),
        closeWithShortage: !!(shortInput && shortInput.checked)
      });
      if (res?.ok === false) {
        invState.modalError = res.error;
        HubApp.render();
        return;
      }
      invState.modalError = '';
      invState.modal = null;
      HubApp.render();
    },
    openIngressModal(releaseId) { invState.modalError = ''; invState.modal = { type: 'ingress_release', payload: releaseId }; HubApp.render(); },
    updateHistoricPreview(kind, val, np) {
      const ocf = HubDB.ocf;
      if (!ocf) return;
      const cfg = ocf.getPurchaseConfig(np);
      const el = document.getElementById(`hist-prev-${kind}`);
      if (!el || !cfg || !cfg.purchase_unit) return;
      const q = Number(val);
      el.textContent = Number.isFinite(q) && q >= 0 ? `= ${ocf.formatNumberSmart(ocf.toStockQty(q, np))} ${cfg.stock_unit_short}` : '';
    },
    updateIngressPreview(inputEl, np) {
      const ocf = HubDB.ocf;
      if (!ocf) return;
      const cfg = ocf.getPurchaseConfig(np);
      const el = document.getElementById(`ing-qty-prev-${np}`);
      if (!el) return;
      const stockQty = ocf.toStockQty(inputEl.value, np);
      el.textContent = `= ${ocf.formatNumberSmart(stockQty)} ${cfg.stock_unit_short}`;
    },
    updateIngressCostPreview(inputEl, np) {
      const ocf = HubDB.ocf;
      if (!ocf) return;
      const cfg = ocf.getPurchaseConfig(np);
      const el = document.getElementById(`ing-cost-prev-${np}`);
      if (!el) return;
      const stockCost = ocf.toStockUnitCost(inputEl.value, np);
      el.textContent = `= $${stockCost.toFixed(6)} / ${cfg.stock_unit_short}`;
    },
    submitIngress(form) {
      const fd = new FormData(form);
      const relId = Number(fd.get('releaseId'));
      const rel = (HubDB.state.derived.releases || []).find((r) => r.id === relId);
      if (!rel) return;
      const items = rel.lines.map((l) => ({
        np: l.np,
        qty: fd.get(`qty_${l.np}`),
        warehouse: fd.get(`wh_${l.np}`),
        condition: fd.get(`cond_${l.np}`),
        costMxn: fd.get(`cost_${l.np}`)
      }));
      const short = form.querySelector('input[name="closeWithShortage"]');
      // Las filas agregadas con "＋ almacén"
      form.querySelectorAll('tr[data-split]').forEach((tr) => {
        const np = tr.getAttribute('data-split');
        items.push({ np, qty: tr.querySelector('input[type="number"]').value, warehouse: tr.querySelector('select[name^="wh_"]').value, condition: tr.querySelector('select[name^="cond_"]').value, costMxn: fd.get(`cost_${np}`) });
      });
      const res = HubDB.actions.ingressRelease(relId, items, !!short?.checked);
      if (res?.ok === false) {
        invState.modalError = res.error;
        HubApp.render();
        return;
      }
      invState.modalError = '';
      invState.modal = null;
      HubApp.render();
    },
    splitIngressRow(btn) {
      const tr = btn.closest('tr');
      const np = tr.querySelector('strong').textContent;
      const copy = tr.cloneNode(true);
      copy.setAttribute('data-split', np);
      copy.children[1].textContent = '';
      copy.querySelector('input[type="number"]').value = '';
      copy.querySelectorAll('input[type="hidden"]').forEach((x) => x.remove());
      copy.lastElementChild.innerHTML = '<button type="button" onclick="this.closest(\'tr\').remove()">×</button>';
      tr.after(copy);
    },
    addHistoricLine() { window.alert('El prototipo guarda una partida por carga; en línea se pueden agregar varias.'); },
    openHistoricIngressModal() {
      invState.historicPartNp = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      invState.modalError = '';
      invState.modal = { type: 'historic_ingress', payload: {} };
      HubApp.render();
    },
    submitHistoricIngress(form) {
      const fd = new FormData(form);
      const qRecRaw = fd.get('qtyReceived');
      const qAvailRaw = fd.get('qtyAvailable');
      const qtyRaw = fd.get('qty');
      const qRec = Number(qRecRaw != null && qRecRaw !== '' ? qRecRaw : qtyRaw);
      const qAvail = Number(qAvailRaw != null && qAvailRaw !== '' ? qAvailRaw : qRec);
      if (qAvail > qRec) {
        invState.modalError = 'Las piezas disponibles no pueden ser mayores que las piezas recibidas.';
        HubApp.render();
        return;
      }
      if (HubDB.state.requestedChangesEnabled && isScientificPedimento(fd.get('pedimento'))) {
        invState.modalError = 'El pedimento viene en notación científica (ej. 2.61E+14). En Excel formatea la columna como Texto y pega los 15 dígitos completos.';
        HubApp.render();
        return;
      }
      const res = HubDB.actions.historicIngress({
        owner: fd.get('owner'),
        supplier: fd.get('supplier'),
        np: fd.get('np'),
        qty: qtyRaw,
        qtyReceived: qRec,
        qtyAvailable: qAvail,
        warehouse: fd.get('warehouse') || 'AZ',
        condition: fd.get('condition'),
        costMxn: fd.get('costMxn') || 0,
        pedimento: fd.get('pedimento') || '',
        date: fd.get('date')
      });
      if (res && res.ok === false) {
        invState.modalError = res.error;
        HubApp.render();
        return;
      }
      invState.modalError = '';
      invState.modal = null;
      HubApp.render();
    },
    openEditEntryModal(id) {
      const e = (HubDB.state.derived.entries || []).find((x) => x.id === id);
      if (e) { invState.modalError = ''; invState.modal = { type: 'edit_entry', payload: e }; HubApp.render(); }
    },
    submitEditEntry(form, id) {
      const fd = new FormData(form);
      const reqOn = !!HubDB.state.requestedChangesEnabled;
      const canPed = reqOn && global.HubRoles?.allows('entryPedimento') !== false;
      const pedVal = canPed ? String(fd.get('pedimento') ?? '').trim() : undefined;
      if (canPed && pedVal && HubDB.validatePedimento) {
        const pedCheck = HubDB.validatePedimento(pedVal, { allowFolio: false });
        if (!pedCheck.ok) {
          invState.modalError = pedCheck.error;
          HubApp.render();
          return;
        }
      }
      const res = HubDB.actions.updateEntry(id, {
        ...(global.HubRoles?.allows('entryCondition') !== false ? { condition: fd.get('condition') } : {}),
        ...(global.HubRoles?.allows('entryCost') !== false ? { costUsd: fd.get('costUsd') } : {}),
        ...(canPed ? { pedimento: pedVal } : {})
      });
      if (res && res.ok === false) {
        invState.modalError = res.error || 'No se pudo actualizar la entrada.';
        HubApp.render();
        return;
      }
      invState.modalError = '';
      invState.modal = null;
      HubApp.render();
    },
    exportIngress() {
      const rows = (HubDB.state.derived.entries || []).map((e) => [e.entryNumber, e.oc, e.releaseNumber, e.np, e.supplier, e.pedimento, e.qtyInitial, e.costMxn, e.stock.AZ, e.stock.FULL, e.stock.DEV]);
      exportXlsxOrCsv('Ingresos_HUB', ['Entrada', 'Orden', 'Release', 'Parte', 'Proveedor', 'Pedimento', 'Ingresadas', 'Costo MXN', 'AZ', 'FULL', 'DEV'], rows);
    },

    setMovPerPage(n) { invState.movPerPage = Math.max(10, Number(n) || 25); invState.movPage = 1; HubApp.render(); },
    setOrdFilter(k, v) { invState[k] = v; invState.ordPage = 1; HubApp.render(); },
    setOrdPage(p) { invState.ordPage = Math.max(1, Number(p) || 1); HubApp.render(); },
    setOrdPerPage(n) { invState.ordPerPage = Math.max(10, Number(n) || 25); invState.ordPage = 1; HubApp.render(); },
    exportOrders() {
      const orders = (HubDB.state.derived && HubDB.state.derived.ordenes) || [];
      const releases = (HubDB.state.derived && HubDB.state.derived.releases) || [];
      const rows = orders.map((o) => {
        const auth = o.lines.reduce((a, l) => a + l.authorized, 0);
        const ped = o.lines.reduce((a, l) => a + l.ordered, 0);
        const ing = releases.filter((r) => r.oc === o.oc).reduce((s, r) => s + r.lines.reduce((a, l) => a + l.ingressed, 0), 0);
        const monto = o.lines.reduce((a, l) => a + l.authorized * l.costMxn, 0);
        return [o.oc, o.op || '', o.supplier, o.owner, o.lines.map((l) => l.np).join(', '), auth, ped, ing, monto, o.status];
      });
      exportXlsxOrCsv('Ordenes_HUB', ['OC', 'OP', 'Proveedor', 'Propietario', 'Partidas', 'Autorizadas', 'Pedidas', 'Ingresadas', 'Monto MXN', 'Estado'], rows);
    },
    setIngressQuery(v) { invState.ingressQuery = v; invState.ingressPage = 1; HubApp.render(); },
    setIngressPage(p) { invState.ingressPage = Math.max(1, Number(p) || 1); HubApp.render(); },
    setIngressPerPage(n) { invState.ingressPerPage = Math.max(10, Number(n) || 25); invState.ingressPage = 1; HubApp.render(); },
    setTrFilter(k, v) { invState[k] = v; invState.trPage = 1; HubApp.render(); },
    setTrPage(p) { invState.trPage = Math.max(1, Number(p) || 1); HubApp.render(); },
    setTrPerPage(n) { invState.trPerPage = Math.max(10, Number(n) || 25); invState.trPage = 1; HubApp.render(); },
    exportTransfers() {
      const list = (HubDB.state.derived && HubDB.state.derived.transfers) || [];
      const rows = list.map((t) => [t.code, t.date, t.np, t.from, t.to, t.qty, t.entriesText, t.reason, t.user, t.cancelled ? 'CANCELADO' : 'ACTIVO']);
      exportXlsxOrCsv('Traslados_HUB', ['Traslado', 'Fecha', 'Número de parte', 'Origen', 'Destino', 'Piezas', 'Entradas', 'Motivo', 'Usuario', 'Estatus'], rows);
    },

    setStockFilter(k, v) { invState[k] = v; HubApp.render(); },
    toggleStock(key) { invState.expandedStock[key] = !invState.expandedStock[key]; HubApp.render(); },
    openTrace(entryNumber) { invState.modal = { type: 'trace', payload: entryNumber }; HubApp.render(); },
    exportStock() {
      const rows = (HubDB.state.derived.existencias || []).map((s) => [s.np, s.desc, s.owner, s.AZ, s.FULL, s.DEV, s.total]);
      exportXlsxOrCsv('Existencias_HUB', ['Número de parte', 'Descripción', 'Propietario', 'AZ', 'FULL', 'DEV', 'Existencia total'], rows);
    },

    openTransferModal() {
      invState.partPickerQuery = '';
      invState.partPickerSelected = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      invState.transferFrom = 'AZ';
      invState.transferTo = 'FULL';
      const activeOwners = ((HubDB.state.derived && HubDB.state.derived.fiscalEntities) || []).filter((o) => o.active);
      invState.transferOwner = HubDB.state.requestedChangesEnabled && activeOwners[0] ? activeOwners[0].rfc : '';
      invState.modal = { type: 'new_transfer', payload: {} };
      invState.modalError = '';
      HubApp.render();
    },
    updateTransferField(field, val) {
      invState[field] = val;
      if (field === 'transferFrom' && HubDB.state.requestedChangesEnabled && invState.transferTo === val) {
        const whs = ((HubDB.state.derived && HubDB.state.derived.warehouses) || []).filter((w) => w.active);
        const other = whs.find((w) => w.code !== val);
        if (other) invState.transferTo = other.code;
      }
      HubApp.render();
    },
    filterTransferPart(q) { invState.partPickerQuery = q; invState.partPickerSelected = ''; HubApp.render(); },
    pickTransferPart(np) { invState.partPickerSelected = np; invState.partPickerQuery = np; HubApp.render(); },
    submitTransfer(form) {
      const fd = new FormData(form);
      const inpEl = document.getElementById('transfer-part-input');
      const np = invState.partPickerSelected || (inpEl ? inpEl.value.trim() : '');
      const res = HubDB.actions.createTransfer({
        np,
        from: fd.get('from'),
        to: fd.get('to'),
        qty: fd.get('qty'),
        owner: fd.get('owner'),
        reason: fd.get('reason')
      });
      if (!res.ok) { invState.modalError = res.error; HubApp.render(); return; }
      invState.modal = null;
      HubApp.render();
    }
  };

  global.HubViewsInv = HubViewsInv;
})(window);
