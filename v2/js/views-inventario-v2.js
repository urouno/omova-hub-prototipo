// Vistas de Inventario alineadas 1:1 con Omova HUB en producción (omova-comercializadora.com)
// + Integración completa de Etapa 2 (Finanzas):
// - Listados base con pestañas/formularios inline reales + Proveedores financieros e Importaciones completas
// - Números de parte con columnas reales (Existencia, Ritmos 1M/3M/6M/12M) + Precios vigentes / IVA / Caja-Litros
// - Órdenes y releases con columnas, KPIs, subtabla expandida, Ampliar, Costos, Release, Cerrar orden,
//   +OP con confirmación, doble estatus (Operativo + Financiero CXP), flujo Borrador→Autorizada y Expediente 4 pestañas
// - Recepción de material e Ingresos (PEPS) con árbol de entradas ENT-XXXXXX, Carga histórica y puente automático a CXP
(function (global) {
  'use strict';

  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const downloadSvg =
    '<svg viewBox="0 0 24 24" aria-hidden="true" class="download-icon"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"></path></svg>';

  const chevronSvg =
    '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 7.5 10 12l4.5-4.5"></path></svg>';

  const st = {
    listadosTab: 'Entidades fiscales',
    editingListing: null, // { tab, id }
    partsQuery: '',
    partsInvCat: '',
    partsCat: '',
    partsMode: 'all', // all | incomplete
    partsPage: 1,
    partsPerPage: 25,
    ordQuery: '',
    ordOpStatus: '',
    ordFinStatus: '',
    ordOwner: '',
    ordCurrency: '',
    ordType: '',
    ordNumber: '',
    ordSupplier: '',
    ordArea: '',
    ordRequester: '',
    ordCondition: '',
    ordFrom: '',
    ordTo: '',
    ordDir: 'desc',
    ordPage: 1,
    ordPerPage: 25,
    expandedOrders: {},
    recQuery: '',
    recStage: 'to_receive', // all | to_receive | to_ingress | complete
    recOwner: '',
    ingQuery: '',
    ingStage: 'to_ingress', // all | to_receive | to_ingress | complete
    ingOwner: '',
    expandedReleases: {}
  };

  function exportXlsx(filename, headers, rows) {
    if (typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Datos');
      XLSX.writeFile(wb, `${filename}.xlsx`);
      return;
    }
    const csv = [
      headers.join(','),
      ...rows.map((r) => r.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${filename}.csv`;
    a.click();
  }

  function opBadge(status) {
    const map = {
      Borrador: 'op-borrador',
      Solicitada: 'op-solicitada',
      'En validación': 'op-validacion',
      Autorizada: 'op-autorizada',
      'Enviada al proveedor': 'op-enviada',
      'Pendiente de recepción': 'op-pendiente',
      'Recepción parcial': 'op-parcial',
      Recibida: 'op-recibida',
      Cancelada: 'op-cancelada'
    };
    return `<span class="fin-badge ${map[status] || 'op-borrador'}">${esc(status)}</span>`;
  }

  function typePill(cat) {
    const cls =
      cat === 'Importación'
        ? 'importacion'
        : cat === 'Material indirecto'
        ? 'indirecto'
        : cat === 'Órdenes de pago'
        ? 'odp'
        : cat === 'Compras extraordinarias'
        ? 'extraordinaria'
        : 'directo';
    return `<span class="fin-type-pill ${cls}">${esc(cat)}</span>`;
  }

  function stageBadgeHtml(stage) {
    if (stage === 'to_receive') return '<span class="purchase-order-status abierto">Por recibir</span>';
    if (stage === 'to_ingress') return '<span class="purchase-order-status parcial">Por ingresar</span>';
    return '<span class="purchase-order-status completo">Completo</span>';
  }

  function roleBannerHtml(contextNote) {
    const role = FinStore.getRole();
    return `
      <div class="fin-role-banner">
        <div><strong>Rol activo: ${esc(role.badge)}</strong> — ${esc(contextNote || role.summary)}</div>
        <button type="button" class="v2-role-matrix-btn" onclick="HubAppV2.openRoleMatrix()">Ver matriz de permisos</button>
      </div>`;
  }

  function renderPagination(total, page, perPage, pageFn, perPageFn, label) {
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * perPage;
    const end = Math.min(total, start + perPage);
    return `
      <div class="catalog-pagination">
        <span>Mostrando ${total ? `${start + 1}–${end}` : '0'} de ${total} ${label}</span>
        <div>
          <label class="per-page-control">
            Por página
            <select onchange="${perPageFn}(this.value)">
              ${[25, 50, 100].map((n) => `<option value="${n}" ${perPage === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </label>
          <button type="button" ${safePage <= 1 ? 'disabled' : ''} onclick="${pageFn}(${safePage - 1})">Anterior</button>
          <span>Página ${safePage} de ${totalPages}</span>
          <button type="button" ${safePage >= totalPages ? 'disabled' : ''} onclick="${pageFn}(${safePage + 1})">Siguiente</button>
        </div>
      </div>`;
  }

  function getStockByPart(db, np) {
    const entries = (db.derived && db.derived.entries) || [];
    const res = { AZ: 0, FULL: 0, DEV: 0, total: 0 };
    entries.forEach((e) => {
      if (e.np === np && e.status !== 'CANCELADA') {
        res.AZ += Number((e.stock && e.stock.AZ) || 0);
        res.FULL += Number((e.stock && e.stock.FULL) || 0);
        res.DEV += Number((e.stock && e.stock.DEV) || 0);
      }
    });
    res.total = res.AZ + res.FULL + res.DEV;
    return res;
  }

  function isBaseOrder(db, ord) {
    return !!(ord && ord.rawOrder && ((db.derived && db.derived.ordenes) || []).some((x) => x.id === ord.rawOrder.id));
  }

  // =========================================================================
  // 1. LISTADOS BASE (/inventario/entidades-fiscales)
  // =========================================================================
  function renderListadosBase(db) {
    const d = db.derived || {};
    const tab = st.listadosTab;
    const tabs = ['Entidades fiscales', 'Proveedores', 'Almacenes', 'Números de importación'];
    const canEditSup = FinStore.can('editSuppliersFin');
    const editing = st.editingListing && st.editingListing.tab === tab ? st.editingListing : null;

    let bodyHtml = '';

    if (tab === 'Entidades fiscales') {
      const list = d.fiscalEntities || [];
      const editItem = editing ? list.find((x) => x.id === editing.id) : null;
      const relLabel = { own: 'Entidad propia', customer: 'Cliente', supplier: 'Proveedor' };
      bodyHtml = `
        <form class="fiscal-entity-form" onsubmit="event.preventDefault(); HubViewsInvV2.submitBaseListing('Entidades fiscales', this);">
          <input name="col1" placeholder="RFC (12 o 13 caracteres)" maxlength="13" required value="${esc(editItem ? editItem.rfc : '')}">
          <input name="col2" placeholder="Nombre o razón social" required value="${esc(editItem ? editItem.name : '')}">
          <select name="col3">
            <option value="own" ${editItem && editItem.relationship === 'own' ? 'selected' : ''}>Entidad propia</option>
            <option value="customer" ${editItem && editItem.relationship === 'customer' ? 'selected' : ''}>Cliente</option>
            <option value="supplier" ${editItem && editItem.relationship === 'supplier' ? 'selected' : ''}>Proveedor</option>
          </select>
          <button type="submit" class="upload">${editItem ? 'Guardar cambios' : 'Agregar'}</button>
          ${editItem ? '<button type="button" class="cancel-entity" onclick="HubViewsInvV2.cancelEditListing()">Cancelar</button>' : ''}
        </form>
        <div class="table-wrap">
          <table>
            <thead><tr><th>RFC</th><th>NOMBRE / RAZÓN SOCIAL</th><th>RELACIÓN</th><th>ESTADO</th><th></th></tr></thead>
            <tbody>
              ${list.map((it) => `<tr>
                <td><strong>${esc(it.rfc)}</strong></td>
                <td>${esc(it.name)}</td>
                <td><span class="relationship-badge ${esc(it.relationship)}">${esc(relLabel[it.relationship] || it.relationship)}</span></td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  <button type="button" onclick="HubViewsInvV2.startEditListing('Entidades fiscales', ${it.id})">Editar</button>
                  <button type="button" class="${it.active ? '' : 'reactivate'}" onclick="HubDB.actions.toggleListing('Entidades fiscales', ${it.id})">${it.active ? 'Inactivar' : 'Activar'}</button>
                  <button type="button" onclick="HubViewsInvV2.tryDelete('fiscalEntities', ${it.id}, 'Entidades fiscales')">Eliminar</button>
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'Proveedores') {
      const suppliers = FinStore.getAllSuppliers(db);
      bodyHtml = `
        <form class="supplier-form" onsubmit="event.preventDefault(); HubViewsInvV2.submitBaseListing('Proveedores', this);">
          <input name="col1" placeholder="ID fiscal" required>
          <input name="col2" placeholder="Proveedor" required>
          <select name="col3">
            <option value="Nacional">Nacional</option>
            <option value="Internacional">Internacional</option>
          </select>
          <input name="col4" placeholder="Condiciones (ej. Crédito 30 días)">
          <button type="submit" class="upload" ${canEditSup ? '' : 'disabled'}>Agregar</button>
          <button type="button" class="download" style="min-height:38px;padding:8px 12px;" ${canEditSup ? '' : 'disabled'} onclick="HubViewsInvV2.openSupplierModal()">＋ Ficha financiera</button>
        </form>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID FISCAL</th>
                <th>PROVEEDOR</th>
                <th>ORIGEN</th>
                <th>CONDICIONES (MONEDA · CRÉDITO · FECHA BASE)</th>
                <th>ESTADO</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${suppliers.map((s) => {
                const f = s.fin || {};
                const condTxt = f.paymentCondition === 'Anticipo + saldo'
                  ? `Anticipo ${f.advancePct || 0}% + ${f.creditDays || 0}d`
                  : f.paymentCondition === 'Crédito'
                  ? `Crédito ${f.creditDays || 0} días`
                  : f.paymentCondition || s.terms || '—';
                return `<tr>
                  <td><strong>${esc(s.taxId)}</strong></td>
                  <td>
                    <strong>${esc(f.commercialName || s.name)}</strong>
                    ${f.legalName && f.legalName !== (f.commercialName || s.name) ? `<small>${esc(f.legalName)}</small>` : ''}
                  </td>
                  <td><span class="relationship-badge ${s.origin === 'Internacional' ? 'international' : 'national'}">${esc(s.origin)}</span></td>
                  <td>
                    <span class="fin-currency-chip" style="margin-left:0;margin-right:5px;">${esc(f.defaultCurrency || 'MXN')}</span>
                    <strong>${esc(condTxt)}</strong>
                    <span class="fin-type-pill" style="margin-left:4px;">Base: ${esc(f.dueBase || 'Factura')}</span>
                    ${f.contact || f.paymentEmail ? `<small>${esc([f.contact, f.paymentEmail].filter(Boolean).join(' · '))}</small>` : ''}
                  </td>
                  <td><span class="entity-status ${s.active !== false ? '' : 'inactive'}">${s.active !== false ? 'ACTIVO' : 'INACTIVO'}</span></td>
                  <td class="entity-actions">
                    <button type="button" onclick="HubViewsInvV2.openSupplierModal('${esc(s.name)}')">${canEditSup ? 'Editar' : 'Ver ficha'}</button>
                    ${s.id < 900 ? `<button type="button" class="${s.active ? '' : 'reactivate'}" onclick="HubDB.actions.toggleListing('Proveedores', ${s.id})">${s.active ? 'Inactivar' : 'Activar'}</button>` : ''}
                    ${s.id < 900 ? `<button type="button" onclick="HubViewsInvV2.tryDelete('suppliers', ${s.id}, 'Proveedores')">Eliminar</button>` : ''}
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'Almacenes') {
      const list = d.warehouses || [];
      const editItem = editing ? list.find((x) => x.id === editing.id) : null;
      bodyHtml = `
        <form class="fiscal-entity-form" style="grid-template-columns:1fr 2fr auto auto;" onsubmit="event.preventDefault(); HubViewsInvV2.submitBaseListing('Almacenes', this);">
          <input name="col1" placeholder="Clave" maxlength="12" required value="${esc(editItem ? editItem.code : '')}">
          <input name="col2" placeholder="Nombre del almacén" required value="${esc(editItem ? editItem.name : '')}">
          <button type="submit" class="upload">${editItem ? 'Guardar cambios' : 'Agregar'}</button>
          ${editItem ? '<button type="button" class="cancel-entity" onclick="HubViewsInvV2.cancelEditListing()">Cancelar</button>' : ''}
        </form>
        <div class="table-wrap">
          <table>
            <thead><tr><th>CLAVE</th><th>ALMACÉN</th><th>ESTADO</th><th></th></tr></thead>
            <tbody>
              ${list.map((w) => `<tr>
                <td><strong>${esc(w.code)}</strong></td>
                <td>${esc(w.name)}</td>
                <td><span class="entity-status ${w.active ? '' : 'inactive'}">${w.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td class="entity-actions">
                  <button type="button" onclick="HubViewsInvV2.startEditListing('Almacenes', ${w.id})">Editar</button>
                  <button type="button" class="${w.active ? '' : 'reactivate'}" onclick="HubDB.actions.toggleListing('Almacenes', ${w.id})">${w.active ? 'Inactivar' : 'Activar'}</button>
                  <button type="button" onclick="HubViewsInvV2.tryDelete('warehouses', ${w.id}, 'Almacenes')">Eliminar</button>
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'Números de importación') {
      const imports = d.importNumbers || [];
      const allOrders = FinStore.getAllUnifiedOrders(db);
      bodyHtml = `
        <form class="import-number-form" onsubmit="event.preventDefault(); HubViewsInvV2.submitBaseListing('Números de importación', this);">
          <input name="col1" placeholder="Número de importación" required>
          <input name="col2" placeholder="Pedimento">
          <input name="col3" placeholder="Descripción">
          <button type="submit" class="upload">Agregar</button>
        </form>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NÚMERO DE IMPORTACIÓN</th>
                <th>PEDIMENTO</th>
                <th>DESCRIPCIÓN</th>
                <th>ORIGEN · TC · GASTOS EST.</th>
                <th>ESTADO</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${imports.map((im) => {
                const m = FinStore.getImportMeta(im.number);
                const linked = allOrders.filter((o) => o.importNumber === im.number);
                return `<tr>
                  <td>
                    <strong>${esc(im.number)}</strong>
                    <small>${linked.length} órdenes vinculadas</small>
                  </td>
                  <td>${esc(im.pedimento || '—')}</td>
                  <td>${esc(im.description || '—')}</td>
                  <td>
                    <strong>${esc(m.originCountry)} · ${esc(m.incoterm)}</strong>
                    <small>TC $${Number(m.exchangeRateMxn || 0).toFixed(2)} · Aduana est. ${FinStore.moneyFmt(m.estimatedCustomsMxn, 'MXN')}</small>
                  </td>
                  <td><span class="entity-status ${im.active !== false ? '' : 'inactive'}">${im.active !== false ? 'ACTIVO' : 'INACTIVO'}</span></td>
                  <td class="entity-actions" style="min-width:260px;">
                    <button type="button" style="color:#2864c7;" onclick="HubViewsInvV2.openImportSummaryModal('${esc(im.number)}')">Órdenes (${linked.length})</button>
                    <button type="button" ${canEditSup ? '' : 'disabled'} onclick="HubViewsInvV2.openEditImportModal('${esc(im.number)}')">Editar</button>
                    <button type="button" class="${im.active !== false ? '' : 'reactivate'}" onclick="HubDB.actions.toggleListing('Números de importación', ${im.id})">${im.active !== false ? 'Inactivar' : 'Activar'}</button>
                    <button type="button" onclick="HubViewsInvV2.tryDelete('importNumbers', ${im.id}, 'Números de importación')">Eliminar</button>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    }

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Listados base</h1>
            <p>Catálogos oficiales que alimentan los demás paneles.</p>
          </div>
        </header>
        ${roleBannerHtml()}
        <div class="base-listing-tabs">
          ${tabs.map((t) => `<button type="button" class="${tab === t ? 'active' : ''}" onclick="HubViewsInvV2.setListadosTab('${esc(t)}')">${esc(t)}</button>`).join('')}
        </div>
        <section class="catalog-card fiscal-entities-card">
          ${bodyHtml}
        </section>
      </main>`;
  }

  // =========================================================================
  // 2. NÚMEROS DE PARTE (/inventario/numeros-de-parte)
  // =========================================================================
  function renderNumerosDeParte(db) {
    const parts = (db.derived && db.derived.numerosDeParte) || [];
    const canEdit = FinStore.can('editPrices');
    const q = st.partsQuery.trim().toLowerCase();
    const uniqueInvCats = Array.from(new Set(parts.map((p) => p.cat).filter(Boolean))).sort();

    const filtered = parts.filter((p) => {
      const m = FinStore.getPartMeta(p.np);
      if (st.partsMode === 'incomplete' && p.oem && p.cat && p.unit) return false;
      if (st.partsInvCat && p.cat !== st.partsInvCat) return false;
      if (st.partsCat && m.purchaseCategory !== st.partsCat) return false;
      if (q && !(p.np + ' ' + (p.oem || '') + ' ' + (p.desc || '') + ' ' + (p.cat || '')).toLowerCase().includes(q)) return false;
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / st.partsPerPage));
    const safePage = Math.min(st.partsPage, totalPages);
    const start = (safePage - 1) * st.partsPerPage;
    const pageRows = filtered.slice(start, start + st.partsPerPage);

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Números de parte</h1>
            <p>Base oficial de claves operativas.</p>
          </div>
          <div class="header-actions">
            <button type="button" class="download" onclick="HubViewsInvV2.exportParts()">${downloadSvg}Descargar XLSX</button>
            <button type="button" class="download" onclick="HubAppV2.go('/finanzas/precios')">Precios y comparador ↗</button>
            <label class="upload" style="cursor:pointer;">
              ↑ Subir archivo
              <input type="file" accept=".xlsx,.xls,.csv" onchange="HubViewsInvV2.handleUploadPartsFile(this)">
            </label>
            <button type="button" class="upload" ${canEdit ? '' : 'disabled'} onclick="HubViewsInvV2.openNewPartModal()">＋ Nuevo número de parte</button>
          </div>
        </header>

        ${roleBannerHtml()}

        <section class="catalog-card">
          <div class="catalog-controls">
            <input id="v2-parts-q" class="catalog-search" type="search" placeholder="Buscar por clave, OEM o descripción" value="${esc(st.partsQuery)}" oninput="HubViewsInvV2.setPartsFilter('partsQuery', this.value)">
            <select onchange="HubViewsInvV2.setPartsFilter('partsInvCat', this.value)">
              <option value="">Todas las categorías</option>
              ${uniqueInvCats.map((c) => `<option value="${esc(c)}" ${st.partsInvCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
            <select onchange="HubViewsInvV2.setPartsFilter('partsCat', this.value)">
              <option value="">Categoría de compra (todas)</option>
              ${['Material directo', 'Material indirecto', 'Importación'].map((c) => `<option value="${c}" ${st.partsCat === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <div class="filter-buttons">
              <button type="button" class="${st.partsMode === 'all' ? 'active' : ''}" onclick="HubViewsInvV2.setPartsFilter('partsMode', 'all')">Todos</button>
              <button type="button" class="${st.partsMode === 'incomplete' ? 'active' : ''}" onclick="HubViewsInvV2.setPartsFilter('partsMode', 'incomplete')">Por completar</button>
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
                  <th class="numeric">EXISTENCIA TOTAL</th>
                  <th class="numeric">RITMO 1M</th>
                  <th class="numeric">RITMO 3M</th>
                  <th class="numeric">RITMO 6M</th>
                  <th class="numeric">RITMO 12M</th>
                  <th>PRECIO VIGENTE</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${pageRows.length ? pageRows.map((p) => {
                  const m = FinStore.getPartMeta(p.np);
                  const prices = FinStore.getLatestPricesByPart(p.np);
                  const best = prices[0];
                  const stock = getStockByPart(db, p.np);
                  return `<tr>
                    <td><strong>${esc(p.np)}</strong></td>
                    <td>${esc(p.oem || '—')}</td>
                    <td class="description" style="min-width:170px;max-width:240px;">${esc(p.desc || '—')}</td>
                    <td>
                      <div>${esc(p.cat || '—')}</div>
                      <div style="margin-top:3px;">${typePill(m.purchaseCategory)}</div>
                    </td>
                    <td>
                      <strong>${esc(p.unit || 'PZA')}</strong>
                      ${m.hasBoxLiters ? `<small>Caja · ${m.litersPerBox || 12} L</small>` : ''}
                    </td>
                    <td class="existence">${stock.total.toLocaleString('es-MX')}</td>
                    <td class="numeric">${esc(p.r1 != null ? p.r1 : '0')}</td>
                    <td class="numeric">${esc(p.r3 != null ? p.r3 : '0')}</td>
                    <td class="numeric">${esc(p.r6 != null ? p.r6 : '0')}</td>
                    <td class="numeric">${esc(p.r12 != null ? p.r12 : '0')}</td>
                    <td>
                      ${best
                        ? `<strong>${FinStore.moneyFmt(best.priceExVat, best.currency)} ${best.currency}</strong><small>IVA ${m.ivaRate}% · ${prices.length} prov.</small>`
                        : `<span style="color:#94a3b8;">Sin vigencia</span><small>IVA ${m.ivaRate}%</small>`}
                    </td>
                    <td class="row-actions-compact">
                      <button type="button" class="fin-btn" onclick="HubViewsInvV2.openPartDetailModal('${esc(p.np)}')">Detalle</button>
                      <button type="button" class="fin-btn" ${canEdit ? '' : 'disabled'} onclick="HubViewsInvV2.openNewPartModal('${esc(p.np)}')">Editar</button>
                      <button type="button" class="fin-btn danger" ${canEdit ? '' : 'disabled'} onclick="HubViewsInvV2.tryDelete('parts', '${esc(p.np)}', 'Números de parte')">Eliminar</button>
                    </td>
                  </tr>`;
                }).join('') : '<tr><td colspan="12" class="empty">Sin números de parte con los filtros actuales.</td></tr>'}
              </tbody>
            </table>
          </div>
          ${renderPagination(filtered.length, safePage, st.partsPerPage, 'HubViewsInvV2.setPartsPage', 'HubViewsInvV2.setPartsPerPage', 'números de parte')}
        </section>
      </main>`;
  }

  // Filtros combinables + orden por fecha de emisión (más reciente primero por defecto).
  function filterOrders(orders) {
    const q = st.ordQuery.trim().toLowerCase();
    const num = st.ordNumber.trim().toLowerCase().replace(/-/g, '');
    const list = orders.filter((o) => {
      if (st.ordType && o.category !== st.ordType) return false;
      if (st.ordSupplier && o.supplier !== st.ordSupplier) return false;
      if (st.ordArea && o.area !== st.ordArea) return false;
      if (st.ordRequester && o.requester !== st.ordRequester) return false;
      if (st.ordCondition && o.paymentCondition !== st.ordCondition) return false;
      if (st.ordOpStatus && o.opStatus !== st.ordOpStatus) return false;
      if (st.ordFinStatus && o.fin.finStatus !== st.ordFinStatus) return false;
      if (st.ordOwner && o.owner !== st.ordOwner) return false;
      if (st.ordCurrency && o.currency !== st.ordCurrency) return false;
      if (st.ordFrom && !(o.issueDate >= st.ordFrom)) return false;
      if (st.ordTo && !(o.issueDate && o.issueDate <= st.ordTo)) return false;
      const folios = `${o.folio} ${o.linkedOp || ''}`;
      const allFolios = `${folios} ${Terminologia.t(folios)}`.toLowerCase();
      if (num && !allFolios.replace(/-/g, '').includes(num)) return false;
      if (q && !`${allFolios} ${o.supplier} ${o.notes} ${o.importNumber} ${o.lines.map((l) => l.np).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return HubViewsFin.sortByDate(list, st.ordDir);
  }

  // =========================================================================
  // 3. ÓRDENES Y RELEASES (/inventario/ordenes-de-compra)
  // =========================================================================
  function renderOrdenes(db) {
    const orders = FinStore.getAllInvOrders(db);
    const releases = (db.derived && db.derived.releases) || [];
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((e) => e.relationship === 'own');

    const filtered = filterOrders(orders);
    const unique = (key) => Array.from(new Set(orders.map((o) => o[key]))).sort();
    const suppliers = unique('supplier');
    const extraSelects = [
      ['ordArea', 'Área (todas)', 'area'],
      ['ordRequester', 'Solicitante (todos)', 'requester'],
      ['ordCondition', 'Condición de pago (todas)', 'paymentCondition']
    ].map(([field, label, key]) => `<select aria-label="${label}" onchange="HubViewsInvV2.setOrdFilter('${field}', this.value)">
              <option value="">${label}</option>
              ${unique(key).map((x) => `<option value="${esc(x)}" ${st[field] === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
            </select>`).join('');

    const totalPages = Math.max(1, Math.ceil(filtered.length / st.ordPerPage));
    const safePage = Math.min(st.ordPage, totalPages);
    const start = (safePage - 1) * st.ordPerPage;
    const pageRows = filtered.slice(start, start + st.ordPerPage);

    const openCount = orders.filter((o) => o.opStatus !== 'Cancelada' && o.opStatus !== 'Recibida' && (!o.rawOrder || o.rawOrder.status !== 'CERRADA')).length;
    const totalAuthPieces = orders.reduce((s, o) => s + o.lines.reduce((a, l) => a + Number(l.authorized || 0), 0), 0);
    const totalToOrderPieces = orders.reduce((s, o) => s + o.lines.reduce((a, l) => a + Math.max(0, Number(l.authorized || 0) - Number(l.ordered || 0) - Number(l.closedShort || 0)), 0), 0);
    const mxnBalance = orders.filter((o) => o.currency === 'MXN' && o.fin.isCommitted).reduce((s, o) => s + o.fin.balance, 0);
    const usdBalance = orders.filter((o) => o.currency === 'USD' && o.fin.isCommitted).reduce((s, o) => s + o.fin.balance, 0);

    const canDraft = FinStore.can('createDraft');
    const canRelease = FinStore.can('createRelease');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Órdenes y releases</h1>
            <p>Control de partidas, saldos y releases por orden.</p>
          </div>
          <div class="header-actions">
            <button type="button" class="download" onclick="HubViewsInvV2.exportOrders()">${downloadSvg}Descargar XLSX</button>
            <button type="button" class="upload" ${canDraft ? '' : 'disabled title="Tu rol actual no puede crear órdenes"'} onclick="HubViewsInvV2.openNewOrderModal()">＋ Nueva orden</button>
          </div>
        </header>

        ${roleBannerHtml('Las órdenes generan compromiso en Cuentas por pagar al Autorizarse y permiten Releases una vez Enviadas al proveedor.')}

        <section class="purchase-summary">
          <article><span>ÓRDENES ABIERTAS</span><strong>${openCount}</strong></article>
          <article><span>PIEZAS AUTORIZADAS</span><strong>${totalAuthPieces.toLocaleString('es-MX')}</strong></article>
          <article><span>POR PEDIR</span><strong>${totalToOrderPieces.toLocaleString('es-MX')}</strong></article>
          <article>
            <span>SALDO CXP (SIN CONVERSIÓN)</span>
            <strong style="font-size:20px;">${FinStore.moneyFmt(mxnBalance, 'MXN')} <small style="font-size:11px;font-weight:700;color:#64748b;">MXN</small></strong>
            <div style="font-size:12px;font-weight:700;color:#2864c7;">${FinStore.moneyFmt(usdBalance, 'USD')} USD</div>
          </article>
        </section>

        <section class="catalog-card">
          <div class="catalog-controls">
            <input id="v2-ord-q" class="catalog-search" type="search" placeholder="Buscar proveedor, número de parte, nota o importación" value="${esc(st.ordQuery)}" oninput="HubViewsInvV2.setOrdFilter('ordQuery', this.value)">
            <input id="v2-ord-num" type="search" placeholder="Número ODC / ODP" aria-label="Número de orden" value="${esc(st.ordNumber)}" oninput="HubViewsInvV2.setOrdFilter('ordNumber', this.value)">
            <label class="fin-date-filter">Desde <input id="v2-ord-from" type="date" value="${esc(st.ordFrom)}" onchange="HubViewsInvV2.setOrdFilter('ordFrom', this.value)"></label>
            <label class="fin-date-filter">Hasta <input id="v2-ord-to" type="date" value="${esc(st.ordTo)}" onchange="HubViewsInvV2.setOrdFilter('ordTo', this.value)"></label>
            <select aria-label="Tipo de orden" onchange="HubViewsInvV2.setOrdFilter('ordType', this.value)">
              <option value="">Tipo (todos)</option>
              ${['Material directo', 'Importación'].map((x) => `<option value="${x}" ${st.ordType === x ? 'selected' : ''}>${x}</option>`).join('')}
            </select>
            <select aria-label="Proveedor" onchange="HubViewsInvV2.setOrdFilter('ordSupplier', this.value)">
              <option value="">Proveedor (todos)</option>
              ${suppliers.map((x) => `<option value="${esc(x)}" ${st.ordSupplier === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
            </select>
            ${extraSelects}
            <select aria-label="Estatus" onchange="HubViewsInvV2.setOrdFilter('ordOpStatus', this.value)">
              <option value="">Todos los estatus</option>
              ${HubViewsFlujo.ESTATUS.map((x) => `<option value="${x}" ${st.ordOpStatus === x ? 'selected' : ''}>${x}</option>`).join('')}
            </select>
            <select onchange="HubViewsInvV2.setOrdFilter('ordFinStatus', this.value)">
              <option value="">Financiero (todos)</option>
              ${['Sin compromiso', 'Pendiente de pago', 'Próximo a vencer', 'Vencido', 'Pago parcial', 'Sin vencimiento', 'Liquidado'].map((x) => `<option value="${x}" ${st.ordFinStatus === x ? 'selected' : ''}>${x}</option>`).join('')}
            </select>
            <select onchange="HubViewsInvV2.setOrdFilter('ordOwner', this.value)">
              <option value="">Todos los propietarios</option>
              ${owners.map((o) => `<option value="${esc(o.rfc)}" ${st.ordOwner === o.rfc ? 'selected' : ''}>${esc(o.rfc)}</option>`).join('')}
            </select>
            <select onchange="HubViewsInvV2.setOrdFilter('ordCurrency', this.value)">
              <option value="">Moneda</option>
              ${['MXN', 'USD', 'EUR', 'CNY'].map((c) => `<option value="${c}" ${st.ordCurrency === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <button type="button" class="fin-btn" onclick="HubViewsInvV2.clearOrdFilters()">Limpiar filtros</button>
            <span>${filtered.length} de ${orders.length} órdenes</span>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ORDEN</th>
                  <th><button type="button" class="fin-sort" title="Cambiar orden por fecha" onclick="HubViewsInvV2.toggleOrdSort()">FECHA ${st.ordDir === 'desc' ? '↓' : '↑'}</button></th>
                  <th>PROVEEDOR PREVISTO</th>
                  <th>PROPIETARIO</th>
                  <th>PARTIDAS</th>
                  <th class="numeric">AUTORIZADAS</th>
                  <th class="numeric">PEDIDAS</th>
                  <th class="numeric">INGRESADAS</th>
                  <th class="numeric">MONTO</th>
                  <th>OPERATIVO</th>
                  <th>FINANCIERO (CXP)</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${pageRows.length ? pageRows.map((o) => {
                  const isExp = !!st.expandedOrders[o.folio];
                  const oRels = releases.filter((r) => r.oc === o.folio);
                  const authQty = o.lines.reduce((s, l) => s + Number(l.authorized || 0), 0);
                  const ordQty = o.lines.reduce((s, l) => s + Number(l.ordered || 0), 0);
                  const ingQty = oRels.reduce((s, r) => s + (r.lines || []).reduce((a, l) => a + Number(l.ingressed || 0), 0), 0);
                  const isClosed = o.rawOrder && o.rawOrder.status === 'CERRADA';
                  const hasPendingToOrder = o.lines.some((l) => Number(l.authorized || 0) - Number(l.ordered || 0) - Number(l.closedShort || 0) > 0);
                  const canCreateRel = ['Enviada al proveedor', 'Pendiente de recepción', 'Recepción parcial'].includes(o.opStatus) && canRelease && !isClosed && hasPendingToOrder;
                  const isAmended = !!(o.rawOrder && o.rawOrder.amended);
                  return `
                    <tr>
                      <td>
                        <div class="order-number">
                          <strong>${esc(o.folio)}</strong>
                          ${isAmended ? '<span class="amended-tag">ampliada</span>' : ''}
                        </div>
                        <div class="op-inline-row">
                          ${o.linkedOp
                            ? `<span class="fin-type-pill odp">${esc(o.linkedOp)}</span>`
                            : `<small style="margin:0;">Sin orden de pago</small><button type="button" class="op-inline-btn" onclick="HubViewsFin.openLinkOpModal('${esc(o.folio)}')" title="Asignar o vincular folio OP con confirmación previa">＋ OP</button>`}
                        </div>
                        <div style="margin-top:4px;">${typePill(o.category)} ${o.importNumber ? `<span class="fin-type-pill">Imp: ${esc(o.importNumber)}</span>` : ''}</div>
                      </td>
                      <td><strong>${esc(o.issueDate || 'Sin fecha')}</strong></td>
                      <td>
                        <strong>${esc(o.supplier)}</strong>
                        <small>${esc(o.paymentCondition)} · ${o.creditDays}d (${esc(o.dueBase)})</small>
                      </td>
                      <td>
                        <strong>${esc(o.owner)}</strong>
                        <small>${esc(o.requester)}</small>
                      </td>
                      <td>
                        <div class="part-skus-col">
                          ${o.lines.slice(0, 3).map((l) => `<span>${esc(l.np)}</span>`).join('')}
                          ${o.lines.length > 3 ? `<small style="margin:0;">+${o.lines.length - 3} más</small>` : ''}
                        </div>
                      </td>
                      <td class="numeric"><strong>${authQty.toLocaleString('es-MX')}</strong></td>
                      <td class="numeric">${ordQty.toLocaleString('es-MX')}</td>
                      <td class="numeric">${ingQty.toLocaleString('es-MX')}</td>
                      <td class="numeric">
                        ${o.total > 0
                          ? `<strong>${FinStore.moneyFmt(o.total, o.currency)}</strong><span class="fin-currency-chip">${esc(o.currency)}</span>`
                          : '<span style="color:#94a3b8;">Sin costo</span>'}
                        ${HubViewsFin.varianceHtml(o)}
                        ${(o.adjustments || []).some((a) => a.invCostStatus === 'pending_validation')
                          ? `<button type="button" class="fin-badge warn" style="border:0;cursor:pointer;margin-top:3px;" title="Cambio de costo en inventario pendiente de validación por Coordinador de Operaciones o Planeación de Materiales" onclick="HubViewsFin.openExpediente('${esc(o.folio)}','ajustes')">⏳ Costo inv. por validar</button>`
                          : ''}
                        ${o.fin.paid > 0 ? `<small style="color:#13954d;">Pagado: ${FinStore.moneyFmt(o.fin.paid, o.currency)}</small>` : ''}
                      </td>
                      <td>${opBadge(o.opStatus)}${HubViewsFlujo.resumen(o)}</td>
                      <td>
                        <span class="fin-badge ${o.fin.finClass}">${esc(o.fin.finStatus)}</span>
                        ${o.fin.dueDate && o.fin.isCommitted && o.fin.balance > 0 ? `<small>Límite: ${esc(o.fin.dueDate)}</small>` : ''}
                      </td>
                      <td class="row-actions-compact" style="min-width:210px;">
                        <button type="button" class="fin-btn" onclick="HubViewsInvV2.toggleOrderExpand('${esc(o.folio)}')">${isExp ? 'Cerrar' : 'Detalle'}</button>
                        <button type="button" class="fin-btn primary" onclick="HubViewsFin.openExpediente('${esc(o.folio)}')">Expediente</button>
                        ${HubViewsFlujo.botones(o)}
                        <button type="button" class="fin-btn" ${canDraft && !isClosed ? '' : 'disabled'} onclick="HubViewsInvV2.openAmendOrderModal('${esc(o.folio)}')">＋ Ampliar</button>
                        ${o.fin.isCommitted
                          ? `<button type="button" class="fin-btn" onclick="HubViewsFin.openAdjustModal('${esc(o.folio)}')">✎ Ajustar real</button>`
                          : `<button type="button" class="fin-btn" ${canDraft ? '' : 'disabled'} onclick="HubViewsInvV2.openCostsModal('${esc(o.folio)}')">✎ Costos</button>`}
                        <button type="button" class="fin-btn" ${canCreateRel ? '' : 'disabled title="Requiere orden Enviada al proveedor, y piezas por pedir"'} onclick="HubViewsInvV2.openNewReleaseModal('${esc(o.folio)}')">Release</button>
                        ${!isClosed && hasPendingToOrder ? `<button type="button" class="fin-btn" ${canDraft ? '' : 'disabled'} onclick="HubViewsInvV2.openCloseOrderModal('${esc(o.folio)}')">Cerrar orden</button>` : ''}
                        <button type="button" class="fin-btn danger" ${canDraft ? '' : 'disabled'} onclick="HubViewsInvV2.deleteOrder('${esc(o.folio)}')">Eliminar</button>
                      </td>
                    </tr>
                    ${isExp ? `<tr><td colspan="12" style="background:#f8fafc;padding:12px 16px;">
                      <table class="nested-table">
                        <thead>
                          <tr>
                            <th>PARTIDA</th>
                            <th class="numeric">PLANEADAS</th>
                            <th class="numeric">REALES</th>
                            <th class="numeric">COSTO PLANEADO</th>
                            <th class="numeric">COSTO REAL (${esc(o.currency)})</th>
                            <th class="numeric">IMPORTE</th>
                            <th class="numeric">PEDIDAS</th>
                            <th class="numeric">POR PEDIR</th>
                            <th class="numeric">FALTANTE CERRADO</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${o.lines.map((l) => {
                            const toOrder = Math.max(0, Number(l.authorized || 0) - Number(l.ordered || 0) - Number(l.closedShort || 0));
                            return `<tr>
                              <td><strong>${esc(l.np)}</strong>${l.boxCount ? `<small style="display:inline;margin-left:6px;">(${l.boxCount} cajas × ${l.litersPerBox}L)</small>` : ''}</td>
                              <td class="numeric">${Number(l.plannedQty || 0).toLocaleString('es-MX')}</td>
                              <td class="numeric"><strong>${Number(l.authorized || 0).toLocaleString('es-MX')}</strong></td>
                              <td class="numeric">${FinStore.moneyFmt(l.plannedUnitCost, o.currency)}</td>
                              <td class="numeric">${FinStore.moneyFmt(l.unitCost, o.currency)}</td>
                              <td class="numeric"><strong>${FinStore.moneyFmt(l.lineSubtotal, o.currency)}</strong></td>
                              <td class="numeric">${Number(l.ordered || 0).toLocaleString('es-MX')}</td>
                              <td class="numeric"><strong>${toOrder.toLocaleString('es-MX')}</strong></td>
                              <td class="numeric">${Number(l.closedShort || 0).toLocaleString('es-MX')}</td>
                            </tr>`;
                          }).join('')}
                        </tbody>
                      </table>
                      <div style="margin-top:8px;font-size:12px;color:#52657d;">
                        <strong>Notas:</strong> ${esc(o.notes || 'Sin notas')}
                        ${o.rawOrder && o.rawOrder.closedReason ? ` · <span style="color:#c53b3b;">Cierre: ${esc(o.rawOrder.closedReason)}</span>` : ''}
                      </div>
                      ${oRels.length ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;font-size:12px;color:#334155;">
                        ${oRels.map((r) => {
                          const rOrd = (r.lines || []).reduce((s, l) => s + Number(l.ordered || 0), 0);
                          const rIng = (r.lines || []).reduce((s, l) => s + Number(l.ingressed || 0), 0);
                          const rSt = r.stage === 'to_receive' ? 'Por recibir' : r.stage === 'to_ingress' ? 'Por ingresar' : 'Completo';
                          return `<div>Release <strong>${esc(r.number)}</strong> · ${esc(r.supplier)} · ${esc(rSt)} · pedidas ${rOrd} · ingresadas ${rIng}${r.importNumber ? ` · Imp ${esc(r.importNumber)}` : ''}</div>`;
                        }).join('')}
                      </div>` : '<div style="margin-top:6px;font-size:12px;color:#64748b;">Sin releases generados aún.</div>'}
                    </td></tr>` : ''}`;
                }).join('') : '<tr><td colspan="12" class="empty">Sin órdenes con los filtros seleccionados.</td></tr>'}
              </tbody>
            </table>
          </div>
          ${renderPagination(filtered.length, safePage, st.ordPerPage, 'HubViewsInvV2.setOrdPage', 'HubViewsInvV2.setOrdPerPage', 'órdenes')}
        </section>
      </main>`;
  }

  // =========================================================================
  // 4 & 5. RECEPCIÓN DE MATERIAL E INGRESOS (estructura unificada 1:1 producción)
  // =========================================================================
  function renderReleasesUnified(db, mode) {
    const isReception = mode === 'reception';
    const releases = (db.derived && db.derived.releases) || [];
    const entries = (db.derived && db.derived.entries) || [];
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((e) => e.relationship === 'own');
    const canAlmacen = FinStore.can('receiveIngress');

    const porRecibir = releases.filter((r) => r.stage === 'to_receive').length;
    const porIngresar = releases.filter((r) => r.stage === 'to_ingress').length;
    const pendientes = releases.reduce((s, r) => s + (r.lines || []).reduce((a, l) => a + Math.max(0, Number(l.ordered || 0) - Number(l.ingressed || 0)), 0), 0);
    const ingresadas = releases.reduce((s, r) => s + (r.lines || []).reduce((a, l) => a + Number(l.ingressed || 0), 0), 0);

    const stageVal = isReception ? st.recStage : st.ingStage;
    const ownerVal = isReception ? st.recOwner : st.ingOwner;
    const qVal = (isReception ? st.recQuery : st.ingQuery).trim().toLowerCase();

    const filtered = releases.filter((r) => {
      if (stageVal !== 'all' && r.stage !== stageVal) return false;
      if (ownerVal && r.owner !== ownerVal) return false;
      if (qVal) {
        const hay = [
          r.number,
          r.oc,
          r.supplier,
          r.pedimento,
          r.invoiceFolio,
          r.importNumber,
          ...(r.lines || []).map((l) => l.np)
        ].join(' ').toLowerCase();
        if (!hay.includes(qVal)) return false;
      }
      return true;
    });

    const filterPrefix = isReception ? 'rec' : 'ing';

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
              ? `<button type="button" class="upload" ${canAlmacen ? '' : 'disabled title="Tu rol actual no registra recepciones"'} onclick="HubViewsInvV2.openReceiveModal()">＋ Recibir material</button>`
              : `<button type="button" class="download" onclick="HubViewsInvV2.exportIngress()">${downloadSvg}Descargar XLSX</button>
                 <button type="button" class="download" ${canAlmacen ? '' : 'disabled'} onclick="HubViewsInvV2.openHistoricIngressModal()">＋ Carga histórica</button>
                 <button type="button" class="upload" ${canAlmacen && porIngresar ? '' : 'disabled title="Requiere releases por ingresar"'} onclick="HubViewsInvV2.openIngressModal()">＋ Ingresar a stock</button>`}
          </div>
        </header>

        ${roleBannerHtml(isReception
          ? 'Confirmar llegada en Recepción actualiza el release a "Por ingresar", recalcula vencimientos en CXP (si Fecha base = Recepción) y adjunta la evidencia en el Expediente.'
          : 'Cada ingreso crea lotes PEPS (ENT-XXXXXX) heredando proveedor, costo, moneda y tipo de cambio de la OC.')}

        <section class="purchase-summary">
          <article><span>POR RECIBIR</span><strong>${porRecibir}</strong></article>
          <article><span>POR INGRESAR</span><strong>${porIngresar}</strong></article>
          <article><span>PIEZAS PENDIENTES</span><strong>${pendientes.toLocaleString('es-MX')}</strong></article>
          <article><span>PIEZAS INGRESADAS</span><strong>${ingresadas.toLocaleString('es-MX')}</strong></article>
        </section>

        <section class="catalog-card">
          <div class="catalog-controls">
            <input id="v2-${filterPrefix}-q" class="catalog-search" type="search" placeholder="Buscar release, orden, proveedor, pedimento o número de parte" value="${esc(isReception ? st.recQuery : st.ingQuery)}" oninput="HubViewsInvV2.setRelFilter('${filterPrefix}Query', this.value)">
            <select onchange="HubViewsInvV2.setRelFilter('${filterPrefix}Stage', this.value)">
              <option value="all" ${stageVal === 'all' ? 'selected' : ''}>Todas las etapas</option>
              <option value="to_receive" ${stageVal === 'to_receive' ? 'selected' : ''}>Por recibir</option>
              <option value="to_ingress" ${stageVal === 'to_ingress' ? 'selected' : ''}>Por ingresar</option>
              <option value="complete" ${stageVal === 'complete' ? 'selected' : ''}>Completos</option>
            </select>
            <select onchange="HubViewsInvV2.setRelFilter('${filterPrefix}Owner', this.value)">
              <option value="">Todos los propietarios</option>
              ${owners.map((o) => `<option value="${esc(o.rfc)}" ${ownerVal === o.rfc ? 'selected' : ''}>${esc(o.rfc)}</option>`).join('')}
            </select>
            <span>${filtered.length} releases</span>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>RELEASE</th>
                  <th>ORDEN · PROPIETARIO</th>
                  <th>PROVEEDOR</th>
                  <th>PARTIDAS</th>
                  <th class="numeric">PEDIDAS</th>
                  <th class="numeric">INGRESADAS</th>
                  <th class="numeric">PENDIENTES</th>
                  <th>ETAPA</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length ? filtered.map((r) => {
                  const ord = FinStore.findUnifiedByFolio(db, r.oc);
                  const relEntries = entries.filter((e) => e.releaseNumber === r.number && e.status !== 'CANCELADA');
                  const hasChildren = !!r.arrivedAt || relEntries.length > 0;
                  const expKey = `${mode}_${r.id}`;
                  const isExp = st.expandedReleases[expKey] !== undefined ? !!st.expandedReleases[expKey] : (r.stage === 'complete' && !isReception);
                  const rOrdered = (r.lines || []).reduce((s, l) => s + Number(l.ordered || 0), 0);
                  const rIng = (r.lines || []).reduce((s, l) => s + Number(l.ingressed || 0), 0);
                  const rPend = Math.max(0, rOrdered - rIng);
                  const cur = ord ? ord.currency : 'MXN';
                  const tc = ord ? ord.exchangeRateMxn : 1;

                  const subRowsHtml = isExp && hasChildren ? `
                    ${r.arrivedAt ? `<tr class="entry-row">
                      <td><strong>Recepción</strong></td>
                      <td colspan="8">${esc(r.arrivedAt)} · ${esc(r.warehouse || 'AZ')} · ${esc(r.pedimento ? `Pedimento ${r.pedimento}` : (r.invoiceFolio || 'Sin folio'))}</td>
                    </tr>` : ''}
                    ${relEntries.map((e) => {
                      const avail = Number((e.stock && e.stock.AZ) || 0) + Number((e.stock && e.stock.FULL) || 0) + Number((e.stock && e.stock.DEV) || 0);
                      const wh = (e.stock && e.stock.FULL > 0 && !e.stock.AZ) ? 'FULL' : (e.stock && e.stock.DEV > 0 && !e.stock.AZ) ? 'DEV' : 'AZ';
                      return `<tr class="entry-row">
                        <td><strong>${esc(e.entryNumber)}</strong></td>
                        <td colspan="2">${esc(e.np)} · ${esc(wh)} · ${esc(e.condition || 'Nuevo')}</td>
                        <td>${esc(e.receivedAt || e.date || '—')}</td>
                        <td class="numeric">${Number(e.qtyInitial || 0).toLocaleString('es-MX')}</td>
                        <td class="numeric">
                          ${e.costMxn != null ? FinStore.moneyFmt(e.costMxn, 'MXN') : '—'}
                          ${cur !== 'MXN' ? `<small>${esc(cur)} · TC $${Number(tc).toFixed(2)}</small>` : ''}
                        </td>
                        <td colspan="2"><strong>Disponible ${avail.toLocaleString('es-MX')}</strong></td>
                        <td class="row-actions-compact">
                          <button type="button" class="fin-btn" ${canAlmacen ? '' : 'disabled'} onclick="HubViewsInvV2.openEditEntryModal(${e.id})">Editar</button>
                          <button type="button" class="fin-btn danger" ${canAlmacen ? '' : 'disabled'} onclick="HubViewsInvV2.tryDelete('entries', ${e.id}, 'Entrada PEPS')">Eliminar</button>
                        </td>
                      </tr>`;
                    }).join('')}
                  ` : '';

                  return `
                    <tr class="release-row ${isExp && hasChildren ? 'is-expanded' : ''}">
                      <td>
                        <button type="button" class="release-toggle ${hasChildren ? '' : 'is-empty'}" ${hasChildren ? `onclick="HubViewsInvV2.toggleReleaseExpand('${expKey}')"` : 'disabled'}>
                          ${chevronSvg}
                          <span><strong>${esc(r.number)}</strong><small>${esc(r.confirmedAt || '—')}</small></span>
                        </button>
                      </td>
                      <td>
                        <strong>${esc(r.oc || 'Histórico')}</strong>
                        <small>${esc(r.owner || '—')}</small>
                        ${ord ? `<div style="margin-top:3px;"><span class="fin-type-pill">${esc(ord.dueBase)} + ${ord.creditDays}d</span> <span class="fin-badge ${ord.fin.finClass}">${esc(ord.fin.finStatus)}</span></div>` : ''}
                      </td>
                      <td>
                        <strong>${esc(r.supplier || '—')}</strong>
                        ${r.importNumber ? `<small>Imp: ${esc(r.importNumber)}</small>` : ''}
                      </td>
                      <td>
                        <div class="part-skus-col">
                          ${(r.lines || []).slice(0, 3).map((l) => `<span>${esc(l.np)}</span>`).join('')}
                          ${(r.lines || []).length > 3 ? `<small style="margin:0;">+${r.lines.length - 3} más</small>` : ''}
                        </div>
                      </td>
                      <td class="numeric"><strong>${rOrdered.toLocaleString('es-MX')}</strong></td>
                      <td class="numeric">${rIng.toLocaleString('es-MX')}</td>
                      <td class="numeric"><strong>${rPend.toLocaleString('es-MX')}</strong></td>
                      <td>${stageBadgeHtml(r.stage)}</td>
                      <td class="row-actions-compact">
                        ${isReception && r.stage === 'to_receive' ? `<button type="button" class="fin-btn primary" ${canAlmacen ? '' : 'disabled'} onclick="HubViewsInvV2.openReceiveModal(${r.id})">Recibir</button>` : ''}
                        ${isReception && r.stage === 'to_ingress' ? `<button type="button" class="fin-btn success" onclick="HubAppV2.go('/inventario/ingresos')">Ir a Ingresos →</button>` : ''}
                        ${!isReception && r.stage === 'to_ingress' ? `<button type="button" class="fin-btn primary" ${canAlmacen ? '' : 'disabled'} onclick="HubViewsInvV2.openIngressModal(${r.id})">Ingresar</button>` : ''}
                        ${!isReception && r.stage === 'to_ingress' ? `<button type="button" class="fin-btn" ${canAlmacen ? '' : 'disabled'} onclick="HubViewsInvV2.tryRemoveReception(${r.id})">Quitar recepción</button>` : ''}
                        ${ord ? `<button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(ord.folio)}')">Expediente</button>` : ''}
                      </td>
                    </tr>
                    ${subRowsHtml}`;
                }).join('') : '<tr><td colspan="9" class="empty">Sin releases con los filtros seleccionados.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  function renderRecepcion(db) {
    return renderReleasesUnified(db, 'reception');
  }

  function renderIngresos(db) {
    return renderReleasesUnified(db, 'ingress');
  }

  // =========================================================================
  // MODALES Y ACCIONES REALES (ALINEADAS CON HubDB.actions Y FinStore.actions)
  // =========================================================================
  function submitBaseListing(tabName, form) {
    const fd = new FormData(form);
    const col1 = String(fd.get('col1') || '').trim();
    const col2 = String(fd.get('col2') || '').trim();
    const col3 = String(fd.get('col3') || '').trim();
    const col4 = String(fd.get('col4') || '').trim();

    if (st.editingListing && st.editingListing.tab === tabName && HubDB.actions.updateListing) {
      const id = st.editingListing.id;
      if (tabName === 'Entidades fiscales') {
        HubDB.actions.updateListing(tabName, id, { rfc: col1.toUpperCase(), name: col2, relationship: col3 || 'own' });
      } else if (tabName === 'Almacenes') {
        HubDB.actions.updateListing(tabName, id, { code: col1.toUpperCase(), name: col2 });
      }
      st.editingListing = null;
      HubAppV2.render();
      return;
    }

    if (HubDB.actions && HubDB.actions.addListing) {
      HubDB.actions.addListing(tabName, { col1, col2, col3, col4 });
    }
    form.reset();
  }

  function tryDelete(entityType, id, label) {
    const check = HubDB.checkDelete ? HubDB.checkDelete(entityType, id) : { canDelete: true };
    if (check && !check.canDelete) {
      HubViews.showModal(
        `No se puede eliminar (${label})`,
        `<p style="margin-top:0;color:#b93636;font-size:13px;"><strong>Integridad referencial:</strong> ${esc(check.reason || 'Este registro tiene movimientos o documentos dependientes.')}</p>
         <div style="display:flex;justify-content:flex-end;"><button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove()">Entendido</button></div>`
      );
      return;
    }
    if (entityType === 'fiscalEntities') HubDB.actions.deleteListing('Entidades fiscales', id);
    else if (entityType === 'suppliers') HubDB.actions.deleteListing('Proveedores', id);
    else if (entityType === 'warehouses') HubDB.actions.deleteListing('Almacenes', id);
    else if (entityType === 'importNumbers') HubDB.actions.deleteListing('Números de importación', id);
    else if (entityType === 'parts') HubDB.actions.deletePart(id);
    else if (entityType === 'entries') HubDB.actions.deleteEntry(id);
    else if (entityType === 'orders') HubDB.actions.deleteOrder(id);
  }

  function tryRemoveReception(releaseId) {
    const check = HubDB.checkDelete ? HubDB.checkDelete('receptions', releaseId) : { canDelete: true };
    if (check && !check.canDelete) {
      HubViews.showModal(
        'No se puede quitar la recepción',
        `<p style="margin-top:0;color:#b93636;font-size:13px;">${esc(check.reason || 'Este release ya tiene entradas PEPS registradas.')}</p>
         <div style="display:flex;justify-content:flex-end;"><button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove()">Entendido</button></div>`
      );
      return;
    }
    if (HubDB.actions && HubDB.actions.removeReception) {
      HubDB.actions.removeReception(releaseId);
    }
  }

  function handleUploadPartsFile(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    HubViews.showModal(
      'Subir archivo de Números de parte',
      `<p style="margin-top:0;font-size:13px;color:#334155;">Archivo seleccionado: <strong>${esc(file.name)}</strong>. En producción este control valida encabezados (Número de parte, OEM, Descripción, Categoría, Unidad) y actualiza o da de alta claves en lote.</p>
       <div style="display:flex;justify-content:flex-end;"><button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove()">Entendido</button></div>`
    );
    input.value = '';
  }

  function openNewPartModal(editNp) {
    const db = HubDB.state;
    const existing = editNp ? ((db.derived && db.derived.numerosDeParte) || []).find((p) => p.np === editNp) : null;
    const m = existing ? FinStore.getPartMeta(existing.np) : { purchaseCategory: 'Material directo', ivaRate: 16, hasBoxLiters: false, litersPerBox: 12 };
    const isEdit = !!existing;

    HubViews.showModal(
      isEdit ? `Editar número de parte · ${existing.np}` : 'Nuevo número de parte',
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitNewPartForm(this, ${isEdit ? 'true' : 'false'});">
        <div class="fin-form-grid">
          <label>Número de parte *<input name="np" required placeholder="Ej. OMF-099" value="${esc(existing ? existing.np : '')}" ${isEdit ? 'readonly' : ''}></label>
          <label>OEM number<input name="oem" placeholder="Ej. 31726-1XF99" value="${esc(existing ? (existing.oem || '') : '')}"></label>
          <label class="full">Descripción *<input name="desc" required placeholder="Descripción completa" value="${esc(existing ? (existing.desc || '') : '')}"></label>
          <label>Categoría<input name="cat" placeholder="Ej. FILTRO CARTUCHO" value="${esc(existing ? (existing.cat || '') : '')}"></label>
          <label>Unidad<input name="unit" value="${esc(existing ? (existing.unit || 'PZA') : 'PZA')}"></label>
        </div>
        <div class="fin-section-box">
          <h4>Configuración de compra (Etapa 2)</h4>
          <div class="fin-form-grid">
            <label>Categoría de compra
              <select name="purchaseCategory">
                ${['Material directo', 'Material indirecto', 'Importación'].map((c) => `<option value="${c}" ${m.purchaseCategory === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </label>
            <label>IVA aplicable
              <select name="ivaRate">
                ${[16, 8, 0].map((r) => `<option value="${r}" ${Number(m.ivaRate) === r ? 'selected' : ''}>${r}%</option>`).join('')}
              </select>
            </label>
            <label class="full" style="flex-direction:row;align-items:center;gap:8px;">
              <input type="checkbox" name="hasBoxLiters" ${m.hasBoxLiters ? 'checked' : ''} onchange="document.getElementById('v2-np-lpb').style.display=this.checked?'flex':'none'">
              Presentación en caja y litros (habilita equivalencia por litro)
            </label>
            <label id="v2-np-lpb" style="display:${m.hasBoxLiters ? 'flex' : 'none'};">Litros por caja<input name="litersPerBox" type="number" step="0.5" min="1" value="${m.litersPerBox || 12}"></label>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar</button>
        </div>
      </form>`
    );
  }

  function submitNewPartForm(form, isEdit) {
    const fd = new FormData(form);
    const np = String(fd.get('np') || '').trim().toUpperCase();
    if (!np) return;
    if (HubDB.actions && HubDB.actions.savePart) {
      const res = HubDB.actions.savePart(
        {
          np,
          oem: String(fd.get('oem') || '').trim(),
          desc: String(fd.get('desc') || '').trim(),
          cat: String(fd.get('cat') || '').trim(),
          unit: String(fd.get('unit') || 'PZA').trim()
        },
        !!isEdit
      );
      if (res && !res.ok) {
        alert(res.error || 'No se pudo guardar el número de parte.');
        return;
      }
    }
    const hasBoxLiters = !!fd.get('hasBoxLiters');
    FinStore.actions.savePartMeta(np, {
      purchaseCategory: fd.get('purchaseCategory'),
      ivaRate: Number(fd.get('ivaRate') || 0),
      hasBoxLiters,
      litersPerBox: hasBoxLiters ? Number(fd.get('litersPerBox') || 12) : null
    });
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function openSupplierModal(supplierName) {
    const db = HubDB.state;
    const existing = supplierName ? FinStore.getAllSuppliers(db).find((s) => s.name === supplierName) : null;
    const f = existing ? existing.fin : {};
    const readOnly = !FinStore.can('editSuppliersFin');

    HubViews.showModal(
      existing ? `Proveedor: ${existing.name}` : 'Nuevo proveedor (datos financieros)',
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.saveSupplierForm(this, '${esc(supplierName || '')}');">
        <div class="fin-form-grid">
          <label>Nombre comercial *<input name="commercialName" required value="${esc(f.commercialName || (existing && existing.name) || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label>Razón social *<input name="legalName" required value="${esc(f.legalName || (existing && existing.name) || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label>ID Fiscal / RFC *<input name="taxId" required value="${esc((existing && existing.taxId) || '')}" ${existing || readOnly ? 'disabled' : ''}></label>
          <label>Origen<select name="origin" ${existing || readOnly ? 'disabled' : ''}>
            <option value="Nacional" ${(existing && existing.origin === 'Nacional') ? 'selected' : ''}>Nacional</option>
            <option value="Internacional" ${(existing && existing.origin === 'Internacional') ? 'selected' : ''}>Internacional</option>
          </select></label>
          <label>Moneda por defecto<select name="defaultCurrency" ${readOnly ? 'disabled' : ''}>
            ${['MXN', 'USD', 'EUR', 'CNY'].map((c) => `<option value="${c}" ${(f.defaultCurrency || 'MXN') === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select></label>
          <label>Condición de pago<select name="paymentCondition" ${readOnly ? 'disabled' : ''}>
            ${['Contado', 'Crédito', 'Anticipo + saldo', 'Tarjeta'].map((c) => `<option value="${c}" ${(f.paymentCondition || 'Crédito') === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select></label>
          <label>Días de crédito<input name="creditDays" type="number" min="0" value="${Number(f.creditDays || 0)}" ${readOnly ? 'disabled' : ''}></label>
          <label>% Anticipo pactado<input name="advancePct" type="number" min="0" max="100" value="${Number(f.advancePct || 0)}" ${readOnly ? 'disabled' : ''}></label>
          <label>Fecha base de vencimiento<select name="dueBase" ${readOnly ? 'disabled' : ''}>
            ${['Emisión', 'Factura', 'Recepción', 'Otra'].map((b) => `<option value="${b}" ${(f.dueBase || 'Factura') === b ? 'selected' : ''}>${b}</option>`).join('')}
          </select></label>
          <label>Contacto<input name="contact" value="${esc(f.contact || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label>Teléfono<input name="phone" value="${esc(f.phone || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label>Correo de pagos<input name="paymentEmail" type="email" value="${esc(f.paymentEmail || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label class="full">Dirección<input name="address" value="${esc(f.address || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label class="full">Datos bancarios / CLABE / SWIFT<input name="bankClabe" value="${esc(f.bankClabe || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label class="full">Notas de condiciones<textarea name="notes" ${readOnly ? 'disabled' : ''}>${esc(f.notes || '')}</textarea></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cerrar</button>
          ${readOnly ? '' : '<button type="submit" class="fin-btn primary">Guardar proveedor</button>'}
        </div>
      </form>`
    );
  }

  function saveSupplierForm(form, existingName) {
    const fd = new FormData(form);
    const finData = {
      commercialName: fd.get('commercialName'),
      legalName: fd.get('legalName'),
      defaultCurrency: fd.get('defaultCurrency'),
      paymentCondition: fd.get('paymentCondition'),
      creditDays: Number(fd.get('creditDays') || 0),
      advancePct: Number(fd.get('advancePct') || 0),
      dueBase: fd.get('dueBase'),
      contact: fd.get('contact'),
      phone: fd.get('phone'),
      paymentEmail: fd.get('paymentEmail'),
      address: fd.get('address'),
      bankClabe: fd.get('bankClabe'),
      notes: fd.get('notes')
    };
    if (existingName) {
      FinStore.actions.saveSupplierMeta(existingName, finData);
    } else {
      const name = String(fd.get('commercialName') || '').toUpperCase();
      FinStore.actions.addExtraSupplier(
        { taxId: fd.get('taxId'), name, origin: fd.get('origin'), terms: `${finData.paymentCondition} ${finData.creditDays}d` },
        finData
      );
    }
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function openEditImportModal(impNum) {
    const m = FinStore.getImportMeta(impNum);
    HubViews.showModal(
      `Editar datos logísticos y financieros · Importación ${impNum}`,
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.saveImportForm(this, '${esc(impNum)}');">
        <div class="fin-form-grid">
          <label>País de origen<input name="originCountry" value="${esc(m.originCountry)}"></label>
          <label>Incoterm<input name="incoterm" value="${esc(m.incoterm)}"></label>
          <label>Agente aduanal<input name="customsBroker" value="${esc(m.customsBroker)}"></label>
          <label>Tipo de cambio MXN<input name="exchangeRateMxn" type="number" step="0.01" value="${Number(m.exchangeRateMxn || 19.85)}"></label>
          <label>Gastos aduanales estimados (MXN)<input name="estimatedCustomsMxn" type="number" step="0.01" value="${Number(m.estimatedCustomsMxn || 0)}"></label>
          <label class="full">Detalle de transporte / aduana<textarea name="transportDetail">${esc(m.transportDetail || '')}</textarea></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar cambios</button>
        </div>
      </form>`
    );
  }

  function saveImportForm(form, impNum) {
    const fd = new FormData(form);
    FinStore.actions.saveImportMeta(impNum, {
      originCountry: fd.get('originCountry'),
      incoterm: fd.get('incoterm'),
      customsBroker: fd.get('customsBroker'),
      exchangeRateMxn: Number(fd.get('exchangeRateMxn') || 19.85),
      estimatedCustomsMxn: Number(fd.get('estimatedCustomsMxn') || 0),
      transportDetail: fd.get('transportDetail')
    });
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function openImportSummaryModal(impNum) {
    const db = HubDB.state;
    const m = FinStore.getImportMeta(impNum);
    const linked = FinStore.getAllUnifiedOrders(db).filter((o) => o.importNumber === impNum);
    HubViews.showModal(
      `Importación ${impNum} — Órdenes y pagos vinculados`,
      `<div class="fin-exp-summary-grid">
        <div class="fin-exp-kv"><span>ORIGEN / INCOTERM</span><strong>${esc(m.originCountry)} · ${esc(m.incoterm)}</strong></div>
        <div class="fin-exp-kv"><span>AGENTE ADUANAL</span><strong>${esc(m.customsBroker || '—')}</strong></div>
        <div class="fin-exp-kv"><span>TIPO DE CAMBIO REF.</span><strong>$${Number(m.exchangeRateMxn || 0).toFixed(2)} MXN</strong></div>
        <div class="fin-exp-kv"><span>GASTOS ADUANALES EST.</span><strong>${FinStore.moneyFmt(m.estimatedCustomsMxn, 'MXN')}</strong></div>
      </div>
      <p style="font-size:12.5px;color:#475569;margin-top:0;">${esc(m.transportDetail || '')}</p>
      <div class="table-wrap">
        <table style="width:100%;font-size:12.5px;">
          <thead><tr><th>FOLIO</th><th>TIPO</th><th>PROVEEDOR</th><th>TOTAL</th><th>PAGADO</th><th>ESTATUS CXP</th><th></th></tr></thead>
          <tbody>
            ${linked.length ? linked.map((o) => `<tr>
              <td><strong>${esc(o.folio)}</strong></td>
              <td>${typePill(o.category)}</td>
              <td>${esc(o.supplier)}</td>
              <td><strong>${FinStore.moneyFmt(o.total, o.currency)} ${o.currency}</strong></td>
              <td>${FinStore.moneyFmt(o.fin.paid, o.currency)} ${o.currency}</td>
              <td><span class="fin-badge ${o.fin.finClass}">${esc(o.fin.finStatus)}</span></td>
              <td><button type="button" class="fin-btn primary" onclick="HubViewsFin.openExpediente('${esc(o.folio)}')">Expediente</button></td>
            </tr>`).join('') : '<tr><td colspan="7" class="empty">Sin órdenes o pagos vinculados aún.</td></tr>'}
          </tbody>
        </table>
      </div>
      <div style="margin-top:12px;font-size:11.5px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;padding:8px 10px;border-radius:8px;">
        <strong>Regla multimoneda:</strong> los totales en USD (mercancía) y MXN (gastos aduanales / fletes) se muestran en su moneda original sin conversión automática.
      </div>`,
      'fin-modal-wide'
    );
  }

  function openPartDetailModal(np) {
    const db = HubDB.state;
    const part = ((db.derived && db.derived.numerosDeParte) || []).find((p) => p.np === np) || { np, desc: '' };
    const m = FinStore.getPartMeta(np);
    const prices = FinStore.getLatestPricesByPart(np);
    const stock = getStockByPart(db, np);
    const recipes = ((db.derived && db.derived.recetas) || []).filter((r) =>
      JSON.stringify(r).toUpperCase().includes(String(np).toUpperCase())
    );

    HubViews.showModal(
      `${part.np}`,
      `<div class="fin-exp-kv" style="margin-bottom:10px;">
        <span>DESCRIPCIÓN</span>
        <strong>${esc(part.desc || '—')}</strong>
      </div>
      <div class="fin-exp-summary-grid">
        <div class="fin-exp-kv"><span>OEM NUMBER</span><strong>${esc(part.oem || '—')}</strong></div>
        <div class="fin-exp-kv"><span>CATEGORÍA · UNIDAD</span><strong>${esc(part.cat || '—')} · ${esc(part.unit || 'PZA')}</strong></div>
        <div class="fin-exp-kv"><span>EXISTENCIA TOTAL</span><strong>${stock.total.toLocaleString('es-MX')}</strong></div>
        <div class="fin-exp-kv"><span>POR ALMACÉN</span><strong>AZ ${stock.AZ} · FULL ${stock.FULL} · DEV ${stock.DEV}</strong></div>
        <div class="fin-exp-kv"><span>RITMO 1M / 3M / 6M / 12M</span><strong>${esc(part.r1 || 0)} / ${esc(part.r3 || 0)} / ${esc(part.r6 || 0)} / ${esc(part.r12 || 0)}</strong></div>
        ${!global.HubRoles || HubRoles.allows('recipeRead') ? `<div class="fin-exp-kv"><span>RECETAS QUE LO USAN</span><strong>${recipes.length}</strong></div>` : ''}
        <div class="fin-exp-kv"><span>CATEGORÍA COMPRA · IVA</span><strong>${esc(m.purchaseCategory)} · ${m.ivaRate}%</strong></div>
        <div class="fin-exp-kv"><span>PRESENTACIÓN</span><strong>${m.hasBoxLiters ? `Caja (${m.litersPerBox || 12} L)` : esc(part.unit || 'PZA')}</strong></div>
      </div>
      <p style="font-size:11.5px;color:#64748b;margin:0 0 12px;">Ritmo = (salidas de venta − devoluciones) de los últimos 30, 90, 180 y 365 días ÷ 1, 3, 6 y 12. El detalle de entradas y su trazabilidad está en Existencias.</p>
      <div class="fin-section-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h4 style="margin:0;">Precios vigentes por proveedor (solo lectura)</h4>
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove(); HubViewsFin.openComparatorForPart('${esc(np)}');">Comparar en Precios ↗</button>
        </div>
        ${prices.length ? `<table style="width:100%;font-size:12.5px;">
          <thead><tr><th>PROVEEDOR</th><th>PARTE PROV.</th><th>PRECIO SIN IVA</th><th>PRESENTACIÓN</th><th>VIGENTE DESDE</th></tr></thead>
          <tbody>
            ${prices.map((pr) => `<tr>
              <td><strong>${esc(pr.supplier)}</strong></td>
              <td>${esc(pr.supplierPart || '—')}</td>
              <td><strong>${FinStore.moneyFmt(pr.priceExVat, pr.currency)} ${pr.currency}</strong></td>
              <td>${esc(pr.presentation)}</td>
              <td>${esc(pr.validFrom)}</td>
            </tr>`).join('')}
          </tbody>
        </table>` : '<p style="font-size:12.5px;color:#64748b;margin:0;">Sin vigencias registradas para esta parte.</p>'}
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
        <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cerrar</button>
        <button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove(); HubAppV2.go('/inventario/existencias');">Ver en Existencias</button>
      </div>`,
      'fin-modal-wide'
    );
  }

  // --- NUEVA ORDEN DE COMPRA (multi-partida + OC/OP + condiciones financieras) ---
  function buildOrderLineRowHtml(parts, idx) {
    return `
      <tr class="v2-oc-line-row" data-idx="${idx}">
        <td>
          <select name="line_np_${idx}" onchange="HubViewsInvV2.suggestLinePrice(${idx})" style="width:100%;padding:6px 8px;border:1px solid #d7e0eb;border-radius:6px;font-size:12.5px;">
            ${parts.map((p) => `<option value="${esc(p.np)}">${esc(p.np)} · ${esc((p.desc || '').slice(0, 38))}</option>`).join('')}
          </select>
        </td>
        <td><input name="line_qty_${idx}" type="number" min="1" value="50" oninput="HubViewsInvV2.recalcOrderModalTotal()" style="width:86px;padding:6px 8px;border:1px solid #d7e0eb;border-radius:6px;text-align:right;"></td>
        <td><input name="line_cost_${idx}" type="number" step="0.01" min="0" value="132.00" oninput="HubViewsInvV2.recalcOrderModalTotal()" style="width:110px;padding:6px 8px;border:1px solid #d7e0eb;border-radius:6px;text-align:right;"></td>
        <td class="numeric" id="v2-line-imp-${idx}" style="font-weight:700;">$6,600.00</td>
        <td>${idx > 0 ? `<button type="button" class="fin-btn danger" onclick="this.closest('tr').remove(); HubViewsInvV2.recalcOrderModalTotal();">✕</button>` : ''}</td>
      </tr>`;
  }

  function openNewOrderModal(preset) {
    const db = HubDB.state;
    const suppliers = FinStore.getAllSuppliers(db);
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((e) => e.relationship === 'own');
    const rawParts = (db.derived && db.derived.numerosDeParte) || [];
    const pricedNps = Array.from(new Set((FinStore.state.priceHistory || []).map((h) => h.np)));
    const byNp = {};
    rawParts.forEach((p) => { byNp[p.np] = p; });
    const parts = [
      ...pricedNps.map((np) => byNp[np] || { np, desc: 'Parte con precio vigente' }),
      ...rawParts.filter((p) => !pricedNps.includes(p.np)).slice(0, 180)
    ];
    const imports = (db.derived && db.derived.importNumbers) || [];
    window.__v2OrderLineSeq = 1;

    HubViews.showModal(
      'Nueva orden de compra',
      `<form id="v2-new-oc-form" onsubmit="event.preventDefault(); HubViewsInvV2.submitNewOrderForm(this);">
        <div class="order-series" style="margin-bottom:6px;">
          <label class="checkbox-line" style="flex-direction:row;"><input type="checkbox" name="withOc" checked> Orden de compra (OC)</label>
          <label class="checkbox-line" style="flex-direction:row;"><input type="checkbox" name="withOp"> Orden de pago (OP)</label>
        </div>
        <p style="font-size:12px;color:#60718a;margin:0 0 12px;">Marca al menos una. El HUB asigna el número consecutivo al guardar (OC-000001, OP-000001) en estatus <strong>Borrador</strong> (sin compromiso en CXP hasta autorizarse).</p>

        <div class="fin-form-grid">
          <label>Tipo de orden *
            <select name="orderType" onchange="document.getElementById('v2-imp-block').style.display = this.value === 'Importación' ? 'block' : 'none'">
              <option value="Material directo">Material directo</option>
              <option value="Importación">Importación</option>
            </select>
          </label>
          <label>Propietario *
            <select name="owner" required>
              ${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)} · ${esc(o.name)}</option>`).join('')}
            </select>
          </label>
          <label>Proveedor previsto (opcional — precarga condiciones)
            <select name="supplier" onchange="HubViewsInvV2.onNewOrderSupplierChange(this.value)">
              <option value="">Sin definir</option>
              ${preset && preset.supplier && !suppliers.some((s) => s.name === preset.supplier) ? `<option value="${esc(preset.supplier)}">${esc(preset.supplier)}</option>` : ''}
              ${suppliers.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('')}
            </select>
          </label>
          <label>Moneda *
            <select name="currency" id="v2-oc-cur" onchange="HubViewsInvV2.recalcOrderModalTotal()">
              <option value="MXN">MXN</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="CNY">CNY</option>
            </select>
          </label>
          <label>Condición de pago
            <select name="paymentCondition" id="v2-oc-cond">
              <option value="Crédito">Crédito</option><option value="Contado">Contado</option><option value="Anticipo + saldo">Anticipo + saldo</option><option value="Tarjeta">Tarjeta</option>
            </select>
          </label>
          <label>Días de crédito / Fecha base
            <div style="display:flex;gap:6px;">
              <input name="creditDays" id="v2-oc-days" type="number" min="0" value="15" style="width:45%;">
              <select name="dueBase" id="v2-oc-base" style="width:55%;">
                <option value="Factura">Factura</option><option value="Recepción">Recepción</option><option value="Emisión">Emisión</option><option value="Otra">Otra</option>
              </select>
            </div>
          </label>
          <label>IVA (%) / Entrega estimada
            <div style="display:flex;gap:6px;">
              <select name="ivaRate" style="width:45%;"><option value="16">IVA 16%</option><option value="8">IVA 8%</option><option value="0">IVA 0%</option></select>
              <input name="etaDate" type="date" value="${FinStore.isoOffset(15)}" style="width:55%;">
            </div>
          </label>
          <label>Notas<input name="notes" placeholder="Observaciones de compra"></label>
        </div>

        <div id="v2-imp-block" class="fin-section-box" style="display:none;">
          <h4>Bloque de importación</h4>
          <div class="fin-form-grid">
            <label>Número de importación
              <select name="importNumber">
                <option value="">Sin definir</option>
                ${imports.map((im) => `<option value="${esc(im.number)}">${esc(im.number)} · ${esc(im.description)}</option>`).join('')}
              </select>
            </label>
            <label>Incoterm<input name="incoterm" value="FOB Ningbo"></label>
            <label>% Anticipo<input name="advancePct" type="number" min="0" max="100" value="30"></label>
            <label>Tipo de cambio MXN (informativo)<input name="exchangeRateMxn" type="number" step="0.01" value="19.85"></label>
          </div>
        </div>

        <div class="fin-section-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <h4 style="margin:0;">Partidas (autocompleta precio vigente del comparador)</h4>
            <button type="button" class="fin-btn" onclick="HubViewsInvV2.addOrderModalLine()">＋ Agregar partida</button>
          </div>
          <div class="table-wrap">
            <table style="width:100%;font-size:12px;">
              <thead>
                <tr>
                  <th>NÚMERO DE PARTE *</th>
                  <th class="numeric">CANTIDAD AUTORIZADA *</th>
                  <th class="numeric">COSTO NETO *</th>
                  <th class="numeric">IMPORTE</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="v2-oc-lines-body">
                ${buildOrderLineRowHtml(parts, 0)}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="3" style="text-align:right;font-weight:700;padding-top:8px;">Subtotal estimado:</td>
                  <td class="numeric" id="v2-oc-subtotal" style="font-weight:800;padding-top:8px;">$6,600.00</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div id="v2-oc-price-hint" style="font-size:11.5px;color:#13954d;margin-top:6px;"></div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar orden</button>
        </div>
      </form>`,
      'fin-modal-wide'
    );
    setTimeout(() => {
      if (preset) {
        const form = document.getElementById('v2-new-oc-form');
        if (form) {
          if (preset.supplier) {
            const supSel = form.querySelector('select[name="supplier"]');
            if (supSel) { supSel.value = preset.supplier; onNewOrderSupplierChange(preset.supplier); }
          }
          if (preset.currency) {
            const curSel = document.getElementById('v2-oc-cur');
            if (curSel) curSel.value = preset.currency;
          }
          if (preset.np) {
            const npSel = form.querySelector('select[name="line_np_0"]');
            if (npSel) npSel.value = preset.np;
          }
          if (preset.qty) {
            const qtyIn = form.querySelector('input[name="line_qty_0"]');
            if (qtyIn) qtyIn.value = preset.qty;
          }
          if (preset.unitCost != null) {
            const costIn = form.querySelector('input[name="line_cost_0"]');
            if (costIn) costIn.value = preset.unitCost;
          }
          recalcOrderModalTotal();
          return;
        }
      }
      suggestLinePrice(0);
    }, 30);
  }

  function addOrderModalLine() {
    const tbody = document.getElementById('v2-oc-lines-body');
    if (!tbody) return;
    const parts = ((HubDB.state.derived && HubDB.state.derived.numerosDeParte) || []).slice(0, 120);
    const idx = window.__v2OrderLineSeq++;
    tbody.insertAdjacentHTML('beforeend', buildOrderLineRowHtml(parts, idx));
    suggestLinePrice(idx);
  }

  function onNewOrderSupplierChange(supName) {
    const sup = FinStore.getAllSuppliers(HubDB.state).find((s) => s.name === supName);
    if (!sup || !sup.fin) return;
    const cur = document.getElementById('v2-oc-cur');
    const cond = document.getElementById('v2-oc-cond');
    const days = document.getElementById('v2-oc-days');
    const base = document.getElementById('v2-oc-base');
    if (cur) cur.value = sup.fin.defaultCurrency || 'MXN';
    if (cond) cond.value = sup.fin.paymentCondition || 'Crédito';
    if (days) days.value = sup.fin.creditDays || 0;
    if (base) base.value = sup.fin.dueBase || 'Factura';
    document.querySelectorAll('.v2-oc-line-row').forEach((tr) => suggestLinePrice(Number(tr.dataset.idx)));
  }

  function suggestLinePrice(idx) {
    const form = document.getElementById('v2-new-oc-form');
    if (!form) return;
    const npEl = form.querySelector(`select[name="line_np_${idx}"]`);
    const costEl = form.querySelector(`input[name="line_cost_${idx}"]`);
    const supEl = form.querySelector('select[name="supplier"]');
    if (!npEl || !costEl) return;
    const pr = FinStore.getLatestPrice(npEl.value, supEl ? supEl.value : '') || FinStore.getLatestPrice(npEl.value);
    const hint = document.getElementById('v2-oc-price-hint');
    if (pr) {
      costEl.value = pr.priceExVat;
      if (hint) hint.textContent = `Precio vigente sugerido para ${npEl.value} (${pr.supplier}, desde ${pr.validFrom}): ${FinStore.moneyFmt(pr.priceExVat, pr.currency)} ${pr.currency}`;
    }
    recalcOrderModalTotal();
  }

  function recalcOrderModalTotal() {
    const form = document.getElementById('v2-new-oc-form');
    if (!form) return;
    const cur = (document.getElementById('v2-oc-cur') || {}).value || 'MXN';
    let sum = 0;
    form.querySelectorAll('.v2-oc-line-row').forEach((tr) => {
      const idx = tr.dataset.idx;
      const qty = Number((form.querySelector(`input[name="line_qty_${idx}"]`) || {}).value || 0);
      const cost = Number((form.querySelector(`input[name="line_cost_${idx}"]`) || {}).value || 0);
      const imp = qty * cost;
      sum += imp;
      const cell = document.getElementById(`v2-line-imp-${idx}`);
      if (cell) cell.textContent = FinStore.moneyFmt(imp, cur);
    });
    const sub = document.getElementById('v2-oc-subtotal');
    if (sub) sub.textContent = `${FinStore.moneyFmt(sum, cur)} ${cur}`;
  }

  function submitNewOrderForm(form) {
    const fd = new FormData(form);
    const withOc = !!fd.get('withOc');
    const withOp = !!fd.get('withOp');
    if (!withOc && !withOp) {
      alert('Marca al menos Orden de compra (OC) u Orden de pago (OP).');
      return;
    }
    const lines = [];
    form.querySelectorAll('.v2-oc-line-row').forEach((tr) => {
      const idx = tr.dataset.idx;
      const np = fd.get(`line_np_${idx}`);
      const qty = Number(fd.get(`line_qty_${idx}`) || 0);
      const unitCost = Number(fd.get(`line_cost_${idx}`) || 0);
      if (np && qty > 0) {
        const pm = FinStore.getPartMeta(np);
        lines.push({
          np,
          authorized: qty,
          costMxn: unitCost,
          ordered: 0,
          closedShort: 0,
          boxCount: pm.hasBoxLiters && pm.litersPerBox ? Math.round((qty / pm.litersPerBox) * 10) / 10 : null,
          litersPerBox: pm.litersPerBox || null
        });
      }
    });
    if (!lines.length) {
      alert('Agrega al menos una partida con cantidad mayor a 0.');
      return;
    }
    FinStore.actions.createInvOrder({
      withOc,
      withOp,
      orderType: fd.get('orderType'),
      owner: fd.get('owner'),
      supplier: fd.get('supplier') || 'Sin proveedor previsto',
      area: 'Compras / Inventario',
      currency: fd.get('currency'),
      etaDate: fd.get('etaDate'),
      paymentCondition: fd.get('paymentCondition'),
      creditDays: Number(fd.get('creditDays') || 0),
      dueBase: fd.get('dueBase'),
      discountPct: 0,
      ivaRate: Number(fd.get('ivaRate') || 0),
      importNumber: fd.get('importNumber') || '',
      incoterm: fd.get('incoterm') || '',
      advancePct: Number(fd.get('advancePct') || 0),
      exchangeRateMxn: Number(fd.get('exchangeRateMxn') || 1),
      shippingCost: 0,
      otherCosts: 0,
      notes: fd.get('notes') || '',
      lines
    });
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  // --- AMPLIAR ORDEN (producción) ---
  function openAmendOrderModal(folio) {
    const ord = FinStore.findUnifiedByFolio(HubDB.state, folio);
    if (!ord) return;
    const parts = ((HubDB.state.derived && HubDB.state.derived.numerosDeParte) || []).slice(0, 120);
    HubViews.showModal(
      `Ampliar · ${ord.folio}`,
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitAmendOrderForm(this, '${esc(ord.folio)}');">
        <p style="margin-top:0;font-size:12.5px;color:#60718a;">Agrega partidas nuevas. Las partidas anteriores no se modifican.</p>
        <div class="fin-form-grid">
          <label class="full">Número de parte *
            <select name="np">${parts.map((p) => `<option value="${esc(p.np)}">${esc(p.np)} · ${esc((p.desc || '').slice(0, 48))}</option>`).join('')}</select>
          </label>
          <label>Cantidad autorizada *<input name="qty" type="number" min="1" required value="20"></label>
          <label>Costo neto (${esc(ord.currency)}) *<input name="cost" type="number" step="0.01" min="0" required value="120.00"></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Agregar partidas</button>
        </div>
      </form>`
    );
  }

  function submitAmendOrderForm(form, folio) {
    const db = HubDB.state;
    const ord = FinStore.findUnifiedByFolio(db, folio);
    if (!ord) return;
    const fd = new FormData(form);
    const newLines = [{ np: fd.get('np'), authorized: Number(fd.get('qty') || 1), costMxn: Number(fd.get('cost') || 0) }];
    FinStore.actions.freezePlanned(folio);
    if (isBaseOrder(db, ord) && HubDB.actions.amendOrder) {
      HubDB.actions.amendOrder(ord.rawOrder.id, newLines);
    } else {
      FinStore.actions.amendExtraOrder(folio, newLines);
    }
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  // --- COSTOS DE ORDEN (producción) ---
  function openCostsModal(folio) {
    const ord = FinStore.findUnifiedByFolio(HubDB.state, folio);
    if (!ord) return;
    if (ord.fin.isCommitted) return HubViewsFin.openAdjustModal(folio);
    HubViews.showModal(
      `Costos · ${ord.folio}`,
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitCostsForm(this, '${esc(ord.folio)}');">
        <p style="margin-top:0;font-size:12.5px;color:#60718a;">Puedes editar costos unitarios (${esc(ord.currency)}) antes de autorizar la orden. Al llegar la factura / en etapa <strong>Recibida</strong> se valida lo realmente recibido y cuánto costó mediante <strong>«✎ Ajustar real»</strong>.</p>
        <div class="table-wrap">
          <table style="width:100%;font-size:12.5px;">
            <thead><tr><th>PARTIDA</th><th class="numeric">AUTORIZADAS</th><th class="numeric">COSTO ACTUAL</th><th class="numeric">COSTO NETO (${esc(ord.currency)}) *</th></tr></thead>
            <tbody>
              ${ord.lines.map((l, i) => `<tr>
                <td><strong>${esc(l.np)}</strong></td>
                <td class="numeric">${l.authorized}</td>
                <td class="numeric">${FinStore.moneyFmt(l.unitCost, ord.currency)}</td>
                <td class="numeric"><input name="cost_${i}" type="number" step="0.0001" min="0" value="${Number(l.unitCost || 0)}" style="width:110px;padding:5px 8px;border:1px solid #d7e0eb;border-radius:6px;text-align:right;"></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12.5px;color:#334155;">
          <input type="checkbox" name="updatePending" checked> Aplicar también a las entradas ya ingresadas / releases pendientes de esta orden
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar costos</button>
        </div>
      </form>`,
      'fin-modal-wide'
    );
  }

  function submitCostsForm(form, folio) {
    const db = HubDB.state;
    const ord = FinStore.findUnifiedByFolio(db, folio);
    if (!ord) return;
    const fd = new FormData(form);
    const map = {};
    ord.lines.forEach((l, i) => {
      map[l.np] = Number(fd.get('cost_' + i) || 0);
    });
    if (isBaseOrder(db, ord) && HubDB.actions.updateOrderCosts) {
      HubDB.actions.updateOrderCosts(ord.rawOrder.id, map, !!fd.get('updatePending'));
    } else {
      FinStore.actions.updateExtraOrderCosts(folio, map);
    }
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  // --- CERRAR ORDEN (producción) ---
  function openCloseOrderModal(folio) {
    const ord = FinStore.findUnifiedByFolio(HubDB.state, folio);
    if (!ord) return;
    HubViews.showModal(
      `Cerrar orden · ${ord.folio}`,
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitCloseOrderForm(this, '${esc(ord.folio)}');">
        <p style="margin-top:0;font-size:13px;color:#334155;">Las piezas aún por pedir pasarán a <strong>Faltante cerrado</strong> y ya no se podrán generar más releases para esta orden.</p>
        <div class="fin-form-grid">
          <label class="full">Motivo de cierre *<textarea name="reason" required placeholder="Ej. Proveedor sin existencias del saldo restante"></textarea></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn danger">Cerrar orden</button>
        </div>
      </form>`
    );
  }

  function submitCloseOrderForm(form, folio) {
    const db = HubDB.state;
    const ord = FinStore.findUnifiedByFolio(db, folio);
    if (!ord) return;
    const reason = String(new FormData(form).get('reason') || '').trim();
    if (isBaseOrder(db, ord) && HubDB.actions.closeOrder) {
      HubDB.actions.closeOrder(ord.rawOrder.id, reason);
    } else {
      FinStore.actions.closeExtraOrder(folio, reason);
    }
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function deleteOrder(folio) {
    const db = HubDB.state;
    const ord = FinStore.findUnifiedByFolio(db, folio);
    if (!ord) return;
    if ((ord.payments || []).length > 0) {
      HubViews.showModal(
        'No se puede eliminar la orden',
        `<p style="margin-top:0;color:#b93636;font-size:13px;"><strong>Integridad financiera:</strong> la orden <strong>${esc(ord.folio)}</strong> ya tiene ${ord.payments.length} pago(s) registrado(s) en Cuentas por pagar y no puede eliminarse.</p>
         <div style="display:flex;justify-content:flex-end;"><button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove()">Entendido</button></div>`
      );
      return;
    }
    if (isBaseOrder(db, ord)) {
      tryDelete('orders', ord.rawOrder.id, 'Órdenes y releases');
    } else {
      const res = FinStore.actions.deleteExtraOrder(folio);
      if (res && !res.ok) alert(res.error);
    }
  }

  // --- REGISTRAR RELEASE (producción) ---
  function openNewReleaseModal(oc) {
    const db = HubDB.state;
    const ord = FinStore.findUnifiedByFolio(db, oc);
    if (!ord) return;
    const suppliers = FinStore.getAllSuppliers(db);
    const imports = (db.derived && db.derived.importNumbers) || [];
    const defaultSup = suppliers.find((s) => s.name === ord.supplier) || suppliers[0];

    HubViews.showModal(
      `Registrar release · ${ord.folio}`,
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitNewReleaseForm(this, '${esc(ord.folio)}');">
        <p style="margin-top:0;font-size:12.5px;color:#60718a;">Pedido formal: se registra cuando el proveedor confirma.</p>
        <div class="fin-form-grid">
          <label>Proveedor *
            <select name="supplier" required onchange="HubViewsInvV2.onReleaseSupplierChange(this.value)">
              ${suppliers.map((s) => `<option value="${esc(s.name)}" ${s.name === ord.supplier ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
            </select>
          </label>
          <label>Tipo de proveedor<input id="v2-rel-sup-origin" readonly value="${esc(defaultSup ? defaultSup.origin : 'Nacional')}"></label>
          <label>Número de importación
            <select name="importNumber">
              <option value="">Sin definir</option>
              ${imports.map((im) => `<option value="${esc(im.number)}" ${ord.importNumber === im.number ? 'selected' : ''}>${esc(im.number)} · ${esc(im.description)}</option>`).join('')}
            </select>
          </label>
          <label>Fecha de confirmación del proveedor *<input name="confirmedAt" type="date" required value="${FinStore.isoOffset(0)}"></label>
        </div>
        <div class="fin-section-box">
          <h4>Partidas del release</h4>
          <table style="width:100%;font-size:12.5px;">
            <thead><tr><th>PARTIDA DE LA OC</th><th class="numeric">AUTORIZADAS</th><th class="numeric">YA PEDIDAS</th><th class="numeric">CANTIDAD DE PEDIDO</th></tr></thead>
            <tbody>
              ${ord.lines.map((l, i) => {
                const pend = Math.max(0, Number(l.authorized || 0) - Number(l.ordered || 0) - Number(l.closedShort || 0));
                return `<tr>
                  <td><strong>${esc(l.np)}</strong></td>
                  <td class="numeric">${l.authorized}</td>
                  <td class="numeric">${l.ordered || 0}</td>
                  <td class="numeric"><input name="qty_${i}" type="number" min="0" max="${pend}" value="${pend}" style="width:90px;padding:5px 8px;border:1px solid #d7e0eb;border-radius:6px;text-align:right;"></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Registrar release</button>
        </div>
      </form>`,
      'fin-modal-wide'
    );
  }

  function onReleaseSupplierChange(supName) {
    const sup = FinStore.getAllSuppliers(HubDB.state).find((s) => s.name === supName);
    const el = document.getElementById('v2-rel-sup-origin');
    if (el && sup) el.value = sup.origin || 'Nacional';
  }

  function submitNewReleaseForm(form, oc) {
    const db = HubDB.state;
    const ord = FinStore.findUnifiedByFolio(db, oc);
    if (!ord) return;
    const fd = new FormData(form);
    const lineQtys = ord.lines.map((l, i) => ({ np: l.np, qty: Number(fd.get('qty_' + i) || 0) })).filter((x) => x.qty > 0);
    if (!lineQtys.length) {
      alert('Indica al menos 1 pieza para el release.');
      return;
    }
    FinStore.actions.promoteToBase(oc);
    const base = ((HubDB.state.derived && HubDB.state.derived.ordenes) || []).find((x) => x.oc === oc);
    if (base && HubDB.actions.createRelease) {
      HubDB.actions.createRelease(base.id, {
        supplier: fd.get('supplier'),
        importNumber: fd.get('importNumber') || '',
        confirmedAt: fd.get('confirmedAt') || FinStore.isoOffset(0),
        lineQtys
      });
    }
    if (ord.opStatus === 'Enviada al proveedor') FinStore.actions.transitionOrderStatus(oc, 'Pendiente de recepción', 'Release registrado');
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
    HubAppV2.go('/inventario/recepcion-de-material');
  }

  // --- RECIBIR MATERIAL (producción + puente CXP) ---
  function openReceiveModal(releaseId) {
    const releases = (HubDB.state.derived && HubDB.state.derived.releases) || [];
    const warehouses = ((HubDB.state.derived && HubDB.state.derived.warehouses) || []).filter((w) => w.active);
    const toReceive = releases.filter((r) => r.stage === 'to_receive');
    const targetList = toReceive.length ? toReceive : releases;
    const selected = releaseId ? releases.find((r) => r.id === Number(releaseId)) : targetList[0];

    HubViews.showModal(
      'Recibir material',
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitReceiveForm(this);">
        <div class="fin-form-grid">
          <label class="full">Release *
            <select name="releaseId" required>
              ${targetList.map((r) => `<option value="${r.id}" ${selected && r.id === selected.id ? 'selected' : ''}>${esc(r.number)} · ${esc(r.oc)} · ${esc(r.supplier)}</option>`).join('')}
            </select>
          </label>
          <label>Almacén *
            <select name="warehouse" required>
              ${warehouses.map((w) => `<option value="${esc(w.code)}">${esc(w.code)} · ${esc(w.name)}</option>`).join('')}
            </select>
          </label>
          <label>Fecha de llegada *<input name="arrivalDate" type="date" required value="${FinStore.isoOffset(0)}"></label>
          <label class="full">Folio de factura o remisión<input name="invoiceFolio" placeholder="Ej. F4025"></label>
          <label class="full">Evidencia / remisión (cae directo a Documentos del Expediente)
            <input name="evidenceName" value="evidencia_recepcion_${FinStore.isoOffset(0)}.pdf">
          </label>
        </div>
        <div style="margin-top:10px;padding:9px 11px;border-radius:8px;background:#eef6ff;border:1px solid #bfdbfe;font-size:12px;color:#1d4ed8;">
          <strong>Puente automático Almacén → Finanzas:</strong> al confirmar la recepción, el release pasa a <em>Por ingresar</em> y si la OC tiene <em>Fecha base = Recepción</em>, su vencimiento en <strong>Cuentas por pagar</strong> se recalcula al instante.
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Confirmar recepción</button>
        </div>
      </form>`
    );
  }

  function submitReceiveForm(form) {
    const fd = new FormData(form);
    const relId = Number(fd.get('releaseId'));
    const warehouse = fd.get('warehouse') || 'AZ';
    const arrivalDate = fd.get('arrivalDate');
    const invoiceFolio = fd.get('invoiceFolio') || '';
    const evidenceName = fd.get('evidenceName') || '';
    const rel = ((HubDB.state.derived && HubDB.state.derived.releases) || []).find((r) => r.id === relId);
    if (rel && HubDB.actions && HubDB.actions.receiveRelease) {
      HubDB.actions.receiveRelease(rel.id, { warehouse, arrivedAt: arrivalDate, invoiceFolio });
    }
    if (rel && rel.oc) {
      FinStore.actions.onMaterialReceived(rel.oc, arrivalDate, evidenceName);
    }
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  // --- INGRESAR A STOCK (producción: tabla por partida + heredados + faltante) ---
  function buildIngressLinesHtml(rel, warehouses) {
    if (!rel) return '<p style="font-size:12.5px;color:#64748b;">Selecciona un release recibido.</p>';
    return `
      <div class="fin-form-grid" style="margin-bottom:10px;">
        <label>Heredado de la orden<input readonly value="${esc(rel.oc || '—')} · Propietario ${esc(rel.owner || '—')}"></label>
        <label>Heredado del release y la recepción<input readonly value="${esc(rel.supplier || '—')} · ${esc(rel.arrivedAt || '—')} · ${esc(rel.pedimento || rel.invoiceFolio || 'Sin folio')}"></label>
      </div>
      <div class="table-wrap">
        <table style="width:100%;font-size:12px;">
          <thead>
            <tr>
              <th>NÚMERO DE PARTE</th>
              <th class="numeric">POR INGRESAR</th>
              <th class="numeric">CANTIDAD</th>
              <th>ALMACÉN DESTINO</th>
              <th>CONDICIÓN</th>
              <th class="numeric">COSTO (DE LA OC)</th>
            </tr>
          </thead>
          <tbody>
            ${(rel.lines || []).map((l, i) => {
              const pend = Math.max(0, Number(l.ordered || 0) - Number(l.ingressed || 0));
              return `<tr>
                <td><strong>${esc(l.np)}</strong></td>
                <td class="numeric">${pend}</td>
                <td class="numeric"><input name="ing_qty_${i}" type="number" min="0" max="${pend}" value="${pend}" style="width:80px;padding:5px 7px;border:1px solid #d7e0eb;border-radius:6px;text-align:right;"></td>
                <td>
                  <select name="ing_wh_${i}" style="padding:5px 7px;border:1px solid #d7e0eb;border-radius:6px;">
                    ${warehouses.map((w) => `<option value="${esc(w.code)}" ${w.code === (rel.warehouse || 'AZ') ? 'selected' : ''}>${esc(w.code)}</option>`).join('')}
                  </select>
                </td>
                <td>
                  <select name="ing_cond_${i}" style="padding:5px 7px;border:1px solid #d7e0eb;border-radius:6px;">
                    <option value="Nuevo">Nuevo</option>
                    <option value="Usado">Usado</option>
                    <option value="Remanufacturado">Remanufacturado</option>
                  </select>
                </td>
                <td class="numeric">${FinStore.moneyFmt(l.costMxn || 0, 'MXN')}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function openIngressModal(releaseId) {
    const toIngress = ((HubDB.state.derived && HubDB.state.derived.releases) || []).filter((r) => r.stage === 'to_ingress');
    const warehouses = ((HubDB.state.derived && HubDB.state.derived.warehouses) || []).filter((w) => w.active);
    if (!toIngress.length) return;
    const selected = releaseId ? toIngress.find((r) => r.id === Number(releaseId)) || toIngress[0] : toIngress[0];

    HubViews.showModal(
      'Ingresar a stock',
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitIngressForm(this);">
        <div class="fin-form-grid" style="margin-bottom:12px;">
          <label class="full">Release recibido *
            <select name="releaseId" required onchange="HubViewsInvV2.onIngressReleaseChange(this.value)">
              ${toIngress.map((r) => {
                const pend = (r.lines || []).reduce((s, l) => s + Math.max(0, Number(l.ordered || 0) - Number(l.ingressed || 0)), 0);
                return `<option value="${r.id}" ${r.id === selected.id ? 'selected' : ''}>${esc(r.number)} · ${esc(r.supplier)} · por ingresar ${pend}</option>`;
              }).join('')}
            </select>
          </label>
        </div>
        <div id="v2-ing-lines-wrap">${buildIngressLinesHtml(selected, warehouses)}</div>
        <label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12.5px;color:#334155;">
          <input type="checkbox" name="closeWithShortage"> Cerrar con faltante: ya no llegará el resto de este release (lo que falte vuelve a quedar por pedir en la orden)
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar ingreso</button>
        </div>
      </form>`,
      'fin-modal-wide'
    );
  }

  function onIngressReleaseChange(relId) {
    const rel = ((HubDB.state.derived && HubDB.state.derived.releases) || []).find((r) => r.id === Number(relId));
    const warehouses = ((HubDB.state.derived && HubDB.state.derived.warehouses) || []).filter((w) => w.active);
    const wrap = document.getElementById('v2-ing-lines-wrap');
    if (wrap) wrap.innerHTML = buildIngressLinesHtml(rel, warehouses);
  }

  function submitIngressForm(form) {
    const fd = new FormData(form);
    const relId = Number(fd.get('releaseId'));
    const rel = ((HubDB.state.derived && HubDB.state.derived.releases) || []).find((r) => r.id === relId);
    if (!rel || !HubDB.actions || !HubDB.actions.ingressRelease) return;
    const items = (rel.lines || []).map((l, i) => ({
      np: l.np,
      qty: Number(fd.get(`ing_qty_${i}`) || 0),
      warehouse: fd.get(`ing_wh_${i}`) || rel.warehouse || 'AZ',
      condition: fd.get(`ing_cond_${i}`) || 'Nuevo',
      costMxn: Number(l.costMxn || 0)
    })).filter((it) => it.qty > 0);
    if (!items.length) {
      alert('Indica al menos 1 pieza para ingresar.');
      return;
    }
    HubDB.actions.ingressRelease(rel.id, items);
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  // --- EDITAR ENTRADA PEPS (producción) ---
  const roleAllows = (key) => !global.HubRoles || HubRoles.allows(key);
  function openEditEntryModal(entryId) {
    const e = ((HubDB.state.derived && HubDB.state.derived.entries) || []).find((x) => x.id === Number(entryId));
    if (!e) return;
    HubViews.showModal(
      `Entrada ${e.entryNumber}`,
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitEditEntryForm(this, ${e.id});">
        <div class="fin-form-grid">
          ${roleAllows('entryCondition') ? `<label>Condición
            <select name="condition">
              ${['Nuevo', 'Usado', 'Remanufacturado'].map((c) => `<option value="${c}" ${(e.condition || 'Nuevo') === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </label>` : ''}
          ${roleAllows('entryCost') ? `<label>Costo USD por pieza<input name="costUsd" type="number" step="0.01" min="0" value="${Number(e.costUsd || 0)}"></label>` : ''}
        </div>
        <p style="font-size:12px;color:#60718a;margin:10px 0 0;">Proveedor, costo MXN y pedimento o folio vienen de la orden, el release y la recepción.</p>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar</button>
        </div>
      </form>`
    );
  }

  function submitEditEntryForm(form, entryId) {
    const fd = new FormData(form);
    if (HubDB.actions && HubDB.actions.updateEntry) {
      HubDB.actions.updateEntry(entryId, {
        ...(fd.has('condition') ? { condition: fd.get('condition') } : {}),
        ...(fd.has('costUsd') ? { costUsd: Number(fd.get('costUsd') || 0) } : {})
      });
    }
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  // --- CARGA HISTÓRICA (producción) ---
  function openHistoricIngressModal() {
    const db = HubDB.state;
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((e) => e.relationship === 'own');
    const suppliers = FinStore.getAllSuppliers(db);
    const warehouses = ((db.derived && db.derived.warehouses) || []).filter((w) => w.active);
    const parts = ((db.derived && db.derived.numerosDeParte) || []).slice(0, 120);

    HubViews.showModal(
      'Carga histórica',
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitHistoricIngressForm(this);">
        <p style="margin-top:0;font-size:12.5px;color:#60718a;">Para un release que existía antes del HUB. Para muchas filas usa Carga inicial → Hoja 6.</p>
        <div class="fin-form-grid">
          <label>Propietario *<select name="owner" required>${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)} · ${esc(o.name)}</option>`).join('')}</select></label>
          <label>Proveedor<select name="supplier">${suppliers.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('')}</select></label>
          <label>Fecha de recepción *<input name="date" type="date" required value="${FinStore.isoOffset(0)}"></label>
          <label>Almacén *<select name="warehouse" required>${warehouses.map((w) => `<option value="${esc(w.code)}">${esc(w.code)} · ${esc(w.name)}</option>`).join('')}</select></label>
          <label class="full">Pedimento / Folio<input name="pedimento" placeholder="Ej. 24 47 3829 4001234"></label>
          <label class="full">Número de parte *<select name="np" required>${parts.map((p) => `<option value="${esc(p.np)}">${esc(p.np)} · ${esc((p.desc || '').slice(0, 48))}</option>`).join('')}</select></label>
          <label>Piezas recibidas *<input name="qtyReceived" type="number" min="1" required value="10"></label>
          <label>Piezas disponibles *<input name="qtyAvailable" type="number" min="0" required value="10"></label>
          <label>Costo neto MXN *<input name="costMxn" type="number" step="0.01" min="0" required value="150.00"></label>
          <label>Condición<select name="condition"><option value="Nuevo">Nuevo</option><option value="Usado">Usado</option><option value="Remanufacturado">Remanufacturado</option></select></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar</button>
        </div>
      </form>`,
      'fin-modal-wide'
    );
  }

  function submitHistoricIngressForm(form) {
    const fd = new FormData(form);
    if (HubDB.actions && HubDB.actions.historicIngress) {
      HubDB.actions.historicIngress({
        owner: fd.get('owner'),
        supplier: fd.get('supplier'),
        np: fd.get('np'),
        qtyReceived: Number(fd.get('qtyReceived') || 1),
        qtyAvailable: Number(fd.get('qtyAvailable') || 0),
        warehouse: fd.get('warehouse') || 'AZ',
        condition: fd.get('condition') || 'Nuevo',
        costMxn: Number(fd.get('costMxn') || 0),
        pedimento: fd.get('pedimento') || '',
        date: fd.get('date') || FinStore.isoOffset(0)
      });
    }
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function exportParts() {
    const parts = (HubDB.state.derived && HubDB.state.derived.numerosDeParte) || [];
    exportXlsx('Numeros_de_parte_v2', ['Número de parte', 'OEM', 'Descripción', 'Categoría', 'Unidad', 'Categoría compra', 'IVA %', 'Litros/Caja'], parts.map((p) => {
      const m = FinStore.getPartMeta(p.np);
      return [p.np, p.oem || '', p.desc || '', p.cat || '', p.unit || 'PZA', m.purchaseCategory, m.ivaRate, m.litersPerBox || ''];
    }));
  }

  function exportOrders() {
    const orders = filterOrders(FinStore.getAllInvOrders(HubDB.state));
    exportXlsx('Ordenes_Etapa2', ['ODC', 'ODP', 'Fecha', 'Tipo', 'Proveedor', 'Propietario', 'Moneda', 'Monto planeado', 'Monto real', 'Diferencia', 'Motivo último ajuste', 'Ajustó', 'Fecha ajuste', 'Pagado', 'Saldo', 'Estatus', 'Financiero'], orders.map((o) => [
      Terminologia.t(o.folio), Terminologia.t(o.linkedOp), o.issueDate, o.category, o.supplier, o.owner, o.currency, o.plannedTotal, o.total, +(o.total - o.plannedTotal).toFixed(2),
      ...(o.adjustments[0] ? [o.adjustments[0].reason, o.adjustments[0].user, o.adjustments[0].date] : ['', '', '']), o.fin.paid, o.fin.balance, o.opStatus, o.fin.finStatus
    ]));
  }

  function exportIngress() {
    const entries = (HubDB.state.derived && HubDB.state.derived.entries) || [];
    exportXlsx('Ingresos_PEPS_v2', ['Entrada', 'OC', 'Release', 'Parte', 'Proveedor', 'Pedimento', 'Inicial', 'Costo MXN', 'AZ', 'FULL', 'DEV'], entries.map((e) => [
      e.entryNumber, e.oc, e.releaseNumber, e.np, e.supplier, e.pedimento, e.qtyInitial, e.costMxn, (e.stock && e.stock.AZ) || 0, (e.stock && e.stock.FULL) || 0, (e.stock && e.stock.DEV) || 0
    ]));
  }

  global.HubViewsInvV2 = {
    renderListadosBase,
    renderNumerosDeParte,
    renderOrdenes,
    renderRecepcion,
    renderIngresos,
    setListadosTab(t) { st.listadosTab = t; st.editingListing = null; HubAppV2.render(); },
    startEditListing(tab, id) { st.editingListing = { tab, id }; HubAppV2.render(); },
    cancelEditListing() { st.editingListing = null; HubAppV2.render(); },
    setPartsFilter(k, v) { st[k] = v; st.partsPage = 1; HubAppV2.render(); },
    setPartsPage(p) { st.partsPage = Math.max(1, Number(p) || 1); HubAppV2.render(); },
    setPartsPerPage(n) { st.partsPerPage = Math.max(10, Number(n) || 25); st.partsPage = 1; HubAppV2.render(); },
    setOrdFilter(k, v) { st[k] = v; st.ordPage = 1; HubAppV2.render(); },
    clearOrdFilters() {
      Object.assign(st, { ordQuery: '', ordNumber: '', ordFrom: '', ordTo: '', ordType: '', ordSupplier: '', ordArea: '', ordRequester: '', ordCondition: '', ordOpStatus: '', ordFinStatus: '', ordOwner: '', ordCurrency: '', ordDir: 'desc', ordPage: 1 });
      HubAppV2.render();
    },
    toggleOrdSort() { st.ordDir = st.ordDir === 'desc' ? 'asc' : 'desc'; st.ordPage = 1; HubAppV2.render(); },
    setOrdPage(p) { st.ordPage = Math.max(1, Number(p) || 1); HubAppV2.render(); },
    setOrdPerPage(n) { st.ordPerPage = Math.max(10, Number(n) || 25); st.ordPage = 1; HubAppV2.render(); },
    setRelFilter(k, v) { st[k] = v; HubAppV2.render(); },
    toggleOrderExpand(oc) { st.expandedOrders[oc] = !st.expandedOrders[oc]; HubAppV2.render(); },
    toggleReleaseExpand(key) { st.expandedReleases[key] = !st.expandedReleases[key]; HubAppV2.render(); },
    submitBaseListing,
    tryDelete,
    tryRemoveReception,
    handleUploadPartsFile,
    openNewPartModal,
    submitNewPartForm,
    openSupplierModal,
    saveSupplierForm,
    openEditImportModal,
    saveImportForm,
    openImportSummaryModal,
    openPartDetailModal,
    openNewOrderModal,
    addOrderModalLine,
    onNewOrderSupplierChange,
    suggestLinePrice,
    recalcOrderModalTotal,
    submitNewOrderForm,
    openAmendOrderModal,
    submitAmendOrderForm,
    openCostsModal,
    submitCostsForm,
    openCloseOrderModal,
    submitCloseOrderForm,
    deleteOrder,
    openNewReleaseModal,
    onReleaseSupplierChange,
    submitNewReleaseForm,
    openReceiveModal,
    submitReceiveForm,
    openIngressModal,
    onIngressReleaseChange,
    submitIngressForm,
    openEditEntryModal,
    submitEditEntryForm,
    openHistoricIngressModal,
    submitHistoricIngressForm,
    exportParts,
    exportOrders,
    exportIngress
  };
})(window);
