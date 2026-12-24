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
    'VALVULA PISTON', 'SELLOS', 'BUJES', 'RADIADOR', 'ARNES',
    'KIT FIBRA', 'KIT FORRAR', 'FIBRA', 'RESINA',
    'KIT FORRAR + FLAKES', 'KIT FIBRA + FLAKES', 'FIBRA + FLAKES'
  ];

  function nowLocalDefaults() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}` };
  }

  const initDt = nowLocalDefaults();

  const salesState = {
    // Cargar ventas
    channel: 'mercado_libre',
    ownerId: '1',
    saleNumber: '',
    full: false,
    deliveryDate: initDt.date,
    deliveryTime: initDt.time,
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
    // Excepciones de surtido
    excQuery: '',
    excTypeFilter: 'all',
    excStatusFilter: 'all',
    exceptionModal: null, // { editId, requestedNp, acceptedCode, ruleType, durationType, validFrom, validUntil, reason, error }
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
    reviewQuery: '',
    reviewChannel: 'all',
    reviewFullFilter: 'all',
    reviewExitFilter: 'all',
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

  function loadChannelLabel(channel, reqEnabled) {
    if (reqEnabled) return channelDisplayName(channel);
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

  function parseDeliveryTs(sale) {
    const raw = String((sale && sale.deliveryRaw) || '').trim();
    if (raw) {
      const iso = raw.includes('T') ? raw : raw.replace(' ', 'T');
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime())) return d.getTime();
    }
    return Number.MAX_SAFE_INTEGER;
  }

  function getSaleUrgency(sale, reqEnabled) {
    const ts = parseDeliveryTs(sale);
    if (sale.pendingStock) {
      return { key: 'pending_stock', label: 'SIN STOCK', cls: 'pending-stock priority-urgent', badgeCls: 'priority-urgent', rank: 0, isUrgent: true, ts };
    }
    if (!reqEnabled) {
      return { key: 'ontime', label: 'A TIEMPO', cls: 'priority-ontime', badgeCls: 'priority-ontime', rank: 4, isUrgent: false, ts };
    }
    const now = Date.now();
    const diffMs = ts - now;
    if (ts !== Number.MAX_SAFE_INTEGER && diffMs < 0) {
      return { key: 'overdue', label: 'VENCIDA · URGENTE', cls: 'priority-urgent is-overdue', badgeCls: 'priority-urgent', rank: 1, isUrgent: true, ts };
    }
    if (ts !== Number.MAX_SAFE_INTEGER && diffMs <= 4 * 3600 * 1000) {
      return { key: 'urgent', label: 'URGENTE', cls: 'priority-urgent', badgeCls: 'priority-urgent', rank: 2, isUrgent: true, ts };
    }
    if (ts !== Number.MAX_SAFE_INTEGER && diffMs <= 24 * 3600 * 1000) {
      return { key: 'soon', label: 'PRONTO', cls: 'priority-soon', badgeCls: 'priority-soon', rank: 3, isUrgent: false, ts };
    }
    return { key: 'ontime', label: 'A TIEMPO', cls: 'priority-ontime', badgeCls: 'priority-ontime', rank: 4, isUrgent: false, ts };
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

  function renderJointRecipeCell(sale, reqEnabled) {
    if (!reqEnabled) return '—';
    const canEdit = !sale.exited && sale.status === 'loaded';
    return `
      <div style="display:flex;flex-direction:column;gap:5px;align-items:flex-start;">
        ${sale.items
          .map(
            (it, idx) => `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong>${esc(it.idOmova)}</strong>
              ${it.recipeModified ? '<span class="req-change-badge modified">Ajustada</span>' : ''}
              ${canEdit ? `<button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.openEditSaleRecipe(${sale.id}, ${idx})">✎ Editar receta</button>` : ''}
            </div>`
          )
          .join('')}
      </div>`;
  }

  // =========================================================================
  // 1. CARGAR VENTAS (/ventas/cargar)
  // =========================================================================
  function renderCargarVentas(db) {
    const d = db.derived || {};
    const reqEnabled = !!db.requestedChangesEnabled;
    if (reqEnabled && (!salesState.deliveryDate || !salesState.deliveryTime)) {
      const def = nowLocalDefaults();
      if (!salesState.deliveryDate) salesState.deliveryDate = def.date;
      if (!salesState.deliveryTime) salesState.deliveryTime = def.time;
    }
    const owners = (d.fiscalEntities || []).filter((o) => o.active && o.relationship === 'own');
    const allSales = d.sales || [];

    const sales = allSales.filter((s) => {
      if (s.status === 'loaded' || s.status === 'cancelled' || s.requiresReschedule) return true;
      if (reqEnabled && (s.status === 'out_of_stock' || s.returnedToLoad)) return true;
      return false;
    });

    const cancelledCount = sales.filter((s) => s.reportType === 'cancelled' || s.status === 'cancelled').length;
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
              <td>
                ${esc(s.loadedAt)}
                ${reqEnabled && s.reactivatedAt ? `<small class="report-tag" style="color:#1d4ed8;display:block;margin-top:2px;">↺ Reactivada: ${esc(s.reactivatedAt)}</small>` : ''}
                ${reqEnabled && s.firstPickedAt ? `<small class="report-tag" style="color:#64748b;display:block;margin-top:2px;">1.er surtido: ${esc(s.firstPickedAt)}</small>` : ''}
              </td>
              <td>
                <strong>${esc(s.number)}</strong>
                ${reqEnabled && s.replacedCancelled ? '<span class="req-change-badge">Reemplaza cancelada</span>' : ''}
              </td>
              <td>${esc(loadChannelLabel(s.channel, reqEnabled))}</td>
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
              <td>${isJoint ? renderJointRecipeCell(s, reqEnabled) : renderRecipeCell(first, s, 0, reqEnabled)}</td>
              <td>${isJoint ? '—' : formatPriceInt(first.price)}</td>
              <td>
                <div style="display:flex;gap:6px;align-items:center;">
                  ${reqEnabled && isCancelled
                    ? `<button type="button" class="sale-status-btn" style="color:#b91c1c;border-color:#fecaca;background:#fef2f2;" title="Eliminar venta cancelada (cambio #15)" onclick="HubViewsVentas.openDeleteSale(${s.id})">🗑 Eliminar cancelada</button>`
                    : s.status === 'loaded' || reqEnabled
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
                  (c) => `<button type="button" class="${salesState.channel === c.id ? 'active' : ''}" onclick="HubViewsVentas.setChannel('${c.id}')">${esc(reqEnabled ? channelDisplayName(c.id) : c.label)}</button>`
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
                  <small>ⓘ Solo Mercado Libre.${reqEnabled ? ' Se mantiene encendido tras cada carga hasta apagarlo o cambiar de canal.' : ''}</small>
                </div>
              </div>
              ${salesState.saleNumberError ? `<small class="field-error">${esc(salesState.saleNumberError)}</small>` : ''}
              <small>ⓘ Solo números, tal como aparece en el canal.${reqEnabled ? ' Se permite repetir si la venta previa está cancelada.' : ''}</small>

              <label>FECHA Y HORA DE ENTREGA <b>*</b></label>
              <div class="date-fields">
                <input id="sale-delivery-date" type="date" value="${esc(salesState.deliveryDate)}" onchange="HubViewsVentas.setField('deliveryDate', this.value)">
                <input id="sale-delivery-time" type="time" value="${esc(salesState.deliveryTime)}" onchange="HubViewsVentas.setField('deliveryTime', this.value)">
              </div>
              ${reqEnabled
                ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                     <small style="color:#15803d;">✓ Fecha y hora actuales prellenadas automáticamente.</small>
                     <button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.resetDateTimeNow()">↻ Hora actual</button>
                   </div>`
                : '<small>ⓘ En línea debes llenar fecha y hora manualmente en cada carga.</small>'}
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
              ${reqEnabled
                ? `<button type="button" class="cancel-selected" ${cancelledCount ? '' : 'disabled'} onclick="HubViewsVentas.openDeleteCancelled()">
                    🗑 Eliminar canceladas <span class="selection-count">(${cancelledCount})</span>
                  </button>`
                : ''}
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
  // Lista del Panel de surtido en el mismo orden en que se muestra en pantalla.
  // La usan tanto el render como la impresión masiva (cambio #16) para que no difieran.
  function getSurtidoShown(db) {
    const reqEnabled = !!db.requestedChangesEnabled;
    const allInFulfillment = ((db.derived || {}).sales || []).filter((s) => s.status === 'in_fulfillment');
    const filtered = allInFulfillment.filter((s) => {
      const u = getSaleUrgency(s, reqEnabled);
      if (salesState.surtidoPill === 'urgent' && !u.isUrgent) return false;
      if (salesState.surtidoPill === 'soon' && u.key !== 'soon') return false;
      if (salesState.surtidoPill === 'ontime' && u.key !== 'ontime') return false;
      if (salesState.surtidoPill === 'unprinted' && s.printed) return false;
      if (salesState.surtidoChannel && s.channel !== salesState.surtidoChannel) return false;
      if (salesState.surtidoType && !s.items.some((it) => String(it.classification || '').toUpperCase() === salesState.surtidoType)) return false;
      return true;
    });
    if (reqEnabled) {
      return filtered.slice().sort((a, b) => {
        const ua = getSaleUrgency(a, true);
        const ub = getSaleUrgency(b, true);
        if (ua.rank !== ub.rank) return ua.rank - ub.rank;
        return ua.ts - ub.ts;
      });
    }
    return filtered;
  }

  function renderPanelSurtido(db) {
    const d = db.derived || {};
    const reqEnabled = !!db.requestedChangesEnabled;
    const allInFulfillment = (d.sales || []).filter((s) => s.status === 'in_fulfillment');
    const fulfilledToday = (d.sales || []).filter((s) => s.status === 'fulfilled');

    const urgentCount = allInFulfillment.filter((s) => getSaleUrgency(s, reqEnabled).isUrgent).length;
    const printedToday = allInFulfillment.filter((s) => s.printed).length + fulfilledToday.length;

    const shown = getSurtidoShown(db);
    const reqOrder = reqEnabled;

    const listHtml = shown.length
      ? shown
          .map((s, listIdx) => {
            const first = s.items[0] || {};
            const urgency = getSaleUrgency(s, reqEnabled);
            const prioCls = urgency.cls;
            const prioText = urgency.label;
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
                  ${reqOrder ? `<small class="req-change-badge" style="align-self:flex-start;margin-top:4px;">Posición en lista: ${listIdx + 1} de ${shown.length}</small>` : ''}
                  ${db.requestedChangesEnabled && s.reactivatedAt ? `<small class="req-change-badge" style="align-self:flex-start;margin-top:4px;background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;">↺ Reactivada: ${esc(s.reactivatedAt)}${s.firstPickedAt ? ` · 1.er surtido: ${esc(s.firstPickedAt)}` : ''}</small>` : ''}
                </div>

                <div class="sale-product">
                  <span>NOMBRE DE LA PUBLICACIÓN</span>
                  ${s.items.length > 1
                    ? `<strong>VENTA CONJUNTA · ${s.items.length} PRODUCTOS</strong>`
                    : `<strong>${esc(first.title)}</strong>`}
                  <b class="product-tag ${HubDB.ocf && HubDB.ocf.isOcfCategory(first.classification) ? `ocf-cat-badge ${HubDB.ocf.getOcfCategoryBadgeClass(first.classification)}` : ''}">${esc(first.classification || 'KF')}</b>
                  ${s.items.some((it) => it.recipeModified) ? ' <span class="req-change-badge modified">Receta ajustada en venta</span>' : ''}
                  <div class="mock-products">
                    ${s.items.map((it) => {
                      const ocf = HubDB.ocf;
                      const partsRef = (d && d.numerosDeParte) || [];
                      const recMatch = (d.recetas || []).find((r) => String(r.ID_Omova || '').toUpperCase() === String(it.idOmova || '').toUpperCase());
                      const largo = it.largoCm || (recMatch && ocf && ocf.isOcfRecipe(recMatch) ? HubDB.num(recMatch.Año_Inicio) : 0);
                      const alto = it.altoCm || (recMatch && ocf && ocf.isOcfRecipe(recMatch) ? HubDB.num(recMatch.Año_Final) : 0);
                      const fibComp = (it.components || []).find((c) => /^OCF-\d+$/i.test(c.np));
                      const isForged = fibComp && ocf && ocf.isForgedFiber && ocf.isForgedFiber(fibComp.np);
                      const cutBanner = fibComp
                        ? (isForged
                            ? `<div class="ocf-cut-banner">⚖ <strong>Pesar ${ocf.formatNumberSmart(fibComp.qty)} g</strong> de <code>${esc(fibComp.np)}</code></div>`
                            : (largo > 0 && alto > 0
                                ? `<div class="ocf-cut-banner">✂ <strong>Cortar ${largo} × ${alto} cm</strong> → descuenta <strong>${ocf.formatNumberSmart(fibComp.qty)} cm²</strong> de <code>${esc(fibComp.np)}</code></div>`
                                : ''))
                        : '';
                      const compStr = (it.components || []).map((c) => {
                        const qtyTxt = ocf ? ocf.formatQtyWithUnit(c.qty, c.np, partsRef) : `${c.qty}`;
                        return `<span><strong>${esc(c.np)}</strong> · ${esc(qtyTxt)}</span>`;
                      }).join(' · ');
                      return `${cutBanner}<div><strong>${esc(it.idOmova)}:</strong> ${compStr}</div>`;
                    }).join('')}
                  </div>
                </div>

                <div class="fulfillment-actions">
                  ${s.pendingStock
                    ? `<small>${esc(s.reportNote || 'Reportada sin stock físico')}</small>`
                    : `<button type="button" class="print-order" onclick="HubViewsVentas.printOrder(${s.id})">${s.printed ? 'Reimprimir comanda' : 'Imprimir comanda'}</button>
                       ${s.printed ? '<span class="printed-order">✓ Comanda impresa</span>' : ''}
                       <button type="button" class="scan-button" onclick="HubViewsVentas.openScanModal(${s.id})">Escanear y validar</button>`}
                  ${db.requestedChangesEnabled
                    ? `<button type="button" class="review-detail-link" style="color:#b91c1c;margin-top:4px;" onclick="HubViewsVentas.openDeleteSale(${s.id})">Eliminar venta</button>`
                    : ''}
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
    const reqEnabled = !!db.requestedChangesEnabled;
    const allSales = (d.sales || []).filter((s) => s.status === 'fulfilled' || (s.status === 'cancelled' && !reqEnabled));

    const periodLabels = { all: 'la base actual', today: 'hoy', days: 'días anteriores', months: 'meses anteriores', years: 'años anteriores' };

    const porRevisar = allSales.filter((s) => s.status === 'fulfilled' && !s.exited && s.reviewStatus === 'pending').length;
    const discrepancia = allSales.filter((s) => s.reviewStatus === 'rejected').length;
    const autorizadas = allSales.filter((s) => s.reviewStatus === 'authorized' && !s.exited).length;
    const salidasHoy = allSales.filter((s) => s.exited).length;

    const rq = reqEnabled ? (salesState.reviewQuery || '').trim().toLowerCase() : '';
    const shown = allSales.filter((s) => {
      if (salesState.reviewChannel !== 'all' && s.channel !== salesState.reviewChannel) return false;
      if (reqEnabled && salesState.reviewFullFilter === 'only_full' && !s.full) return false;
      if (reqEnabled && salesState.reviewFullFilter === 'non_full' && s.full) return false;
      if (reqEnabled && salesState.reviewExitFilter === 'exited' && !s.exited) return false;
      if (reqEnabled && salesState.reviewExitFilter === 'pending_exit' && s.exited) return false;
      if (salesState.reviewFilter === 'pending' && s.reviewStatus !== 'pending') return false;
      if (salesState.reviewFilter === 'authorized' && s.reviewStatus !== 'authorized') return false;
      if (salesState.reviewFilter === 'rejected' && s.reviewStatus !== 'rejected') return false;
      if (rq) {
        const hay = [
          s.number,
          s.owner,
          ...(s.items || []).flatMap((it) => [
            it.pubCode,
            it.idOmova,
            it.title,
            ...(it.components || []).flatMap((c) => [c.np, c.pickedNp])
          ])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(rq)) return false;
      }
      return true;
    });

    const selectedIds = Object.keys(salesState.selectedReviews).filter((k) => salesState.selectedReviews[k]).map(Number);

    const rowsHtml = shown.length
      ? shown
          .map((s) => {
            const isSel = !!salesState.selectedReviews[s.id];
            const first = s.items[0] || {};
            const isCancelled = s.status === 'cancelled';

            const compMismatch = (c) => {
              const expQ = Number(c.qty || 0);
              const pickQ = c.pickedQty != null ? Number(c.pickedQty) : expQ;
              const pickNp = c.pickedNp || c.np;
              const npDiff = String(pickNp).toUpperCase() !== String(c.np || '').toUpperCase();
              return pickQ !== expQ || (npDiff && !c.usedException);
            };
            const hasRealDiscrepancy = !isCancelled && (s.items || []).some((it) => (it.components || []).some(compMismatch));

            const ocf = HubDB.ocf;
            const partsRef = (d && d.numerosDeParte) || [];
            const fmtSaleCompQty = (qty, np) => {
              if (!ocf) return `× ${qty}`;
              const code = String(np || '').trim().toUpperCase();
              const isOcfPart = ocf.isOcfSingleScanPart(code, partsRef) || /^(CFF|CCF)-\d+$/i.test(code);
              return isOcfPart ? ocf.formatQtyWithUnit(qty, code, partsRef) : `× ${qty}`;
            };

            const expectedHtml = s.items
              .map((it) => {
                const extraLive = !reqEnabled && Array.isArray(it.liveRecipeAddedParts) ? it.liveRecipeAddedParts : [];
                return `<div class="review-component-group">
                  <small>${esc(it.idOmova)}${it.recipeModified ? ' (ajustada)' : ''}</small>
                  ${it.components.map((c) => `<span>${esc(c.np)} <i>${esc(fmtSaleCompQty(c.qty, c.np))}</i></span>`).join('')}
                  ${extraLive.map((p) => `<span>${esc(p.np)} <i>${esc(fmtSaleCompQty(p.qty, p.np))}</i></span>`).join('')}
                </div>`;
              })
              .join('');

            const pickedHtml = isCancelled
              ? '<span class="cancelled-fulfillment">Sin surtir</span>'
              : s.items
                  .map((it) => {
                    const extraLive = !reqEnabled && Array.isArray(it.liveRecipeAddedParts) ? it.liveRecipeAddedParts : [];
                    return `<div class="review-component-group">
                      <small>${esc(it.idOmova)}</small>
                      ${it.components
                        .map((c) => {
                          const isMis = compMismatch(c);
                          const pickQ = c.pickedQty != null ? c.pickedQty : c.qty;
                          const pickNp = c.pickedNp || c.np;
                          return `<span${isMis ? ' class="mismatch"' : ''}>
                            ${esc(pickNp)} <i>${esc(fmtSaleCompQty(pickQ, pickNp))}</i>
                            ${c.usedException ? ` <b class="exc-badge-inline" title="${esc(c.exceptionNote || 'Regla de excepción aplicada')}">⇄ Excepción</b>` : ''}
                          </span>`;
                        })
                        .join('')}
                      ${extraLive.map((p) => `<span class="mismatch">${esc(p.np)} <i>× 0</i></span>`).join('')}
                    </div>`;
                  })
                  .join('');

            let decisionHtml = '';
            const deleteBtnHtml = reqEnabled
              ? `<button type="button" class="review-detail-link" style="color:#b91c1c;" onclick="HubViewsVentas.openDeleteSale(${s.id})">Eliminar</button>`
              : '';
            if (isCancelled) {
              decisionHtml = `
                <span class="cancelled-status">× CANCELADA</span><span class="cancelled-reason">△ Reportada · ${esc(s.reportNote || 'Cancelada')}</span>
                ${deleteBtnHtml ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">${deleteBtnHtml}</div>` : ''}`;
            } else if (s.returned) {
              decisionHtml = `
                <span class="warehouse-exited-status" style="color:#b45309;">↩ Devuelta a DEV</span>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openSaleTrace(${s.id})">Trazabilidad</button>
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>
                  ${deleteBtnHtml}
                </div>`;
            } else if (s.exited) {
              decisionHtml = `
                <span class="warehouse-exited-status">✓ Salido de almacén</span>
                ${(s.returns || []).length ? '<span class="warehouse-exited-status" style="color:#b45309;">↩ Devolución parcial</span>' : ''}
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openSaleTrace(${s.id})">Trazabilidad</button>
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openReturnModal(${s.id})">Devolución</button>
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>
                  ${deleteBtnHtml}
                </div>`;
            } else {
              decisionHtml = `
                <div class="review-decision">
                  <button type="button" class="${s.reviewStatus === 'authorized' ? 'active' : ''}" onclick="HubDB.actions.setSaleReview([${s.id}], 'authorized')">⊙ Sí</button>
                  <button type="button" class="rejected ${s.reviewStatus === 'rejected' ? 'active' : ''}" onclick="HubDB.actions.setSaleReview([${s.id}], 'rejected')">× No</button>
                </div>
                ${reqEnabled && hasRealDiscrepancy ? '<span class="discrepancy-block-badge">⚠ Discrepancia · salida bloqueada</span>' : ''}
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>
                  ${deleteBtnHtml}
                </div>
                <div class="review-report-actions">
                  <button type="button" onclick="HubViewsVentas.openReportSingle(${s.id}, 'cancelled')">Cancelar venta</button>
                  <button type="button" onclick="HubViewsVentas.openReportSingle(${s.id}, 'out_of_stock')">Reportar sin stock</button>
                </div>`;
            }

            const fullBadge = reqEnabled && s.full ? ' <span class="full-badge-pill">FULL</span>' : '';
            const recipeChangedBadge = reqEnabled && s.recipeChangedAfterFulfillment && !s.exited
              ? `<span class="recipe-changed-badge" title="${esc(s.recipeChangedNote || 'Se conserva la receta congelada al surtir.')}">↺ Receta modificada después del surtido</span>`
              : '';

            return `<tr class="${isSel ? 'is-selected' : ''} ${isCancelled ? 'reported-cancelled' : ''}">
              <td><input type="checkbox" ${isSel ? 'checked' : ''} ${isCancelled || s.exited ? 'disabled' : ''} onchange="HubViewsVentas.toggleReview(${s.id}, this.checked)"></td>
              <td><button type="button" class="review-sale-id" title="${esc(s.number)}" onclick="HubViewsVentas.openDrawer(${s.id})"><strong>${esc(s.number)}</strong></button></td>
              <td>
                <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;">
                  <span class="review-channel ${channelBadgeClass(s.channel)}">${esc(channelDisplayName(s.channel))}</span>${fullBadge}
                </div>
              </td>
              <td><strong>${esc(first.title || 'Venta')}</strong><small>${esc(s.owner)}${s.full ? ' · FULL' : ''}</small>${reqEnabled && s.full && !s.exited && s.reviewStatus === 'pending' ? '<span class="req-change-badge" style="display:inline-block;margin-top:4px;">Full · validar antes de descontar</span>' : ''}${recipeChangedBadge}</td>
              <td>${expectedHtml}</td>
              <td>${pickedHtml}</td>
              <td>
                ${esc(s.loadedAt)}
                ${reqEnabled && s.reactivatedAt ? `<small style="display:block;color:#1d4ed8;font-weight:600;margin-top:2px;">↺ Reactivada: ${esc(s.reactivatedAt)}</small>` : ''}
                ${reqEnabled && s.firstPickedAt ? `<small style="display:block;color:#64748b;margin-top:2px;">1.er surtido: ${esc(s.firstPickedAt)}</small>` : ''}
              </td>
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
            ${reqEnabled
              ? `<input id="review-search-input" type="search" class="review-search-input" placeholder="Buscar por # de venta, publicación o SKU…" value="${esc(salesState.reviewQuery)}" oninput="HubViewsVentas.setField('reviewQuery', this.value)">`
              : ''}
            <select aria-label="Filtrar por canal" onchange="HubViewsVentas.setField('reviewChannel', this.value)">
              <option value="all" ${salesState.reviewChannel === 'all' ? 'selected' : ''}>Por canal</option>
              <option value="mercado_libre" ${salesState.reviewChannel === 'mercado_libre' ? 'selected' : ''}>Mercado Libre</option>
              <option value="amazon" ${salesState.reviewChannel === 'amazon' ? 'selected' : ''}>Amazon FBM</option>
              <option value="pagina_web" ${salesState.reviewChannel === 'pagina_web' ? 'selected' : ''}>Web Afinazone</option>
              <option value="omova_url" ${salesState.reviewChannel === 'omova_url' ? 'selected' : ''}>Omova URL</option>
              <option value="directo" ${salesState.reviewChannel === 'directo' ? 'selected' : ''}>Directo</option>
            </select>
            ${reqEnabled
              ? `<select aria-label="Filtrar por Full" onchange="HubViewsVentas.setField('reviewFullFilter', this.value)">
                  <option value="all" ${salesState.reviewFullFilter === 'all' ? 'selected' : ''}>Todos</option>
                  <option value="only_full" ${salesState.reviewFullFilter === 'only_full' ? 'selected' : ''}>Solo Full</option>
                  <option value="non_full" ${salesState.reviewFullFilter === 'non_full' ? 'selected' : ''}>Sin Full</option>
                </select>
                <select aria-label="Filtrar por salida de almacén" onchange="HubViewsVentas.setField('reviewExitFilter', this.value)">
                  <option value="all" ${salesState.reviewExitFilter === 'all' ? 'selected' : ''}>Salida: Todas</option>
                  <option value="exited" ${salesState.reviewExitFilter === 'exited' ? 'selected' : ''}>Con salida de almacén</option>
                  <option value="pending_exit" ${salesState.reviewExitFilter === 'pending_exit' ? 'selected' : ''}>Sin salida de almacén</option>
                </select>`
              : ''}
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
    const reqEnabled = !!db.requestedChangesEnabled;
    const ocf = HubDB.ocf;
    const partsRef = (db.ops && db.ops.parts) || [];
    const isSingleScan = (c) => !!(reqEnabled && ocf && ocf.isOcfSingleScanPart && ocf.isOcfSingleScanPart(c.np, partsRef));
    const reqScansOf = (c) => (isSingleScan(c) ? 1 : c.qty);
    const doneScansOf = (c) => (isSingleScan(c) ? ((c.scanned || 0) >= c.qty ? 1 : 0) : Math.min(c.qty, c.scanned || 0));
    const totalReq = item.components.reduce((a, c) => a + reqScansOf(c), 0);
    const totalDone = item.components.reduce((a, c) => a + doneScansOf(c), 0);
    const pct = totalReq ? Math.round((totalDone / totalReq) * 100) : 100;
    const allComplete = items.every((it) => it.components.every((c) => (c.scanned || 0) >= c.qty));
    const hasOcfSingleScan = item.components.some((c) => isSingleScan(c));
    const urgency = getSaleUrgency(sale, reqEnabled);

    return `
      <div class="scan-backdrop" onclick="if(event.target===this) HubViewsVentas.requestCloseScanModal()">
        <section class="scan-modal">
          <header class="scan-header">
            <div>
              <h2>Surtir venta</h2>
              <b class="${urgency.badgeCls}">${urgency.label}</b>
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
                <input id="scan-barcode-input" placeholder="${totalDone === totalReq ? 'Producto completo' : 'Escanea clave Omova, equivalente o código UPC…'}" value="${esc(salesState.scanInput)}" oninput="HubViewsVentas.setField('scanInput', this.value, true)">
              </form>
              ${reqEnabled
                ? `<p class="scan-help scan-strict-warning">⚠ Mesa completa obligatoria: <strong>no se guardan escaneos incompletos</strong>. Si cierras antes de llegar al 100%, el escaneo regresa a 0. También admite reglas activas de <em>Excepciones</em> (equivalencias y UPC).</p>`
                : '<p class="scan-help">Modo actual en línea: si cierras sin terminar, conserva el escaneo parcial y solo valida clave exacta de la receta.</p>'}
              ${hasOcfSingleScan
                ? (() => {
                    const fibComp = (item.components || []).find((c) => /^OCF-\d+$/i.test(c.np));
                    const isForged = fibComp && ocf && ocf.isForgedFiber && ocf.isForgedFiber(fibComp.np);
                    const largo = item.largoCm || 0;
                    const alto = item.altoCm || 0;
                    const banner = fibComp
                      ? (isForged
                          ? `<div class="ocf-cut-banner" style="margin-top:6px;">⚖ <strong>Pesar ${ocf.formatNumberSmart(fibComp.qty)} g</strong> de <code>${esc(fibComp.np)}</code></div>`
                          : (largo > 0 && alto > 0
                              ? `<div class="ocf-cut-banner" style="margin-top:6px;">✂ <strong>Cortar ${largo} × ${alto} cm</strong> → descuenta <strong>${ocf.formatNumberSmart(fibComp.qty)} cm²</strong> de <code>${esc(fibComp.np)}</code></div>`
                              : ''))
                      : '';
                    return `${banner}<p class="scan-help" style="background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;padding:7px 10px;border-radius:8px;margin-top:6px;">
                      <strong>Fibra y Resina (OCF):</strong> basta con <strong>1 solo escaneo</strong> del código de fibra o resina para validar el material. La cantidad de la receta (<code>cm²</code> o <code>g</code>) es únicamente lo que se <strong>descuenta del stock</strong> al dar salida.
                    </p>`;
                  })()
                : ''}
              ${salesState.scanError ? `<p class="scan-error">${esc(salesState.scanError)}</p>` : ''}
              ${salesState.scanSuccess ? `<p class="scan-success">${esc(salesState.scanSuccess)}</p>` : ''}

              <div class="recent-scans">
                ${item.components
                  .map((c) => {
                    const single = isSingleScan(c);
                    const qtyTxt = ocf ? ocf.formatQtyWithUnit(c.qty, c.np, partsRef) : `${c.qty}`;
                    const doneSc = doneScansOf(c);
                    const reqSc = reqScansOf(c);
                    const rules = HubDB.getValidExceptionsForPart ? HubDB.getValidExceptionsForPart(c.np) : [];
                    const expandedOpts = [];
                    rules.forEach((r) => {
                      const codes = HubDB.getExceptionCodes ? HubDB.getExceptionCodes(r) : [r.acceptedCode];
                      codes.forEach((code) => {
                        if (code) expandedOpts.push({ code, ruleType: r.ruleType });
                      });
                    });
                    const rulesHtml = expandedOpts.length
                      ? `<div class="scan-exc-chips">
                          ${expandedOpts
                            .map((opt) => {
                              const tag = opt.ruleType === 'substitute' ? `⇄ Sustituto: ${esc(opt.code)}` : `▮▯ UPC: ${esc(opt.code)}`;
                              return `<span class="scan-exc-chip">${tag}</span>`;
                            })
                            .join('')}
                        </div>`
                      : '';
                    return `<div>
                      <span>${(c.scanned || 0) >= c.qty ? '✓' : '○'}</span>
                      <div>
                        <strong>${esc(c.np)}</strong>
                        ${single ? ' <span class="exc-badge-inline" style="background:#dbeafe;color:#1e40af;border-color:#93c5fd;">1 escaneo</span>' : ''}
                        ${c.usedException ? ' <span class="exc-badge-inline">⇄ Con excepción</span>' : ''}
                        <br><small>${single
                          ? `Escaneos: ${doneSc} / 1 · Descuenta del stock: <strong>${esc(qtyTxt)}</strong>`
                          : `Escaneados: ${c.scanned || 0} / ${c.qty}`}${c.pickedNp && c.pickedNp !== c.np ? ` · Surtido: ${esc(c.pickedNp)}` : ''}</small>
                        ${rulesHtml}
                      </div>
                      <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
                        ${expandedOpts
                          .map(
                            (opt) => `<button type="button" class="hub-btn-sm" ${(c.scanned || 0) >= c.qty ? 'disabled' : ''} title="Simular escaneo de ${esc(opt.code)}" onclick="HubViewsVentas.quickScan('${esc(opt.code)}')">+1 ${esc(opt.code)}</button>`
                          )
                          .join('')}
                        <button type="button" class="hub-btn-sm" ${(c.scanned || 0) >= c.qty ? 'disabled' : ''} onclick="HubViewsVentas.quickScan('${esc(c.np)}')">${single ? '✓ Escanear (1×)' : '+1 Escaneo'}</button>
                      </div>
                    </div>`;
                  })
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
                  .map((c) => {
                    const single = isSingleScan(c);
                    const qtyTxt = ocf ? ocf.formatQtyWithUnit(c.qty, c.np, partsRef) : `${c.qty}`;
                    const doneSc = doneScansOf(c);
                    return `<div class="${(c.scanned || 0) >= c.qty ? 'complete' : ''}">
                      <div class="component-icon">${(c.scanned || 0) >= c.qty ? '✓' : '□'}</div>
                      <strong>${esc(c.np)}</strong>
                      <b>${single ? `${doneSc} / 1 <small style="font-weight:400;color:#64748b;">(${esc(qtyTxt)})</small>` : `${c.scanned || 0} / ${c.qty}`}</b>
                    </div>`;
                  })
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
    const reqEnabled = !!db.requestedChangesEnabled;

    const compMismatch = (c) => {
      const expQ = Number(c.qty || 0);
      const pickQ = c.pickedQty != null ? Number(c.pickedQty) : expQ;
      const pickNp = c.pickedNp || c.np;
      const npDiff = String(pickNp).toUpperCase() !== String(c.np || '').toUpperCase();
      return pickQ !== expQ || (npDiff && !c.usedException);
    };

    return `
      <div class="review-drawer-backdrop" onclick="if(event.target===this) HubViewsVentas.closeDrawer()">
        <aside class="review-drawer">
          <header>
            <h2>${esc(s.number)} · detalle</h2>
            <button type="button" onclick="HubViewsVentas.closeDrawer()">×</button>
          </header>
          <div class="review-drawer-content">
            ${s.items
              .map((it) => {
                const extraLive = !reqEnabled && Array.isArray(it.liveRecipeAddedParts) ? it.liveRecipeAddedParts : [];
                const excComps = (it.components || []).filter((c) => c.usedException);
                const misComps = (it.components || []).filter(compMismatch);
                const hasMismatch = misComps.length > 0 || extraLive.length > 0;
                const showExcBanner = reqEnabled && !hasMismatch && excComps.length > 0;
                const excSummary = excComps
                  .map((c) => `${c.np} → ${c.pickedNp || c.np}${c.exceptionNote ? ` (${c.exceptionNote})` : ''}`)
                  .join('; ');
                const ocf = HubDB.ocf;
                const partsRef = (db.derived && db.derived.numerosDeParte) || [];
                const fmtDrawerQty = (qty, np) => {
                  if (!ocf) return `× ${qty}`;
                  const code = String(np || '').trim().toUpperCase();
                  const isOcfPart = ocf.isOcfSingleScanPart(code, partsRef) || /^(CFF|CCF)-\d+$/i.test(code);
                  return isOcfPart ? ocf.formatQtyWithUnit(qty, code, partsRef) : `× ${qty}`;
                };
                return `<div class="review-detail-product">
                  <h3>${esc(it.title)}</h3>
                  <p><span class="review-channel detail">${esc(channelDisplayName(s.channel))}</span>${reqEnabled && s.full ? ' <span class="full-badge-pill">FULL</span>' : ''} · ${esc(it.idOmova)} · ${esc(s.owner)}</p>
                  ${reqEnabled && (s.reactivatedAt || s.firstPickedAt)
                    ? `<div style="margin:6px 0 10px;padding:6px 10px;border-radius:8px;background:#eff6ff;border:1px solid #bfdbfe;font-size:0.8rem;color:#1e3a8a;">${s.reactivatedAt ? `<strong>↺ Reactivada:</strong> ${esc(s.reactivatedAt)}` : ''}${s.reactivatedAt && s.firstPickedAt ? ' · ' : ''}${s.firstPickedAt ? `<strong>1.er surtido conservado:</strong> ${esc(s.firstPickedAt)}` : ''}</div>`
                    : ''}
                  ${reqEnabled && s.recipeChangedAfterFulfillment
                    ? `<div style="margin:6px 0 10px;"><span class="recipe-changed-badge">↺ Receta modificada después del surtido</span><div style="font-size:0.8rem;color:#92400e;margin-top:4px;">${esc(s.recipeChangedNote || 'Se conserva la copia congelada de la receta al momento del surtido.')}</div></div>`
                    : ''}
                  <div class="review-detail-columns">
                    <article>
                      <h4>RECETA (ESPERADO)</h4>
                      ${it.components.map((c) => `<span>${esc(c.np)} <i>${esc(fmtDrawerQty(c.qty, c.np))}</i></span>`).join('')}
                      ${extraLive.map((p) => `<span>${esc(p.np)} <i>${esc(fmtDrawerQty(p.qty, p.np))}</i></span>`).join('')}
                    </article>
                    <article>
                      <h4>LO QUE SE SURTIÓ</h4>
                      ${it.components
                        .map((c) => {
                          const isMis = compMismatch(c);
                          const pickQ = c.pickedQty != null ? c.pickedQty : c.qty;
                          const pickNp = c.pickedNp || c.np;
                          return `<span${reqEnabled && isMis ? ' class="mismatch"' : ''}>${esc(pickNp)} <i>${esc(fmtDrawerQty(pickQ, pickNp))}</i>${c.usedException ? ' <b class="exc-badge-inline">⇄ Excepción</b>' : ''}</span>`;
                        })
                        .join('')}
                      ${extraLive.map((p) => `<span class="mismatch">${esc(p.np)} <i>× 0</i></span>`).join('')}
                    </article>
                  </div>
                  ${hasMismatch
                    ? `<div class="review-match is-mismatch" style="min-height:auto;margin-top:14px;">
                        <strong>⚠ Discrepancia entre receta y surtido</strong>
                        <span>${reqEnabled ? 'Salida de almacén bloqueada mientras exista una diferencia real sin excepción autorizada.' : 'Se detectó diferencia entre lo esperado y lo surtido.'}</span>
                      </div>`
                    : showExcBanner
                    ? `<div class="review-match is-exception" style="min-height:auto;margin-top:14px;">
                        <strong>⇄ Surtido con pieza equivalente (excepción)</strong>
                        <span>Se surtió mediante regla activa de <em>Excepciones</em>: ${esc(excSummary)}.</span>
                      </div>`
                    : `<div class="review-match" style="min-height:auto;margin-top:14px;">
                        <strong>✓ El surtido coincide con la receta</strong>
                        <span>Todas las piezas validadas correctamente en almacén.</span>
                      </div>`}
                </div>`;
              })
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

    if (type === 'warehouse_exit_summary') {
      const deducted = payload.deducted || [];
      const notDeducted = payload.notDeducted || [];
      return `
        <div class="modal-backdrop">
          <div class="warehouse-exit-summary-modal" role="dialog" aria-modal="true">
            <h2>Resumen de salida de almacén</h2>
            <p class="warehouse-exit-summary-sub">
              Se procesó cada venta de forma independiente: <strong>${deducted.length}</strong> descontada(s) y <strong>${notDeducted.length}</strong> no descontada(s).
            </p>
            <div class="warehouse-exit-section is-ok">
              <h3><span>✓ Ventas descontadas</span><span>${deducted.length}</span></h3>
              ${deducted.length
                ? `<ul class="warehouse-exit-list">
                    ${deducted
                      .map(
                        (s) => `<li class="warehouse-exit-item">
                          <div class="warehouse-exit-item-head">
                            <strong>#${esc(s.number)}</strong>
                            <span class="nova-resource-badge green">Almacén ${esc(s.warehouse)}</span>
                          </div>
                          <div class="warehouse-exit-item-parts">
                            ${(s.parts || [])
                              .map((p) => `<span><code>${esc(p.np)}</code> × <strong>${esc(p.qty)}</strong>${p.isEquiv ? ` <em>(equiv. de ${esc(p.originalNp)})</em>` : ''}</span>`)
                              .join(' · ')}
                          </div>
                        </li>`
                      )
                      .join('')}
                  </ul>`
                : '<p style="margin:0;font-size:0.84rem;color:#475569;">Ninguna venta fue descontada en este intento.</p>'}
            </div>
            <div class="warehouse-exit-section is-fail">
              <h3><span>✕ Ventas no descontadas</span><span>${notDeducted.length}</span></h3>
              ${notDeducted.length
                ? `<ul class="warehouse-exit-list">
                    ${notDeducted
                      .map(
                        (s) => `<li class="warehouse-exit-item">
                          <div class="warehouse-exit-item-head">
                            <strong>#${esc(s.number)}</strong>
                            <span class="nova-resource-badge red">Almacén ${esc(s.warehouse)}</span>
                          </div>
                          <div class="warehouse-exit-item-reason">${esc(s.reason)}</div>
                          ${(s.parts || []).length
                            ? `<div class="warehouse-exit-item-parts">Partes afectadas: ${(s.parts || []).map((p) => `<code>${esc(p)}</code>`).join(' · ')}</div>`
                            : ''}
                        </li>`
                      )
                      .join('')}
                  </ul>`
                : '<p style="margin:0;font-size:0.84rem;color:#475569;">Todas las ventas seleccionadas salieron sin incidentes.</p>'}
            </div>
            <div class="modal-actions" style="margin-top:14px;">
              <button type="button" class="hub-btn-sm primary" onclick="HubViewsVentas.closeModal()">Entendido · Cerrar</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'delete_sale') {
      const title = payload.status === 'cancelled'
        ? '¿Eliminar venta cancelada?'
        : payload.exited
        ? '¿Eliminar venta registrada?'
        : '¿Eliminar venta?';
      const detail = payload.exited && !payload.returned
        ? `Se eliminará definitivamente la venta <strong>#${esc(payload.number)}</strong>, se restaurarán las piezas al inventario y se borrarán sus movimientos del kardex. Esta acción no se puede deshacer.`
        : payload.returned
        ? `Se eliminará definitivamente la venta devuelta <strong>#${esc(payload.number)}</strong> y sus movimientos del kardex. Esta acción no se puede deshacer.`
        : `Se eliminará definitivamente la venta <strong>#${esc(payload.number)}</strong> y sus productos relacionados. Esta acción no se puede deshacer.`;
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <div class="delete-modal">
            <h2>${title}</h2>
            <p>${detail}</p>
            <div class="modal-actions">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="button" class="modal-delete" onclick="HubDB.actions.deleteSale(${payload.id}); HubViewsVentas.closeModal();">Eliminar venta</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'print_queue') {
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <div class="delete-modal" style="max-width:520px;">
            <h2>Comandas enviadas en orden (${esc(payload.length)})</h2>
            <p>Se enviaron una por una, esperando a que la impresora confirme cada comanda antes de mandar la siguiente. El orden impreso es el mismo que el de la lista del Panel de surtido:</p>
            <ol style="max-height:320px;overflow:auto;margin:8px 0 12px;padding-left:22px;font-size:0.9rem;line-height:1.6;">
              ${payload.map((q) => `<li>Comanda <strong>${esc(q.seq)} de ${esc(payload.length)}</strong> · # Venta ${esc(q.number)} · ${esc(q.channel)}</li>`).join('')}
            </ol>
            <div class="modal-actions">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cerrar</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'delete_cancelled') {
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <div class="delete-modal">
            <h2>¿Eliminar ventas canceladas?</h2>
            <p>Se eliminarán definitivamente <strong>${esc(payload.ids.length)}</strong> venta(s) cancelada(s): ${payload.numbers.map((n) => `<strong>#${esc(n)}</strong>`).join(', ')}. Esta acción no se puede deshacer.</p>
            <div class="modal-actions">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="button" class="modal-delete" onclick="HubViewsVentas.confirmDeleteCancelled()">Eliminar canceladas</button>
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
            <p class="sale-trace-meta">Salida de ${esc(s.exitedWarehouse || 'AZ')} · ${esc(s.exitedAt)}${s.returned ? ` · Devuelta a DEV (${esc(s.returnReason)})` : (s.returns || []).length ? ' · Devolución parcial' : ''}</p>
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
            ${(s.returns || []).map((r) => `<p class="sale-trace-meta">↩ <strong>Devolución ${esc(r.at)}</strong> · ${esc(r.reason)}<br>${r.lines.map((l) => `${esc(l.np)} × ${l.qty} (${esc(l.entryNumber)})`).join(' · ')}</p>`).join('')}
          </section>
        </div>`;
    }

    if (type === 'sale_return' && HubDB.state.requestedChangesEnabled) {
      const s = payload;
      const lines = HubDB.actions.getReturnLines(s.id);
      const rows = lines.map((l) => {
        const origin = l.traced
          ? esc(l.entryNumber)
          : l.options.length
          ? `<select data-entry>${l.options.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}<option value="">No sé / sin entrada</option></select>`
          : '<small>Sin entrada registrada</small>';
        return `<tr data-key="${esc(l.key)}" data-np="${esc(l.np)}">
          <td><input type="checkbox" data-pick aria-label="Devolver ${esc(l.np)}"></td>
          <td><strong>${esc(l.np)}</strong></td>
          <td>${l.pending}${l.pending < l.sold ? `<small>de ${l.sold}</small>` : ''}</td>
          <td><input type="number" data-qty min="0.001" max="${l.pending}" step="any" value="${l.pending}" disabled style="width:80px;"></td>
          <td>${origin}</td>
        </tr>`;
      }).join('');
      return `
        <div class="sale-trace-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <form class="sale-trace-modal" style="max-width:720px;" oninput="HubViewsVentas.updateReturnSummary(this)" onsubmit="event.preventDefault(); HubViewsVentas.submitReturnParts(this, ${s.id});">
            <header>
              <h2>Devolución · venta ${esc(s.number)}</h2>
              <button type="button" onclick="HubViewsVentas.closeModal()">×</button>
            </header>
            <p class="sale-trace-meta">Marca los números de parte que <strong>sí regresan</strong> y cuántas piezas. Solo lo marcado entra al almacén DEV.</p>
            ${lines.some((l) => !l.traced) ? '<p class="sale-trace-error">Esta venta no guardó de qué entradas salieron sus piezas. Confirma la entrada de cada una. Lo que no tenga entrada ingresa a DEV como entrada de devolución, sin pedimento ni costo.</p>' : ''}
            <table>
              <thead><tr><th>Regresa</th><th>Número de parte</th><th>Pendiente</th><th>Cantidad</th><th>Entrada</th></tr></thead>
              <tbody>${rows || '<tr><td colspan="5">No hay piezas pendientes por devolver.</td></tr>'}</tbody>
            </table>
            <label style="margin-top:14px;">Motivo *<textarea name="reason" rows="3" required placeholder="Ej. Cliente devolvió el kit sin abrir"></textarea></label>
            <p class="sale-trace-meta" data-summary>Aún no has marcado ninguna pieza.</p>
            <footer>
              <button type="button" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="submit" class="primary" data-submit disabled>Confirmar devolución</button>
            </footer>
          </form>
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

  // =========================================================================
  // 4. EXCEPCIONES DE SURTIDO (/ventas/excepciones)
  // =========================================================================
  function renderExcepciones(db) {
    const d = db.derived || {};
    const parts = d.numerosDeParte || [];
    const existencias = d.existencias || [];
    const allRules = d.exceptions || [];
    const reqEnabled = !!db.requestedChangesEnabled;

    if (!reqEnabled) {
      return {
        scope: 'data-v-7fbad023',
        html: `
          <div class="sales-page">
            <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
              <div>
                <h1>Excepciones de surtido</h1>
                <p>Reglas temporales o indeterminadas exclusivas para el Panel de surtido.</p>
              </div>
              <span class="badge" style="padding:6px 12px;font-size:11px;">Modo actual en línea</span>
            </header>
            <section class="card" style="padding:28px;max-width:760px;">
              <h2 style="margin:0 0 8px 0;font-size:18px;color:#0f172a;">Sección nueva solicitada al desarrollador</h2>
              <p style="margin:0 0 16px 0;color:#475569;line-height:1.55;">
                Actualmente en línea, el <em>Panel de surtido</em> solo valida el número de parte exacto de la receta. Activa el switch <strong>Cambios solicitados</strong> para probar las reglas de <strong>Equivalencia de parte</strong> (ej. surtir una junta con otro material) y <strong>Códigos UPC</strong> (ej. escanear el código UPC de un aceite como <code>OMAC-DRV-CVT</code>).
              </p>
              <button type="button" class="primary" onclick="HubApp.toggleRequestedChanges(true)">Activar cambios solicitados</button>
            </section>
          </div>`
      };
    }

    const q = (salesState.excQuery || '').trim().toLowerCase();
    const getRuleStatus = (r) => {
      if (!r.active) return 'paused';
      return HubDB.isExceptionCurrentlyValid(r) ? 'valid' : 'expired';
    };

    const validCount = allRules.filter((r) => getRuleStatus(r) === 'valid').length;
    const subCount = allRules.filter((r) => r.ruleType === 'substitute').length;
    const upcCount = allRules.filter((r) => r.ruleType === 'upc_alias').length;
    const tempOrExpCount = allRules.filter((r) => r.durationType === 'temporary' || getRuleStatus(r) === 'expired').length;

    const filtered = allRules.filter((r) => {
      if (salesState.excTypeFilter !== 'all' && r.ruleType !== salesState.excTypeFilter) return false;
      const st = getRuleStatus(r);
      if (salesState.excStatusFilter === 'valid' && st !== 'valid') return false;
      if (salesState.excStatusFilter === 'inactive' && st === 'valid') return false;
      if (q) {
        const codesJoined = (HubDB.getExceptionCodes ? HubDB.getExceptionCodes(r) : [r.acceptedCode]).join(' ');
        const hay = `${r.requestedNp} ${codesJoined} ${r.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const getAzStock = (np) =>
      existencias.filter((x) => String(x.np || '').toUpperCase() === String(np || '').toUpperCase()).reduce((sum, x) => sum + HubDB.num(x.AZ), 0);

    const rowsHtml = filtered.length
      ? filtered
          .map((r) => {
            const st = getRuleStatus(r);
            const stLabel = st === 'valid' ? 'VIGENTE' : st === 'paused' ? 'PAUSADA' : 'VENCIDA';
            const stClass = st === 'valid' ? 'exc-status-valid' : st === 'paused' ? 'exc-status-paused' : 'exc-status-expired';
            const partObj = parts.find((p) => String(p.np || '').toUpperCase() === String(r.requestedNp || '').toUpperCase());
            const codes = HubDB.getExceptionCodes ? HubDB.getExceptionCodes(r) : [r.acceptedCode].filter(Boolean);

            const acceptedHtml = r.ruleType === 'substitute'
              ? `<div class="exc-multi-table-list">
                  ${codes
                    .map((code) => {
                      const subObj = parts.find((p) => String(p.np || '').toUpperCase() === code);
                      const subStock = getAzStock(code);
                      return `<div class="exc-multi-table-row">
                        <span class="exc-chip-code">${esc(code)}</span>
                        <small>${subObj ? `${esc(subObj.desc)} · ` : ''}Disp. AZ: <b>${subStock}</b></small>
                      </div>`;
                    })
                    .join('')}
                  <small style="color:#475569;">Al surtir cualquiera de estas claves se descuenta la pieza escaneada.</small>
                </div>`
              : `<strong>${esc(codes[0] || r.acceptedCode)}</strong>
                 <small style="display:block;color:#475569;">Valida como ${esc(r.requestedNp)} y descuenta ${esc(r.requestedNp)}</small>`;

            return `<tr>
              <td>
                <strong>${esc(r.requestedNp)}</strong>
                ${partObj ? `<small style="display:block;color:#64748b;">${esc(partObj.desc)}</small>` : ''}
              </td>
              <td>
                <span class="exc-type-badge ${r.ruleType === 'substitute' ? 'is-sub' : 'is-upc'}">
                  ${r.ruleType === 'substitute' ? `⇄ Equivalencia (${codes.length})` : '▮▯ Código UPC / Alias'}
                </span>
              </td>
              <td>${acceptedHtml}</td>
              <td>
                ${r.durationType === 'temporary'
                  ? `<strong>Por tiempo</strong><small style="display:block;color:#64748b;">${esc(r.validFrom || '—')} → ${esc(r.validUntil || '—')}</small>`
                  : '<strong>Indeterminada</strong><small style="display:block;color:#64748b;">Hasta desactivarla</small>'}
              </td>
              <td style="max-width:240px;">${esc(r.reason || '—')}</td>
              <td><span class="exc-status-pill ${stClass}">${stLabel}</span></td>
              <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.openExceptionModal(${r.id})">Editar</button>
                  <button type="button" class="sale-recipe-btn" onclick="HubDB.actions.toggleException(${r.id})">${r.active ? 'Pausar' : 'Activar'}</button>
                  <button type="button" class="sale-recipe-btn" style="color:#b91c1c;border-color:#fecaca;" onclick="HubViewsVentas.deleteException(${r.id})">Eliminar</button>
                </div>
              </td>
            </tr>`;
          })
          .join('')
      : '<tr><td colspan="7" class="empty">Sin reglas de excepción que coincidan con el filtro.</td></tr>';

    return {
      scope: 'data-v-7fbad023',
      html: `
        <div class="sales-page">
          <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
            <div>
              <h1>Excepciones de surtido</h1>
              <p>Reglas temporales o indeterminadas que aplican <strong>únicamente al escanear en el Panel de surtido</strong>: equivalencias entre piezas y códigos UPC para escáner (sin modificar las recetas maestras de Omova Hub).</p>
            </div>
            <button type="button" class="primary" onclick="HubViewsVentas.openExceptionModal()">＋ Nueva excepción</button>
          </header>

          <section class="metrics-grid">
            <article class="metric-card success"><span>REGLAS VIGENTES HOY</span><strong>${validCount}</strong></article>
            <article class="metric-card"><span>EQUIVALENCIAS DE PARTE</span><strong>${subCount}</strong></article>
            <article class="metric-card"><span>CÓDIGOS UPC / ALIAS</span><strong>${upcCount}</strong></article>
            <article class="metric-card urgent"><span>POR TIEMPO / VENCIDAS</span><strong>${tempOrExpCount}</strong></article>
          </section>

          <section class="card exc-filters-bar">
            <input id="exc-search-input" type="search" placeholder="Buscar por parte, sustituto, código UPC o motivo…" value="${esc(salesState.excQuery)}" oninput="HubViewsVentas.setField('excQuery', this.value)">
            <select onchange="HubViewsVentas.setField('excTypeFilter', this.value)">
              <option value="all" ${salesState.excTypeFilter === 'all' ? 'selected' : ''}>Todos los tipos</option>
              <option value="substitute" ${salesState.excTypeFilter === 'substitute' ? 'selected' : ''}>Equivalencia de parte</option>
              <option value="upc_alias" ${salesState.excTypeFilter === 'upc_alias' ? 'selected' : ''}>Código UPC / Alias</option>
            </select>
            <select onchange="HubViewsVentas.setField('excStatusFilter', this.value)">
              <option value="all" ${salesState.excStatusFilter === 'all' ? 'selected' : ''}>Todas las vigencias</option>
              <option value="valid" ${salesState.excStatusFilter === 'valid' ? 'selected' : ''}>Solo vigentes hoy</option>
              <option value="inactive" ${salesState.excStatusFilter === 'inactive' ? 'selected' : ''}>Pausadas / Vencidas</option>
            </select>
            <span style="color:#64748b;font-size:13px;font-weight:700;">${filtered.length} regla(s)</span>
          </section>

          <section class="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PARTE EN RECETA</th>
                  <th>TIPO DE REGLA</th>
                  <th>ADMITIDO EN ESCÁNER</th>
                  <th>VIGENCIA</th>
                  <th>MOTIVO</th>
                  <th>ESTADO</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </section>

          ${renderExceptionModal(db)}
          ${renderToast()}
        </div>`
    };
  }

  function renderExceptionModal(db) {
    const m = salesState.exceptionModal;
    if (!m) return '';
    const isSub = m.ruleType === 'substitute';
    const isTemp = m.durationType === 'temporary';
    const parts = (db && db.derived && db.derived.numerosDeParte) || [];
    const selectedSubs = Array.isArray(m.acceptedCodes) ? m.acceptedCodes : [];

    if (global.HubPartPicker) {
      HubPartPicker.registerCallback('exc-req-np', (np) => {
        HubViewsVentas.updateExceptionField('requestedNp', np, true);
      });
      if (isSub) {
        HubPartPicker.registerCallback('exc-sub-np', (np) => {
          HubViewsVentas.addSubstituteNp(np);
        });
      }
    }

    const subListHtml = selectedSubs.length
      ? `<div class="exc-multi-list">
          ${selectedSubs
            .map((code) => {
              const pObj = parts.find((p) => String(p.np || '').toUpperCase() === code.toUpperCase());
              const stock = pObj ? Number(pObj.existencia || 0).toLocaleString('es-MX') : '—';
              return `<div class="exc-multi-item">
                <div>
                  <strong>${esc(code)}</strong>
                  ${pObj ? `<span>${esc(pObj.desc)}</span>` : ''}
                  <small>Disp: ${stock}</small>
                </div>
                <button type="button" title="Quitar equivalente" onclick="HubViewsVentas.removeSubstituteNp('${esc(code)}')">× Quitar</button>
              </div>`;
            })
            .join('')}
        </div>`
      : `<div class="exc-multi-empty">Aún no has seleccionado números de parte equivalentes. Elige uno o varios en el buscador de arriba.</div>`;

    return `
      <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeExceptionModal()">
        <form class="sale-recipe-editor exc-modal-card" onsubmit="event.preventDefault(); HubViewsVentas.submitExceptionForm();">
          <header>
            <h2>${m.editId ? 'Editar excepción de surtido' : 'Nueva excepción de surtido'}</h2>
            <button type="button" onclick="HubViewsVentas.closeExceptionModal()">×</button>
          </header>
          <div class="sale-recipe-editor-body">
            <div class="sale-recipe-note">
              <strong>Solo aplica en el surtido.</strong> La receta en <em>Omova Hub</em> permanece intacta; al escanear en <em>Panel de surtido</em>, el sistema admitirá esta regla mientras esté vigente.
            </div>

            <div class="exc-form-grid">
              <div class="exc-field full">
                <label>Tipo de regla *</label>
                <div class="exc-segmented">
                  <button type="button" class="${isSub ? 'active' : ''}" onclick="HubViewsVentas.updateExceptionField('ruleType', 'substitute', true)">⇄ Equivalencia de parte (1 o varios sustitutos)</button>
                  <button type="button" class="${!isSub ? 'active' : ''}" onclick="HubViewsVentas.updateExceptionField('ruleType', 'upc_alias', true)">▮▯ Código UPC / Alias (ej. envase de aceite)</button>
                </div>
              </div>

              <div class="exc-field full">
                <label>Número de parte que pide la receta *</label>
                ${global.HubPartPicker
                  ? HubPartPicker.render({ id: 'exc-req-np', value: m.requestedNp, compact: true })
                  : `<input id="exc-req-np-text" value="${esc(m.requestedNp)}" oninput="HubViewsVentas.updateExceptionField('requestedNp', this.value)">`}
              </div>

              <div class="exc-field full">
                <label>${isSub ? `Números de parte equivalentes admitidos (${selectedSubs.length} seleccionados) *` : 'Código UPC / de barras que se escanea en almacén *'}</label>
                ${isSub
                  ? `${global.HubPartPicker
                      ? HubPartPicker.render({
                          id: 'exc-sub-np',
                          value: '',
                          placeholder: 'Busca y haz clic para agregar equivalentes (puedes elegir varios)…',
                          compact: true
                        })
                      : ''}
                     ${subListHtml}`
                  : `<input id="exc-upc-input" placeholder="Ej. 7503029184012 (escanea o escribe el UPC)" value="${esc(m.acceptedCode)}" oninput="HubViewsVentas.updateExceptionField('acceptedCode', this.value)">`}
                <small style="color:#64748b;">${isSub ? 'Puedes agregar todos los números de parte equivalentes que apliquen. Al confirmar salida se descontará la clave real que escanee almacén.' : `Al escanear este UPC se validará y descontará ${esc(m.requestedNp || 'la parte solicitada')} de almacén.`}</small>
              </div>

              <div class="exc-field full">
                <label>Duración *</label>
                <div class="exc-segmented">
                  <button type="button" class="${!isTemp ? 'active' : ''}" onclick="HubViewsVentas.updateExceptionField('durationType', 'indefinite', true)">∞ Indeterminada</button>
                  <button type="button" class="${isTemp ? 'active' : ''}" onclick="HubViewsVentas.updateExceptionField('durationType', 'temporary', true)">⏱ Por tiempo (vigencia)</button>
                </div>
              </div>

              ${isTemp
                ? `<div class="exc-field">
                     <label>Vigente desde *</label>
                     <input type="date" value="${esc(m.validFrom)}" onchange="HubViewsVentas.updateExceptionField('validFrom', this.value)">
                   </div>
                   <div class="exc-field">
                     <label>Vigente hasta *</label>
                     <input type="date" value="${esc(m.validUntil)}" onchange="HubViewsVentas.updateExceptionField('validUntil', this.value)">
                   </div>`
                : ''}

              <div class="exc-field full">
                <label>Motivo / Nota para almacén</label>
                <input id="exc-reason-input" placeholder="Ej. Misma junta en otro material / Código UPC botella aceite CVT" value="${esc(m.reason)}" oninput="HubViewsVentas.updateExceptionField('reason', this.value)">
              </div>
            </div>

            ${m.error ? `<p class="scan-error" style="margin:0;">${esc(m.error)}</p>` : ''}
          </div>
          <footer>
            <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeExceptionModal()">Cancelar</button>
            <button type="submit" class="primary">${m.editId ? 'Guardar cambios' : 'Crear excepción'}</button>
          </footer>
        </form>
      </div>`;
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
    renderExcepciones,

    syncModeDefaults(enabled) {
      if (enabled) {
        const dt = nowLocalDefaults();
        salesState.deliveryDate = dt.date;
        salesState.deliveryTime = dt.time;
      } else {
        salesState.deliveryDate = '';
        salesState.deliveryTime = '';
      }
      HubApp.render();
    },
    resetDateTimeNow() {
      const dt = nowLocalDefaults();
      salesState.deliveryDate = dt.date;
      salesState.deliveryTime = dt.time;
      HubApp.render();
    },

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
      if (HubDB.state.requestedChangesEnabled) {
        const dt = nowLocalDefaults();
        salesState.deliveryDate = dt.date;
        salesState.deliveryTime = dt.time;
        // Cambio #18: mantener el switch Full fijo hasta apagarlo manualmente o cambiar de canal.
      } else {
        salesState.full = false;
        salesState.deliveryDate = '';
        salesState.deliveryTime = '';
      }
      showToast(
        'Venta cargada',
        res.replacedCancelled ? 'Se registró usando el número de una venta previa cancelada.' : 'Lista para mandar a surtir.'
      );
    },

    // Excepciones de surtido (Cambio 6 / #1 nuevo)
    openExceptionModal(editId) {
      const dt = nowLocalDefaults();
      const firstPart = (HubDB.state.derived.numerosDeParte[0] && HubDB.state.derived.numerosDeParte[0].np) || 'OMJ-003';
      if (editId) {
        const r = (HubDB.state.derived.exceptions || []).find((x) => x.id === Number(editId));
        if (r) {
          const codes = HubDB.getExceptionCodes ? HubDB.getExceptionCodes(r) : [r.acceptedCode].filter(Boolean);
          salesState.exceptionModal = {
            editId: r.id,
            requestedNp: r.requestedNp,
            acceptedCodes: codes,
            acceptedCode: r.ruleType === 'upc_alias' ? (codes[0] || r.acceptedCode || '') : codes.join(', '),
            ruleType: r.ruleType,
            durationType: r.durationType,
            validFrom: r.validFrom || dt.date,
            validUntil: r.validUntil || dt.date,
            reason: r.reason || '',
            error: ''
          };
          HubApp.render();
          return;
        }
      }
      salesState.exceptionModal = {
        editId: null,
        requestedNp: firstPart,
        acceptedCodes: [],
        acceptedCode: '',
        ruleType: 'upc_alias',
        durationType: 'indefinite',
        validFrom: dt.date,
        validUntil: '2026-12-31',
        reason: '',
        error: ''
      };
      HubApp.render();
    },
    closeExceptionModal() {
      salesState.exceptionModal = null;
      HubApp.render();
    },
    updateExceptionField(field, val, rerender) {
      const m = salesState.exceptionModal;
      if (!m) return;
      m[field] = val;
      m.error = '';
      if (field === 'requestedNp' && Array.isArray(m.acceptedCodes)) {
        const up = String(val || '').trim().toUpperCase();
        m.acceptedCodes = m.acceptedCodes.filter((c) => c !== up);
      }
      if (field === 'ruleType') {
        if (val === 'substitute') {
          const reqUp = String(m.requestedNp || '').trim().toUpperCase();
          m.acceptedCodes = (Array.isArray(m.acceptedCodes) ? m.acceptedCodes : []).filter((c) => c !== reqUp);
        } else {
          m.acceptedCode = '';
        }
      }
      if (rerender) HubApp.render();
    },
    addSubstituteNp(np) {
      const m = salesState.exceptionModal;
      if (!m) return;
      const code = String(np || '').trim().toUpperCase();
      if (!code) return;
      const reqUp = String(m.requestedNp || '').trim().toUpperCase();
      if (code === reqUp) {
        m.error = `No puedes agregar ${code} como sustituto de sí mismo.`;
        HubApp.render();
        return;
      }
      if (!Array.isArray(m.acceptedCodes)) m.acceptedCodes = [];
      if (!m.acceptedCodes.includes(code)) {
        m.acceptedCodes.push(code);
      }
      m.acceptedCode = m.acceptedCodes.join(', ');
      m.error = '';
      HubApp.render();
    },
    removeSubstituteNp(np) {
      const m = salesState.exceptionModal;
      if (!m || !Array.isArray(m.acceptedCodes)) return;
      const up = String(np || '').trim().toUpperCase();
      m.acceptedCodes = m.acceptedCodes.filter((c) => c !== up);
      m.acceptedCode = m.acceptedCodes.join(', ');
      m.error = '';
      HubApp.render();
    },
    submitExceptionForm() {
      const m = salesState.exceptionModal;
      if (!m) return;
      const res = HubDB.actions.saveException(m, m.editId);
      if (!res.ok) {
        m.error = res.error;
        HubApp.render();
        return;
      }
      const wasEdit = !!m.editId;
      salesState.exceptionModal = null;
      showToast(wasEdit ? 'Excepción actualizada' : 'Excepción creada', 'Regla activa únicamente para el Panel de surtido.');
    },
    deleteException(id) {
      if (!window.confirm('¿Eliminar esta regla de excepción de surtido?')) return;
      HubDB.actions.deleteException(id);
      showToast('Excepción eliminada', 'El escáner volverá a exigir solo la clave exacta.');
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
      const fullCount = (HubDB.state.derived.sales || []).filter((s) => ids.includes(s.id) && s.status === 'loaded' && s.full).length;
      HubDB.actions.sendSalesToFulfillment(ids);
      salesState.selectedLoaded = {};
      if (HubDB.state.requestedChangesEnabled && fullCount) {
        const toPanel = ids.length - fullCount;
        showToast('Ventas enviadas', `${toPanel} al Panel de surtido · ${fullCount} Full a Ver ventas para validación.`);
        return;
      }
      showToast('Enviadas a surtido', `${ids.length} venta(s) pasaron al Panel de surtido.`);
    },
    openDeleteSale(id) {
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === id);
      if (s) { salesState.modal = { type: 'delete_sale', payload: s }; HubApp.render(); }
    },
    openDeleteCancelled() {
      const list = (HubDB.state.derived.sales || []).filter((x) => x.status === 'cancelled' || x.reportType === 'cancelled');
      if (!list.length) return;
      salesState.modal = { type: 'delete_cancelled', payload: { ids: list.map((x) => x.id), numbers: list.map((x) => x.number) } };
      HubApp.render();
    },
    confirmDeleteCancelled() {
      const ids = (salesState.modal && salesState.modal.payload && salesState.modal.payload.ids) || [];
      HubDB.actions.deleteSales(ids);
      ids.forEach((id) => { delete salesState.selectedLoaded[id]; });
      salesState.modal = null;
      showToast('Ventas canceladas eliminadas', `${ids.length} venta(s) cancelada(s) se eliminaron.`);
      HubApp.render();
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
      if (HubDB.state.requestedChangesEnabled) {
        // Cambio #16: respetar el orden exacto de la lista en pantalla y enviar en secuencia.
        const queue = getSurtidoShown(HubDB.state).filter((s) => !s.printed && !s.pendingStock);
        if (!queue.length) { showToast('Sin comandas pendientes', 'Todas las ventas de la lista ya tienen comanda impresa.'); return; }
        HubDB.actions.markPrinted(queue.map((s) => s.id));
        salesState.modal = {
          type: 'print_queue',
          payload: queue.map((s, i) => ({ seq: i + 1, number: s.number, channel: channelDisplayName(s.channel) }))
        };
        HubApp.render();
        return;
      }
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
      const workItems = JSON.parse(JSON.stringify(s.items));
      if (HubDB.state.requestedChangesEnabled) {
        workItems.forEach((it) => {
          (it.components || []).forEach((c) => {
            c.scanned = 0;
            c.pickedDetails = [];
            c.pickedQty = 0;
            delete c.pickedNp;
            delete c.usedException;
          });
        });
      }
      salesState.scanWorkItems = workItems;
      HubApp.render();
    },
    requestCloseScanModal() {
      const items = salesState.scanWorkItems || [];
      const scannedUnits = items.reduce((sum, it) => sum + it.components.reduce((a, c) => a + (c.scanned || 0), 0), 0);
      const allComplete = items.every((it) => it.components.every((c) => (c.scanned || 0) >= c.qty));
      if (scannedUnits > 0 && !allComplete) {
        const msg = HubDB.state.requestedChangesEnabled
          ? 'No has terminado de escanear toda la venta. El sistema NO guarda escaneos incompletos y el conteo volverá a 0. ¿Cerrar de todos modos?'
          : 'Aún no terminas de escanear. En el modo actual se guardará el avance parcial. ¿Cerrar de todos modos?';
        if (!window.confirm(msg)) return;
        if (!HubDB.state.requestedChangesEnabled) {
          HubDB.actions.savePartialScan(salesState.scanSaleId, salesState.scanWorkItems);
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
      const cleanCode = String(code || '').trim();
      const orderedIdxs = [
        salesState.scanActiveItemIdx,
        ...items.map((_, i) => i).filter((i) => i !== salesState.scanActiveItemIdx)
      ];

      let matchedComp = null;
      let matchedItemIdx = salesState.scanActiveItemIdx;
      let matchedRes = null;
      let blockedRule = null;

      for (const idx of orderedIdxs) {
        const it = items[idx];
        if (!it) continue;
        for (const c of it.components) {
          if ((c.scanned || 0) >= c.qty) continue;
          const res = HubDB.resolveScanCode(c.np, cleanCode);
          if (res.valid) {
            matchedComp = c;
            matchedItemIdx = idx;
            matchedRes = res;
            break;
          }
          if (res.inactiveOrExpiredRule && !blockedRule) {
            blockedRule = { comp: c, rule: res.inactiveOrExpiredRule };
          }
        }
        if (matchedComp) break;
      }

      if (!matchedComp) {
        if (blockedRule) {
          salesState.scanError = `El código "${cleanCode}" coincide con una excepción para ${blockedRule.comp.np}, pero está pausada o fuera de vigencia.`;
        } else {
          salesState.scanError = HubDB.state.requestedChangesEnabled
            ? `El código "${cleanCode}" no corresponde a un artículo pendiente ni a una excepción vigente de esta venta.`
            : `El código "${cleanCode}" no corresponde a un artículo pendiente de esta receta.`;
        }
        salesState.scanSuccess = '';
      } else {
        salesState.scanActiveItemIdx = matchedItemIdx;
        const partsRef = (HubDB.state.ops && HubDB.state.ops.parts) || [];
        const singleScan = !!(
          HubDB.state.requestedChangesEnabled &&
          HubDB.ocf &&
          HubDB.ocf.isOcfSingleScanPart &&
          HubDB.ocf.isOcfSingleScanPart(matchedComp.np, partsRef)
        );
        matchedComp.scanned = singleScan ? matchedComp.qty : (matchedComp.scanned || 0) + 1;
        if (!Array.isArray(matchedComp.pickedDetails)) matchedComp.pickedDetails = [];
        matchedComp.pickedDetails.push({
          effectiveNp: matchedRes.effectiveNp,
          scannedCode: matchedRes.scannedCode,
          mode: matchedRes.mode,
          qty: singleScan ? matchedComp.qty : 1
        });

        const counts = {};
        matchedComp.pickedDetails.forEach((d) => {
          counts[d.effectiveNp] = (counts[d.effectiveNp] || 0) + (d.qty || 1);
        });
        const uniqueEff = Object.keys(counts);
        matchedComp.pickedNp = uniqueEff.length === 1
          ? uniqueEff[0]
          : uniqueEff.map((np) => `${np} (${counts[np]})`).join(', ');
        matchedComp.pickedQty = matchedComp.scanned;
        matchedComp.usedException = matchedComp.pickedDetails.some((d) => d.mode !== 'exact');
        matchedComp.exceptionNote = matchedComp.usedException
          ? matchedComp.pickedDetails
              .filter((d) => d.mode !== 'exact')
              .map((d) => (d.mode === 'substitute' ? `Sustituto ${d.effectiveNp}` : `UPC ${d.scannedCode}`))
              .join(', ')
          : '';

        salesState.scanError = '';
        const qtyTxt = HubDB.ocf ? HubDB.ocf.formatQtyWithUnit(matchedComp.qty, matchedComp.np, partsRef) : `${matchedComp.qty}`;
        if (singleScan) {
          salesState.scanSuccess = `✓ ${matchedComp.np} validado (1/1 escaneo) · descontará ${qtyTxt} del stock`;
        } else if (matchedRes.mode === 'substitute') {
          salesState.scanSuccess = `✓ Equivalencia admitida: se surte ${matchedRes.effectiveNp} en lugar de ${matchedComp.np} (${matchedComp.scanned}/${matchedComp.qty})`;
        } else if (matchedRes.mode === 'upc_alias') {
          salesState.scanSuccess = `✓ Código UPC ${cleanCode} válido para ${matchedComp.np} (${matchedComp.scanned}/${matchedComp.qty})`;
        } else {
          salesState.scanSuccess = `Escaneado ${matchedComp.np} (${matchedComp.scanned}/${matchedComp.qty})`;
        }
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
      const reqEnabled = !!HubDB.state.requestedChangesEnabled;
      let ids = Object.keys(salesState.selectedReviews).filter((k) => salesState.selectedReviews[k]).map(Number);
      if (!ids.length) {
        ids = (HubDB.state.derived.sales || []).filter((s) => s.status === 'fulfilled' && !s.exited && s.reviewStatus === 'authorized').map((s) => s.id);
      }
      if (!ids.length) { showToast('Sin ventas autorizadas', 'Autoriza al menos una venta primero.', true); return; }
      const result = HubDB.actions.exitSalesFromWarehouse(ids);
      salesState.selectedReviews = {};
      if (reqEnabled) {
        salesState.modal = { type: 'warehouse_exit_summary', payload: result };
        HubApp.render();
      } else {
        const errs = (result && result.errors) || [];
        if (errs.length) showToast('Salida cancelada', errs[0], true);
        else showToast('Salida de almacén registrada', 'Inventario descontado por PEPS/FIFO.');
      }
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
    readReturnPicks(form) {
      return [...form.querySelectorAll('tr[data-key]')]
        .filter((tr) => tr.querySelector('[data-pick]').checked)
        .map((tr) => ({
          key: tr.dataset.key,
          np: tr.dataset.np,
          qty: Number(tr.querySelector('[data-qty]').value),
          max: Number(tr.querySelector('[data-qty]').max),
          entryNumber: (tr.querySelector('[data-entry]') || {}).value || ''
        }));
    },
    updateReturnSummary(form) {
      form.querySelectorAll('tr[data-key]').forEach((tr) => {
        tr.querySelector('[data-qty]').disabled = !tr.querySelector('[data-pick]').checked;
      });
      const picks = HubViewsVentas.readReturnPicks(form);
      const total = form.querySelectorAll('tr[data-key]').length;
      const valid = picks.length > 0 && picks.every((p) => p.qty > 0 && p.qty <= p.max);
      const partial = picks.length < total || picks.some((p) => p.qty < p.max);
      form.querySelector('[data-submit]').disabled = !valid;
      form.querySelector('[data-summary]').textContent = !picks.length
        ? 'Aún no has marcado ninguna pieza.'
        : !valid
        ? 'Revisa las cantidades: deben ser mayores a 0 y no pasar de lo pendiente.'
        : `Regresan a DEV: ${picks.map((p) => `${p.np} × ${p.qty}`).join(', ')}. ${partial ? 'El resto NO se devuelve (devolución parcial).' : 'Se devuelve todo lo pendiente.'}`;
    },
    submitReturnParts(form, saleId) {
      const reason = String(new FormData(form).get('reason') || '').trim();
      if (!reason || !HubDB.actions.returnSaleParts(saleId, HubViewsVentas.readReturnPicks(form), reason)) return;
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === saleId);
      salesState.modal = s ? { type: 'sale_trace', payload: s } : null;
      showToast('Devolución registrada', 'Las piezas confirmadas ingresaron al almacén DEV.');
    },
    closeModal() { salesState.modal = null; HubApp.render(); }
  };

  global.HubViewsVentas = HubViewsVentas;
})(window);
