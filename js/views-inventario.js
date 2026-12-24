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

  const invState = {
    listadosTab: 'Entidades fiscales',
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

  function exportXlsxOrCsv(filename, headers, rows) {
    if (typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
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
    const tabs = ['Entidades fiscales', 'Proveedores', 'Almacenes', 'Números de importación'];

    let formHtml = '';
    let headers = [];
    let rowsHtml = '';

    if (tab === 'Entidades fiscales') {
      const list = d.fiscalEntities || [];
      formHtml = `
        <form class="fiscal-entity-form" onsubmit="event.preventDefault(); HubViewsInv.submitListing(this);">
          <input name="col1" placeholder="RFC (12 o 13 caracteres)" maxlength="13" required>
          <input name="col2" placeholder="Nombre o razón social" required>
          <select name="col3">
            <option value="own">Entidad propia</option>
            <option value="customer">Cliente</option>
            <option value="supplier">Proveedor</option>
          </select>
          <button type="submit" class="upload">Agregar</button>
        </form>`;
      headers = ['RFC', 'NOMBRE / RAZÓN SOCIAL', 'RELACIÓN', 'ESTADO', ''];
      const relLabel = { own: 'Entidad propia', customer: 'Cliente', supplier: 'Proveedor' };
      rowsHtml = list.length
        ? list
            .map((it) => {
              const isEdit = invState.editingListingId === it.id;
              return `<tr>
                <td><strong>${esc(it.rfc)}</strong></td>
                <td>${isEdit ? `<input id="edit-list-name" value="${esc(it.name)}" style="padding:6px 8px;border:1px solid #93c5fd;border-radius:6px;width:100%;">` : esc(it.name)}</td>
                <td><span class="relationship-badge ${esc(it.relationship)}">${esc(relLabel[it.relationship] || it.relationship)}</span></td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  ${isEdit
                    ? `<button type="button" onclick="HubViewsInv.saveEditListing(${it.id})">Guardar</button><button type="button" onclick="HubViewsInv.cancelEditListing()">Cancelar</button>`
                    : `<button type="button" onclick="HubViewsInv.startEditListing(${it.id})">Editar</button>
                       <button type="button" class="${it.active ? '' : 'reactivate'}" onclick="HubDB.actions.toggleListing('Entidades fiscales', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                       <button type="button" title="Eliminar" class="delete-record" onclick="HubViewsInv.confirmRemove('fiscalEntities', ${it.id}, 'Entidades fiscales')">Eliminar</button>`}
                </td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="5" class="empty">Sin entidades fiscales registradas.</td></tr>';
    } else if (tab === 'Proveedores') {
      const list = d.suppliers || [];
      formHtml = `
        <form class="supplier-form" onsubmit="event.preventDefault(); HubViewsInv.submitListing(this);">
          <input name="col1" placeholder="ID fiscal" required>
          <input name="col2" placeholder="Proveedor" required>
          <select name="col3">
            <option value="Nacional">Nacional</option>
            <option value="Internacional">Internacional</option>
          </select>
          <input name="col4" placeholder="Condiciones">
          <button type="submit" class="upload">Agregar</button>
        </form>`;
      headers = ['ID FISCAL', 'PROVEEDOR', 'ORIGEN', 'CONDICIONES', 'ESTADO', ''];
      rowsHtml = list.length
        ? list
            .map((it) => {
              const isEdit = invState.editingListingId === it.id;
              return `<tr>
                <td><strong>${esc(it.taxId)}</strong></td>
                <td>${isEdit ? `<input id="edit-list-name" value="${esc(it.name)}" style="padding:6px 8px;border:1px solid #93c5fd;border-radius:6px;width:100%;">` : esc(it.name)}</td>
                <td><span class="relationship-badge ${it.origin === 'Internacional' ? 'international' : 'national'}">${esc(it.origin)}</span></td>
                <td>${esc(it.terms || '—')}</td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  ${isEdit
                    ? `<button type="button" onclick="HubViewsInv.saveEditListing(${it.id})">Guardar</button><button type="button" onclick="HubViewsInv.cancelEditListing()">Cancelar</button>`
                    : `<button type="button" onclick="HubViewsInv.startEditListing(${it.id})">Editar</button>
                       <button type="button" class="${it.active ? '' : 'reactivate'}" onclick="HubDB.actions.toggleListing('Proveedores', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                       <button type="button" title="Eliminar" class="delete-record" onclick="HubViewsInv.confirmRemove('suppliers', ${it.id}, 'Proveedores')">Eliminar</button>`}
                </td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="6" class="empty">Sin proveedores registrados.</td></tr>';
    } else if (tab === 'Almacenes') {
      const list = d.warehouses || [];
      formHtml = `
        <form class="import-number-form" style="grid-template-columns:1fr 2fr auto;" onsubmit="event.preventDefault(); HubViewsInv.submitListing(this);">
          <input name="col1" placeholder="Clave" required>
          <input name="col2" placeholder="Nombre del almacén" required>
          <button type="submit" class="upload">Agregar</button>
        </form>`;
      headers = ['CLAVE', 'ALMACÉN', 'ESTADO', ''];
      rowsHtml = list.length
        ? list
            .map((it) => {
              const isEdit = invState.editingListingId === it.id;
              return `<tr>
                <td><strong>${esc(it.code)}</strong></td>
                <td>${isEdit ? `<input id="edit-list-name" value="${esc(it.name)}" style="padding:6px 8px;border:1px solid #93c5fd;border-radius:6px;width:100%;">` : esc(it.name)}</td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  ${isEdit
                    ? `<button type="button" onclick="HubViewsInv.saveEditListing(${it.id})">Guardar</button><button type="button" onclick="HubViewsInv.cancelEditListing()">Cancelar</button>`
                    : `<button type="button" onclick="HubViewsInv.startEditListing(${it.id})">Editar</button>
                       <button type="button" class="${it.active ? '' : 'reactivate'}" onclick="HubDB.actions.toggleListing('Almacenes', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                       <button type="button" title="Eliminar" class="delete-record" onclick="HubViewsInv.confirmRemove('warehouses', ${it.id}, 'Almacenes')">Eliminar</button>`}
                </td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="4" class="empty">Sin almacenes registrados.</td></tr>';
    } else {
      const list = d.importNumbers || [];
      formHtml = `
        <form class="import-number-form" onsubmit="event.preventDefault(); HubViewsInv.submitListing(this);">
          <input name="col1" placeholder="Número de importación" required>
          <input name="col2" placeholder="Pedimento" required>
          <input name="col3" placeholder="Descripción">
          <button type="submit" class="upload">Agregar</button>
        </form>`;
      headers = ['NÚMERO DE IMPORTACIÓN', 'PEDIMENTO', 'DESCRIPCIÓN', 'ESTADO', ''];
      rowsHtml = list.length
        ? list
            .map((it) => {
              const isEdit = invState.editingListingId === it.id;
              return `<tr>
                <td><strong>${esc(it.number)}</strong></td>
                <td>${esc(it.pedimento)}</td>
                <td>${isEdit ? `<input id="edit-list-name" value="${esc(it.description)}" style="padding:6px 8px;border:1px solid #93c5fd;border-radius:6px;width:100%;">` : esc(it.description || '—')}</td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  ${isEdit
                    ? `<button type="button" onclick="HubViewsInv.saveEditListing(${it.id})">Guardar</button><button type="button" onclick="HubViewsInv.cancelEditListing()">Cancelar</button>`
                    : `<button type="button" onclick="HubViewsInv.startEditListing(${it.id})">Editar</button>
                       <button type="button" class="${it.active ? '' : 'reactivate'}" onclick="HubDB.actions.toggleListing('Números de importación', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                       <button type="button" title="Eliminar" class="delete-record" onclick="HubViewsInv.confirmRemove('importNumbers', ${it.id}, 'Números de importación')">Eliminar</button>`}
                </td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="5" class="empty">Sin números de importación registrados.</td></tr>';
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
            <button type="button" class="download" onclick="HubViewsInv.exportParts()">${downloadSvg}Descargar XLSX</button>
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
              <button type="button" class="${invState.partsMode === 'ocf21' ? 'active' : ''}" onclick="HubViewsInv.setPartsMode('ocf21')">Alta OCF (${ocfCount})</button>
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
                        const unitRaw = ocf ? ocf.getStockUnit(p.np) : String(p.unidad || p.unit || 'PZA').trim().toUpperCase();
                        const unitTxt = ocf ? ocf.unitShort(unitRaw) : unitRaw.toLowerCase();
                        const isOcfP = !!(p.ocfCatalog || (ocf && ocf.PARTS_MAP[String(p.np || '').toUpperCase()]));
                        const pCfg = ocf && db.requestedChangesEnabled ? ocf.getPurchaseConfig(p.np) : null;
                        const purchaseBadge = pCfg && pCfg.purchase_unit
                          ? `<div style="margin-top:3px;font-size:11px;color:#0369a1;font-weight:600;">Compra: ${esc(pCfg.purchase_unit)} × ${pCfg.purchase_factor.toLocaleString('es-MX')} → ${esc(pCfg.stock_unit_short)}</div>`
                          : '';
                        return `<tr>
                          <td><strong>${esc(p.np)}</strong>${isOcfP ? ' <span class="ocf-mini-tag">OCF</span>' : ''}</td>
                          <td>${esc(p.oem)}</td>
                          <td class="description">${esc(p.desc)}</td>
                          <td>${esc(p.cat)}</td>
                          <td><span class="ocf-unit-pill">${esc(unitRaw)}</span>${purchaseBadge}</td>
                          <td class="existence"><strong>${p.existencia.toLocaleString('es-MX')}</strong> <small class="ocf-unit-inline">${esc(unitTxt)}</small></td>
                          <td class="numeric">${esc(p.r1)}</td>
                          <td class="numeric">${esc(p.r3)}</td>
                          <td class="numeric">${esc(p.r6)}</td>
                          <td class="numeric">${esc(p.r12)}</td>
                          <td class="row-actions">
                            <button type="button" onclick="HubViewsInv.openPartDetail('${esc(p.np)}')">Detalle</button>
                            <button type="button" onclick="HubViewsInv.openPartModal('${esc(p.np)}')">Editar</button>
                            <button type="button" class="delete-record" title="Eliminar" onclick="HubViewsInv.confirmRemove('parts', '${esc(p.np)}')">Eliminar</button>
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
      const matchW = !invState.movWh || String(m.wh).includes(invState.movWh);
      const matchO = !invState.movOwner || m.owner === invState.movOwner;
      const dStr = String(m.date || '').slice(0, 10);
      const matchFrom = !invState.movFrom || dStr >= invState.movFrom;
      const matchTo = !invState.movTo || dStr <= invState.movTo;
      return matchQ && matchT && matchW && matchO && matchFrom && matchTo;
    });

    const reqEnabled = !!db.requestedChangesEnabled;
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
            ${['CANCELACIÓN', 'CARGA INICIAL', 'DEVOLUCIÓN', 'INGRESO', 'TRASLADO', 'VENTA']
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
                        const cls = m.type === 'VENTA' ? 'movement-venta' : m.type === 'CANCELACIÓN' ? 'movement-ajuste' : '';
                        const qtyTxt = m.qty > 0 ? `+${m.qty}` : `${m.qty}`;
                        return `<tr>
                          <td><strong>${esc(m.id)}</strong></td>
                          <td>${esc(m.date)}</td>
                          <td><b class="status-badge movement-type ${cls}">${esc(m.type)}</b></td>
                          <td><strong>${esc(m.np)}</strong></td>
                          <td><strong>${esc(m.entryNumber)}</strong><small>${esc(m.owner)}</small></td>
                          <td>${esc(m.wh)}</td>
                          <td class="${m.qty >= 0 ? 'positive' : 'negative'}">${qtyTxt}</td>
                          <td>${m.balanceBefore} → <b>${m.balanceAfter}</b></td>
                          <td>${esc(m.origin)}</td>
                          <td class="row-actions">
                            <button type="button" onclick="HubViewsInv.openMovDetail('${esc(m.id)}')">Detalle</button>
                            <button type="button" onclick="HubViewsInv.openTrace('${esc(m.entryNumber)}')">Trazabilidad</button>
                            ${reqEnabled ? `<button type="button" class="delete-record" onclick="HubViewsInv.deleteMovement('${esc(m.id)}')">Eliminar</button>` : ''}
                          </td>
                        </tr>`;
                      })
                      .join('')
                  : '<tr><td colspan="10" class="empty">Sin movimientos registrados.</td></tr>'}
              </tbody>
            </table>
          </div>
          ${reqEnabled
            ? `<div class="catalog-pagination">
                <span>Mostrando ${filtered.length ? `${start + 1}–${start + pageRows.length}` : '0'} de ${filtered.length} movimientos</span>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                  <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#475569;">
                    Por página
                    <select class="pagination-per-page" onchange="HubViewsInv.setMovPerPage(this.value)">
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

        <section class="catalog-card initial-import-card" style="margin-bottom:18px;">
          <form class="catalog-controls" style="flex-wrap:wrap;" onsubmit="event.preventDefault(); HubViewsInv.validateInitialFile(this);">
            <label style="display:grid;gap:5px;font-size:12px;font-weight:700;color:#60718a;">Archivo
              <select name="type">
                <option value="Releases · Hoja 6 (Base inicial)">Releases · Hoja 6 (Base inicial)</option>
                <option value="Números de parte">Números de parte</option>
                <option value="Recetario">Recetario</option>
                <option value="Existencias iniciales">Existencias iniciales</option>
              </select>
            </label>
            <label style="display:grid;gap:5px;font-size:12px;font-weight:700;color:#60718a;">Archivo XLSX
              <input name="file" type="file" accept=".xlsx,.csv" required style="padding:7px;border:1px solid #dbe3ec;border-radius:8px;background:#fff;">
            </label>
            <button type="submit" class="upload">Validar archivo</button>
          </form>
          <p class="hint">Esta etapa solo lee, detecta encabezados y muestra una vista previa. No importa datos.</p>
          <div style="margin-top:10px;padding:10px 12px;border:1px solid #bfdbfe;background:#eff6ff;border-radius:8px;font-size:12.5px;color:#1e3a8a;line-height:1.45;">
            <strong>Existencias iniciales — siempre en unidad base (<code>cm²</code>, <code>g</code>, <code>pza</code>):</strong>
            el cargador de <em>Existencias iniciales</em> <strong>no aplica</strong> la conversión automática de compra (<code>M LINEAL</code> / <code>KILOS</code>). Las cantidades del Excel deben venir ya en unidad base de inventario (<code>cm²</code> para fibra en rollo, <code>g</code> para fibra forjada <code>OCF-006</code>/<code>OCF-007</code> y resinas/catalizadores, <code>pza</code> para flakes y automotriz), permitiendo cargar rollos empezados o botes abiertos con exactitud.
          </div>
        </section>

        ${previewHtml}

        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead><tr><th>ARCHIVO</th><th>TIPO</th><th>ESTADO</th><th>FILAS</th><th>FECHA</th></tr></thead>
              <tbody>
                ${history
                  .map(
                    (f) => `<tr>
                      <td><strong>${esc(f.fileName)}</strong></td>
                      <td>${esc(f.type)}</td>
                      <td><span class="status-badge movement-type">${esc(f.status)}</span></td>
                      <td>${f.rows}</td>
                      <td>${esc(f.date)}</td>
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
    const reqEnabled = !!db.requestedChangesEnabled;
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

    const perPage = invState.ordPerPage || 25;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    if (invState.ordPage > totalPages) invState.ordPage = totalPages;
    const start = reqEnabled ? (invState.ordPage - 1) * perPage : 0;
    const pageRows = reqEnabled ? filtered.slice(start, start + perPage) : filtered;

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
            const statusCls = o.status === 'ABIERTA' ? 'preauthorized' : o.status === 'PARCIAL' ? 'partial' : 'consumed';

            const detailRow = isExp
              ? `<tr class="entry-row"><td colspan="10" style="padding:16px 24px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:10px;">
                    <strong style="font-size:12px;color:#475569;text-transform:uppercase;">Partidas de la orden (${o.lines.length})</strong>
                    ${reqEnabled
                      ? `<button type="button" class="hub-btn-sm" onclick="HubViewsInv.openEditOrderCostsModal(${o.id})">✎ Editar costos unitarios</button>`
                      : ''}
                  </div>
                  <div class="table-wrap" style="margin-bottom:10px;">
                    <table style="min-width:600px;">
                      <thead><tr><th>Partida</th><th>Autorizadas</th><th>Costo neto</th><th>Importe</th><th>Pedidas</th><th>Por pedir</th><th>Faltante cerrado</th></tr></thead>
                      <tbody>
                        ${o.lines
                          .map(
                            (l) => `<tr>
                              <td><strong>${esc(l.np)}</strong></td>
                              <td>${l.authorized}</td>
                              <td>${money(l.costMxn)}</td>
                              <td>${money(l.authorized * l.costMxn)}</td>
                              <td>${l.ordered}</td>
                              <td>${Math.max(0, l.authorized - l.ordered - l.closedShort)}</td>
                              <td>${l.closedShort}</td>
                            </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>
                  ${o.notes ? `<p style="margin:6px 0;"><strong>Notas:</strong> ${esc(o.notes)}</p>` : ''}
                  ${o.closedReason ? `<p style="margin:6px 0;color:#b45309;"><strong>Motivo de cierre:</strong> ${esc(o.closedReason)}</p>` : ''}
                  <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;">
                    ${oRels.length
                      ? oRels
                          .map(
                            (r) => `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                              <span><strong>Release ${esc(r.number)}</strong> · ${esc(r.supplier)} · ${esc(r.stage === 'complete' ? 'COMPLETO' : r.stage === 'to_ingress' ? 'POR INGRESAR' : 'POR RECIBIR')} · pedidas ${r.lines.reduce((a, x) => a + x.ordered, 0)} · ingresadas ${r.lines.reduce((a, x) => a + x.ingressed, 0)}</span>
                              ${!r.arrivedAt && r.lines.every((x) => x.ingressed === 0) ? `<button type="button" class="delete-record" style="padding:2px 7px;font-size:11px;border:1px solid #f1c4c4;border-radius:6px;background:#fff;" onclick="HubViewsInv.confirmRemove('releases', ${r.id})">Eliminar</button>` : ''}
                              ${reqEnabled && !r.pendingAdjust && r.lines.some((x) => x.ordered > x.ingressed) ? `<button type="button" class="hub-btn-sm" onclick="HubViewsInv.openAdjustModal(${r.id})">− Ajustar</button>` : ''}
                              ${reqEnabled && r.pendingAdjust
                                ? `<span style="flex-basis:100%;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:8px 10px;color:#9a3412;">
                                    <strong>Ajuste por confirmar:</strong> ${r.pendingAdjust.lines.map((l) => `${esc(l.np)} −${l.qty}`).join(', ')} · ${esc(r.pendingAdjust.reason)} · solicitó ${esc(r.pendingAdjust.by)}
                                    <button type="button" class="hub-btn-sm primary" style="margin-left:8px;" onclick="HubViewsInv.openResolveAdjustModal(${r.id})">Revisar</button>
                                  </span>`
                                : ''}
                              ${reqEnabled && (r.adjustments || []).length
                                ? `<span style="flex-basis:100%;font-size:12px;color:#64748b;">${r.adjustments.map((a) => `Ajuste ${a.status === 'CONFIRMADO' ? 'confirmado' : 'rechazado'}: ${a.lines.map((l) => `${esc(l.np)} −${l.qty}`).join(', ')} · solicitó ${esc(a.by)} · ${a.status === 'CONFIRMADO' ? 'confirmó' : 'rechazó'} ${esc(a.resolvedBy)} · ${esc(a.resolvedAt)}`).join('<br>')}</span>`
                                : ''}
                            </div>`
                          )
                          .join('')
                      : '<span style="color:#64748b;font-size:12px;">Sin releases generados aún.</span>'}
                  </div>
                </td></tr>`
              : '';

            return `<tr>
              <td>
                <strong class="order-number">${esc(o.oc)}</strong>
                ${o.op ? `<small>${esc(o.op)}</small>` : ''}
                ${!String(o.oc).startsWith('OC-') || !o.op
                  ? `<span class="add-number">
                      ${!String(o.oc).startsWith('OC-') ? `<button type="button" onclick="HubDB.actions.assignOrderNumber(${o.id}, 'oc')">＋ OC</button>` : ''}
                      ${!o.op ? `<button type="button" onclick="HubDB.actions.assignOrderNumber(${o.id}, 'op')">＋ OP</button>` : ''}
                    </span>`
                  : ''}
              </td>
              <td>${esc(o.supplier)}</td>
              <td>${esc(o.owner)}</td>
              <td>${o.lines.slice(0, 5).map((l) => `<div>${esc(l.np)}</div>`).join('')}${o.lines.length > 5 ? `<small style="color:#64748b;font-weight:700;">+${o.lines.length - 5} partidas más</small>` : ''}</td>
              <td class="numeric">${auth}</td>
              <td class="numeric">${ped}</td>
              <td class="numeric">${ing}</td>
              <td class="numeric">${money(monto)}</td>
              <td><span class="purchase-order-status ${statusCls}">${esc(o.status)}</span>${reqEnabled && oRels.some((r) => r.pendingAdjust) ? '<small style="display:block;color:#c2410c;font-weight:700;">Ajuste por confirmar</small>' : ''}</td>
              <td class="row-actions">
                <button type="button" onclick="HubViewsInv.toggleOrderDetail(${o.id})">${isExp ? 'Cerrar' : 'Detalle'}</button>
                ${reqEnabled ? `<button type="button" title="Editar costo unitario por partida" onclick="HubViewsInv.openEditOrderCostsModal(${o.id})">✎ Costos</button>` : ''}
                ${o.status !== 'CERRADA' ? `<button type="button" title="Agregar partidas sin editar las anteriores" onclick="HubViewsInv.openAmendModal(${o.id})">＋ Ampliar</button>` : ''}
                ${pending > 0 && o.status !== 'CERRADA' ? `<button type="button" onclick="HubViewsInv.openNewReleaseModal(${o.id})">Nuevo release</button>` : ''}
                ${pending > 0 && o.status !== 'CERRADA' && o.status !== 'CONSUMIDA' ? `<button type="button" onclick="HubViewsInv.openCloseOrderModal(${o.id})">Cerrar orden</button>` : ''}
                <button type="button" class="delete-record" onclick="HubViewsInv.confirmRemove('orders', ${o.id})">Eliminar</button>
              </td>
            </tr>${detailRow}`;
          })
          .join('')
      : '<tr><td colspan="10" class="empty">Sin órdenes registradas con los filtros actuales.</td></tr>';

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Órdenes y releases</h1>
            <p>Control de partidas, saldos y releases por orden.</p>
          </div>
          <div class="header-actions">
            ${reqEnabled ? `<button type="button" class="download" onclick="HubViewsInv.exportOrders()">${downloadSvg}Descargar XLSX</button>` : ''}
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
                <input id="inv-ord-search" type="search" placeholder="Buscar por OC, OP, proveedor o parte…" value="${esc(invState.ordQuery)}" oninput="HubViewsInv.setOrdFilter('ordQuery', this.value)">
                <select onchange="HubViewsInv.setOrdFilter('ordStatus', this.value)">
                  <option value="">Todos los estados</option>
                  ${['ABIERTA', 'PARCIAL', 'CERRADA', 'CONSUMIDA'].map((st) => `<option value="${st}" ${invState.ordStatus === st ? 'selected' : ''}>${st}</option>`).join('')}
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
                <span>Mostrando ${filtered.length ? `${start + 1}–${start + pageRows.length}` : '0'} de ${filtered.length} órdenes</span>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                  <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#475569;">
                    Por página
                    <select class="pagination-per-page" onchange="HubViewsInv.setOrdPerPage(this.value)">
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
    const reqEnabled = !!db.requestedChangesEnabled;
    const releases = (db.derived && db.derived.releases) || [];
    const entries = (db.derived && db.derived.entries) || [];
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((o) => o.active);

    const stageFilter = isReception ? invState.receptionStage : invState.ingressStage;
    const ownerFilter = isReception ? invState.receptionOwner : invState.ingressOwner;
    const iq = !isReception && reqEnabled ? (invState.ingressQuery || '').trim().toLowerCase() : '';

    const porRecibir = releases.filter((r) => r.stage === 'to_receive').length;
    const porIngresar = releases.filter((r) => r.stage === 'to_ingress').length;
    const pendientes = releases.reduce((s, r) => s + r.lines.reduce((a, l) => a + Math.max(0, l.ordered - l.ingressed), 0), 0);
    const ingresadas = releases.reduce((s, r) => s + r.lines.reduce((a, l) => a + l.ingressed, 0), 0);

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

    const useIngPagination = !isReception && reqEnabled;
    const ingPerPage = invState.ingressPerPage || 25;
    const ingTotalPages = Math.max(1, Math.ceil(filtered.length / ingPerPage));
    if (invState.ingressPage > ingTotalPages) invState.ingressPage = ingTotalPages;
    const ingStart = useIngPagination ? (invState.ingressPage - 1) * ingPerPage : 0;
    const pageReleases = useIngPagination ? filtered.slice(ingStart, ingStart + ingPerPage) : filtered;

    const stageLabels = { to_receive: 'POR RECIBIR', to_ingress: 'POR INGRESAR', complete: 'COMPLETO' };
    const stageCls = { to_receive: 'abierto', to_ingress: 'parcial', complete: 'completo' };

    const rowsHtml = pageReleases.length
      ? pageReleases
          .map((r) => {
            const ped = r.lines.reduce((a, l) => a + l.ordered, 0);
            const ing = r.lines.reduce((a, l) => a + l.ingressed, 0);
            const pend = Math.max(0, ped - ing);
            const relEntries = entries.filter((e) => e.releaseNumber === r.number);
            const isExp = !!invState.expandedReleases[r.id];

            const subRows = isExp
              ? `${r.arrivedAt
                  ? `<tr class="entry-row">
                      <td colspan="9">
                        <strong>Recepción</strong> · ${esc(r.arrivedAt)} · Almacén ${esc(r.warehouse)} · ${r.pedimento ? `Pedimento ${esc(r.pedimento)}` : `Folio ${esc(r.invoiceFolio || 'N/A')}`}
                        ${r.closedWithShortage ? '<span class="amended-tag">Cerrado con faltante</span>' : ''}
                      </td>
                    </tr>`
                  : `<tr class="entry-row">
                      <td colspan="9">
                        <strong>Release por recibir</strong> · Orden ${esc(r.oc)} · ${r.importNumber ? `Importación ${esc(r.importNumber)}` : 'Compra nacional'} ${r.pedimento ? `· Pedimento ${esc(r.pedimento)}` : ''} · Fecha confirmada ${esc(r.confirmedAt || '—')}
                      </td>
                    </tr>`}
                ${!relEntries.length && r.lines.length
                  ? `<tr class="entry-row"><td colspan="9" style="padding:10px 24px;">
                      <table class="nested-table">
                        <thead><tr><th>Partida</th><th>Pedidas</th><th>Ingresadas</th><th>Pendientes</th><th>Costo neto MXN</th></tr></thead>
                        <tbody>
                          ${r.lines.map((l) => `<tr>
                            <td><strong>${esc(l.np)}</strong></td>
                            <td class="numeric">${l.ordered}</td>
                            <td class="numeric">${l.ingressed}</td>
                            <td class="numeric">${Math.max(0, l.ordered - l.ingressed)}</td>
                            <td class="numeric">${money(l.costMxn)}</td>
                          </tr>`).join('')}
                        </tbody>
                      </table>
                    </td></tr>`
                  : ''}
                ${relEntries
                  .map(
                    (e) => `<tr class="entry-row">
                      <td><strong>${esc(e.entryNumber)}</strong></td>
                      <td>${esc(e.oc)} · ${esc(e.owner)}</td>
                      <td>${esc(e.supplier)}</td>
                      <td>${esc(e.np)} (${esc(e.condition)})</td>
                      <td class="numeric">${e.qtyInitial}</td>
                      <td class="numeric">${e.status === 'CANCELADA' ? 'CANCELADA' : `Disponible ${e.stock.AZ + e.stock.FULL + e.stock.DEV}`}</td>
                      <td class="numeric">${money(e.costMxn)}</td>
                      <td><span class="purchase-order-status ${e.status === 'CANCELADA' ? 'consumed' : 'completo'}">${e.status === 'CANCELADA' ? 'CANCELADA' : 'INGRESADA'}</span></td>
                      <td class="row-actions">
                        ${e.status === 'CANCELADA'
                          ? (reqEnabled ? `<button type="button" class="delete-record" onclick="HubViewsInv.purgeEntry(${e.id}, '${esc(e.entryNumber)}')">Eliminar</button>` : '')
                          : `<button type="button" onclick="HubViewsInv.openEditEntryModal(${e.id})">Editar</button>
                             <button type="button" class="delete-record" onclick="HubViewsInv.confirmRemove('entries', ${e.id})">Eliminar</button>`}
                      </td>
                    </tr>`
                  )
                  .join('')}`
              : '';

            return `<tr class="release-row ${isExp ? 'is-expanded' : ''}">
              <td>
                <button type="button" class="release-toggle ${!r.arrivedAt && !relEntries.length && !r.lines.length ? 'is-empty' : ''}" onclick="HubViewsInv.toggleRelease(${r.id})">
                  ${chevronSvg}
                  <span>${esc(r.number)}</span>
                </button>
              </td>
              <td><strong>${esc(r.oc)}</strong><small>${esc(r.owner)}</small></td>
              <td>${esc(r.supplier)}</td>
              <td>${r.lines.slice(0, 5).map((l) => `<div>${esc(l.np)}</div>`).join('')}${r.lines.length > 5 ? `<small style="color:#64748b;font-weight:700;">+${r.lines.length - 5} partidas más</small>` : ''}</td>
              <td class="numeric">${ped}</td>
              <td class="numeric">${ing}</td>
              <td class="numeric">${pend}</td>
              <td><span class="purchase-order-status ${stageCls[r.stage] || 'abierto'}">${stageLabels[r.stage] || esc(r.stage)}</span></td>
              <td class="row-actions">
                ${isReception && r.stage === 'to_receive'
                  ? `<button type="button" class="upload confirm" onclick="HubViewsInv.openReceiveModal(${r.id})">Recibir</button>`
                  : !isReception && r.stage === 'to_ingress'
                  ? `<button type="button" class="upload confirm" onclick="HubViewsInv.openIngressModal(${r.id})">Ingresar</button>`
                  : `<button type="button" onclick="HubViewsInv.toggleRelease(${r.id})">${isExp ? 'Ocultar' : 'Ver detalle'}</button>`}
                ${r.arrivedAt && !relEntries.some((e) => e.status !== 'CANCELADA')
                  ? `<button type="button" class="delete-record" onclick="HubViewsInv.confirmRemove('receptions', ${r.id})">Quitar recepción</button>`
                  : !r.arrivedAt && !relEntries.length
                  ? `<button type="button" class="delete-record" onclick="HubViewsInv.confirmRemove('releases', ${r.id})">Eliminar</button>`
                  : ''}
              </td>
            </tr>${subRows}`;
          })
          .join('')
      : `<tr><td colspan="9" class="empty">Sin releases en esta etapa.</td></tr>`;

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
              : `<button type="button" class="download" onclick="HubViewsInv.exportIngress()">${downloadSvg}Descargar XLSX</button>
                 <button type="button" class="download" onclick="HubViewsInv.openHistoricIngressModal()">＋ Carga histórica</button>
                 <button type="button" class="upload" onclick="HubViewsInv.openIngressModal()">＋ Ingresar a stock</button>`}
          </div>
        </header>

        <section class="purchase-summary">
          <article><span>POR RECIBIR</span><strong>${porRecibir}</strong></article>
          <article><span>POR INGRESAR</span><strong>${porIngresar}</strong></article>
          <article><span>PIEZAS PENDIENTES</span><strong>${pendientes.toLocaleString('es-MX')}</strong></article>
          <article><span>PIEZAS INGRESADAS</span><strong>${ingresadas.toLocaleString('es-MX')}</strong></article>
        </section>

        <section class="catalog-card">
          <div class="catalog-controls">
            ${useIngPagination
              ? `<input id="inv-ing-search" type="search" placeholder="Buscar por release, orden, proveedor, pedimento o parte…" value="${esc(invState.ingressQuery)}" oninput="HubViewsInv.setIngressQuery(this.value)">`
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
                <span>Mostrando ${filtered.length ? `${ingStart + 1}–${ingStart + pageReleases.length}` : '0'} de ${filtered.length} registros</span>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                  <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#475569;">
                    Por página
                    <select class="pagination-per-page" onchange="HubViewsInv.setIngressPerPage(this.value)">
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

    const az = all.reduce((a, s) => a + s.AZ, 0);
    const full = all.reduce((a, s) => a + s.FULL, 0);
    const dev = all.reduce((a, s) => a + s.DEV, 0);
    const surtidasSinSalida = (db.derived && db.derived.surtidasSinSalida) || 0;

    const ocf = HubDB.ocf;
    const rowsHtml = filtered.length
      ? filtered
          .map((s) => {
            const key = `${s.np}__${s.owner}`;
            const isExp = !!invState.expandedStock[key];
            const stockUnit = ocf ? ocf.getStockUnit(s.np) : String(s.unit || 'PZA').toUpperCase();
            const uShort = ocf ? ocf.unitShort(stockUnit) : 'pza';
            const fmtU = (v) => `${(ocf ? ocf.formatNumberSmart(v) : v.toLocaleString('es-MX'))} <small class="ocf-unit-inline">${esc(uShort)}</small>`;
            const subRows = isExp
              ? `<tr class="entry-row"><td colspan="7">
                  <table class="nested-table">
                    <thead>
                      <tr><th>ENTRADA</th><th>RECEPCIÓN</th><th>DISPONIBLE POR ALMACÉN</th><th>CONDICIÓN</th><th>PROVEEDOR</th><th>DISPONIBLE</th><th></th></tr>
                    </thead>
                    <tbody>
                      ${s.entries
                        .map(
                          (e) => `<tr>
                            <td><strong>${esc(e.entryNumber)}</strong>${e.isFirstFifo ? '<span class="next-entry-badge">Primera para tomar</span>' : ''}</td>
                            <td>${esc(e.receivedAt)}</td>
                            <td>AZ: <b>${ocf ? ocf.formatNumberSmart(e.stock.AZ) : e.stock.AZ} ${esc(uShort)}</b> · FULL: <b>${ocf ? ocf.formatNumberSmart(e.stock.FULL) : e.stock.FULL} ${esc(uShort)}</b> · DEV: <b>${ocf ? ocf.formatNumberSmart(e.stock.DEV) : e.stock.DEV} ${esc(uShort)}</b></td>
                            <td>${esc(e.condition)}</td>
                            <td>${esc(e.supplier)}</td>
                            <td class="numeric"><strong>${ocf ? ocf.formatNumberSmart(e.total) : e.total} ${esc(uShort)}</strong></td>
                            <td><button type="button" onclick="HubViewsInv.openTrace('${esc(e.entryNumber)}')">Trazabilidad</button></td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </td></tr>`
              : '';

            return `<tr>
              <td><strong>${esc(s.np)}</strong> <span class="ocf-unit-pill">${esc(stockUnit)}</span><small>${esc(s.desc)}</small></td>
              <td>${esc(s.owner)}</td>
              <td class="numeric">${fmtU(s.AZ)}</td>
              <td class="numeric">${fmtU(s.FULL)}</td>
              <td class="numeric">${fmtU(s.DEV)}</td>
              <td class="existence"><strong>${fmtU(s.total)}</strong></td>
              <td><button type="button" onclick="HubViewsInv.toggleStock('${esc(key)}')">${isExp ? 'Ocultar' : 'Entradas'}</button></td>
            </tr>${subRows}`;
          })
          .join('')
      : '<tr><td colspan="7" class="empty">Sin existencias para los filtros seleccionados.</td></tr>';

    return `
      <main class="inventory-page stock-page">
        <header class="catalog-header">
          <div>
            <h1>Existencias</h1>
            <p>Existencia por número de parte, propietario y almacén. Lo de compras se consulta en la ventana de trazabilidad.</p>
          </div>
          <button type="button" class="upload" onclick="HubViewsInv.exportStock()">${downloadSvg}Descargar XLSX</button>
        </header>

        <section class="summary-grid">
          <article class="summary-card"><small>AZ</small><strong>${az.toLocaleString('es-MX')}</strong><span>Almacén principal</span></article>
          <article class="summary-card"><small>FULL</small><strong>${full.toLocaleString('es-MX')}</strong><span>Mercado Libre Full</span></article>
          <article class="summary-card"><small>DEV</small><strong>${dev.toLocaleString('es-MX')}</strong><span>Devoluciones</span></article>
          <article class="summary-card"><small>SURTIDAS SIN SALIDA</small><strong>${surtidasSinSalida.toLocaleString('es-MX')}</strong><span>Ventas surtidas que faltan por salir</span></article>
        </section>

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
          <span>${filtered.length} partes</span>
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
    const reqEnabled = !!db.requestedChangesEnabled;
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
              <td>${esc(t.date)}</td>
              <td><strong>${esc(t.np)}</strong></td>
              <td>${esc(t.from)} → ${esc(t.to)}</td>
              <td class="numeric"><strong>${t.qty}</strong></td>
              <td>${esc(t.entriesText)}</td>
              <td>${esc(t.reason)}</td>
              <td>${esc(t.user)}</td>
              <td class="row-actions">
                ${t.cancelled ? '' : `<button type="button" class="delete-record" onclick="HubViewsInv.cancelTransfer(${t.id}, '${esc(t.code)}', '${esc(t.from)}')">Cancelar</button>`}
                ${reqEnabled ? `<button type="button" class="delete-record" onclick="HubViewsInv.deleteTransfer(${t.id}, '${esc(t.code)}')">Eliminar</button>` : ''}
              </td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="9" class="empty">Sin traslados registrados.</td></tr>';

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Traslados</h1>
            <p>Mueve piezas entre AZ, FULL y DEV. Cada pieza conserva su entrada, su release y su costo.</p>
          </div>
          <div class="header-actions">
            ${reqEnabled ? `<button type="button" class="download" onclick="HubViewsInv.exportTransfers()">${downloadSvg}Descargar XLSX</button>` : ''}
            <button type="button" class="upload" onclick="HubViewsInv.openTransferModal()">＋ Nuevo traslado</button>
          </div>
        </header>

        <section class="catalog-card">
          ${reqEnabled
            ? `<div class="catalog-controls">
                <input id="inv-tr-search" type="search" placeholder="Buscar por traslado, parte, entrada, motivo o usuario…" value="${esc(invState.trQuery)}" oninput="HubViewsInv.setTrFilter('trQuery', this.value)">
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
                <span>Mostrando ${filtered.length ? `${start + 1}–${start + pageRows.length}` : '0'} de ${filtered.length} traslados</span>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                  <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#475569;">
                    Por página
                    <select class="pagination-per-page" onchange="HubViewsInv.setTrPerPage(this.value)">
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
              <label class="full">Descripción *<input name="desc" required value="${esc(p.desc || '')}"></label>
              <label>Categoría<input name="cat" value="${esc(p.cat || '')}"></label>
              <label>Unidad
                <select name="unit">
                  ${[...new Set(['PZA', 'LTS', 'CM2', 'GR', 'GARRAFA', String(p.unit || p.unidad || 'PZA').toUpperCase()])].map((u) => `<option value="${esc(u)}" ${u === String(p.unit || p.unidad || 'PZA').toUpperCase() ? 'selected' : ''}>${esc(u)}${u === 'CM2' ? ' (Fibra en rollo · Largo × Alto cm²)' : u === 'GR' ? ' (Fibra forjada / Resina / Catalizador)' : u === 'PZA' ? ' (Pieza / Flakes)' : ''}</option>`).join('')}
                </select>
              </label>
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
      const entries = (d.entries || []).filter((e) => e.np === p.np);
      const az = entries.reduce((a, e) => a + e.stock.AZ, 0);
      const full = entries.reduce((a, e) => a + e.stock.FULL, 0);
      const dev = entries.reduce((a, e) => a + e.stock.DEV, 0);
      const usedIn = (d.recetas || []).filter((r) => String(r.RECETA || '').includes(p.np)).map((r) => r.ID_Omova).join(', ') || 'Ninguna';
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
              <label>Categoría · unidad<input readonly value="${esc(p.cat)} · ${esc(p.unit || p.unidad || 'PZA')}"></label>
              <label>Existencia total<input readonly value="${p.existencia}"></label>
              <label>Por almacén<input readonly value="AZ ${az} · FULL ${full} · DEV ${dev}"></label>
              <label>Ritmo 1M / 3M / 6M / 12M<input readonly value="${esc(p.r1)} / ${esc(p.r3)} / ${esc(p.r6)} / ${esc(p.r12)}"></label>
              <label class="full">Recetas que lo usan<input readonly value="${esc(usedIn)}"></label>
              <p class="full hint">Ritmo = (salidas de venta − devoluciones) de los últimos 30, 90, 180 y 365 días ÷ 1, 3, 6 y 12. El detalle de entradas y su trazabilidad está en Existencias.</p>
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
            <div style="padding:18px 22px;">
              <p style="margin:0 0 10px 0;"><strong>${esc(fileName)}</strong>: ${rows.length} fila(s) listas para importar.</p>
              <ul style="margin:0;padding-left:18px;max-height:220px;overflow:auto;font-size:13px;color:#334155;">
                ${rows.slice(0, 20).map((r) => `<li><strong>${esc(r.np)}</strong> · ${esc(r.desc)}</li>`).join('')}
              </ul>
            </div>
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
              <label>Condición<strong>${esc(m.condition || 'Nuevo')}</strong></label>
              <label>Origen<strong>${esc(m.origin)}</strong></label>
              <label>Proveedor<strong>${esc(m.supplier || '—')}</strong></label>
              <label class="full">Motivo<strong>${esc(m.reason || '—')}</strong></label>
              <label>Usuario<strong>${esc(m.user || 'GOD')}</strong></label>
            </div>
            <footer><button type="button" onclick="HubViewsInv.closeModal()">Cerrar</button></footer>
          </section>
        </div>`;
    }

    if (type === 'trace') {
      const entry = (d.entries || []).find((e) => e.entryNumber === payload) || (d.entries || [])[0];
      if (!entry) return '';
      const rel = (d.releases || []).find((r) => r.number === entry.releaseNumber) || {};
      const movs = (d.movimientos || []).filter((m) => m.entryNumber === entry.entryNumber);
      const salesCount = movs.filter((m) => m.type === 'VENTA').reduce((a, m) => a + Math.abs(m.qty), 0);
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <section class="purchase-order-modal wide trace-modal">
            <header>
              <h2>Trazabilidad · ${esc(entry.entryNumber)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="trace-body">
              <ol class="trace-chain">
                <li><span>Orden</span><strong>${esc(entry.oc)}</strong><small>${esc(entry.owner)}</small></li>
                <li><span>Release</span><strong>${esc(entry.releaseNumber)}</strong><small>${esc(rel.confirmedAt || entry.receivedAt)}</small></li>
                <li><span>Recepción</span><strong>${esc(entry.pedimento || 'N/A')}</strong><small>${esc(entry.supplier)}</small></li>
                <li><span>Entrada</span><strong>${esc(entry.entryNumber)}</strong><small>${entry.qtyInitial} pzs · ${money(entry.costMxn)}</small></li>
                <li><span>Salidas</span><strong>${salesCount} pzs vendidas</strong><small>Disp: ${entry.stock.AZ + entry.stock.FULL + entry.stock.DEV}</small></li>
              </ol>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>MOVIMIENTO</th><th>FECHA</th><th>TIPO</th><th>ALMACÉN</th><th>CANTIDAD</th><th>REFERENCIA</th><th>USUARIO</th></tr></thead>
                  <tbody>
                    ${movs
                      .map(
                        (m) => `<tr>
                          <td><strong>${esc(m.id)}</strong></td>
                          <td>${esc(m.date)}</td>
                          <td><b class="status-badge movement-type">${esc(m.type)}</b></td>
                          <td>${esc(m.wh)}</td>
                          <td class="${m.qty >= 0 ? 'positive' : 'negative'}">${m.qty > 0 ? `+${m.qty}` : m.qty}</td>
                          <td>${esc(m.origin)}</td>
                          <td>${esc(m.user)}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
            <footer><button type="button" onclick="HubViewsInv.closeModal()">Cerrar</button></footer>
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
                  ${sups.map((s) => `<option value="${esc(s.name)}">${esc(s.name)} (${esc(s.origin)})</option>`).join('')}
                </select>
              </label>
              <label>Propietario *
                <select name="owner" required>
                  ${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)} · ${esc(o.name)}</option>`).join('')}
                </select>
              </label>
              <div class="full lines">
                <table>
                  <thead><tr><th class="part-cell">Número de parte *</th><th>Piezas autorizadas *</th><th>Costo neto MXN *</th><th class="num">Importe</th><th></th></tr></thead>
                  <tbody>
                    ${invState.tempLines
                      .map(
                        (l, i) => {
                          if (db.requestedChangesEnabled && global.HubPartPicker) {
                            HubPartPicker.registerCallback(`ord-line-${i}`, (np) => {
                              HubViewsInv.updateTempLine(i, 'np', np);
                              HubApp.render();
                            });
                          }
                          return `<tr>
                          <td>
                            ${db.requestedChangesEnabled && global.HubPartPicker
                              ? HubPartPicker.render({ id: `ord-line-${i}`, value: l.np, compact: true })
                              : `<select onchange="HubViewsInv.updateTempLine(${i}, 'np', this.value)">
                                  ${parts.map((p) => `<option value="${esc(p.np)}" ${l.np === p.np ? 'selected' : ''}>${esc(p.np)} · ${esc(p.desc)}</option>`).join('')}
                                </select>`}
                          </td>
                          <td><input type="number" min="1" value="${l.authorized}" oninput="HubViewsInv.updateTempLine(${i}, 'authorized', this.value)"></td>
                          <td><input type="number" min="0" step="0.01" value="${l.costMxn}" oninput="HubViewsInv.updateTempLine(${i}, 'costMxn', this.value)"></td>
                          <td class="num">${money(l.authorized * l.costMxn)}</td>
                          <td><button type="button" onclick="HubViewsInv.removeTempLine(${i})">Quitar</button></td>
                        </tr>`;
                        }
                      )
                      .join('')}
                  </tbody>
                  <tfoot>
                    <tr><td colspan="3">Total autorizado</td><td class="num">${money(invState.tempLines.reduce((a, l) => a + l.authorized * l.costMxn, 0))}</td><td></td></tr>
                  </tfoot>
                </table>
                <button type="button" style="margin-top:8px;" onclick="HubViewsInv.addTempLine()">＋ Agregar partida</button>
              </div>
              <label class="full">Notas<input name="notes" placeholder="Opcional"></label>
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
                  <thead><tr><th class="part-cell">Número de parte *</th><th>Piezas autorizadas *</th><th>Costo neto MXN *</th><th class="num">Importe</th></tr></thead>
                  <tbody>
                    ${invState.tempLines
                      .map(
                        (l, i) => {
                          if (db.requestedChangesEnabled && global.HubPartPicker) {
                            HubPartPicker.registerCallback(`amend-line-${i}`, (np) => {
                              HubViewsInv.updateTempLine(i, 'np', np);
                              HubApp.render();
                            });
                          }
                          return `<tr>
                          <td>
                            ${db.requestedChangesEnabled && global.HubPartPicker
                              ? HubPartPicker.render({ id: `amend-line-${i}`, value: l.np, compact: true })
                              : `<select onchange="HubViewsInv.updateTempLine(${i}, 'np', this.value)">
                                  ${parts.map((p) => `<option value="${esc(p.np)}" ${l.np === p.np ? 'selected' : ''}>${esc(p.np)} · ${esc(p.desc)}</option>`).join('')}
                                </select>`}
                          </td>
                          <td><input type="number" min="1" value="${l.authorized}" oninput="HubViewsInv.updateTempLine(${i}, 'authorized', this.value)"></td>
                          <td><input type="number" min="0" step="0.01" value="${l.costMxn}" oninput="HubViewsInv.updateTempLine(${i}, 'costMxn', this.value)"></td>
                          <td class="num">${money(l.authorized * l.costMxn)}</td>
                        </tr>`;
                        }
                      )
                      .join('')}
                  </tbody>
                </table>
                <button type="button" style="margin-top:8px;" onclick="HubViewsInv.addTempLine()">＋ Agregar partida</button>
              </div>
              <label class="full">Monto de la ampliación MXN (calculado)<input readonly value="${money(invState.tempLines.reduce((a, l) => a + l.authorized * l.costMxn, 0))}"></label>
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
              <h2>Editar costos unitarios · ${esc(o.oc)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">Proveedor: <strong>${esc(o.supplier)}</strong> · Propietario: <strong>${esc(o.owner)}</strong>. Ajusta el costo unitario neto en MXN por partida.</p>
              <div class="full lines" style="max-height:360px;overflow:auto;">
                <table>
                  <thead>
                    <tr>
                      <th class="part-cell">Partida</th>
                      <th>Autorizadas</th>
                      <th>Costo actual</th>
                      <th>Nuevo costo unitario MXN *</th>
                      <th class="num">Nuevo importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${invState.tempCostLines
                      .map((l, i) => {
                        const partObj = parts.find((p) => p.np === l.np);
                        return `<tr>
                          <td>
                            <strong>${esc(l.np)}</strong>
                            ${partObj ? `<small style="display:block;color:#64748b;font-weight:400;">${esc(partObj.desc)}</small>` : ''}
                          </td>
                          <td>${l.authorized}</td>
                          <td>${money(l.oldCostMxn)}</td>
                          <td><input id="ord-cost-${i}" type="number" min="0" step="0.01" required value="${l.costMxn}" oninput="HubViewsInv.updateTempOrderCost(${i}, this.value)"></td>
                          <td class="num"><strong id="ord-cost-sub-${i}">${money(l.authorized * l.costMxn)}</strong></td>
                        </tr>`;
                      })
                      .join('')}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colspan="4">Nuevo monto comprometido MXN</td>
                      <td class="num"><strong id="ord-cost-total">${money(totalNew)}</strong></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <label class="full checkbox-line" style="margin-top:4px;">
                <input type="checkbox" id="sync-rel-costs" checked>
                Actualizar también este costo unitario en los releases pendientes (por recibir / por ingresar) de esta orden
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
                  ${sups.map((s) => `<option value="${esc(s.name)}" ${s.name === selectedSupName ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
                </select>
              </label>
              <label>Tipo de proveedor<input readonly value="${esc(supObj.origin || 'Nacional')}"></label>
              <label>Número de importación
                <select name="importNumber" ${isIntl ? '' : 'disabled'}>
                  <option value="">${isIntl ? 'Selecciona importación…' : 'Solo proveedor Internacional'}</option>
                  ${imps.map((i) => `<option value="${esc(i.number)}">${esc(i.number)} · ${esc(i.pedimento)}</option>`).join('')}
                </select>
              </label>
              <label>Fecha de confirmación del proveedor *<input type="date" name="confirmedAt" required value="${new Date().toISOString().slice(0, 10)}"></label>
              <div class="full lines">
                <table>
                  <thead><tr><th>Partida</th><th>Por pedir</th><th>Cantidad a pedir en este release *</th></tr></thead>
                  <tbody>
                    ${o.lines
                      .map((l) => {
                        const rem = Math.max(0, l.authorized - l.ordered - l.closedShort);
                        return `<tr>
                          <td><strong>${esc(l.np)}</strong></td>
                          <td>${rem}</td>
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
      const rows = isRequest
        ? r.lines.filter((l) => l.ordered > l.ingressed).map((l) => `<tr>
            <td><strong>${esc(l.np)}</strong></td><td>${l.ordered}</td><td>${l.ingressed}</td>
            <td><input type="number" data-np="${esc(l.np)}" min="0" max="${l.ordered - l.ingressed}" step="any" placeholder="0" style="width:90px;"> <small>máx. ${l.ordered - l.ingressed}</small></td>
          </tr>`).join('')
        : adj.lines.map((a) => {
            const l = r.lines.find((x) => x.np === a.np) || { ordered: 0 };
            return `<tr><td><strong>${esc(a.np)}</strong></td><td>${l.ordered}</td><td>−${a.qty}</td><td><strong>${l.ordered - a.qty}</strong></td></tr>`;
          }).join('');
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" oninput="this.querySelector('[data-error]').textContent=''" onsubmit="event.preventDefault(); ${isRequest ? `HubViewsInv.submitAdjust(this, ${r.id});` : `HubViewsInv.submitResolveAdjust(this, ${r.id}, true);`}">
            <header>
              <h2>${isRequest ? 'Ajustar' : 'Confirmar ajuste'} · ${esc(r.number)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <p class="full hint">${isRequest
                ? 'Solo para quitar piezas. No cambia nada hasta que otra persona lo confirme.'
                : `Solicitó <strong>${esc(adj.by)}</strong> · ${esc(adj.at)} · Motivo: ${esc(adj.reason)}`}</p>
              <div class="full lines">
                <table>
                  <thead><tr>${isRequest ? '<th>Número de parte</th><th>Pedidas</th><th>Ingresadas</th><th>Quitar</th>' : '<th>Número de parte</th><th>Pedidas hoy</th><th>Ajuste</th><th>Quedarán</th>'}</tr></thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
              ${isRequest ? '<label class="full">Motivo *<input name="reason" required></label>' : ''}
              <label class="full">${isRequest ? 'Solicita' : 'Confirma o rechaza'} (nombre) *<input name="by" required></label>
              <p class="full modal-error" data-error aria-live="polite"></p>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              ${isRequest ? '' : `<button type="button" onclick="HubViewsInv.submitResolveAdjust(this.form, ${r.id}, false)">Rechazar</button>`}
              <button type="submit" class="upload">${isRequest ? 'Enviar solicitud' : 'Confirmar ajuste'}</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'close_order') {
      const o = payload;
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
                  <thead><tr><th>Partida</th><th>Autorizadas</th><th>Pedidas</th><th>Faltante</th></tr></thead>
                  <tbody>
                    ${o.lines
                      .map((l) => `<tr><td>${esc(l.np)}</td><td>${l.authorized}</td><td>${l.ordered}</td><td>${Math.max(0, l.authorized - l.ordered)}</td></tr>`)
                      .join('')}
                  </tbody>
                </table>
              </div>
              <label class="full">Motivo del cierre *<textarea name="reason" rows="2" minlength="3" required placeholder="Ej. Proveedor sin saldo para surtir resto"></textarea></label>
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
      const selectedId = Number(payload || (toReceive[0] && toReceive[0].id) || 0);
      const rel = toReceive.find((r) => r.id === selectedId) || toReceive[0];
      const isIntl = rel && rel.supplierOrigin === 'Internacional';
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" onsubmit="event.preventDefault(); HubViewsInv.submitReceive(this);">
            <header>
              <h2>Recibir material</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <label class="full">Release *
                <select name="releaseId" required onchange="HubViewsInv.openReceiveModal(Number(this.value))">
                  ${toReceive.length
                    ? toReceive.map((r) => `<option value="${r.id}" ${rel && r.id === rel.id ? 'selected' : ''}>${esc(r.number)} · ${esc(r.oc)} · ${esc(r.supplier)} · ${esc(r.importNumber || 'nacional')}</option>`).join('')
                    : '<option value="">Sin releases por recibir</option>'}
                </select>
              </label>
              <label>Almacén *
                <select name="warehouse" required>
                  ${activeWhs.map((w) => `<option value="${esc(w.code)}">${esc(w.code)} · ${esc(w.name)}</option>`).join('')}
                </select>
              </label>
              <label>Fecha de llegada *<input type="date" name="arrivedAt" required value="${new Date().toISOString().slice(0, 10)}"></label>
              ${isIntl
                ? `<label class="full">Pedimento *<input name="pedimento" required value="${esc(rel && rel.pedimento ? rel.pedimento : '')}" placeholder="Ej. 261618616003697"></label>`
                : `<label class="full">Folio de factura o remisión<input name="invoiceFolio" placeholder="Ej. F4025"></label>`}
              <label class="full checkbox-line"><input type="checkbox" name="closeWithShortage"> Cerrar con faltante: ya no llegará el resto de este release (lo que falte vuelve a quedar por pedir en la orden)</label>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload" ${!rel ? 'disabled' : ''}>Confirmar recepción</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'ingress_release') {
      const toIngress = (d.releases || []).filter((r) => r.stage === 'to_ingress');
      const selectedId = Number(payload || (toIngress[0] && toIngress[0].id) || 0);
      const rel = toIngress.find((r) => r.id === selectedId) || toIngress[0];
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal wide" onsubmit="event.preventDefault(); HubViewsInv.submitIngress(this);">
            <header>
              <h2>Ingresar a stock</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <label class="full">Release recibido *
                <select name="releaseId" required onchange="HubViewsInv.openIngressModal(Number(this.value))">
                  ${toIngress.length
                    ? toIngress.map((r) => `<option value="${r.id}" ${rel && r.id === rel.id ? 'selected' : ''}>${esc(r.number)} · ${esc(r.oc)} · ${esc(r.supplier)}</option>`).join('')
                    : '<option value="">Sin releases por ingresar</option>'}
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
                           <strong>Conversión automática activa (<code>purchase_unit</code> → stock base):</strong> captura en <code>M LINEAL</code> o <code>KILOS</code> (admite decimales) y el HUB convierte automáticamente a <code>cm²</code> o <code>g</code> enteros al ingresar al almacén.
                         </div>`
                      : ''}
                    <div class="full lines">
                      <table>
                        <thead><tr><th>Partida</th><th>Cantidad${hasAnyConv ? ' (unidad de compra)' : ''}</th><th>Almacén</th><th>Condición</th><th>Costo MXN${hasAnyConv ? ' (por unidad compra)' : ''}</th></tr></thead>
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
                                    : (cfg && cfg.purchase_unit && !reqOn
                                        ? `<div style="font-size:11px;color:#b45309;margin-top:2px;">purchase_unit: null (en línea)</div>`
                                        : '')}
                                </td>
                                <td>
                                  <div style="display:flex;align-items:center;gap:5px;">
                                    <input type="number" name="qty_${esc(l.np)}" min="${useConv ? '0.001' : '1'}" step="${useConv ? '0.001' : '1'}" value="${initQty}" ${useConv ? `oninput="HubViewsInv.updateIngressPreview(this, '${esc(l.np)}')"` : ''} style="width:92px;">
                                    <small style="color:#475569;font-weight:700;">${esc(useConv ? cfg.purchase_unit_short : (cfg ? cfg.stock_unit_short : 'pza'))}</small>
                                  </div>
                                  ${useConv
                                    ? `<div id="ing-qty-prev-${esc(l.np)}" style="font-size:11px;color:#15803d;font-weight:700;margin-top:3px;">= ${ocf.formatNumberSmart(stockPreview)} ${esc(cfg.stock_unit_short)}</div>`
                                    : ''}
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
                                  <input type="number" step="0.01" name="cost_${esc(l.np)}" value="${l.costMxn}" ${useConv ? `oninput="HubViewsInv.updateIngressCostPreview(this, '${esc(l.np)}')"` : ''} style="width:96px;">
                                  ${useConv
                                    ? `<div id="ing-cost-prev-${esc(l.np)}" style="font-size:11px;color:#475569;margin-top:3px;">= $${costPreview.toFixed(6)} / ${esc(cfg.stock_unit_short)}</div>`
                                    : ''}
                                </td>
                              </tr>`;
                            })
                            .join('')}
                        </tbody>
                      </table>
                    </div>`;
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
      if (!invState.historicPartNp && parts[0]) invState.historicPartNp = parts[0].np;
      if (db.requestedChangesEnabled && global.HubPartPicker) {
        HubPartPicker.registerCallback('hist-part', (np) => {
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
              <label>Propietario *<select name="owner" required>${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)}</option>`).join('')}</select></label>
              <label>Proveedor<select name="supplier">${sups.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('')}</select></label>
              ${db.requestedChangesEnabled && global.HubPartPicker
                ? `<div class="full" style="display:grid;gap:7px;">
                     <span style="color:#60718a;font-size:12px;font-weight:700;">Número de parte *</span>
                     ${HubPartPicker.render({ id: 'hist-part', value: invState.historicPartNp })}
                     <input type="hidden" name="np" value="${esc(invState.historicPartNp)}">
                   </div>`
                : `<label class="full">Número de parte *<select name="np" required>${parts.map((p) => `<option value="${esc(p.np)}">${esc(p.np)} · ${esc(p.desc)}</option>`).join('')}</select></label>`}
              ${db.requestedChangesEnabled
                ? `<label>Piezas recibidas *<input type="number" name="qtyReceived" min="1" required value="10"></label>
                   <label>Piezas disponibles *<input type="number" name="qtyAvailable" min="0" required value="10"></label>
                   <label>Almacén *<select name="warehouse" required>${activeWhs.map((w) => `<option value="${esc(w.code)}">${esc(w.code)}</option>`).join('')}</select></label>
                   <label>Condición<select name="condition"><option value="Nuevo">Nuevo</option><option value="Usado">Usado</option><option value="Remanufacturado">Remanufacturado</option></select></label>
                   <label>Costo neto MXN *<input type="number" step="0.01" min="0" name="costMxn" required value="100"></label>
                   <label>Pedimento / Folio<input name="pedimento" placeholder="Ej. 261618616003697 o F-001"></label>
                   <label>Fecha recepción<input type="date" name="date" value="${new Date().toISOString().slice(0, 10)}"></label>
                   <p class="full hint">Si ya se vendieron piezas antes de entrar al HUB, captura en <strong>Disponibles</strong> el saldo real actual (≤ Recibidas).</p>`
                : `<label>Cantidad *<input type="number" name="qty" min="1" required value="10"></label>
                   <label>Condición<select name="condition"><option value="Nuevo">Nuevo</option><option value="Usado">Usado</option><option value="Remanufacturado">Remanufacturado</option></select></label>
                   <label>Fecha recepción<input type="date" name="date" value="${new Date().toISOString().slice(0, 10)}"></label>`}
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Guardar carga histórica</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'edit_entry') {
      const e = payload;
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsInv.closeModal()">
          <form class="purchase-order-modal" onsubmit="event.preventDefault(); HubViewsInv.submitEditEntry(this, ${e.id});">
            <header>
              <h2>Entrada ${esc(e.entryNumber)}</h2>
              <button type="button" onclick="HubViewsInv.closeModal()">×</button>
            </header>
            <div class="purchase-order-form">
              <label>Condición
                <select name="condition">
                  <option value="Nuevo" ${e.condition === 'Nuevo' ? 'selected' : ''}>Nuevo</option>
                  <option value="Usado" ${e.condition === 'Usado' ? 'selected' : ''}>Usado</option>
                  <option value="Remanufacturado" ${e.condition === 'Remanufacturado' ? 'selected' : ''}>Remanufacturado</option>
                </select>
              </label>
              <label>Costo USD por pieza<input type="number" step="0.01" name="costUsd" value="${e.costUsd}"></label>
            </div>
            <footer>
              <button type="button" onclick="HubViewsInv.closeModal()">Cancelar</button>
              <button type="submit" class="upload">Guardar</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'new_transfer') {
      const parts = d.numerosDeParte || [];
      const owners = (d.fiscalEntities || []).filter((o) => o.active);
      const activeWhs = (d.warehouses || []).filter((w) => w.active);
      const pq = invState.partPickerQuery.trim().toLowerCase();
      const matchedParts = parts.filter((p) => !pq || p.np.toLowerCase().includes(pq) || p.desc.toLowerCase().includes(pq)).slice(0, 8);
      if (db.requestedChangesEnabled && global.HubPartPicker) {
        HubPartPicker.registerCallback('transfer-part', (np) => {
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
              ${db.requestedChangesEnabled && global.HubPartPicker
                ? `<div class="part-picker" style="display:grid;gap:7px;">
                     <span style="color:#60718a;font-size:12px;font-weight:700;">Número de parte *</span>
                     ${HubPartPicker.render({ id: 'transfer-part', value: invState.partPickerSelected })}
                   </div>`
                : `<div class="part-picker">
                     <label>Número de parte *
                       <input id="transfer-part-input" required placeholder="Escribe la clave o descripción…" value="${esc(invState.partPickerSelected || invState.partPickerQuery)}" oninput="HubViewsInv.filterTransferPart(this.value)">
                     </label>
                     <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">
                       ${matchedParts.map((p) => `<button type="button" class="hub-btn-sm ${invState.partPickerSelected === p.np ? 'primary' : ''}" onclick="HubViewsInv.pickTransferPart('${esc(p.np)}')">${esc(p.np)}</button>`).join('')}
                     </div>
                   </div>`}
              <label>De *<select name="from">${activeWhs.map((w) => `<option value="${esc(w.code)}" ${w.code === 'AZ' ? 'selected' : ''}>${esc(w.code)}</option>`).join('')}</select></label>
              <label>A *<select name="to">${activeWhs.map((w) => `<option value="${esc(w.code)}" ${w.code === 'FULL' ? 'selected' : ''}>${esc(w.code)}</option>`).join('')}</select></label>
              <label>Piezas *<input type="number" name="qty" min="1" required value="1"></label>
              <label>Propietario
                <select name="owner">
                  <option value="">Todos</option>
                  ${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)} · ${esc(o.name)}</option>`).join('')}
                </select>
              </label>
              <label class="full">Motivo *<input name="reason" required placeholder="Ej. Envío a Mercado Libre Full"></label>
              <p class="full hint">Se toman primero las piezas de la entrada más antigua del almacén de origen.</p>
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
    setListadosTab(t) { invState.listadosTab = t; invState.editingListingId = null; HubApp.render(); },
    submitListing(form) {
      const fd = new FormData(form);
      HubDB.actions.addListing(invState.listadosTab, {
        col1: fd.get('col1'),
        col2: fd.get('col2'),
        col3: fd.get('col3'),
        col4: fd.get('col4')
      });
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
      const res = HubDB.actions.savePart({
        np,
        oem: String(fd.get('oem') || 'N/A').trim(),
        desc: String(fd.get('desc') || '').trim(),
        cat: String(fd.get('cat') || '').trim(),
        unit: String(fd.get('unit') || 'PZA').trim()
      }, isEdit);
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
      const reader = new FileReader();
      reader.onload = function (e) {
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
      const reader = new FileReader();
      reader.onload = function (e) {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const sheetName = wb.SheetNames[0];
        const json = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
        const headers = json[0] ? Object.keys(json[0]) : [];
        invState.initialPreview = {
          fileName: file.name,
          sheets: wb.SheetNames,
          sheetName,
          headerRow: 1,
          totalRows: json.length,
          validRows: json.length,
          invalidRows: 0,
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
      prev.sheetName = sheetName;
      prev.totalRows = json.length;
      prev.validRows = json.length;
      prev.headers = json[0] ? Object.keys(json[0]) : [];
      prev.sampleRow = json[0] || {};
      HubApp.render();
    },

    toggleOrderDetail(id) { invState.expandedOrders[id] = !invState.expandedOrders[id]; HubApp.render(); },
    openNewOrderModal() {
      const firstPart = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      invState.tempLines = [{ np: firstPart, authorized: 10, costMxn: 100 }];
      invState.modal = { type: 'new_order', payload: {} };
      invState.modalError = '';
      HubApp.render();
    },
    addTempLine() {
      const firstPart = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      invState.tempLines.push({ np: firstPart, authorized: 10, costMxn: 100 });
      HubApp.render();
    },
    updateTempLine(idx, field, val) {
      if (!invState.tempLines[idx]) return;
      invState.tempLines[idx][field] = field === 'np' ? val : HubDB.num(val);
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
        lines: invState.tempLines
      });
      if (!res.ok) { invState.modalError = res.error; HubApp.render(); return; }
      invState.modal = null;
      HubApp.render();
    },
    openAmendModal(id) {
      const o = (HubDB.state.derived.ordenes || []).find((x) => x.id === id);
      if (!o) return;
      const firstPart = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      invState.tempLines = [{ np: firstPart, authorized: 10, costMxn: 100 }];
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
      const syncRels = !!(document.getElementById('sync-rel-costs') && document.getElementById('sync-rel-costs').checked);
      const res = HubDB.actions.updateOrderCosts(orderId, costByNp, syncRels);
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
    // Los errores se muestran sin volver a dibujar, para no borrar lo capturado
    submitAdjust(form, id) {
      const data = new FormData(form);
      const res = HubDB.actions.requestReleaseAdjust(id, {
        lines: [...form.querySelectorAll('input[data-np]')].map((i) => ({ np: i.dataset.np, qty: i.value })),
        reason: String(data.get('reason') || '').trim(),
        by: String(data.get('by') || '').trim()
      });
      if (!res.ok) { form.querySelector('[data-error]').textContent = res.error; return; }
      HubViewsInv.closeModal();
    },
    submitResolveAdjust(form, id, approve) {
      const res = HubDB.actions.resolveReleaseAdjust(id, { approve, by: String(new FormData(form).get('by') || '').trim() });
      if (!res.ok) { form.querySelector('[data-error]').textContent = res.error; return; }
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
    openReceiveModal(releaseId) { invState.modal = { type: 'receive_release', payload: releaseId }; HubApp.render(); },
    submitReceive(form) {
      const fd = new FormData(form);
      HubDB.actions.receiveRelease(Number(fd.get('releaseId')), {
        warehouse: fd.get('warehouse'),
        arrivedAt: fd.get('arrivedAt'),
        pedimento: fd.get('pedimento'),
        invoiceFolio: fd.get('invoiceFolio'),
        closeWithShortage: !!form.querySelector('input[name="closeWithShortage"]').checked
      });
      invState.modal = null;
      HubApp.render();
    },
    openIngressModal(releaseId) { invState.modal = { type: 'ingress_release', payload: releaseId }; HubApp.render(); },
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
      HubDB.actions.ingressRelease(relId, items);
      invState.modal = null;
      HubApp.render();
    },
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
      HubDB.actions.historicIngress({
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
      invState.modalError = '';
      invState.modal = null;
      HubApp.render();
    },
    openEditEntryModal(id) {
      const e = (HubDB.state.derived.entries || []).find((x) => x.id === id);
      if (e) { invState.modal = { type: 'edit_entry', payload: e }; HubApp.render(); }
    },
    submitEditEntry(form, id) {
      const fd = new FormData(form);
      HubDB.actions.updateEntry(id, { condition: fd.get('condition'), costUsd: fd.get('costUsd') });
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
      invState.modal = { type: 'new_transfer', payload: {} };
      invState.modalError = '';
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
