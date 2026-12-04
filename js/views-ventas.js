// Vistas de las 3 pantallas de Ventas — 1:1 con Omova HUB en línea (data-v-7fbad023)
// Soporta modo actual en línea vs. modo "Cambios solicitados" mediante HubDB.state.requestedChangesEnabled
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

  const formatPriceInt = (n) =>
    n == null || n === ''
      ? '—'
      : new Intl.NumberFormat('es-MX', {
          style: 'currency',
          currency: 'MXN',
          maximumFractionDigits: 0
        }).format(Number(n));

  const CHANNELS = [
    { id: 'mercado_libre', label: 'Mercado Libre', shortLabel: 'ML', pubPh: '# Publicación ML', inputMode: 'numeric' },
    { id: 'amazon', label: 'Amazon', shortLabel: 'Amazon', pubPh: 'ASIN Amazon', inputMode: 'text' },
    { id: 'pagina_web', label: 'Web Afinazone', shortLabel: 'Web Afinazone', pubPh: 'ID web Afinazone', inputMode: 'text' },
    { id: 'omova_url', label: 'Omova URL', shortLabel: 'Omova URL', pubPh: 'URL Omova', inputMode: 'text' },
    { id: 'directo', label: 'Directo', shortLabel: 'Directo', pubPh: 'ID de venta directa', inputMode: 'numeric' }
  ];

  const PRODUCT_TYPES = [
    'KAT', 'CARTER', 'ENFRIADOR', 'FILTRO', 'JUNTA', 'SENSOR TR', 'ACUMULADOR',
    'KIT REPARACIÓN TRANSMISION', 'SENSOR DE PRESIÓN', 'CADENA', 'O-RING', 'BOMBA',
    'TUBO MEDIDOR', 'TAPA FILTRO', 'RETEN BOMBA', 'SOLENOIDE', 'KIT TROMPOS',
    'VALVULA PISTON', 'SELLOS', 'BUJES', 'RADIADOR', 'ARNES'
  ];

  const today = new Date().toISOString().slice(0, 10);

  const salesState = {
    // Cargar ventas
    channel: 'mercado_libre',
    ownerId: '1',
    saleNumber: '',
    full: false,
    deliveryDate: today,
    deliveryTime: '16:00',
    pubs: [''],
    customComponentsByIdx: {},
    fiscalEntityError: '',
    saleNumberError: '',
    pubErrors: {},
    selectedLoaded: {},
    expandedProducts: {},
    toast: null,
    // Editor temporal de receta
    recipeEditor: null, // { mode: 'draft'|'sale', idxOrSaleId, itemIdx, title, idOmova, comps: [{np, qty}] }
    // Panel de surtido
    surtidoPill: 'all',
    surtidoChannel: '',
    surtidoType: '',
    printerFormat: 'tspl',
    scanSaleId: null,
    scanActiveItemIdx: 0,
    scanInput: '',
    scanError: '',
    scanSuccess: '',
    scanWorkItems: null,
    // Ver ventas
    reviewChannel: 'all',
    reviewFilter: 'all',
    reviewPeriod: 'all',
    selectedReviews: {},
    drawerSaleId: null,
    // Modales
    modal: null
  };

  function showToast(title, subtitle, isError) {
    salesState.toast = { title, subtitle, isError: !!isError };
    HubApp.render();
    setTimeout(() => {
      salesState.toast = null;
      HubApp.render();
    }, 3400);
  }

  function channelBadgeClass(channel) {
    return `channel-${channel || 'mercado_libre'}`;
  }

  function loadChannelLabel(channel) {
    const c = CHANNELS.find((x) => x.id === channel);
    return c ? c.shortLabel : channel;
  }

  function channelDisplayName(channel) {
    if (channel === 'amazon') return 'Amazon FBM';
    if (channel === 'mercado_libre') return 'Mercado Libre';
    if (channel === 'pagina_web') return 'Web Afinazone';
    if (channel === 'omova_url') return 'Omova URL';
    return 'Directo';
  }

  function renderRecipeCell(item, sale, itemIdx, reqEnabled) {
    if (!reqEnabled) {
      return esc(item.idOmova);
    }
    const canEdit = !sale.exited && sale.status === 'loaded';
    return `
      <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong>${esc(item.idOmova)}</strong>
          ${item.recipeModified ? '<span class="req-change-badge modified">Ajustada en venta · Base intacta</span>' : ''}
        </div>
        <small style="color:#475569;">${item.components.map((c) => `${esc(c.np)} × ${c.qty}`).join(', ')}</small>
        ${canEdit
          ? `<button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.openEditSaleRecipe(${sale.id}, ${itemIdx})">✎ Editar receta</button>`
          : ''}
      </div>`;
  }

  // =========================================================================
  // 1. CARGAR VENTAS (/ventas/cargar)
  // =========================================================================
  function renderCargarVentas(db) {
    const d = db.derived || {};
    const reqEnabled = !!db.requestedChangesEnabled;
    const owners = (d.fiscalEntities || []).filter((o) => o.active && o.relationship === 'own');
    const allSales = d.sales || [];

    const sales = allSales.filter((s) => {
      if (s.status === 'loaded' || s.status === 'cancelled' || s.requiresReschedule) return true;
      if (reqEnabled && (s.status === 'out_of_stock' || s.returnedToLoad)) return true;
      return false;
    });

    const chObj = CHANNELS.find((c) => c.id === salesState.channel) || CHANNELS[2];
    const selectedIds = Object.keys(salesState.selectedLoaded).filter((k) => salesState.selectedLoaded[k]).map(Number);

    const canSubmit =
      Boolean(salesState.ownerId) &&
      /^\d+$/.test(salesState.saleNumber.trim()) &&
      Boolean(salesState.deliveryDate) &&
      Boolean(salesState.deliveryTime) &&
      salesState.pubs.some((p) => String(p || '').trim().length > 0);

    const rowsHtml = sales.length
      ? sales
          .map((s) => {
            const isSel = !!salesState.selectedLoaded[s.id];
            const isExp = !!salesState.expandedProducts[s.id];
            const first = s.items[0] || {};
            const isCancelled = s.reportType === 'cancelled' || s.status === 'cancelled';
            const isOutOfStock = s.status === 'out_of_stock' || s.requiresReschedule;
            const isJoint = s.items.length > 1;

            const formatLabel = isCancelled
              ? 'CANCELADA'
              : reqEnabled && isOutOfStock
              ? 'SIN STOCK'
              : isJoint
              ? 'CONJUNTA'
              : s.full
              ? 'INDIVIDUAL + FULL'
              : 'INDIVIDUAL';

            const pubRows = isExp && isJoint
              ? s.items
                  .map(
                    (it, idx) => `<tr class="product-row">
                      <td></td>
                      <td colspan="5">Producto ${idx + 1} de ${s.items.length}</td>
                      <td><small>#Publicación: ${esc(it.pubCode)}</small><strong>${esc(it.title)}</strong></td>
                      <td>${renderRecipeCell(it, s, idx, reqEnabled)}</td>
                      <td>${formatPriceInt(it.price)}</td>
                      <td></td>
                    </tr>`
                  )
                  .join('')
              : '';

            return `<tr class="${isSel ? 'is-selected' : ''} ${isCancelled ? 'is-cancelled' : ''}">
              <td><input type="checkbox" ${isSel ? 'checked' : ''} ${isCancelled || isOutOfStock ? 'disabled' : ''} onchange="HubViewsVentas.toggleLoaded(${s.id}, this.checked)"></td>
              <td>${esc(s.loadedAt)}</td>
              <td>
                <strong>${esc(s.number)}</strong>
                ${reqEnabled && s.replacedCancelled ? '<span class="req-change-badge">Reemplaza cancelada</span>' : ''}
              </td>
              <td>${esc(loadChannelLabel(s.channel))}</td>
              <td>${isOutOfStock ? 'Entrega por reprogramar' : esc(s.deliveryAt)}</td>
              <td>
                <span class="badge">${formatLabel}</span>
                ${isCancelled && s.reportNote ? `<small class="report-tag">${esc(s.reportNote)}</small>` : isOutOfStock ? `<small class="report-tag">${esc(s.reportNote || 'Sin stock físico')}</small>` : ''}
              </td>
              <td>
                ${isJoint
                  ? `<button type="button" class="products-button" onclick="HubViewsVentas.toggleExpandPubs(${s.id})">${isExp ? '⌃ Ocultar productos' : '⌄ Ver productos'} <span class="count">${s.items.length}</span></button>`
                  : `<small>#Publicación: ${esc(first.pubCode)}</small><strong>${esc(first.title)}</strong>`}
              </td>
              <td>${isJoint ? '—' : renderRecipeCell(first, s, 0, reqEnabled)}</td>
              <td>${isJoint ? '—' : formatPriceInt(first.price)}</td>
              <td>
                <div style="display:flex;gap:6px;align-items:center;">
                  ${s.status === 'loaded'
                    ? `<button type="button" class="delete-sale" title="Eliminar venta" onclick="HubViewsVentas.openDeleteSale(${s.id})">
                        <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2m-9 0v14h10V6"></path></svg>
                      </button>`
                    : ''}
                  ${reqEnabled && (isCancelled || isOutOfStock) && !s.exited
                    ? `<button type="button" class="sale-status-btn" onclick="HubViewsVentas.openEnableSaleModal(${s.id})">↺ Habilitar / Estatus</button>`
                    : ''}
                </div>
              </td>
            </tr>${pubRows}`;
          })
          .join('')
      : '<tr><td colspan="10" class="empty">Sin ventas cargadas para enviar a surtido.</td></tr>';

    return {
      scope: 'data-v-7fbad023',
      html: `
        <div class="sales-page">
          <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
            <div>
              <h1>Carga de ventas diarias</h1>
              <p>Carga, valida, corrobora y confirma ventas de cualquier canal.</p>
            </div>
            ${reqEnabled
              ? `<span class="req-change-badge" style="padding:6px 12px;font-size:11px;">Modo con cambios solicitados activo</span>`
              : `<span class="badge" style="padding:6px 12px;font-size:11px;">Modo actual en línea</span>`}
          </header>

          <section class="card load-form">
            <div class="form-column">
              <label>CANAL DE VENTA <b>*</b></label>
              <div class="channels">
                ${CHANNELS.map(
                  (c) => `<button type="button" class="${salesState.channel === c.id ? 'active' : ''}" onclick="HubViewsVentas.setChannel('${c.id}')">${esc(c.label)}</button>`
                ).join('')}
              </div>

              <label>ENTIDAD FISCAL <b>*</b></label>
              <select class="fiscal-entity-select ${salesState.fiscalEntityError ? 'has-error' : ''}" onchange="HubViewsVentas.setOwner(this.value)">
                <option value="">Selecciona la entidad…</option>
                ${owners.map((o) => `<option value="${o.id}" ${String(salesState.ownerId) === String(o.id) ? 'selected' : ''}>${esc(o.rfc)} · ${esc(o.name)}</option>`).join('')}
              </select>
              ${owners.length === 0 ? '<small class="field-error">No hay entidades fiscales activas. Crea una en Listados base.</small>' : ''}
              ${salesState.fiscalEntityError ? `<small class="field-error">${esc(salesState.fiscalEntityError)}</small>` : ''}
              <small>ⓘ Define a qué RFC pertenece la venta y de qué inventario se descuenta.</small>

              <label># VENTA <b>*</b></label>
              <div class="sale-number-row">
                <input id="sale-number-input" inputmode="numeric" placeholder="Número de venta" class="${salesState.saleNumberError ? 'has-error' : ''}" value="${esc(salesState.saleNumber)}" oninput="HubViewsVentas.setSaleNumber(this.value)">
                <div class="full-field">
                  <label class="switch ${salesState.channel !== 'mercado_libre' ? 'disabled' : ''}">
                    <input type="checkbox" ${salesState.full ? 'checked' : ''} ${salesState.channel !== 'mercado_libre' ? 'disabled' : ''} onchange="HubViewsVentas.setField('full', this.checked)">
                    <span class="switch-slider"></span>
                    <span>Full</span>
                  </label>
                  <small>ⓘ Solo Mercado Libre.</small>
                </div>
              </div>
              ${salesState.saleNumberError ? `<small class="field-error">${esc(salesState.saleNumberError)}</small>` : ''}
              <small>ⓘ Solo números, tal como aparece en el canal.${reqEnabled ? ' Se permite repetir si la venta previa está cancelada.' : ''}</small>

              <label>FECHA Y HORA DE ENTREGA <b>*</b></label>
              <div class="date-fields">
                <input type="date" value="${esc(salesState.deliveryDate)}" onchange="HubViewsVentas.setField('deliveryDate', this.value)">
                <input type="time" value="${esc(salesState.deliveryTime)}" onchange="HubViewsVentas.setField('deliveryTime', this.value)">
              </div>
            </div>

            <div class="form-column">
              <label>PUBLICACIONES RELACIONADAS <b>*</b></label>
              ${salesState.pubs
                .map((pub, idx) => {
                  const err = salesState.pubErrors[idx];
                  const matched = pub ? HubDB.findRecipeByPub(pub) : null;
                  const customComps = salesState.customComponentsByIdx[idx];
                  const shownComps = matched
                    ? customComps || HubDB.parseRecipeComponents(matched.RECETA).map((c) => ({ np: c.codigo, qty: HubDB.num(c.cantidad) || 1 }))
                    : [];

                  return `
                    <div class="publication">
                      <div class="publication-field" style="flex:1;">
                        <input id="sale-pub-${idx}" class="${err ? 'has-error' : ''}" inputmode="${chObj.inputMode}" placeholder="${esc(chObj.pubPh)}" value="${esc(pub)}" oninput="HubViewsVentas.setPub(${idx}, this.value)">
                        ${err ? `<small class="field-error">${esc(err)}</small>` : ''}
                        ${reqEnabled && matched
                          ? `<div class="sale-recipe-preview">
                              <div class="sale-recipe-preview-head">
                                <span><strong>${esc(matched.ID_Omova)}</strong> · ${esc(matched.Marca_Auto || '')} ${esc(matched.Modelo_Auto || '')}</span>
                                <div style="display:flex;gap:6px;align-items:center;">
                                  ${customComps ? '<span class="req-change-badge modified">Personalizada</span>' : ''}
                                  <button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.openDraftRecipeEditor(${idx})">✎ Personalizar receta</button>
                                </div>
                              </div>
                              <small>${shownComps.map((c) => `${esc(c.np)} × ${c.qty}`).join(' · ')}</small>
                            </div>`
                          : ''}
                      </div>
                      ${salesState.pubs.length > 1
                        ? `<button type="button" class="icon-button" title="Quitar publicación" onclick="HubViewsVentas.removePub(${idx})">
                            <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"></path></svg>
                          </button>`
                        : ''}
                    </div>`;
                })
                .join('')}

              <div class="recipes-note">
                ${(() => {
                  const recs = d.recetas || [];
                  const r0 = recs[0] || {};
                  const exMl = r0['#_Publicación_ML'] || '794719192';
                  const exId = r0.ID_Omova || 'KFT00000-00000';
                  const exAmz = r0['#_ASIN_AMZ'] || (recs.find((x) => x['#_ASIN_AMZ']) || {})['#_ASIN_AMZ'] || '';
                  const exWeb = r0.ID_Web_AFZ || r0['#_UPC_Web_AFZ'] || '';
                  const partsTxt = [
                    `<strong>${esc(exMl)}</strong> (ML)`,
                    exAmz ? `<strong>${esc(exAmz)}</strong> (Amazon)` : '',
                    exWeb ? `<strong>${esc(exWeb)}</strong> (Web)` : '',
                    `<strong>${esc(exId)}</strong> (ID Omova)`
                  ].filter(Boolean).join(', ');
                  const cancelledExample = allSales.find((x) => x.status === 'cancelled' && /^\d+$/.test(String(x.number || '')));
                  return `Ejemplos válidos de tu base actual: ${partsTxt}.${reqEnabled && cancelledExample ? ` Nº cancelado de prueba: <strong>${esc(cancelledExample.number)}</strong>.` : ''}`;
                })()}
              </div>

              <div class="form-actions" style="margin-top:auto;">
                <button type="button" class="secondary" onclick="HubViewsVentas.addPub()">＋ Agregar publicación</button>
                <button type="button" class="primary" ${canSubmit ? '' : 'disabled'} onclick="HubViewsVentas.submitSale()">↑ Cargar venta</button>
              </div>
            </div>
          </section>

          <section class="table-actions">
            <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="secondary" ${selectedIds.length ? '' : 'disabled'} onclick="HubViewsVentas.sendToFulfillment()">
                🛒 Mandar a surtir <span class="selection-count">(${selectedIds.length})</span>
              </button>
              <button type="button" class="cancel-selected" ${selectedIds.length ? '' : 'disabled'} onclick="HubViewsVentas.openCancelLoaded()">
                × Marcar cancelada <span class="selection-count">(${selectedIds.length})</span>
              </button>
              <span>${selectedIds.length ? `${selectedIds.length} venta(s) seleccionada(s).` : 'Selecciona ventas para habilitar la acción.'}</span>
            </div>
          </section>

          <section class="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>FECHA Y HORA DE CARGA</th>
                  <th># VENTA</th>
                  <th>CANAL</th>
                  <th>FECHA/HORA DE ENTREGA</th>
                  <th>FORMATO</th>
                  <th>TÍTULO</th>
                  <th>RECETA</th>
                  <th>PRECIO</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </section>

          ${renderRecipeEditorModal(db)}
          ${renderSalesModal(db)}
          ${renderToast()}
        </div>`
    };
  }

  // =========================================================================
  // 2. PANEL DE SURTIDO (/ventas/surtido)
  // =========================================================================
  function renderPanelSurtido(db) {
    const d = db.derived || {};
    const allInFulfillment = (d.sales || []).filter((s) => s.status === 'in_fulfillment');
    const fulfilledToday = (d.sales || []).filter((s) => s.status === 'fulfilled');

    const urgentCount = allInFulfillment.filter((s) => s.pendingStock).length;
    const printedToday = allInFulfillment.filter((s) => s.printed).length + fulfilledToday.length;

    const shown = allInFulfillment.filter((s) => {
      if (salesState.surtidoPill === 'urgent' && !s.pendingStock) return false;
      if (salesState.surtidoPill === 'unprinted' && s.printed) return false;
      if (salesState.surtidoChannel && s.channel !== salesState.surtidoChannel) return false;
      if (salesState.surtidoType && !s.items.some((it) => String(it.classification || '').toUpperCase() === salesState.surtidoType)) return false;
      return true;
    });

    const listHtml = shown.length
      ? shown
          .map((s) => {
            const first = s.items[0] || {};
            const prioCls = s.pendingStock ? 'pending-stock priority-urgent' : 'priority-ontime';
            const prioText = s.pendingStock ? 'SIN STOCK' : 'A TIEMPO';
            return `
              <article class="fulfillment-sale ${prioCls}">
                <div class="sale-meta">
                  <div class="sale-channel">
                    <svg viewBox="0 0 24 24"><path d="M3 7h18v13H3zM16 3v4M8 3v4"></path></svg>
                    <strong>${esc(channelDisplayName(s.channel))}</strong>
                    <b>${prioText}</b>
                  </div>
                  <span>Fecha entrega</span>
                  <em>${esc(s.deliveryAt)}</em>
                  <small># Venta: ${esc(s.number)}</small>
                  <small># Publicación: ${esc(first.pubCode || '—')}</small>
                </div>

                <div class="sale-product">
                  <span>NOMBRE DE LA PUBLICACIÓN</span>
                  ${s.items.length > 1
                    ? `<strong>VENTA CONJUNTA · ${s.items.length} PRODUCTOS</strong>`
                    : `<strong>${esc(first.title)}</strong>`}
                  <b class="product-tag">${esc(first.classification || 'KF')}</b>
                  ${s.items.some((it) => it.recipeModified) ? ' <span class="req-change-badge modified">Receta ajustada en venta</span>' : ''}
                  <div class="mock-products">
                    ${s.items.map((it) => `<div><strong>${esc(it.idOmova)}:</strong> ${it.components.map((c) => `${c.np} × ${c.qty}`).join(' · ')}</div>`).join('')}
                  </div>
                </div>

                <div class="fulfillment-actions">
                  ${s.pendingStock
                    ? `<small>${esc(s.reportNote || 'Reportada sin stock físico')}</small>`
                    : `<button type="button" class="print-order" onclick="HubViewsVentas.printOrder(${s.id})">${s.printed ? 'Reimprimir comanda' : 'Imprimir comanda'}</button>
                       ${s.printed ? '<span class="printed-order">✓ Comanda impresa</span>' : ''}
                       <button type="button" class="scan-button" onclick="HubViewsVentas.openScanModal(${s.id})">Escanear y validar</button>`}
                </div>
              </article>`;
          })
          .join('')
      : '<div class="card empty">No hay ventas pendientes por surtir con los filtros actuales.</div>';

    return {
      scope: 'data-v-7fbad023',
      html: `
        <div class="sales-page">
          <header class="fulfillment-header">
            <div>
              <h1>Panel de surtido</h1>
              <p>Ventas listas para surtir, ordenadas por prioridad.</p>
            </div>
            <div class="fulfillment-header-actions">
              <div class="printer-picker">
                <div class="printer-picker-heading">
                  <span>IMPRESORA DE COMANDAS</span>
                  <button type="button" title="Actualizar impresoras" onclick="HubViewsVentas.testPrint()">↻</button>
                </div>
                <div class="printer-select-row">
                  <span class="qz-status-dot connected"></span>
                  <select><option>Zebra ZD420 · Etiquetas Almacén</option><option>Epson TM-T20III · Térmica</option></select>
                </div>
                <label class="printer-profile">
                  <span>FORMATO DE IMPRESIÓN</span>
                  <select onchange="HubViewsVentas.setField('printerFormat', this.value)">
                    <option value="tspl" ${salesState.printerFormat === 'tspl' ? 'selected' : ''}>Etiqueta 4×2 (TSPL)</option>
                    <option value="escpos" ${salesState.printerFormat === 'escpos' ? 'selected' : ''}>Ticket térmico (ESC/POS)</option>
                  </select>
                </label>
                <small>Conectado (simulación prototipo).</small>
                <button type="button" class="printer-test" onclick="HubViewsVentas.testPrint()">Probar impresión (QA)</button>
              </div>
              <button type="button" class="print-pending" onclick="HubViewsVentas.printAllPending()">Imprimir comandas pendientes</button>
            </div>
          </header>

          <section class="metrics-grid">
            <article class="metric-card"><span>TOTAL POR SURTIR</span><strong>${allInFulfillment.length}</strong></article>
            <article class="metric-card urgent"><span>URGENTES</span><strong>${urgentCount}</strong></article>
            <article class="metric-card"><span>COMANDAS IMPRESAS HOY</span><strong>${printedToday}</strong></article>
            <article class="metric-card success"><span>VENTAS SURTIDAS HOY</span><strong>${fulfilledToday.length}</strong></article>
          </section>

          <section class="card fulfillment-filters">
            <div class="filter-row">
              <span class="filter-label">VER</span>
              ${[
                ['all', 'Todas las ventas'],
                ['urgent', 'Solo urgentes'],
                ['soon', 'Pronto'],
                ['ontime', 'A tiempo'],
                ['unprinted', 'Sin comanda impresa']
              ]
                .map(([id, lbl]) => `<button type="button" class="filter-pill ${salesState.surtidoPill === id ? 'active' : ''}" onclick="HubViewsVentas.setField('surtidoPill', '${id}')">${lbl}</button>`)
                .join('')}
            </div>
            <div class="filter-controls">
              <label>CANAL
                <select onchange="HubViewsVentas.setField('surtidoChannel', this.value)">
                  <option value="">Todos los canales</option>
                  <option value="mercado_libre" ${salesState.surtidoChannel === 'mercado_libre' ? 'selected' : ''}>Mercado Libre</option>
                  <option value="amazon" ${salesState.surtidoChannel === 'amazon' ? 'selected' : ''}>Amazon FBM</option>
                  <option value="pagina_web" ${salesState.surtidoChannel === 'pagina_web' ? 'selected' : ''}>Web Afinazone</option>
                  <option value="omova_url" ${salesState.surtidoChannel === 'omova_url' ? 'selected' : ''}>Omova URL</option>
                  <option value="directo" ${salesState.surtidoChannel === 'directo' ? 'selected' : ''}>Directo</option>
                </select>
              </label>
              <label>TIPO DE PRODUCTO
                <select onchange="HubViewsVentas.setField('surtidoType', this.value)">
                  <option value="">Todos los tipos</option>
                  ${PRODUCT_TYPES.map((t) => `<option value="${esc(t)}" ${salesState.surtidoType === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
                </select>
              </label>
              <button type="button" class="clear-filters" onclick="HubViewsVentas.clearSurtidoFilters()">× Limpiar filtros</button>
              <span>Mostrando ${shown.length} de ${allInFulfillment.length} ventas</span>
            </div>
          </section>

          <section class="fulfillment-list">${listHtml}</section>

          ${renderScanModal(db)}
          ${renderSalesModal(db)}
          ${renderToast()}
        </div>`
    };
  }

  // =========================================================================
  // 3. VER VENTAS (/ventas)
  // =========================================================================
  function renderVerVentas(db) {
    const d = db.derived || {};
    const allSales = (d.sales || []).filter((s) => s.status === 'fulfilled' || (s.status === 'cancelled' && !db.requestedChangesEnabled));

    const periodLabels = { all: 'la base actual', today: 'hoy', days: 'días anteriores', months: 'meses anteriores', years: 'años anteriores' };

    const porRevisar = allSales.filter((s) => s.status === 'fulfilled' && !s.exited && s.reviewStatus === 'pending').length;
    const discrepancia = allSales.filter((s) => s.reviewStatus === 'rejected').length;
    const autorizadas = allSales.filter((s) => s.reviewStatus === 'authorized' && !s.exited).length;
    const salidasHoy = allSales.filter((s) => s.exited).length;

    const shown = allSales.filter((s) => {
      if (salesState.reviewChannel !== 'all' && s.channel !== salesState.reviewChannel) return false;
      if (salesState.reviewFilter === 'pending' && s.reviewStatus !== 'pending') return false;
      if (salesState.reviewFilter === 'authorized' && s.reviewStatus !== 'authorized') return false;
      if (salesState.reviewFilter === 'rejected' && s.reviewStatus !== 'rejected') return false;
      return true;
    });

    const selectedIds = Object.keys(salesState.selectedReviews).filter((k) => salesState.selectedReviews[k]).map(Number);

    const rowsHtml = shown.length
      ? shown
          .map((s) => {
            const isSel = !!salesState.selectedReviews[s.id];
            const first = s.items[0] || {};
            const isCancelled = s.status === 'cancelled';

            const expectedHtml = s.items
              .map(
                (it) => `<div class="review-component-group">
                  <small>${esc(it.idOmova)}${it.recipeModified ? ' (ajustada)' : ''}</small>
                  ${it.components.map((c) => `<span>${esc(c.np)} <i>× ${c.qty}</i></span>`).join('')}
                </div>`
              )
              .join('');

            const pickedHtml = isCancelled
              ? '<span class="cancelled-fulfillment">Sin surtir</span>'
              : s.items
                  .map(
                    (it) => `<div class="review-component-group">
                      <small>${esc(it.idOmova)}</small>
                      ${it.components.map((c) => `<span>${esc(c.pickedNp || c.np)} <i>× ${c.pickedQty || c.qty}</i></span>`).join('')}
                    </div>`
                  )
                  .join('');

            let decisionHtml = '';
            if (isCancelled) {
              decisionHtml = `<span class="cancelled-status">× CANCELADA</span><span class="cancelled-reason">△ Reportada · ${esc(s.reportNote || 'Cancelada')}</span>`;
            } else if (s.returned) {
              decisionHtml = `
                <span class="warehouse-exited-status" style="color:#b45309;">↩ Devuelta a DEV</span>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openSaleTrace(${s.id})">Trazabilidad</button>
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>
                </div>`;
            } else if (s.exited) {
              decisionHtml = `
                <span class="warehouse-exited-status">✓ Salido de almacén</span>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openSaleTrace(${s.id})">Trazabilidad</button>
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openReturnModal(${s.id})">Devolución</button>
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>
                </div>`;
            } else {
              decisionHtml = `
                <div class="review-decision">
                  <button type="button" class="${s.reviewStatus === 'authorized' ? 'active' : ''}" onclick="HubDB.actions.setSaleReview([${s.id}], 'authorized')">⊙ Sí</button>
                  <button type="button" class="rejected ${s.reviewStatus === 'rejected' ? 'active' : ''}" onclick="HubDB.actions.setSaleReview([${s.id}], 'rejected')">× No</button>
                </div>
                <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>
                <div class="review-report-actions">
                  <button type="button" onclick="HubViewsVentas.openReportSingle(${s.id}, 'cancelled')">Cancelar venta</button>
                  <button type="button" onclick="HubViewsVentas.openReportSingle(${s.id}, 'out_of_stock')">Reportar sin stock</button>
                </div>`;
            }

            return `<tr class="${isSel ? 'is-selected' : ''} ${isCancelled ? 'reported-cancelled' : ''}">
              <td><input type="checkbox" ${isSel ? 'checked' : ''} ${isCancelled || s.exited ? 'disabled' : ''} onchange="HubViewsVentas.toggleReview(${s.id}, this.checked)"></td>
              <td><button type="button" class="review-sale-id" onclick="HubViewsVentas.openDrawer(${s.id})"><strong>${esc(s.number)}</strong></button></td>
              <td><span class="review-channel ${channelBadgeClass(s.channel)}">${esc(channelDisplayName(s.channel))}</span></td>
              <td><strong>${esc(first.title || 'Venta')}</strong><small>${esc(s.owner)}${s.full ? ' · FULL' : ''}</small></td>
              <td>${expectedHtml}</td>
              <td>${pickedHtml}</td>
              <td>${esc(s.loadedAt)}</td>
              <td>${decisionHtml}</td>
            </tr>`;
          })
          .join('')
      : '<tr><td colspan="8" class="empty">Sin ventas en este periodo y filtro.</td></tr>';

    return {
      scope: 'data-v-7fbad023',
      html: `
        <div class="sales-page">
          <header class="reviews-header">
            <h1>Ventas de ${periodLabels[salesState.reviewPeriod]}</h1>
            <p>Revisa el surtido contra la receta y autoriza la salida de almacén.</p>
          </header>

          <section class="metrics-grid review-metrics">
            <article class="metric-card"><span>SURTIDAS POR REVISAR</span><strong>${porRevisar}</strong></article>
            <article class="metric-card urgent"><span>CON DISCREPANCIA</span><strong>${discrepancia}</strong></article>
            <article class="metric-card success"><span>AUTORIZADAS</span><strong>${autorizadas}</strong></article>
            <article class="metric-card"><span>SALIDAS MARCADAS HOY</span><strong>${salidasHoy}</strong></article>
          </section>

          <section class="card review-filters">
            <select aria-label="Filtrar por canal" onchange="HubViewsVentas.setField('reviewChannel', this.value)">
              <option value="all" ${salesState.reviewChannel === 'all' ? 'selected' : ''}>Por canal</option>
              <option value="mercado_libre" ${salesState.reviewChannel === 'mercado_libre' ? 'selected' : ''}>Mercado Libre</option>
              <option value="amazon" ${salesState.reviewChannel === 'amazon' ? 'selected' : ''}>Amazon FBM</option>
              <option value="pagina_web" ${salesState.reviewChannel === 'pagina_web' ? 'selected' : ''}>Web Afinazone</option>
              <option value="omova_url" ${salesState.reviewChannel === 'omova_url' ? 'selected' : ''}>Omova URL</option>
              <option value="directo" ${salesState.reviewChannel === 'directo' ? 'selected' : ''}>Directo</option>
            </select>
            <select aria-label="Filtrar por revisión" onchange="HubViewsVentas.setField('reviewFilter', this.value)">
              <option value="all" ${salesState.reviewFilter === 'all' ? 'selected' : ''}>Toda la revisión</option>
              <option value="pending" ${salesState.reviewFilter === 'pending' ? 'selected' : ''}>Por revisar</option>
              <option value="authorized" ${salesState.reviewFilter === 'authorized' ? 'selected' : ''}>Autorizadas</option>
              <option value="rejected" ${salesState.reviewFilter === 'rejected' ? 'selected' : ''}>No autorizadas</option>
            </select>
            <div class="review-periods">
              ${[
                ['all', 'Todas'],
                ['today', 'Hoy'],
                ['days', 'Días anteriores'],
                ['months', 'Meses anteriores'],
                ['years', 'Años anteriores']
              ]
                .map(([id, lbl]) => `<button type="button" class="${salesState.reviewPeriod === id ? 'active' : ''}" onclick="HubViewsVentas.setField('reviewPeriod', '${id}')">${lbl}</button>`)
                .join('')}
            </div>
            <span>${shown.length} ventas</span>
          </section>

          <section class="card review-selection-bar">
            <strong>${selectedIds.length ? `${selectedIds.length} seleccionada(s)` : 'Selecciona ventas para autorizar o dar salida'}</strong>
            <div>
              <button type="button" class="review-authorize-selected" ${selectedIds.length ? '' : 'disabled'} onclick="HubViewsVentas.authorizeSelected()">⊙ Autorizar seleccionadas</button>
              <button type="button" class="review-exit-button" onclick="HubViewsVentas.markWarehouseExit()">🛒 Marcar salida de almacén</button>
            </div>
          </section>

          <section class="card review-table-wrap">
            <table class="review-table">
              <thead>
                <tr>
                  <th></th><th>ID VENTA</th><th>CANAL</th><th>TÍTULO</th><th>RECETA (ESPERADO)</th><th>LO QUE SE SURTIÓ</th><th>FECHA Y HORA</th><th>REVISIÓN</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </section>

          ${renderReviewDrawer(db)}
          ${renderSalesModal(db)}
          ${renderToast()}
        </div>`
    };
  }

  // =========================================================================
  // MODALES Y DRAWERS DE VENTAS (todos dentro de .sales-page)
  // =========================================================================
  function renderRecipeEditorModal(db) {
    const ed = salesState.recipeEditor;
    if (!ed) return '';
    const parts = (db.derived && db.derived.numerosDeParte) || [];

    return `
      <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeRecipeEditor()">
        <div class="sale-recipe-editor">
          <header>
            <h2>Editar receta de la venta · ${esc(ed.idOmova)}</h2>
            <button type="button" onclick="HubViewsVentas.closeRecipeEditor()">×</button>
          </header>
          <div class="sale-recipe-editor-body">
            <div class="sale-recipe-note">
              <strong>Solo cambia esta venta.</strong> La receta maestra <code>${esc(ed.idOmova)}</code> en la base de datos de <em>Omova Hub</em> permanece intacta.
            </div>
            <table>
              <thead>
                <tr><th>Número de parte</th><th style="width:110px;">Cantidad</th><th style="width:90px;"></th></tr>
              </thead>
              <tbody>
                ${ed.comps
                  .map(
                    (c, i) => {
                      const inCatalog = parts.some((p) => p.np === c.np);
                      if (global.HubPartPicker) {
                        HubPartPicker.registerCallback(`sale-rec-comp-${i}`, (np) => {
                          HubViewsVentas.updateEditorComp(i, 'np', np);
                          HubApp.render();
                        });
                      }
                      return `<tr>
                      <td>
                        ${global.HubPartPicker
                          ? HubPartPicker.render({ id: `sale-rec-comp-${i}`, value: c.np, compact: true })
                          : `<select style="width:100%;padding:8px;border:1px solid #d6dde7;border-radius:7px;" onchange="HubViewsVentas.updateEditorComp(${i}, 'np', this.value)">
                              ${!inCatalog && c.np ? `<option value="${esc(c.np)}" selected>${esc(c.np)} (en venta)</option>` : ''}
                              ${parts.map((p) => `<option value="${esc(p.np)}" ${c.np === p.np ? 'selected' : ''}>${esc(p.np)} · ${esc(p.desc)}</option>`).join('')}
                            </select>`}
                      </td>
                      <td>
                        <input type="number" min="1" value="${c.qty}" style="padding:8px;" oninput="HubViewsVentas.updateEditorComp(${i}, 'qty', this.value)">
                      </td>
                      <td>
                        <button type="button" class="modal-cancel" style="padding:6px 10px;" ${ed.comps.length <= 1 ? 'disabled' : ''} onclick="HubViewsVentas.removeEditorComp(${i})">Quitar</button>
                      </td>
                    </tr>`;
                    }
                  )
                  .join('')}
              </tbody>
            </table>
            <div>
              <button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.addEditorComp()">＋ Agregar pieza a esta venta</button>
            </div>
          </div>
          <footer>
            <button type="button" class="modal-cancel" onclick="HubViewsVentas.resetEditorRecipe()">Restaurar receta base</button>
            <div style="display:flex;gap:8px;">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeRecipeEditor()">Cancelar</button>
              <button type="button" class="primary" onclick="HubViewsVentas.saveRecipeEditor()">Guardar en esta venta</button>
            </div>
          </footer>
        </div>
      </div>`;
  }

  function renderScanModal(db) {
    if (!salesState.scanSaleId) return '';
    const sale = (db.derived.sales || []).find((s) => s.id === salesState.scanSaleId);
    if (!sale) return '';
    const items = salesState.scanWorkItems || sale.items;
    const item = items[salesState.scanActiveItemIdx] || items[0];
    const totalReq = item.components.reduce((a, c) => a + c.qty, 0);
    const totalDone = item.components.reduce((a, c) => a + Math.min(c.qty, c.scanned || 0), 0);
    const pct = totalReq ? Math.round((totalDone / totalReq) * 100) : 100;
    const allComplete = items.every((it) => it.components.every((c) => (c.scanned || 0) >= c.qty));

    return `
      <div class="scan-backdrop" onclick="if(event.target===this) HubViewsVentas.requestCloseScanModal()">
        <section class="scan-modal">
          <header class="scan-header">
            <div>
              <h2>Surtir venta</h2>
              <b class="priority-ontime">A TIEMPO</b>
              <span class="scan-channel">${esc(channelDisplayName(sale.channel))}</span>
              <small># Venta: ${esc(sale.number)}</small>
            </div>
            <button type="button" onclick="HubViewsVentas.requestCloseScanModal()">×</button>
          </header>

          ${items.length > 1
            ? `<div class="scan-product-tabs">
                ${items.map((it, i) => `<button type="button" class="${i === salesState.scanActiveItemIdx ? 'active' : ''}" onclick="HubViewsVentas.setField('scanActiveItemIdx', ${i})"><small>${esc(it.idOmova)}</small><strong>${esc(it.title)}</strong></button>`).join('')}
              </div>`
            : ''}

          <div class="scan-body">
            <div class="scan-left">
              <h4>ESCANEA EL CÓDIGO DEL PRODUCTO</h4>
              <h3>${esc(item.title)} <span>${esc(item.classification || 'KF')}</span></h3>
              <form class="scanner-input ${salesState.scanError ? 'error' : totalDone === totalReq ? 'success' : ''}" onsubmit="event.preventDefault(); HubViewsVentas.handleScanSubmit();">
                <svg viewBox="0 0 24 24"><path d="M4 7V5h3M17 5h3v2M4 17v2h3M17 19h3v-2M7 12h10"></path></svg>
                <input id="scan-barcode-input" placeholder="${totalDone === totalReq ? 'Producto completo' : 'Esperando escaneo… (ej. OMF-006)'}" value="${esc(salesState.scanInput)}" oninput="HubViewsVentas.setField('scanInput', this.value, true)">
              </form>
              <p class="scan-help">El surtido se guarda solo al confirmar la venta completa.</p>
              ${salesState.scanError ? `<p class="scan-error">${esc(salesState.scanError)}</p>` : ''}
              ${salesState.scanSuccess ? `<p class="scan-success">${esc(salesState.scanSuccess)}</p>` : ''}

              <div class="recent-scans">
                ${item.components
                  .map(
                    (c) => `<div>
                      <span>${(c.scanned || 0) >= c.qty ? '✓' : '○'}</span>
                      <div><strong>${esc(c.np)}</strong><br><small>Escaneados: ${c.scanned || 0} / ${c.qty}</small></div>
                      <button type="button" class="hub-btn-sm" ${(c.scanned || 0) >= c.qty ? 'disabled' : ''} onclick="HubViewsVentas.quickScan('${esc(c.np)}')">+1 Escaneo</button>
                    </div>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="scan-right">
              <h4>ESPECIFICACIONES TÉCNICAS</h4>
              <div class="technical-specs">
                <div><span>ID Omova</span><strong>${esc(item.idOmova)}</strong></div>
                <div><span>Publicación</span><strong>${esc(item.pubCode)}</strong></div>
                <div><span>Entidad fiscal</span><strong>${esc(sale.owner)}</strong></div>
              </div>

              <div class="scan-progress-label">
                <span>Progreso de surtido</span>
                <strong>${pct}%</strong>
              </div>
              <div class="scan-progress"><i style="width:${pct}%"></i></div>

              <h4>ARTÍCULOS DE LA RECETA (${totalDone === totalReq ? 'completos' : 'pendientes'})</h4>
              <div class="recipe-components">
                ${item.components
                  .map(
                    (c) => `<div class="${(c.scanned || 0) >= c.qty ? 'complete' : ''}">
                      <div class="component-icon">${(c.scanned || 0) >= c.qty ? '✓' : '□'}</div>
                      <strong>${esc(c.np)}</strong>
                      <b>${c.scanned || 0} / ${c.qty}</b>
                    </div>`
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <footer class="scan-footer">
            <button type="button" class="report-missing" onclick="HubViewsVentas.openReportFromScan(${sale.id})">△ Reporte</button>
            <button type="button" class="confirm-fulfillment" ${allComplete ? '' : 'disabled'} onclick="HubViewsVentas.confirmFulfillment(${sale.id})">Confirmar surtido ⊙</button>
          </footer>
        </section>
      </div>`;
  }

  function renderReviewDrawer(db) {
    if (!salesState.drawerSaleId) return '';
    const s = (db.derived.sales || []).find((x) => x.id === salesState.drawerSaleId);
    if (!s) return '';

    return `
      <div class="review-drawer-backdrop" onclick="if(event.target===this) HubViewsVentas.closeDrawer()">
        <aside class="review-drawer">
          <header>
            <h2>${esc(s.number)} · detalle</h2>
            <button type="button" onclick="HubViewsVentas.closeDrawer()">×</button>
          </header>
          <div class="review-drawer-content">
            ${s.items
              .map(
                (it) => `<div class="review-detail-product">
                  <h3>${esc(it.title)}</h3>
                  <p><span class="review-channel detail">${esc(channelDisplayName(s.channel))}</span> · ${esc(it.idOmova)} · ${esc(s.owner)}</p>
                  <div class="review-detail-columns">
                    <article>
                      <h4>RECETA (ESPERADO)</h4>
                      ${it.components.map((c) => `<span>${esc(c.np)} <i>× ${c.qty}</i></span>`).join('')}
                    </article>
                    <article>
                      <h4>LO QUE SE SURTIÓ</h4>
                      ${it.components.map((c) => `<span>${esc(c.pickedNp || c.np)} <i>× ${c.pickedQty || c.qty}</i></span>`).join('')}
                    </article>
                  </div>
                  <div class="review-match" style="min-height:auto;margin-top:14px;">
                    <strong>✓ El surtido coincide con la receta</strong>
                    <span>Todas las piezas validadas correctamente en almacén.</span>
                  </div>
                </div>`
              )
              .join('')}
          </div>
          <footer>
            ${s.exited
              ? `<span class="review-locked-note" style="grid-column:1/-1;">✓ Esta venta ya salió de almacén; su revisión ya no se puede cambiar.</span>`
              : `<button type="button" class="reject" onclick="HubDB.actions.setSaleReview([${s.id}], 'rejected'); HubViewsVentas.closeDrawer();">No autorizar</button>
                 <button type="button" class="authorize" onclick="HubDB.actions.setSaleReview([${s.id}], 'authorized'); HubViewsVentas.closeDrawer();">Autorizar venta</button>`}
          </footer>
        </aside>
      </div>`;
  }

  function renderSalesModal(db) {
    if (!salesState.modal) return '';
    const { type, payload } = salesState.modal;

    if (type === 'delete_sale') {
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <div class="delete-modal">
            <h2>¿Eliminar venta cargada?</h2>
            <p>Se eliminará la venta <strong>#${esc(payload.number)}</strong> y sus productos relacionados. Esta acción no se puede deshacer.</p>
            <div class="modal-actions">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="button" class="modal-delete" onclick="HubDB.actions.deleteSale(${payload.id}); HubViewsVentas.closeModal();">Eliminar venta</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'cancel_loaded') {
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <form class="cancel-sales-modal" onsubmit="event.preventDefault(); HubViewsVentas.submitCancelLoaded(this);">
            <h2>Marcar venta cancelada</h2>
            <p>Se cancelarán <strong>${payload.ids.length}</strong> venta(s). No se mandarían a surtir y no descuentan inventario.</p>
            <label>MOTIVO *
              <input name="reason" minlength="6" required placeholder="Motivo de cancelación (mín. 6 caracteres)">
              <small>Mínimo 6 caracteres. Queda en el registro del día para facturación.</small>
            </label>
            <div class="modal-actions" style="margin-top:16px;">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="submit" class="confirm-cancellation">Confirmar cancelación</button>
            </div>
          </form>
        </div>`;
    }

    if (type === 'enable_sale') {
      const s = payload;
      const parts = String(s.deliveryRaw || '').split(' ');
      const defDate = parts[0] && /^\d{4}-\d{2}-\d{2}$/.test(parts[0]) ? parts[0] : today;
      const defTime = parts[1] || '16:00';
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <form class="cancel-sales-modal" onsubmit="event.preventDefault(); HubViewsVentas.submitEnableSale(this, ${s.id});">
            <h2 style="margin-bottom:14px;">Cambiar estatus de la venta #${esc(s.number)}</h2>
            <p>Actualmente está marcada como <strong>${s.status === 'out_of_stock' || s.requiresReschedule ? 'SIN STOCK' : 'CANCELADA'}</strong> (${esc(s.reportNote || 'Sin motivo')}).</p>
            <div style="display:grid;gap:12px;margin-bottom:14px;">
              <label>NUEVO ESTATUS
                <select name="status" style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;margin-top:6px;">
                  <option value="loaded">Habilitada (lista para editar receta y mandar a surtir)</option>
                </select>
              </label>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <label>FECHA ENTREGA<input type="date" name="deliveryDate" value="${esc(defDate)}" required></label>
                <label>HORA ENTREGA<input type="time" name="deliveryTime" value="${esc(defTime)}" required></label>
              </div>
            </div>
            <div class="modal-actions">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="submit" class="primary">Habilitar venta</button>
            </div>
          </form>
        </div>`;
    }

    if (type === 'report_issue') {
      const { saleId, defaultType, fromReview } = payload;
      if (fromReview) {
        const isCancel = defaultType === 'cancelled';
        return `
          <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
            <form class="cancel-sales-modal" onsubmit="event.preventDefault(); HubViewsVentas.submitReviewReport(this, ${saleId}, '${esc(defaultType)}');">
              <h2 style="margin-bottom:14px;">${isCancel ? 'Cancelar venta' : 'Reportar sin stock'}</h2>
              <p>${isCancel
                ? (db.requestedChangesEnabled ? 'La venta regresará a Carga de ventas diarias como CANCELADA.' : 'La venta quedará cancelada en el registro del día.')
                : (db.requestedChangesEnabled ? 'La venta regresará a Carga de ventas diarias como pendiente por falta de stock.' : 'La venta permanecerá en el Panel de surtido como pendiente por falta de stock.')}</p>
              <label>MOTIVO <b>*</b>
                <input name="note" minlength="3" required value="${isCancel ? '' : 'Sin stock físico'}" placeholder="Mínimo 3 caracteres.">
                <small>Mínimo 3 caracteres.</small>
              </label>
              <div class="modal-actions" style="margin-top:16px;">
                <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
                <button type="submit" class="confirm-cancellation">Enviar reporte</button>
              </div>
            </form>
          </div>`;
      }

      return `
        <div class="report-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <form class="report-modal" onsubmit="event.preventDefault(); HubViewsVentas.submitReport(this, ${saleId});">
            <header>
              <h2>Reportar incidencia en venta</h2>
              <button type="button" onclick="HubViewsVentas.closeModal()">×</button>
            </header>
            <div class="report-modal-content">
              <label>TIPO DE REPORTE <b>*</b></label>
              <label class="report-option"><input type="radio" name="rtype" value="out_of_stock" ${defaultType === 'out_of_stock' ? 'checked' : ''}> Sin stock físico</label>
              <label class="report-option"><input type="radio" name="rtype" value="cancelled" ${defaultType === 'cancelled' ? 'checked' : ''}> Venta cancelada</label>
              <label class="report-note-label">MOTIVO / OBSERVACIÓN <b>*</b>
                <textarea name="note" minlength="3" required placeholder="Describe el motivo…">${defaultType === 'out_of_stock' ? 'Sin stock físico' : ''}</textarea>
              </label>
            </div>
            <footer>
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="submit" class="send-report">Enviar reporte</button>
            </footer>
          </form>
        </div>`;
    }

    if (type === 'sale_trace') {
      const s = payload;
      const allocs = s.allocations || [];
      const totalCost = allocs.reduce((a, x) => a + x.qty * x.unitCostMxn, 0);
      return `
        <div class="sale-trace-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <section class="sale-trace-modal">
            <header>
              <h2>Trazabilidad · venta ${esc(s.number)}</h2>
              <button type="button" onclick="HubViewsVentas.closeModal()">×</button>
            </header>
            <p class="sale-trace-meta">Salida de ${esc(s.exitedWarehouse || 'AZ')} · ${esc(s.exitedAt)}${s.returned ? ` · Devuelta a DEV (${esc(s.returnReason)})` : ''}</p>
            <table>
              <thead>
                <tr><th>Pieza</th><th>Cant.</th><th>Entrada</th><th>Orden</th><th>Release</th><th>Proveedor</th><th>Pedimento / folio</th><th>Recepción</th><th>Costo</th></tr>
              </thead>
              <tbody>
                ${allocs.length
                  ? allocs
                      .map(
                        (a) => `<tr>
                          <td><strong>${esc(a.np)}</strong></td>
                          <td>${a.qty}</td>
                          <td>${esc(a.entryNumber)}</td>
                          <td>${esc(a.oc)}</td>
                          <td>${esc(a.releaseNumber)}</td>
                          <td>${esc(a.supplier)}</td>
                          <td>${esc(a.pedimento)}</td>
                          <td>${esc(a.receivedAt)}</td>
                          <td>${money(a.qty * a.unitCostMxn)}</td>
                        </tr>`
                      )
                      .join('')
                  : '<tr><td colspan="9">Sin asignaciones registradas.</td></tr>'}
              </tbody>
              <tfoot>
                <tr><td colspan="8">Costo total de la venta</td><td>${money(totalCost)}</td></tr>
              </tfoot>
            </table>
          </section>
        </div>`;
    }

    if (type === 'sale_return') {
      const s = payload;
      return `
        <div class="sale-trace-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <form class="sale-trace-modal small" onsubmit="event.preventDefault(); HubViewsVentas.submitReturn(this, ${s.id});">
            <header>
              <h2>Devolución · venta ${esc(s.number)}</h2>
              <button type="button" onclick="HubViewsVentas.closeModal()">×</button>
            </header>
            <p class="sale-trace-meta">Las piezas regresan al almacén DEV conservando su entrada, orden de compra y pedimento originales.</p>
            <label>Motivo *<textarea name="reason" rows="3" required placeholder="Ej. Cliente devolvió el kit sin abrir"></textarea></label>
            <footer style="margin-top:14px;">
              <button type="button" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="submit" class="primary">Registrar devolución</button>
            </footer>
          </form>
        </div>`;
    }

    return '';
  }

  function renderToast() {
    if (!salesState.toast) return '';
    return `
      <div class="sales-toast-stack">
        <div class="sales-toast ${salesState.toast.isError ? 'is-error' : ''}">
          <span>${salesState.toast.isError ? '!' : '✓'}</span>
          <div>
            <strong>${esc(salesState.toast.title)}</strong>
            ${salesState.toast.subtitle ? `<small>${esc(salesState.toast.subtitle)}</small>` : ''}
          </div>
        </div>
      </div>`;
  }

  // =========================================================================
  // ACCIONES EXPUESTAS DE VENTAS
  // =========================================================================
  const HubViewsVentas = {
    renderCargarVentas,
    renderPanelSurtido,
    renderVerVentas,

    setChannel(ch) {
      salesState.channel = ch;
      if (ch !== 'mercado_libre') salesState.full = false;
      salesState.pubErrors = {};
      HubApp.render();
    },
    setOwner(v) {
      salesState.ownerId = v;
      salesState.fiscalEntityError = '';
      HubApp.render();
    },
    setSaleNumber(v) {
      salesState.saleNumber = v;
      salesState.saleNumberError = '';
      HubApp.render();
    },
    setField(k, v, silent) {
      salesState[k] = v;
      if (!silent) HubApp.render();
    },
    setPub(idx, val) {
      salesState.pubs[idx] = val;
      delete salesState.pubErrors[idx];
      delete salesState.customComponentsByIdx[idx];
      HubApp.render();
    },
    addPub() {
      salesState.pubs.push('');
      HubApp.render();
    },
    removePub(idx) {
      salesState.pubs.splice(idx, 1);
      delete salesState.customComponentsByIdx[idx];
      salesState.pubErrors = {};
      HubApp.render();
    },
    submitSale() {
      salesState.fiscalEntityError = '';
      salesState.saleNumberError = '';
      salesState.pubErrors = {};
      const res = HubDB.actions.createSale({
        channel: salesState.channel,
        channelLabel: channelDisplayName(salesState.channel),
        ownerId: salesState.ownerId,
        number: salesState.saleNumber,
        full: salesState.full,
        deliveryDate: salesState.deliveryDate,
        deliveryTime: salesState.deliveryTime,
        pubs: salesState.pubs,
        customComponentsByIdx: salesState.customComponentsByIdx
      });
      if (!res.ok) {
        if (res.fiscalEntityError) salesState.fiscalEntityError = res.fiscalEntityError;
        if (res.saleNumberError) salesState.saleNumberError = res.saleNumberError;
        if (res.pubErrors) salesState.pubErrors = res.pubErrors;
        HubApp.render();
        return;
      }
      salesState.saleNumber = '';
      salesState.customComponentsByIdx = {};
      showToast(
        'Venta cargada',
        res.replacedCancelled ? 'Se registró usando el número de una venta previa cancelada.' : 'Lista para mandar a surtir.'
      );
    },

    // Editor de receta por venta (Cambios 1 y 2)
    openDraftRecipeEditor(idx) {
      const pub = salesState.pubs[idx];
      const match = HubDB.findRecipeByPub(pub);
      if (!match) return;
      const base = HubDB.parseRecipeComponents(match.RECETA).map((c) => ({ np: c.codigo, qty: HubDB.num(c.cantidad) || 1 }));
      const current = salesState.customComponentsByIdx[idx] || base;
      salesState.recipeEditor = {
        mode: 'draft',
        idx,
        idOmova: match.ID_Omova,
        comps: current.map((c) => ({ ...c }))
      };
      HubApp.render();
    },
    openEditSaleRecipe(saleId, itemIdx) {
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === saleId);
      if (!s || !s.items[itemIdx]) return;
      const item = s.items[itemIdx];
      salesState.recipeEditor = {
        mode: 'sale',
        saleId,
        itemIdx,
        idOmova: item.idOmova,
        comps: item.components.map((c) => ({ np: c.np, qty: c.qty }))
      };
      HubApp.render();
    },
    closeRecipeEditor() {
      salesState.recipeEditor = null;
      HubApp.render();
    },
    updateEditorComp(i, field, val) {
      if (!salesState.recipeEditor || !salesState.recipeEditor.comps[i]) return;
      salesState.recipeEditor.comps[i][field] = field === 'qty' ? Math.max(1, HubDB.num(val)) : val;
    },
    addEditorComp() {
      if (!salesState.recipeEditor) return;
      const firstPart = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMF-006';
      salesState.recipeEditor.comps.push({ np: firstPart, qty: 1 });
      HubApp.render();
    },
    removeEditorComp(i) {
      if (!salesState.recipeEditor || salesState.recipeEditor.comps.length <= 1) return;
      salesState.recipeEditor.comps.splice(i, 1);
      HubApp.render();
    },
    resetEditorRecipe() {
      const ed = salesState.recipeEditor;
      if (!ed) return;
      if (ed.mode === 'draft') {
        delete salesState.customComponentsByIdx[ed.idx];
      } else {
        HubDB.actions.resetSaleItemRecipe(ed.saleId, ed.itemIdx);
      }
      salesState.recipeEditor = null;
      showToast('Receta restaurada', `La venta volvió a la receta base ${ed.idOmova}.`);
    },
    saveRecipeEditor() {
      const ed = salesState.recipeEditor;
      if (!ed) return;
      if (ed.mode === 'draft') {
        salesState.customComponentsByIdx[ed.idx] = ed.comps.map((c) => ({ ...c }));
      } else {
        HubDB.actions.updateSaleItemRecipe(ed.saleId, ed.itemIdx, ed.comps);
      }
      salesState.recipeEditor = null;
      showToast('Receta de venta actualizada', `Solo se modificó esta venta; la base ${ed.idOmova} sigue intacta.`);
    },

    // Habilitar venta cancelada / sin stock (Cambio 3)
    openEnableSaleModal(saleId) {
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === saleId);
      if (s) { salesState.modal = { type: 'enable_sale', payload: s }; HubApp.render(); }
    },
    submitEnableSale(form, saleId) {
      const fd = new FormData(form);
      HubDB.actions.updateSaleStatusInLoad(saleId, {
        deliveryDate: fd.get('deliveryDate'),
        deliveryTime: fd.get('deliveryTime')
      });
      salesState.modal = null;
      showToast('Venta habilitada', 'Ya puedes editar su receta o mandarla de nuevo a surtir.');
    },

    toggleLoaded(id, checked) {
      salesState.selectedLoaded[id] = checked;
      HubApp.render();
    },
    toggleExpandPubs(id) {
      salesState.expandedProducts[id] = !salesState.expandedProducts[id];
      HubApp.render();
    },
    sendToFulfillment() {
      const ids = Object.keys(salesState.selectedLoaded).filter((k) => salesState.selectedLoaded[k]).map(Number);
      if (!ids.length) return;
      HubDB.actions.sendSalesToFulfillment(ids);
      salesState.selectedLoaded = {};
      showToast('Enviadas a surtido', `${ids.length} venta(s) pasaron al Panel de surtido.`);
    },
    openDeleteSale(id) {
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === id);
      if (s) { salesState.modal = { type: 'delete_sale', payload: s }; HubApp.render(); }
    },
    openCancelLoaded() {
      const ids = Object.keys(salesState.selectedLoaded).filter((k) => salesState.selectedLoaded[k]).map(Number);
      if (ids.length) { salesState.modal = { type: 'cancel_loaded', payload: { ids } }; HubApp.render(); }
    },
    submitCancelLoaded(form) {
      const reason = new FormData(form).get('reason');
      HubDB.actions.cancelSales(salesState.modal.payload.ids, reason);
      salesState.selectedLoaded = {};
      salesState.modal = null;
      HubApp.render();
    },

    // Panel de surtido
    clearSurtidoFilters() {
      salesState.surtidoPill = 'all';
      salesState.surtidoChannel = '';
      salesState.surtidoType = '';
      HubApp.render();
    },
    printOrder(id) {
      HubDB.actions.markPrinted([id]);
      showToast('Comanda enviada a impresora', `Formato ${salesState.printerFormat.toUpperCase()}`);
    },
    printAllPending() {
      const ids = (HubDB.state.derived.sales || []).filter((s) => s.status === 'in_fulfillment' && !s.printed && !s.pendingStock).map((s) => s.id);
      if (!ids.length) { showToast('Sin comandas pendientes', 'Todas las ventas activas ya tienen comanda impresa.'); return; }
      HubDB.actions.markPrinted(ids);
      showToast('Comandas impresas', `${ids.length} comanda(s) enviadas.`);
    },
    testPrint() {
      showToast('Impresión de prueba (QA)', `Formato ${salesState.printerFormat.toUpperCase()} listo.`);
    },
    openScanModal(id) {
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === id);
      if (!s) return;
      salesState.scanSaleId = id;
      salesState.scanActiveItemIdx = 0;
      salesState.scanInput = '';
      salesState.scanError = '';
      salesState.scanSuccess = '';
      salesState.scanWorkItems = JSON.parse(JSON.stringify(s.items));
      HubApp.render();
    },
    requestCloseScanModal() {
      const items = salesState.scanWorkItems || [];
      const scannedUnits = items.reduce((sum, it) => sum + it.components.reduce((a, c) => a + (c.scanned || 0), 0), 0);
      if (scannedUnits > 0) {
        if (!window.confirm('Aún no confirmas el surtido. Si cierras, se pierden los escaneos de esta venta. ¿Cerrar de todos modos?')) {
          return;
        }
      }
      salesState.scanSaleId = null;
      salesState.scanWorkItems = null;
      HubApp.render();
    },
    handleScanSubmit() {
      const code = (salesState.scanInput || '').trim().toUpperCase();
      salesState.scanInput = '';
      if (!code) return;
      this.quickScan(code);
    },
    quickScan(code) {
      const items = salesState.scanWorkItems;
      if (!items) return;
      const item = items[salesState.scanActiveItemIdx] || items[0];
      const comp = item.components.find((c) => c.np.toUpperCase() === code.toUpperCase() && (c.scanned || 0) < c.qty);
      if (!comp) {
        salesState.scanError = `El código "${code}" no corresponde a un artículo pendiente de esta receta.`;
        salesState.scanSuccess = '';
      } else {
        comp.scanned = (comp.scanned || 0) + 1;
        comp.pickedNp = comp.np;
        comp.pickedQty = comp.scanned;
        salesState.scanError = '';
        salesState.scanSuccess = `Escaneado ${comp.np} (${comp.scanned}/${comp.qty})`;
      }
      HubApp.render();
    },
    confirmFulfillment(saleId) {
      HubDB.actions.confirmFulfillment(saleId, salesState.scanWorkItems);
      salesState.scanSaleId = null;
      salesState.scanWorkItems = null;
      showToast('Surtido confirmado', 'La venta pasó a Ver ventas para revisión y salida.');
    },
    openReportFromScan(saleId) {
      salesState.scanSaleId = null;
      salesState.modal = { type: 'report_issue', payload: { saleId, defaultType: 'out_of_stock', fromReview: false } };
      HubApp.render();
    },
    openReportSingle(saleId, defaultType) {
      salesState.modal = { type: 'report_issue', payload: { saleId, defaultType, fromReview: true } };
      HubApp.render();
    },
    submitReport(form, saleId) {
      const fd = new FormData(form);
      const rtype = fd.get('rtype');
      HubDB.actions.reportFulfillmentIssue(saleId, rtype, fd.get('note'));
      salesState.modal = null;
      showToast(
        'Reporte enviado',
        HubDB.state.requestedChangesEnabled
          ? 'La venta regresó a Carga de ventas diarias para ajustar receta, reprogramar o habilitar.'
          : rtype === 'out_of_stock'
          ? 'La venta quedó en Panel de surtido como pendiente por falta de stock.'
          : 'Venta cancelada desde surtido. Se envió a Ver ventas.'
      );
    },
    submitReviewReport(form, saleId, rtype) {
      const note = new FormData(form).get('note');
      HubDB.actions.reportFulfillmentIssue(saleId, rtype, note);
      salesState.modal = null;
      showToast(
        'Reporte enviado',
        HubDB.state.requestedChangesEnabled
          ? 'La venta regresó a Carga de ventas diarias para cambiar su estatus o ajustar receta.'
          : rtype === 'out_of_stock'
          ? 'Sin stock físico. Se envió a Panel de surtido.'
          : 'Venta cancelada. Permanecerá en Ver ventas.'
      );
    },

    // Ver ventas
    toggleReview(id, checked) {
      salesState.selectedReviews[id] = checked;
      HubApp.render();
    },
    authorizeSelected() {
      const ids = Object.keys(salesState.selectedReviews).filter((k) => salesState.selectedReviews[k]).map(Number);
      if (!ids.length) return;
      HubDB.actions.setSaleReview(ids, 'authorized');
      showToast('Ventas autorizadas', `${ids.length} venta(s) listas para salida de almacén.`);
    },
    markWarehouseExit() {
      let ids = Object.keys(salesState.selectedReviews).filter((k) => salesState.selectedReviews[k]).map(Number);
      if (!ids.length) {
        ids = (HubDB.state.derived.sales || []).filter((s) => s.status === 'fulfilled' && !s.exited && s.reviewStatus === 'authorized').map((s) => s.id);
      }
      if (!ids.length) { showToast('Sin ventas autorizadas', 'Autoriza al menos una venta primero.', true); return; }
      const errs = HubDB.actions.exitSalesFromWarehouse(ids);
      salesState.selectedReviews = {};
      if (errs.length) showToast('Salida parcial con advertencia', errs[0], true);
      else showToast('Salida de almacén registrada', 'Inventario descontado por PEPS/FIFO.');
    },
    openDrawer(id) { salesState.drawerSaleId = id; HubApp.render(); },
    closeDrawer() { salesState.drawerSaleId = null; HubApp.render(); },
    openSaleTrace(id) {
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === id);
      if (!s) { window.alert('No fue posible cargar la trazabilidad.'); return; }
      salesState.modal = { type: 'sale_trace', payload: s };
      HubApp.render();
    },
    openReturnModal(id) {
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === id);
      if (s) { salesState.modal = { type: 'sale_return', payload: s }; HubApp.render(); }
    },
    submitReturn(form, saleId) {
      const reason = new FormData(form).get('reason');
      HubDB.actions.returnSale(saleId, reason);
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === saleId);
      salesState.modal = s ? { type: 'sale_trace', payload: s } : null;
      showToast('Devolución registrada', 'Piezas reingresadas al almacén DEV con trazabilidad intacta.');
    },
    closeModal() { salesState.modal = null; HubApp.render(); }
  };

  global.HubViewsVentas = HubViewsVentas;
})(window);
