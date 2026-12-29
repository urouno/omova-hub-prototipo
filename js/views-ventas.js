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
    channel: 'pagina_web',
    loadPage: 1,
    ownerId: '',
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
    surtidoPage: 1,
    surtidoPerPage: 12,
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
    reviewPeriod: 'today',
    reviewPage: 1,
    reviewPerPage: 5,
    selectedReviews: {},
    drawerSaleId: null,
    // Modales
    modal: null
  };

  function saleDeletePermission(sale) {
    return global.HubRoles?.canDeleteSale(sale) === false ? 'movementDelete' : 'saleDispatch';
  }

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

  // Fechas como en línea: "29 Dec · 10:16" (o "29 Dec, 10:16" en Ver ventas)
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_ES = { ene: 'Jan', abr: 'Apr', ago: 'Aug', dic: 'Dec' };
  function saleDate(value, sep = ' · ') {
    const txt = String(value || '').trim();
    const num = txt.match(/^(?:\d{4}-)?(\d{2})-(\d{2})(?:\s*[·,T]?\s*(\d{2}:\d{2}))?/);
    if (num && MONTHS[Number(num[1]) - 1]) return `${num[2]} ${MONTHS[Number(num[1]) - 1]}${num[3] ? sep + num[3] : ''}`;
    const slash = txt.match(/^(\d{1,2})\/(\d{1,2})\/\d{4}(?:\s+(\d{1,2}:\d{2}))?/);
    if (slash && MONTHS[Number(slash[2]) - 1]) return `${slash[1].padStart(2, '0')} ${MONTHS[Number(slash[2]) - 1]}${slash[3] ? sep + slash[3].padStart(5, '0') : ''}`;
    const named = txt.match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]*\.?(?:\s*[·,]?\s*(\d{2}:\d{2}))?/);
    if (named) return `${named[1].padStart(2, '0')} ${MONTHS_ES[named[2].toLowerCase()] || named[2]}${named[3] ? sep + named[3] : ''}`;
    return txt;
  }

  const unitOf = (np) => (HubDB.ocf ? HubDB.ocf.unitShort(HubDB.ocf.getStockUnit(np)) : 'pza') || 'pza';
  const qtyUnit = (qty, np) => `${Number(qty || 0).toLocaleString('es-MX')} ${unitOf(np)}`;
  const qtyTag = (qty, np) => (unitOf(np) === 'pza' ? `${qty}x` : qtyUnit(qty, np));
  const piecesText = (list) => (list || []).map((c) => (unitOf(c.np) === 'pza' ? `${c.np} × ${c.qty}` : `${c.np} · ${qtyUnit(c.qty, c.np)}`)).join(', ');

  // Receta de hoy en Omova Hub contra la que se usó al cargar la venta
  function currentHubPieces(item) {
    const match = ((HubDB.state.derived && HubDB.state.derived.recetas) || []).find((r) => String(r.ID_Omova) === String(item.idOmova));
    return match ? HubDB.parseRecipeComponents(match.RECETA).map((c) => ({ np: c.codigo, qty: HubDB.num(c.cantidad) || 1 })) : [];
  }
  function recipeChangedToday(item) {
    if (!Array.isArray(item.hubBase)) return false;
    const key = (list) => list.map((c) => `${c.np}×${Number(c.qty)}`).sort().join('|');
    return key(item.hubBase) !== key(currentHubPieces(item));
  }
  const recipeChangedBadge = (item) => (recipeChangedToday(item)
    ? `<span class="recipe-changed-badge" title="Hoy en Omova Hub: ${esc(piecesText(currentHubPieces(item)) || 'sin piezas')}">↺ La receta cambió en Omova Hub · se conserva la original</span>`
    : '');
  const canEditSaleRecipe = (sale) => !sale.exited && ['loaded', 'cancelled', 'out_of_stock'].includes(sale.status);
  const reactivatedNote = (sale) => (sale.reactivatedAt ? `<small class="sale-history reactivated">↺ Reactivada: ${esc(saleDate(sale.reactivatedAt))}</small>` : '');
  const firstPickedNote = (sale) => (sale.firstPickedAt ? `<small class="sale-history">1.er surtido: ${esc(saleDate(sale.firstPickedAt))}</small>` : '');

  function renderRecipeCell(item, sale, itemIdx, reqEnabled) {
    if (!reqEnabled) {
      return esc(item.idOmova);
    }
    const canEdit = canEditSaleRecipe(sale);
    return `<div class="recipe-cell"><strong>${esc(item.idOmova)}</strong>${item.recipeModified ? '<span class="recipe-modified-badge">Ajustada en venta · Base intacta</span>' : ''}${recipeChangedBadge(item)}<small>${esc(piecesText(item.components))}</small>${canEdit ? `<button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.openEditSaleRecipe(${sale.id}, ${itemIdx})">✎ Editar receta</button>` : ''}</div>`;
  }

  function channelSvg(ch) {
    const d = ch === 'mercado_libre'
      ? '<path d="M4 7h16l-1 11H6L4 7Zm4 0a4 4 0 0 1 8 0"></path>'
      : ch === 'amazon'
      ? '<path d="m4 8 8-4 8 4v9l-8 4-8-4V8Zm0 0 8 4 8-4M12 12v9"></path>'
      : '<circle cx="12" cy="12" r="8.5"></circle><path d="M3.5 12h17M12 3.5c4 4.5 4 12.5 0 17-4-4.5-4-12.5 0-17Z"></path>';
    return `<svg viewBox="0 0 24 24">${d}</svg>`;
  }
  const SVG_PRINT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z"></path></svg>';
  const SVG_BARS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14M8 5v14M11 5v14M15 5v14M18 5v14M20 7v10"></path></svg>';

  function renderJointRecipeCell(sale, reqEnabled) {
    if (!reqEnabled) return '—';
    const canEdit = canEditSaleRecipe(sale);
    return `<div class="recipe-cell joint-recipes">${sale.items
      .map((it, idx) => `<div class="joint-recipe"><strong>${esc(it.idOmova)}</strong>${it.recipeModified ? '<span class="recipe-modified-badge">Ajustada</span>' : ''}${recipeChangedBadge(it)}${canEdit ? `<button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.openEditSaleRecipe(${sale.id}, ${idx})">✎ Editar receta</button>` : ''}</div>`)
      .join('')}</div>`;
  }

  // =========================================================================
  // 1. CARGAR VENTAS (/ventas/cargar)
  // =========================================================================
  const LOAD_PER_PAGE = 12;
  function renderCargarVentas(db) {
    const d = db.derived || {};
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;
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

    const loadPages = Math.max(1, Math.ceil(sales.length / LOAD_PER_PAGE));
    const loadPage = Math.min(salesState.loadPage, loadPages);
    const rowsHtml = sales.length
      ? sales
          .slice((loadPage - 1) * LOAD_PER_PAGE, loadPage * LOAD_PER_PAGE)
          .map((s) => {
            const isSel = !!salesState.selectedLoaded[s.id];
            const isExp = !!salesState.expandedProducts[s.id];
            const first = s.items[0] || {};
            const isCancelled = s.reportType === 'cancelled' || s.status === 'cancelled';
            const isOutOfStock = s.status === 'out_of_stock' || s.requiresReschedule;
            const isJoint = s.items.length > 1;

            // En línea el estatus reemplaza al formato; con el cambio #56 Formato muestra siempre cómo se cargó la venta
            const formatLabel = !pending && isCancelled
              ? 'CANCELADA'
              : !pending && isOutOfStock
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
              <td><input type="checkbox" ${isSel ? 'checked' : ''} ${isCancelled || isOutOfStock || s.status !== 'loaded' ? 'disabled' : ''} onchange="HubViewsVentas.toggleLoaded(${s.id}, this.checked)"></td>
              <td>
                ${esc(saleDate(s.loadedAt))}
                ${reactivatedNote(s)}${firstPickedNote(s)}
              </td>
              <td>
                ${esc(s.number)}
                ${pending && isCancelled ? `<small class="report-tag"><strong>Cancelada</strong>${s.reportNote && !/^(venta )?cancelada$/i.test(s.reportNote.trim()) ? ` ${esc(s.reportNote)}` : ''}</small>` : ''}
                ${pending && s.replacedCancelled ? '<span class="req-change-badge">Reemplaza cancelada</span>' : ''}
              </td>
              <td>${esc(loadChannelLabel(s.channel, reqEnabled))}</td>
              <td>${pending && isOutOfStock && !isCancelled
                ? `Entrega por reprogramar<small class="report-tag"><strong>Sin stock</strong>${s.reportNote && !/^sin stock( físico)?$/i.test(s.reportNote.trim()) ? ` ${esc(s.reportNote)}` : ''}</small>`
                : isOutOfStock ? 'Entrega por reprogramar' : esc(saleDate(s.deliveryAt))}</td>
              <td>
                <span class="badge">${formatLabel}</span>
                ${pending ? '' : isCancelled && s.reportNote ? `<small class="report-tag">${esc(s.reportNote)}</small>` : isOutOfStock ? `<small class="report-tag">${esc(s.reportNote || 'Sin stock físico')}</small>` : ''}
              </td>
              <td>
                ${isJoint
                  ? `<button type="button" class="products-button" onclick="HubViewsVentas.toggleExpandPubs(${s.id})">${isExp ? '⌃ Ocultar productos' : '⌄ Ver productos'} <span class="count">${s.items.length}</span></button>`
                  : `<small>#Publicación: ${esc(first.pubCode)}</small><strong>${esc(first.title)}</strong>`}
              </td>
              <td>${isJoint ? renderJointRecipeCell(s, reqEnabled) : renderRecipeCell(first, s, 0, reqEnabled)}</td>
              <td>${isJoint ? '—' : formatPriceInt(first.price)}</td>
              <td>
                <div class="row-actions-cell">
                  ${reqEnabled && isCancelled
                    ? `<button type="button" class="sale-status-btn danger" title="Eliminar venta cancelada" data-hub-permission="${saleDeletePermission(s)}" onclick="HubViewsVentas.openDeleteSale(${s.id})">🗑 Eliminar cancelada</button>`
                    : s.status === 'loaded' || reqEnabled
                    ? `<button type="button" class="delete-sale" title="Eliminar venta" data-hub-permission="${saleDeletePermission(s)}" onclick="HubViewsVentas.openDeleteSale(${s.id})">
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
      : '<tr><td colspan="10" class="empty">Aún no hay ventas cargadas.</td></tr>';

    return {
      scope: 'data-v-a5c0360c',
      html: `
        <div class="sales-page">
          <header>
            <h1>Carga de ventas diarias</h1>
            <p>Carga, valida, corrobora y confirma ventas de cualquier canal.</p>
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
                  ${salesState.channel !== 'mercado_libre' ? '<small>ⓘ Solo Mercado Libre.</small>' : ''}
                </div>
              </div>
              ${salesState.saleNumberError ? `<small class="field-error">${esc(salesState.saleNumberError)}</small>` : ''}
              <small>ⓘ Solo números, tal como aparece en el canal.</small>

              <label>FECHA Y HORA DE ENTREGA <b>*</b></label>
              <div class="date-fields">
                <input id="sale-delivery-date" type="date" value="${esc(salesState.deliveryDate)}" onchange="HubViewsVentas.setField('deliveryDate', this.value)">
                <input id="sale-delivery-time" type="time" value="${esc(salesState.deliveryTime)}" onchange="HubViewsVentas.setField('deliveryTime', this.value)">
              </div>
            </div>

            <div class="form-column">
              <label>PUBLICACIONES RELACIONADAS</label>
              ${salesState.pubs
                .map((pub, idx) => {
                  const err = salesState.pubErrors[idx];
                  const matched = pub ? HubDB.findRecipeByPub(pub) : null;
                  const customComps = salesState.customComponentsByIdx[idx];
                  const shownComps = matched
                    ? customComps || HubDB.parseRecipeComponents(matched.RECETA).map((c) => ({ np: c.codigo, qty: HubDB.num(c.cantidad) || 1 }))
                    : [];

                  return `
                    <div class="publication-field">
                      <div class="publication">
                        <input id="sale-pub-${idx}" class="${err ? 'has-error' : ''}" inputmode="${chObj.inputMode}" placeholder="${esc(chObj.pubPh)}" value="${esc(pub)}" oninput="HubViewsVentas.setPub(${idx}, this.value)">
                        ${err ? `<small class="field-error">${esc(err)}</small>` : ''}
                        ${true
                        ? `<button type="button" class="icon-button" title="Eliminar publicación" ${salesState.pubs.length > 1 ? '' : 'disabled'} onclick="HubViewsVentas.removePub(${idx})">
                            <svg viewBox="0 0 24 24"><path d="M7 3.5h6m-8.5 2h11m-9.5 0 .7 10.5h6.6L14 5.5M8.5 8v5.5m3-5.5v5.5"></path></svg>
                          </button>`
                        : ''}
                      </div>
                      ${matched
                        ? `<div class="draft-recipe"><button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.openDraftRecipeEditor(${idx})">✎ Editar receta</button>${customComps ? `<small class="recipe-modified-badge">Ajustada en venta · ${esc(piecesText(shownComps))}</small>` : ''}</div>`
                        : ''}
                    </div>`;
                })
                .join('')}

              <div class="form-actions">
                <button type="button" class="secondary" onclick="HubViewsVentas.addPub()">＋ Agregar publicación</button>
                <button type="button" class="primary" ${canSubmit ? '' : 'disabled'} onclick="HubViewsVentas.submitSale()">↑ Cargar venta</button>
              </div>
            </div>
          </section>

          <section class="table-actions">
              <button type="button" class="secondary" ${selectedIds.length ? '' : 'disabled'} onclick="HubViewsVentas.sendToFulfillment()">
                🛒 Mandar a surtir <span class="selection-count">(${selectedIds.length})</span>
              </button>
              <button type="button" class="cancel-selected" ${selectedIds.length ? '' : 'disabled'} onclick="HubViewsVentas.openCancelLoaded()">
                × Marcar cancelada <span class="selection-count">(${selectedIds.length})</span>
              </button>
              ${reqEnabled
                ? `<button type="button" class="cancel-selected" title="Eliminar todas las ventas canceladas" ${cancelledCount ? '' : 'disabled'} onclick="HubViewsVentas.openDeleteCancelled()">
                    🗑 Eliminar canceladas <span class="selection-count">(${cancelledCount})</span>
                  </button>`
                : ''}
              <span>${selectedIds.length ? `${selectedIds.length} venta(s) seleccionada(s).` : 'Selecciona ventas para habilitar la acción.'}</span>
            
          </section>

          <section class="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th><input type="checkbox" onchange="document.querySelectorAll('.sales-page .table-wrap tbody input[type=checkbox]:not(:disabled)').forEach((c) => { if (c.checked !== this.checked) c.click(); })"></th>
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
          ${loadPages > 1
            ? `<nav class="sales-pagination" aria-label="Paginación de ventas">
                <button type="button" ${loadPage <= 1 ? 'disabled' : ''} onclick="HubViewsVentas.setField('loadPage', ${loadPage - 1})">Anterior</button>
                <span>Página ${loadPage} de ${loadPages} · ${sales.length} ventas</span>
                <button type="button" ${loadPage >= loadPages ? 'disabled' : ''} onclick="HubViewsVentas.setField('loadPage', ${loadPage + 1})">Siguiente</button>
              </nav>`
            : ''}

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
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;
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

  // Cambio #45: descripción del producto para la comanda impresa (incluye años en AFZ o medida L×A cm en Fibra OCF)
  function buildComandaProductDesc(it, d, includeSpec) {
    const ocf = HubDB.ocf;
    const recetas = (d && d.recetas) || [];
    const idUp = String(it.idOmova || '').toUpperCase();
    const pubStr = String(it.pubCode || '').trim();
    const rec = recetas.find((r) => String(r.ID_Omova || '').toUpperCase() === idUp)
      || (pubStr ? recetas.find((r) => String(r['#_Publicación_ML'] || '').trim() === pubStr) : null);
    const isOcf = !!(ocf && ((rec && ocf.isOcfRecipe(rec)) || (ocf.isOcfCategory && ocf.isOcfCategory(it.classification))));

    let base = '';
    let spec = '';
    if (isOcf) {
      const cat = (rec && rec.Clasificación_Producto) || it.classification || 'OCF';
      const tejido = it.tejido || (rec && rec.Marca_Auto) || '';
      const color = it.color || (rec && rec.Modelo_Auto) || '';
      base = [cat, tejido, color].filter(Boolean).join(' · ') || it.title || it.idOmova;
      const largo = it.largoCm || (rec ? HubDB.num(rec.Año_Inicio) : 0);
      const alto = it.altoCm || (rec ? HubDB.num(rec.Año_Final) : 0);
      if (largo > 0 && alto > 0) spec = `${largo} × ${alto} cm`;
    } else {
      const cat = (rec && rec.Clasificación_Producto) || it.classification || '';
      const marca = (rec && rec.Marca_Auto) || '';
      const modelo = (rec && rec.Modelo_Auto) || '';
      const trans = (rec && rec.Transmisión) || '';
      const hasRecMeta = !!(marca || modelo || trans);
      const rawTitle = String(it.title || '').trim();
      const titleYearMatch = rawTitle.match(/\b((?:19|20)\d{2})\s*[-–]\s*((?:19|20)\d{2})\b/);
      const cleanTitle = rawTitle.replace(/\s*\b(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}\b/g, '').trim();
      if (hasRecMeta) {
        base = [cat, [marca, modelo].filter(Boolean).join(' '), trans].filter(Boolean).join(' · ');
      } else {
        base = [cat, cleanTitle || it.idOmova].filter(Boolean).join(' · ');
      }
      const fallbackYears = {
        'KFT-0001': ['2007', '2016'],
        'KFT-0002': ['2008', '2017'],
        'FLT-0014': ['2007', '2016'],
        'KAT00000-00011': ['2015', '2021']
      };
      const fb = fallbackYears[idUp];
      const y1 = String((rec && rec.Año_Inicio) || it.yearStart || (titleYearMatch && titleYearMatch[1]) || (fb && fb[0]) || '').trim();
      const y2 = String((rec && rec.Año_Final) || it.yearEnd || (titleYearMatch && titleYearMatch[2]) || (fb && fb[1]) || '').trim();
      if (y1 && y2) spec = y1 === y2 ? y1 : `${y1}–${y2}`;
      else if (y1 || y2) spec = y1 || y2;
    }

    return {
      isOcf,
      base,
      spec: includeSpec ? spec : '',
      fullText: includeSpec && spec ? `${base} · ${spec}` : base
    };
  }

  function renderComandaTicketHtml(s, d, seqInfo) {
    const ocf = HubDB.ocf;
    // Cambios #35 y #45 verificados en línea (29-dic-2026): activos en ambos modos
    const partsRef = (d && d.numerosDeParte) || [];
    const fmt = salesState.printerFormat === 'label_4x2' ? 'Etiqueta 4×2' : 'Ticket térmico 80 mm';
    const headerLine = seqInfo
      ? `COMANDA ${seqInfo.seq} DE ${seqInfo.total} · VENTA #${s.number}`
      : `VENTA #${s.number}`;

    const itemsHtml = (s.items || []).map((it) => {
      const desc = buildComandaProductDesc(it, d, true);
      const rec = ((d && d.recetas) || []).find((r) => String(r.ID_Omova || '').toUpperCase() === String(it.idOmova || '').toUpperCase());
      const largo = it.largoCm || (rec && ocf && ocf.isOcfRecipe(rec) ? HubDB.num(rec.Año_Inicio) : 0);
      const alto = it.altoCm || (rec && ocf && ocf.isOcfRecipe(rec) ? HubDB.num(rec.Año_Final) : 0);
      const fib = (it.components || []).find((c) => /^OCF-\d+$/i.test(c.np));
      const forged = fib && ocf && ocf.isForgedFiber && ocf.isForgedFiber(fib.np);
      let instr = '';
      if (fib) {
        if (forged) {
          instr = `<div class="comanda-instr">⚖ Pesar ${esc(ocf.formatNumberSmart(fib.qty))} g de ${esc(fib.np)}</div>`;
        } else if (largo > 0 && alto > 0) {
          instr = `<div class="comanda-instr">✂ Cortar ${largo} × ${alto} cm → descuenta ${esc(ocf ? ocf.formatNumberSmart(fib.qty) : String(fib.qty))} cm² de ${esc(fib.np)}</div>`;
        }
      }
      const compsHtml = (it.components || []).map((c) => {
        const qtyTxt = ocf
          ? ocf.formatQtyWithUnit(c.qty, c.np, partsRef)
          : `${Number(c.qty || 0).toLocaleString('es-MX')} ${esc((partsRef.find((p) => p.np === c.np) || {}).unidad || 'pza')}`;
        return `<li><span>${esc(c.np)}</span><strong>${esc(qtyTxt)}</strong></li>`;
      }).join('');

      return `
        <div class="comanda-item">
          <div class="comanda-item-id">${esc(it.idOmova || '—')} · Pub. ${esc(it.pubCode || '—')}</div>
          <div class="comanda-item-desc">
            ${esc(desc.base)}${desc.spec ? ` <mark class="comanda-spec-hl">· ${esc(desc.spec)}</mark>` : ''}
          </div>
          ${instr}
          <ul class="comanda-parts">${compsHtml}</ul>
        </div>`;
    }).join('');

    return `
      <div class="comanda-paper ${salesState.printerFormat === 'label_4x2' ? 'is-label' : ''}">
        <div class="comanda-head">
          <div class="comanda-brand">OMOVA HUB · ${esc(fmt)}</div>
          <div class="comanda-title">${esc(headerLine)}</div>
          <div class="comanda-meta">
            <span>Canal: <strong>${esc(channelDisplayName(s.channel))}</strong></span>
            <span>Entrega: <strong>${esc(s.deliveryAt || '—')}</strong></span>
          </div>
        </div>
        <div class="comanda-body">${itemsHtml}</div>
      </div>`;
  }

  function surtidoExtra(s, d) {
    const ocf = HubDB.ocf;
    const partsRef = (d && d.numerosDeParte) || [];
    const badge = s.items.some((it) => it.recipeModified) ? '<span class="req-change-badge modified">Receta ajustada en venta</span>' : '';
    const rows = s.items.map((it) => {
      const recMatch = (d.recetas || []).find((r) => String(r.ID_Omova || '').toUpperCase() === String(it.idOmova || '').toUpperCase());
      const largo = it.largoCm || (recMatch && ocf && ocf.isOcfRecipe(recMatch) ? HubDB.num(recMatch.Año_Inicio) : 0);
      const alto = it.altoCm || (recMatch && ocf && ocf.isOcfRecipe(recMatch) ? HubDB.num(recMatch.Año_Final) : 0);
      const fib = (it.components || []).find((c) => /^OCF-\d+$/i.test(c.np));
      const forged = fib && ocf && ocf.isForgedFiber && ocf.isForgedFiber(fib.np);
      const banner = !fib ? ''
        : forged ? `<div class="ocf-cut-banner">⚖ <strong>Pesar ${ocf.formatNumberSmart(fib.qty)} g</strong> de <code>${esc(fib.np)}</code></div>`
        : largo > 0 && alto > 0 ? `<div class="ocf-cut-banner">✂ <strong>Cortar ${largo} × ${alto} cm</strong> → descuenta <strong>${ocf.formatNumberSmart(fib.qty)} cm²</strong> de <code>${esc(fib.np)}</code></div>`
        : '';
      const comps = (it.components || []).map((c) => `<span><strong>${esc(c.np)}</strong> · ${esc(ocf ? ocf.formatQtyWithUnit(c.qty, c.np, partsRef) : String(c.qty))}</span>`).join(' · ');
      return `${banner}<div><strong>${esc(it.idOmova)}:</strong> ${comps}</div>`;
    }).join('');
    return `${badge}<div class="mock-products">${rows}</div>`;
  }

  function renderPanelSurtido(db) {
    const d = db.derived || {};
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;
    const allInFulfillment = (d.sales || []).filter((s) => s.status === 'in_fulfillment');
    const fulfilledToday = (d.sales || []).filter((s) => s.status === 'fulfilled');

    const urgentCount = allInFulfillment.filter((s) => getSaleUrgency(s, reqEnabled).isUrgent).length;
    const printedToday = allInFulfillment.filter((s) => s.printed).length + fulfilledToday.length;

    const shown = getSurtidoShown(db);
    const reqOrder = reqEnabled;

    const surtPages = Math.max(1, Math.ceil(shown.length / salesState.surtidoPerPage));
    const surtPage = Math.min(salesState.surtidoPage, surtPages);
    const surtRows = shown.slice((surtPage - 1) * salesState.surtidoPerPage, surtPage * salesState.surtidoPerPage);
    const listHtml = shown.length
      ? surtRows
          .map((s, listIdx) => {
            const first = s.items[0] || {};
            const urgency = getSaleUrgency(s, reqEnabled);
            const prioCls = urgency.cls;
            const prioText = urgency.label;
            return `
              <article class="fulfillment-sale ${prioCls}${s.pendingStock ? ' pending-stock' : ''}">
                <div class="sale-meta">
                  <div class="sale-channel">
                    ${channelSvg(s.channel)}
                    <strong>${esc(channelDisplayName(s.channel))}</strong>
                    <b>${prioText}</b>
                  </div>
                  <span>Fecha entrega</span>
                  <em>${esc(saleDate(s.deliveryAt))}</em>
                  <small># Venta: ${esc(s.number)}</small>
                  ${s.items.length === 1 && first.pubCode ? `<small># Publicación: ${esc(first.pubCode)}</small>` : ''}
                  ${reactivatedNote(s)}${firstPickedNote(s)}
                </div>

                <div class="sale-product">
                  ${s.items.length > 1
                    ? `<span>VENTA CONJUNTA · ${s.items.length} PRODUCTOS</span><button type="button" class="products-button" onclick="HubViewsVentas.toggleExpandPubs(${s.id})">${salesState.expandedProducts[s.id] ? '⌃ Ocultar productos' : '› Ver productos'} <i>${s.items.length}</i></button>${salesState.expandedProducts[s.id] ? `<div class="mock-products">${s.items.map((it, i) => `<div>Producto ${i + 1} de ${s.items.length} · <strong>${esc(it.title)}</strong></div>`).join('')}</div>` : ''}`
                    : `<span>NOMBRE DE LA PUBLICACIÓN</span><strong>${esc(first.title)}</strong><b class="product-tag">${esc(first.classification || 'KF')}</b>`}
                  ${pending ? surtidoExtra(s, d) : ''}
                </div>

                <div class="fulfillment-actions">
                  ${s.pendingStock
                    ? (pending ? `<small>${esc(s.reportNote || 'Reportada sin stock físico')}</small>` : '')
                    : `<button type="button" class="print-order" onclick="HubViewsVentas.printOrder(${s.id})">${SVG_PRINT}${s.printed ? 'Reimprimir comanda' : 'Imprimir comanda'}</button>
                       ${s.printed ? '<span class="printed-order"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"></path></svg>Comanda impresa</span>' : ''}
                       <button type="button" class="scan-button" onclick="HubViewsVentas.openScanModal(${s.id})">${SVG_BARS}Escanear y validar</button>`}
                </div>
              </article>`;
          })
          .join('')
      : '<div class="card empty">No hay ventas pendientes por surtir con los filtros actuales.</div>';

    return {
      scope: 'data-v-a5c0360c',
      html: `
        <div class="sales-page">
          <header class="fulfillment-header">
            <div>
              <h1>Panel de surtido</h1>
              <p>Ventas listas para surtir, ordenadas por prioridad.</p>
            </div>
            <div class="fulfillment-header-actions" data-hub-permission="print">
              <div class="printer-picker">
                <div class="printer-picker-heading">
                  <span>IMPRESORA DE COMANDAS</span>
                  <button type="button" title="Actualizar impresoras" onclick="HubViewsVentas.testPrint()"><svg viewBox="0 0 24 24"><path d="M20 7v5h-5M4 17v-5h5M6.1 8.5A7 7 0 0 1 18.5 7M17.9 15.5A7 7 0 0 1 5.5 17"></path></svg></button>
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
                <button type="button" class="printer-test" onclick="HubViewsVentas.testPrint()">${SVG_PRINT}Probar impresión (QA)</button>
              </div>
              <button type="button" class="print-pending" onclick="HubViewsVentas.printAllPending()">${SVG_PRINT}Imprimir comandas pendientes</button>
            </div>
          </header>

          <section class="metrics-grid">
            <article class="metric-card"><span>TOTAL POR SURTIR</span><strong>${allInFulfillment.length}</strong><svg viewBox="0 0 24 24" class="metric-icon"><path d="M9 11l2 2 4-4M19 12a7 7 0 1 1-4-6.3 M16 3h5v5"></path></svg></article>
            <article class="metric-card urgent"><span>URGENTES</span><strong>${urgentCount}</strong><svg viewBox="0 0 24 24" class="metric-icon"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 7v6M12 17h.01"></path></svg></article>
            <article class="metric-card"><span>COMANDAS IMPRESAS HOY</span><strong>${printedToday}</strong><svg viewBox="0 0 24 24" class="metric-icon"><path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z"></path></svg></article>
            <article class="metric-card success"><span>VENTAS SURTIDAS HOY</span><strong>${fulfilledToday.length}</strong><svg viewBox="0 0 24 24" class="metric-icon"><circle cx="12" cy="12" r="8.5"></circle><path d="m8 12 2.5 2.5L16 9"></path></svg></article>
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
              <span>Mostrando ${shown.length ? (surtPage - 1) * salesState.surtidoPerPage + 1 : 0}–${(surtPage - 1) * salesState.surtidoPerPage + surtRows.length} de ${shown.length} ventas</span>
            </div>
          </section>

          <section class="fulfillment-list">${listHtml}</section>

          <nav class="fulfillment-pagination">
            <button type="button" class="pagination-side" ${surtPage <= 1 ? 'disabled' : ''} onclick="HubViewsVentas.setField('surtidoPage', ${surtPage - 1})">Anterior</button>
            <div class="pagination-center">
              <label class="per-page-control">Mostrar <select onchange="HubViewsVentas.setField('surtidoPerPage', Number(this.value))">${[5, 12, 15, 25].map((n) => `<option value="${n}" ${salesState.surtidoPerPage === n ? 'selected' : ''}>${n}</option>`).join('')}</select> por página</label>
            </div>
            <button type="button" class="pagination-side" ${surtPage >= surtPages ? 'disabled' : ''} onclick="HubViewsVentas.setField('surtidoPage', ${surtPage + 1})">Siguiente</button>
          </nav>

          ${renderScanModal(db)}
          ${renderSalesModal(db)}
          ${renderToast()}
        </div>`
    };
  }

  // =========================================================================
  // 3. VER VENTAS (/ventas)
  // =========================================================================
  function compMismatch(c) {
    const expQ = Number(c.qty || 0);
    const pickQ = c.pickedQty != null ? Number(c.pickedQty) : expQ;
    const pickNp = c.pickedNp || c.np;
    const npDiff = String(pickNp).toUpperCase() !== String(c.np || '').toUpperCase();
    return pickQ !== expQ || (npDiff && !c.usedException);
  }
  const saleHasDiscrepancy = (s) => (s.items || []).some((it) => (it.components || []).some(compMismatch));

  function renderVerVentas(db) {
    const d = db.derived || {};
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;
    const allSales = (d.sales || []).filter((s) => s.status === 'fulfilled' || (s.status === 'cancelled' && !reqEnabled));

    const periodLabels = { today: 'hoy', days: 'días anteriores', months: 'meses anteriores', years: 'años anteriores' };

    const porRevisar = allSales.filter((s) => s.status === 'fulfilled' && !s.exited && s.reviewStatus === 'pending').length;
    const discrepancia = allSales.filter((s) => s.reviewStatus === 'rejected').length;
    const autorizadas = allSales.filter((s) => s.reviewStatus === 'authorized' && !s.exited).length;
    const salidasHoy = allSales.filter((s) => s.exited).length;

    const rq = reqEnabled ? (salesState.reviewQuery || '').trim().toLowerCase() : '';
    const periodOf = (s) => {
      const t = new Date();
      const m = saleDate(s.loadedAt).match(/^(\d\d) ([A-Z][a-z]{2})/);
      if (!m) return 'today';
      const month = MONTHS.indexOf(m[2]) + 1;
      const day = Number(m[1]);
      if (month === t.getMonth() + 1) return day === t.getDate() ? 'today' : 'days';
      return month < t.getMonth() + 1 ? 'months' : 'years';
    };
    const isReturnedSale = (s) => !!(s.returned || (s.returns && s.returns.length > 0));
    const shown = allSales.filter((s) => {
      if (periodOf(s) !== salesState.reviewPeriod) return false;
      if (salesState.reviewChannel !== 'all' && s.channel !== salesState.reviewChannel) return false;
      if (reqEnabled && salesState.reviewFullFilter === 'only_full' && !s.full) return false;
      if (reqEnabled && salesState.reviewFullFilter === 'non_full' && s.full) return false;
      if (salesState.reviewExitFilter === 'returned') {
        if (!isReturnedSale(s)) return false;
      } else if (salesState.reviewExitFilter === 'exited') {
        if (!s.exited) return false;
        if (pending && isReturnedSale(s)) return false;
      } else if (salesState.reviewExitFilter === 'exited_all') {
        if (!s.exited) return false;
      } else if (salesState.reviewExitFilter === 'pending_exit' && s.exited) {
        return false;
      }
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
    salesState.lastFilteredReviews = shown;

    const selectedIds = Object.keys(salesState.selectedReviews).filter((k) => salesState.selectedReviews[k]).map(Number);

    const selectedSales = allSales.filter((s) => selectedIds.includes(s.id));
    const blockedSales = selectedSales.filter(saleHasDiscrepancy);
    const exitBlockedReason = blockedSales.length
      ? `Salida bloqueada por discrepancia: ${blockedSales.map((s) => s.number).join(', ')}. Quítala(s) de la selección para continuar.`
      : selectedSales.some((s) => s.reviewStatus !== 'authorized')
      ? 'Autoriza todas las ventas seleccionadas para marcar su salida.'
      : '';

    const totalPages = Math.max(1, Math.ceil(shown.length / salesState.reviewPerPage));
    const page = Math.min(salesState.reviewPage, totalPages);
    const start = (page - 1) * salesState.reviewPerPage;
    const pageRows = shown.slice(start, start + salesState.reviewPerPage);

    const rowsHtml = shown.length
      ? pageRows
          .map((s) => {
            const isSel = !!salesState.selectedReviews[s.id];
            const first = s.items[0] || {};
            const isCancelled = s.status === 'cancelled';

            const hasRealDiscrepancy = !isCancelled && saleHasDiscrepancy(s);

            const expectedHtml = s.items
              .map((it) => {
                return `<div class="review-component-group">
                  ${s.items.length > 1 ? `<small>Producto ${s.items.indexOf(it) + 1}</small>` : ''}
                  ${it.recipeModified ? '<small class="recipe-modified-badge">Ajustada en venta</small>' : ''}
                  ${s.recipeChangedAfterFulfillment ? '<small class="recipe-changed-badge" title="Se conserva la receta con la que se cargó la venta.">↺ Receta modificada después del surtido</small>' : ''}
                  ${it.components.map((c) => `<span><b>${esc(qtyTag(c.qty, c.np))}</b> ${esc(c.np)}</span>`).join('')}
                </div>`;
              })
              .join('');

            const pickedHtml = isCancelled
              ? '<span class="cancelled-fulfillment">—  Sin surtido · venta cancelada</span>'
              : s.items
                  .map((it) => {
                    return `<div class="review-component-group">
                      ${s.items.length > 1 ? `<small>Producto ${s.items.indexOf(it) + 1}</small>` : ''}
                      ${it.components
                        .map((c) => {
                          const isMis = compMismatch(c);
                          const pickQ = c.pickedQty != null ? c.pickedQty : c.qty;
                          const pickNp = c.pickedNp || c.np;
                          return `<span${isMis ? ' class="mismatch"' : ''}>
                            <i>${isMis ? '△' : '⊙'}</i> <b>${esc(qtyTag(pickQ, pickNp))}</b> ${esc(pickNp)}
                            ${c.usedException ? '<em class="scan-exception-tag">excepción</em>' : ''}
                          </span>`;
                        })
                        .join('')}
                    </div>`;
                  })
                  .join('');

            let decisionHtml = '';
            const deleteBtnHtml = '';
            if (isCancelled) {
              decisionHtml = `
                <span class="cancelled-status">× CANCELADA</span><small class="cancelled-reason">△ Reportada en surtido · ${esc(s.reportNote || 'Cancelada')}</small>
                ${deleteBtnHtml ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">${deleteBtnHtml}</div>` : ''}`;
            } else if (s.returned || s.exited) {
              decisionHtml = `
                <span class="warehouse-exited-status">${s.returned ? '↩ Devuelta' : (s.returns || []).length ? '↩ Devolución parcial' : '✓ Salido de almacén'}</span>
                <div class="review-report-actions">
                  <button type="button" onclick="HubViewsVentas.openSaleTrace(${s.id})">Trazabilidad</button>
                  ${s.returned ? '' : `<button type="button" onclick="HubViewsVentas.openReturnModal(${s.id})">Devolución</button>`}
                </div>
                <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>`;
            } else if (pending && s.reviewStatus === 'authorized' && !s.exited) {
              // Cambio #49: sincronizar estado real (authorized + sin salida) sin mostrar botones de revisión pendiente y con salida directa
              decisionHtml = `
                <span class="warehouse-exited-status" style="color:#15803d;font-weight:700;">✓ Autorizada · sin salida</span>
                ${hasRealDiscrepancy ? '<span class="discrepancy-block-badge">⚠ Discrepancia · salida bloqueada</span>' : ''}
                <div style="margin-top:6px;">
                  <button type="button" class="review-exit-button" style="padding:5px 10px;font-size:12px;" ${hasRealDiscrepancy ? 'disabled' : ''} onclick="HubViewsVentas.exitSingleSale(${s.id})">🛒 Dar salida</button>
                </div>
                <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>
                <div class="review-report-actions">
                  <button type="button" onclick="HubDB.actions.setSaleReview([${s.id}], 'pending')">Volver a revisión</button>
                  <button type="button" onclick="HubViewsVentas.openReportSingle(${s.id}, 'cancelled')">Cancelar venta</button>
                </div>`;
            } else {
              decisionHtml = `
                <div class="review-decision">
                  <button type="button" class="${s.reviewStatus === 'authorized' ? 'active' : ''}" onclick="HubDB.actions.setSaleReview([${s.id}], 'authorized')">⊙ Sí</button>
                  <button type="button" class="${s.reviewStatus === 'rejected' ? 'active rejected' : ''}" onclick="HubDB.actions.setSaleReview([${s.id}], 'rejected')">× No</button>
                </div>
                ${hasRealDiscrepancy ? '<span class="discrepancy-block-badge">⚠ Discrepancia · salida bloqueada</span>' : ''}
                <button type="button" class="review-detail-link" onclick="HubViewsVentas.openDrawer(${s.id})">Ver detalle</button>
                <div class="review-report-actions">
                  <button type="button" onclick="HubViewsVentas.openReportSingle(${s.id}, 'cancelled')">Cancelar venta</button>
                  <button type="button" onclick="HubViewsVentas.openReportSingle(${s.id}, 'out_of_stock')">Reportar sin stock</button>
                </div>`;
            }

            const fullBadge = reqEnabled && s.full ? ' <span class="full-badge-pill">FULL</span>' : '';
            return `<tr class="${isSel ? 'is-selected' : ''} ${isCancelled ? 'reported-cancelled' : ''}">
              <td><input type="checkbox" ${isSel ? 'checked' : ''} ${isCancelled || s.exited ? 'disabled' : ''} onchange="HubViewsVentas.toggleReview(${s.id}, this.checked)"></td>
              <td>${isCancelled ? `<strong class="review-sale-id is-static" title="${esc(s.number)}">${esc(s.number)}</strong>` : `<button type="button" class="review-sale-id" title="${esc(s.number)}" onclick="HubViewsVentas.openDrawer(${s.id})">${esc(s.number)}</button>`}</td>
              <td>
                <span class="review-channel ${channelBadgeClass(s.channel)}">${channelSvg(s.channel)}${esc(channelDisplayName(s.channel))}</span>${fullBadge}
              </td>
              <td><strong>${esc(first.title || 'Venta')}</strong><b class="product-tag">${esc(first.classification || 'KF')}</b>${reqEnabled && s.full && !s.exited && s.reviewStatus === 'pending' ? '<small class="full-review-hint">Full · validar antes de descontar</small>' : ''}</td>
              <td>${expectedHtml}</td>
              <td class="${hasRealDiscrepancy ? 'has-discrepancy' : ''}">${pickedHtml}</td>
              <td>
                ${esc(saleDate(s.fulfilledAt || s.loadedAt, ', '))}
                ${reactivatedNote(s)}${s.reactivatedAt || isCancelled ? firstPickedNote(s) : ''}
              </td>
              <td>${decisionHtml}</td>
            </tr>`;
          })
          .join('')
      : `<tr><td colspan="8" class="empty">${rq ? 'No hay ventas que coincidan con la búsqueda.' : 'No hay ventas surtidas en este periodo.'}</td></tr>`;

    return {
      scope: 'data-v-a5c0360c',
      html: `
        <div class="sales-page">
          <header class="reviews-header">
            <h1>Ventas de ${periodLabels[salesState.reviewPeriod]}</h1>
            <p>Revisa el surtido contra la receta y autoriza la salida de almacén.</p>
          </header>

          <section class="metrics-grid review-metrics">
            <article class="metric-card"><span>SURTIDAS POR REVISAR</span><strong>${porRevisar}</strong><svg viewBox="0 0 24 24" class="metric-icon"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 7v5l3 2"></path></svg></article>
            <article class="metric-card urgent"><span>CON DISCREPANCIA</span><strong>${discrepancia}</strong><svg viewBox="0 0 24 24" class="metric-icon"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 7v6M12 17h.01"></path></svg></article>
            <article class="metric-card success"><span>AUTORIZADAS</span><strong>${autorizadas}</strong><svg viewBox="0 0 24 24" class="metric-icon"><circle cx="12" cy="12" r="8.5"></circle><path d="m8 12 2.5 2.5L16 9"></path></svg></article>
            <article class="metric-card"><span>SALIDAS MARCADAS HOY</span><strong>${salidasHoy}</strong><svg viewBox="0 0 24 24" class="metric-icon"><path d="M5 6h2l2 10h8l2-7H8M10 20h.01M17 20h.01"></path></svg></article>
          </section>

          <section class="card review-filters">
            ${reqEnabled
              ? `<input id="review-search-input" type="search" class="review-search" placeholder="Buscar por # de venta, publicación o SKU…" value="${esc(salesState.reviewQuery)}" oninput="HubViewsVentas.setField('reviewQuery', this.value)">`
              : ''}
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
            ${reqEnabled
              ? `<select aria-label="Filtrar por Full" onchange="HubViewsVentas.setField('reviewFullFilter', this.value)">
                  <option value="all" ${salesState.reviewFullFilter === 'all' ? 'selected' : ''}>Todos</option>
                  <option value="only_full" ${salesState.reviewFullFilter === 'only_full' ? 'selected' : ''}>Solo Full</option>
                  <option value="non_full" ${salesState.reviewFullFilter === 'non_full' ? 'selected' : ''}>Sin Full</option>
                </select>
                <select aria-label="Filtrar por salida de almacén" onchange="HubViewsVentas.setField('reviewExitFilter', this.value)">
                  <option value="all" ${salesState.reviewExitFilter === 'all' ? 'selected' : ''}>Salida: Todas</option>
                  <option value="exited" ${salesState.reviewExitFilter === 'exited' ? 'selected' : ''}>${pending ? 'Con salida (sin devolución)' : 'Con salida de almacén'}</option>
                  ${pending ? `<option value="returned" ${salesState.reviewExitFilter === 'returned' ? 'selected' : ''}>Devueltas</option>` : ''}
                  ${pending ? `<option value="exited_all" ${salesState.reviewExitFilter === 'exited_all' ? 'selected' : ''}>Todas con salida (incl. devueltas)</option>` : ''}
                  <option value="pending_exit" ${salesState.reviewExitFilter === 'pending_exit' ? 'selected' : ''}>Sin salida de almacén</option>
                </select>`
              : ''}
            <div class="review-periods">
              ${[
                ['today', 'Hoy'],
                ['days', 'Días anteriores'],
                ['months', 'Meses anteriores'],
                ['years', 'Años anteriores']
              ]
                .map(([id, lbl]) => `<button type="button" class="${salesState.reviewPeriod === id ? 'active' : ''}" onclick="HubViewsVentas.setField('reviewPeriod', '${id}')">${lbl}</button>`)
                .join('')}
            </div>
            <span>Mostrando ${shown.length ? start + 1 : 0}–${start + pageRows.length} de ${shown.length} ventas</span>
          </section>

          <section class="card review-selection-bar">
            <strong>${selectedIds.length ? `${selectedIds.length} venta(s) seleccionada(s)` : 'Ninguna venta seleccionada'}${exitBlockedReason ? `<small class="exit-blocked-reason">${esc(exitBlockedReason)}</small>` : ''}</strong>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              ${pending ? `<button type="button" class="hub-btn-sm" onclick="HubViewsVentas.exportSales()">⬇ Descargar XLSX (${shown.length})</button>` : ''}
              <button type="button" class="review-authorize-selected" ${selectedIds.length ? '' : 'disabled'} onclick="HubViewsVentas.authorizeSelected()">⊙ Autorizar seleccionadas</button>
              <button type="button" class="review-exit-button" ${selectedIds.length && !exitBlockedReason ? '' : 'disabled'} title="${esc(exitBlockedReason)}" onclick="HubViewsVentas.markWarehouseExit()">🛒 Marcar salida de almacén</button>
            </div>
          </section>

          <section class="card review-table-wrap">
            <table class="review-table">
              <thead>
                <tr>
                  <th><input type="checkbox" onchange="document.querySelectorAll('.review-table tbody input[type=checkbox]:not(:disabled)').forEach((c) => { if (c.checked !== this.checked) c.click(); })"></th><th>ID VENTA</th><th>CANAL</th><th>TÍTULO</th><th>RECETA (ESPERADO)</th><th>LO QUE SE SURTIÓ</th><th>FECHA Y HORA</th><th>REVISIÓN</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </section>
            <nav class="fulfillment-pagination review-pagination">
              <button type="button" class="pagination-side" ${page <= 1 ? 'disabled' : ''} onclick="HubViewsVentas.setField('reviewPage', ${page - 1})">Anterior</button>
              <div class="pagination-center">
                ${totalPages > 1 ? `<div class="page-numbers">${Array.from({ length: totalPages }, (_, i) => `<button type="button" class="${page === i + 1 ? 'active' : ''}" onclick="HubViewsVentas.setField('reviewPage', ${i + 1})">${i + 1}</button>`).join('')}</div>` : ''}
                <label class="per-page-control">Mostrar <select onchange="HubViewsVentas.setField('reviewPerPage', Number(this.value))">${[5, 10, 15, 25].map((n) => `<option value="${n}" ${salesState.reviewPerPage === n ? 'selected' : ''}>${n}</option>`).join('')}</select> por página</label>
              </div>
              <button type="button" class="pagination-side" ${page >= totalPages ? 'disabled' : ''} onclick="HubViewsVentas.setField('reviewPage', ${page + 1})">Siguiente</button>
            </nav>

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
    const reqOn = !!db.requestedChangesEnabled;

    return `
      <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeRecipeEditor()">
        <section class="recipe-editor-modal">
          <h2>Editar receta · ${esc(ed.idOmova)}</h2>
          <p>Los cambios aplican <strong>solo a esta venta</strong> y viajan a Panel de surtido y Ver ventas. La receta ${esc(ed.idOmova)} en Omova Hub no se modifica.${reqOn ? ' Las cantidades deben ser <strong>números enteros</strong> (mínimo 1).' : ''}</p>
          ${ed.error ? `<div style="margin:0 0 10px;padding:8px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.84rem;font-weight:600;" role="alert">⚠ ${esc(ed.error)}</div>` : ''}
          <div class="recipe-editor-head"><span>NÚMERO DE PARTE</span><span>CANT.</span><span></span></div>
          ${ed.comps
            .map((c, i) => {
              HubPartPicker.registerCallback(`sale-rec-comp-${i}`, (np) => {
                HubViewsVentas.updateEditorComp(i, 'np', np);
                HubApp.render();
              });
              return `<div class="recipe-editor-row">
                ${HubPartPicker.render({ id: `sale-rec-comp-${i}`, value: c.np, placeholder: 'Busca por clave, OEM o descripción…' })}
                <input type="number" min="1" max="999999" ${reqOn ? 'step="1" inputmode="numeric"' : 'step="any"'} value="${c.qty}" oninput="HubViewsVentas.updateEditorComp(${i}, 'qty', this.value)">
                <button type="button" class="icon-button" title="Quitar pieza" ${ed.comps.length <= 1 ? 'disabled' : ''} onclick="HubViewsVentas.removeEditorComp(${i})">×</button>
              </div>`;
            })
            .join('')}
          <button type="button" class="secondary add-piece" onclick="HubViewsVentas.addEditorComp()">＋ Agregar pieza</button>
          <small class="recipe-editor-base">Receta base${ed.changed ? ' (con la que se cargó la venta)' : ''}: ${esc(piecesText(ed.base) || '—')}</small>
          ${ed.changed
            ? `<div class="recipe-editor-changed"><span><strong>La receta cambió en Omova Hub.</strong> Hoy pide: ${esc(piecesText(ed.current) || '—')}</span>${ed.current.length ? '<button type="button" class="sale-recipe-btn" onclick="HubViewsVentas.useCurrentRecipe()">Usar la receta actual</button>' : ''}</div>`
            : ''}
          <div class="modal-actions">
            <button type="button" class="modal-cancel" onclick="HubViewsVentas.resetEditorRecipe()">↺ Restaurar receta base</button>
            <span class="spacer"></span>
            <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeRecipeEditor()">Cancelar</button>
            <button type="button" class="confirm-enable" onclick="HubViewsVentas.saveRecipeEditor()">Guardar en esta venta</button>
          </div>
        </section>
      </div>`;
  }

  function scanCutBanner(item) {
    const ocf = HubDB.ocf;
    const fib = (item.components || []).find((c) => /^OCF-\d+$/i.test(c.np));
    if (!ocf || !fib) return '';
    if (ocf.isForgedFiber && ocf.isForgedFiber(fib.np)) {
      return `<div class="ocf-cut-banner">⚖ Pesar ${ocf.formatNumberSmart(fib.qty)} g de ${esc(fib.np)}</div>`;
    }
    return item.largoCm > 0 && item.altoCm > 0 ? `<div class="ocf-cut-banner">✂ Cortar ${item.largoCm} × ${item.altoCm} cm de ${esc(fib.np)}</div>` : '';
  }

  // Ayudas de la versión con cambios solicitados (reglas y botones para simular el escáner)
  function scanPendingHelp(item, isSingleScan) {
    const rows = item.components.map((c) => {
      const codes = [c.np];
      (HubDB.getValidExceptionsForPart ? HubDB.getValidExceptionsForPart(c.np) : []).forEach((r) => {
        (HubDB.getExceptionCodes ? HubDB.getExceptionCodes(r) : [r.acceptedCode]).forEach((x) => x && codes.push(x));
      });
      return codes.map((code) => `<button type="button" class="hub-btn-sm" ${(c.scanned || 0) >= c.qty ? 'disabled' : ''} onclick="HubViewsVentas.quickScan('${esc(code)}')">+1 ${esc(code)}</button>`).join('');
    }).join('');
    const ocfHelp = item.components.some(isSingleScan) ? '<p class="scan-help">Fibra y Resina (OCF): basta con 1 solo escaneo; la cantidad de la receta es lo que se descuenta del stock.</p>' : '';
    return `<p class="scan-help scan-strict-warning">⚠ Mesa completa obligatoria: <strong>no se guardan escaneos incompletos</strong>. También admite reglas activas de <em>Excepciones</em>.</p>${ocfHelp}<div style="display:flex;gap:4px;flex-wrap:wrap;">${rows}</div>`;
  }

  function renderScanModal(db) {
    if (!salesState.scanSaleId) return '';
    const sale = (db.derived.sales || []).find((s) => s.id === salesState.scanSaleId);
    if (!sale) return '';
    const items = salesState.scanWorkItems || sale.items;
    const item = items[salesState.scanActiveItemIdx] || items[0];
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;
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
              <span class="scan-channel">${channelSvg(sale.channel)}${esc(channelDisplayName(sale.channel))}</span>
              <small># Publicación: ${esc(item.pubCode)}</small>
            </div>
            <button type="button" onclick="HubViewsVentas.requestCloseScanModal()">×</button>
          </header>

          ${items.length > 1
            ? `<div class="scan-product-tabs">
                ${items.map((it, i) => `<button type="button" class="${i === salesState.scanActiveItemIdx ? 'active ' : ''}${it.components.every((c) => (c.scanned || 0) >= c.qty) ? 'complete' : ''}" onclick="HubViewsVentas.setField('scanActiveItemIdx', ${i})"><span>Producto ${i + 1}</span><strong>${esc(it.title)}</strong><small># Publicación: ${esc(it.pubCode)} · ${it.components.reduce((a, c) => a + doneScansOf(c), 0)}/${it.components.reduce((a, c) => a + reqScansOf(c), 0)}</small></button>`).join('')}
              </div>`
            : ''}

          <div class="scan-body">
            <section class="scan-left">
              <h3>${esc(item.title)} <span>${esc(item.classification || 'KF')}</span>${item.recipeModified ? '<span class="recipe-modified-badge">Receta ajustada en venta</span>' : ''}</h3>
              <label>ESCANEA EL CÓDIGO DEL PRODUCTO</label>
              <form class="scanner-input ${salesState.scanError ? 'error' : salesState.scanSuccess ? 'success' : ''}" onsubmit="event.preventDefault(); HubViewsVentas.handleScanSubmit();">
                ${SVG_BARS}
                <input id="scan-barcode-input" autocomplete="off" ${totalDone === totalReq ? 'disabled' : ''} placeholder="${totalDone === totalReq ? 'Producto completo' : 'Esperando escaneo…'}" value="${esc(salesState.scanInput)}" oninput="HubViewsVentas.setField('scanInput', this.value, true)">
              </form>
              ${salesState.scanSuccess ? `<p class="scan-success">✓ ${esc(salesState.scanSuccess)}</p>` : '<p class="scan-help">ⓘ Escribe o escanea un SKU de la receta y presiona Enter.</p>'}
              ${salesState.scanError ? `<p class="scan-error">${esc(salesState.scanError)}</p>` : ''}
              ${pending ? scanPendingHelp(item, isSingleScan) : ''}
              <h4>PRODUCTOS ESCANEADOS</h4>
              ${item.components.some((c) => c.scanned > 0)
                ? `<div class="recent-scans">${item.components.flatMap((c) => (c.pickedDetails && c.pickedDetails.length ? c.pickedDetails : c.scanned > 0 ? [{ effectiveNp: c.pickedNp || c.np, mode: 'exact' }] : []).map((p) => `<div><span>✓</span><strong>${esc(p.effectiveNp)}</strong>${p.mode === 'substitute' ? `<em class="scan-exception-tag">Equivalente de ${esc(c.np)}</em>` : p.mode === 'upc_alias' ? `<em class="scan-exception-tag">UPC ${esc(p.scannedCode)}</em>` : ''}<small>${esc(p.at || '')}</small></div>`)).join('')}</div>`
                : '<div class="scan-empty"><svg viewBox="0 0 24 24"><path d="M7 8V6a5 5 0 0 1 10 0v2M5 8h14v12H5z"></path></svg><strong>Sin escaneos aún</strong><span>Los artículos aparecerán aquí al ser validados.</span></div>'}
              <div class="missing-summary">ⓘ Faltan por escanear: <strong>${items.reduce((a, it) => a + it.components.reduce((x, c) => x + reqScansOf(c) - doneScansOf(c), 0), 0)}</strong> · El surtido se guarda solo al confirmar la venta completa.</div>
            </section>

            <section class="scan-right">
              ${scanCutBanner(item)}
              <h4>ESPECIFICACIONES TÉCNICAS</h4>
              <div class="technical-specs">
                <div><span>ID Omova</span><strong>${esc(item.idOmova)}</strong></div>
                <div><span>Publicación</span><strong>${esc(item.pubCode)}</strong></div>
                <div><span>Entidad fiscal</span><strong>${esc(sale.owner)}</strong></div>
              </div>

              <div class="scan-progress-label">
                <span>Progreso de surtido <strong>${pct}%</strong></span>
                <span>${totalDone} / ${totalReq} escaneos</span>
              </div>
              <div class="scan-progress"><i style="width:${pct}%"></i></div>

              <h4>ARTÍCULOS DE LA RECETA (${totalDone === totalReq ? 'completos' : 'pendientes'})</h4>
              <div class="recipe-components">
                ${item.components
                  .map((c) => {
                    const done = (c.scanned || 0) >= c.qty;
                    const qtyTxt = qtyUnit(c.qty, c.np);
                    return `<div class="${done ? 'complete' : ''}">
                      <span class="component-icon">▢</span>
                      <strong>${esc(c.np)}</strong>
                      ${isSingleScan(c) ? `<b title="Un escaneo confirma toda la cantidad">${esc(qtyTxt)} · ${done ? '✓' : '1 escaneo'}</b>` : `<b>${c.scanned || 0}/${c.qty}</b>`}
                    </div>`;
                  })
                  .join('')}
              </div>
            </section>
          </div>

          <footer class="scan-footer">
            <button type="button" class="report-missing" onclick="HubViewsVentas.openReportFromScan(${sale.id})">△  Reporte</button>
            <button type="button" class="confirm-fulfillment" ${allComplete ? '' : 'disabled'} onclick="HubViewsVentas.confirmFulfillment(${sale.id})">Confirmar surtido  ⊙</button>
          </footer>
        </section>
      </div>`;
  }

  function matchBox(cls, title, text) {
    return `<section class="review-match${cls ? ' ' + cls : ''}"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="72"></circle><path d="m64 101 25 25 50-55"></path></svg><strong>${title}</strong><span>${text}</span></section>`;
  }

  function renderReviewDrawer(db) {
    if (!salesState.drawerSaleId) return '';
    const s = (db.derived.sales || []).find((x) => x.id === salesState.drawerSaleId);
    if (!s) return '';
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;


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
                const excComps = (it.components || []).filter((c) => c.usedException);
                const misComps = (it.components || []).filter(compMismatch);
                const hasMismatch = misComps.length > 0;
                const showExcBanner = reqEnabled && !hasMismatch && excComps.length > 0;
                const excSummary = excComps
                  .map((c) => `${c.np} → ${c.pickedNp || c.np}${c.exceptionNote ? ` (${c.exceptionNote})` : ''}`)
                  .join('; ');
                return `<section class="review-detail-product">
                  <h3>${esc(it.title)}</h3>
                  <p><span class="review-channel detail ${channelBadgeClass(s.channel)}">${channelSvg(s.channel)}${esc(channelDisplayName(s.channel))}</span>${reqEnabled && s.full ? '<span class="full-badge-pill">FULL</span>' : ''} · ${esc(saleDate(s.fulfilledAt || s.deliveryAt, ', '))} · <b class="product-tag">${esc(it.classification || 'KF')}</b></p>
                  ${s.reactivatedAt
                    ? `<p class="review-history-note"><span><strong>↺ Reactivada:</strong> ${esc(saleDate(s.reactivatedAt))}</span>${s.firstPickedAt ? `<span><strong>1.er surtido:</strong> ${esc(saleDate(s.firstPickedAt))}</span>` : ''}</p>`
                    : ''}
                  ${s.recipeChangedAfterFulfillment
                    ? '<p><span class="recipe-changed-badge">↺ Receta modificada después del surtido</span> Se conserva la receta con la que se cargó la venta.</p>'
                    : ''}
                  <div class="review-detail-columns">
                    <article>
                      <h4>RECETA (ESPERADO)</h4>
                      ${it.components.map((c) => `<span><b>${esc(qtyTag(c.qty, c.np))}</b> ${esc(c.np)}</span>`).join('')}
                    </article>
                    <article>
                      <h4>${s.full ? 'SURTE MERCADO LIBRE (FULL)' : 'LO QUE SE SURTIÓ'}</h4>
                      ${it.components
                        .map((c) => {
                          const isMis = compMismatch(c);
                          const pickQ = c.pickedQty != null ? c.pickedQty : c.qty;
                          const pickNp = c.pickedNp || c.np;
                          return `<span${isMis ? ' class="mismatch"' : ''}><i>${isMis ? '△' : '⊙'}</i> <b>${esc(qtyTag(pickQ, pickNp))}</b> ${esc(pickNp)}${c.usedException ? '<em class="scan-exception-tag">excepción</em>' : ''}</span>`;
                        })
                        .join('')}
                    </article>
                  </div>
                  </section>
                  ${s.full
                    ? matchBox('full', 'Venta Full: la surte Mercado Libre', 'No pasa por Panel de surtido. Al autorizarla y darle salida de almacén se descuentan estas piezas del almacén FULL.')
                    : showExcBanner
                    ? matchBox('exception', 'Surtido con pieza equivalente (excepción)', 'Se surtió con una regla de Excepciones; revisa las piezas marcadas como excepción antes de autorizar.')
                    : hasMismatch
                    ? '<section class="review-match discrepancy"><strong>⚠ Lo surtido no coincide con la receta</strong><span>La salida de almacén está bloqueada. Cancela la venta o repórtala sin stock, habilítala en Cargar ventas (ajusta su receta si hace falta) y vuelve a surtirla.</span></section>'
                    : matchBox('', 'El surtido coincide con la receta', 'Puedes autorizar esta venta con seguridad.')}`;
              })
              .join('')}
            ${pending && (s.returned || (s.returns && s.returns.length))
              ? (() => {
                  const retList = (s.returns && s.returns.length)
                    ? s.returns
                    : [{
                        at: s.exitedAt || '',
                        reason: s.returnReason || 'Devolución registrada',
                        lines: (s.allocations || []).map((a) => ({ np: a.np, qty: a.qty, unit: 'pza', entryNumber: a.entryNumber, merma: false }))
                      }];
                  const devLines = retList.flatMap((r) => (r.lines || []).filter((l) => !l.merma).map((l) => ({ ...l, at: r.at, reason: r.reason })));
                  const mermaLines = retList.flatMap((r) => (r.lines || []).filter((l) => l.merma).map((l) => ({ ...l, at: r.at, reason: r.reason })));
                  return `<section style="margin-top:12px;padding:12px;border-radius:10px;border:1px solid #cbd5e1;background:#f8fafc;">
                    <h4 style="margin:0 0 8px;font-size:0.86rem;color:#0f172a;">↩ Devoluciones registradas · DEV vs Merma (Cambio #54)</h4>
                    <div style="display:grid;gap:8px;">
                      <div style="padding:8px 10px;border-radius:8px;background:#f0fdf4;border:1px solid #bbf7d0;">
                        <strong style="font-size:0.8rem;color:#166534;">Regresaron a almacén DEV (${devLines.length})</strong>
                        ${devLines.length
                          ? `<ul style="margin:4px 0 0;padding-left:18px;font-size:0.82rem;color:#14532d;">${devLines.map((l) => `<li><strong>${esc(l.np)}</strong> · ${l.qty.toLocaleString('es-MX')} ${esc(l.unit || 'pza')}${l.entryNumber ? ` · Entrada <code>${esc(l.entryNumber)}</code>` : ''}</li>`).join('')}</ul>`
                          : '<div style="font-size:0.8rem;color:#64748b;margin-top:2px;">Ninguna pieza regresó a DEV.</div>'}
                      </div>
                      <div style="padding:8px 10px;border-radius:8px;background:#fff7ed;border:1px solid #fed7aa;">
                        <strong style="font-size:0.8rem;color:#9a3412;">Merma · no regresa a existencias (${mermaLines.length})</strong>
                        ${mermaLines.length
                          ? `<ul style="margin:4px 0 0;padding-left:18px;font-size:0.82rem;color:#9a3412;">${mermaLines.map((l) => `<li><strong>${esc(l.np)}</strong> · ${l.qty.toLocaleString('es-MX')} ${esc(l.unit || 'pza')} (merma sin reingreso)</li>`).join('')}</ul>`
                          : '<div style="font-size:0.8rem;color:#64748b;margin-top:2px;">Sin piezas registradas como merma.</div>'}
                      </div>
                      ${retList.map((r) => `<div style="font-size:0.78rem;color:#475569;"><strong>Motivo${r.at ? ` (${esc(r.at)})` : ''}:</strong> ${esc(r.reason || '—')}</div>`).join('')}
                    </div>
                  </section>`;
                })()
              : ''}
          </div>
          ${s.exited
            ? '<footer class="review-locked-note">✓ Esta venta ya salió de almacén; su revisión ya no se puede cambiar.</footer>'
            : pending && s.reviewStatus === 'authorized'
            ? `<footer>
                <button type="button" class="reject" onclick="HubDB.actions.setSaleReview([${s.id}], 'pending'); HubViewsVentas.closeDrawer();">Volver a revisión</button>
                <button type="button" class="authorize" onclick="HubViewsVentas.exitSingleSale(${s.id}); HubViewsVentas.closeDrawer();">🛒 Marcar salida de almacén</button>
              </footer>`
            : `<footer>
                <button type="button" class="reject" onclick="HubDB.actions.setSaleReview([${s.id}], 'rejected'); HubViewsVentas.closeDrawer();">No autorizar</button>
                <button type="button" class="authorize" onclick="HubDB.actions.setSaleReview([${s.id}], 'authorized'); HubViewsVentas.closeDrawer();">Autorizar venta</button>
              </footer>`}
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
          <section class="exit-summary-modal" role="dialog" aria-modal="true" aria-labelledby="exit-summary-title">
            <h2 id="exit-summary-title">Resumen de salida de almacén</h2>
            <div class="exit-summary-body">
              <section class="exit-summary-group done">
                <h3>✓ Ventas descontadas (${deducted.length})</h3>
                ${deducted.length ? '' : '<p>Ninguna venta se descontó.</p>'}
                ${deducted.map((s) => `<article><strong>${esc(s.number)}</strong>${(s.parts || []).map((p) => `<span>${esc(p.np)} · ${esc(qtyUnit(p.qty, p.np))}</span>`).join('')}</article>`).join('')}
              </section>
              <section class="exit-summary-group blocked">
                <h3>⚠ Ventas no descontadas (${notDeducted.length})</h3>
                ${notDeducted.length ? '' : '<p>Todas las ventas seleccionadas se descontaron.</p>'}
                ${notDeducted.map((s) => `<article><strong>${esc(s.number)}</strong><em>${esc(s.reason)}</em>${(s.parts || []).map((p) => `<span>${esc(p)}</span>`).join('')}</article>`).join('')}
              </section>
            </div>
            <div class="modal-actions">
              <button type="button" class="confirm-enable" onclick="HubViewsVentas.closeModal()">Cerrar</button>
            </div>
          </section>
        </div>`;
    }

    if (type === 'delete_sale') {
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <section class="delete-modal">
            <h2>¿Eliminar venta?</h2>
            <p>Se eliminará la venta <strong>#${esc(payload.number)}</strong> y sus productos relacionados. Esta acción no se puede deshacer.</p>
            ${payload.exited ? '<p class="delete-warning">La venta ya salió de almacén: sus piezas regresan a la entrada y al almacén de donde salieron, y se borran sus movimientos del kardex.</p>' : ''}
            <div class="modal-actions">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="button" class="modal-delete" onclick="HubDB.actions.deleteSale(${payload.id}); HubViewsVentas.closeModal();">Eliminar venta</button>
            </div>
          </section>
        </div>`;
    }

    if (type === 'print_preview') {
      const d = (db && db.derived) || {};
      const s = (d.sales || []).find((x) => x.id === payload.saleId);
      if (!s) return '';
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <div class="delete-modal comanda-preview-modal">
            <h2>Vista previa de comanda impresa</h2>
            <p class="comanda-preview-sub">
              <strong>Cambio #45 verificado en línea (29-dic-2026):</strong> la descripción del producto a surtir ya incluye automáticamente los <strong>años</strong> (Automotriz) o la <strong>medida en cm</strong> (Fibra).
            </p>
            ${renderComandaTicketHtml(s, d, payload.seqInfo || null)}
            <div class="modal-actions" style="justify-content:flex-end;">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cerrar</button>
            </div>
          </div>
        </div>`;
    }

    if (type === 'print_queue') {
      const d = (db && db.derived) || {};
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <div class="delete-modal" style="max-width:600px;">
            <h2>Comandas enviadas en orden (${esc(payload.length)})</h2>
            <p>Se enviaron una por una, esperando a que la impresora confirme cada comanda antes de mandar la siguiente. El orden impreso es el mismo que el de la lista del Panel de surtido:</p>
            <ol style="max-height:340px;overflow:auto;margin:8px 0 12px;padding-left:22px;font-size:0.88rem;line-height:1.55;">
              ${payload.map((q) => {
                const saleObj = (d.sales || []).find((x) => x.id === q.saleId);
                const firstItem = saleObj && saleObj.items && saleObj.items[0];
                const desc = firstItem ? buildComandaProductDesc(firstItem, d, true) : null;
                return `<li style="margin-bottom:6px;">
                  Comanda <strong>${esc(q.seq)} de ${esc(payload.length)}</strong> · # Venta ${esc(q.number)} · ${esc(q.channel)}
                  ${saleObj ? `<button type="button" class="hub-btn-sm" style="margin-left:6px;padding:2px 8px;font-size:11px;" onclick="HubViewsVentas.previewComanda(${saleObj.id}, ${q.seq}, ${payload.length})">Ver comanda</button>` : ''}
                  ${desc ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${esc(desc.base)}${desc.spec ? ` <mark class="comanda-spec-hl">· ${esc(desc.spec)}</mark>` : ''}</div>` : ''}
                </li>`;
              }).join('')}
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
            <h2>¿Eliminar todas las ventas canceladas?</h2>
            <p>Se eliminarán <strong>${esc(payload.ids.length)}</strong> venta(s) cancelada(s) y sus productos relacionados. Esta acción no se puede deshacer.</p>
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
            <p>Se cancelarán <strong>${payload.ids.length}</strong> venta(s). No se mandarán a surtir y no descuentan inventario.</p>
            <label>MOTIVO <b>*</b>
              <input name="reason" minlength="6" required placeholder="Ej. cancelada por el cliente">
              <small>Mínimo 6 caracteres. Queda en el registro del día para facturación.</small>
            </label>
            <div class="modal-actions">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="submit" class="confirm-cancellation">Confirmar cancelación</button>
            </div>
          </form>
        </div>`;
    }

    if (type === 'enable_sale') {
      const s = payload;
      const parts = String(s.deliveryRaw || '').split(' ');
      const defDate = parts[0] && /^\d{4}-\d{2}-\d{2}$/.test(parts[0]) ? parts[0] : nowLocalDefaults().date;
      const defTime = parts[1] || '16:00';
      return `
        <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <form class="cancel-sales-modal" onsubmit="event.preventDefault(); HubViewsVentas.submitEnableSale(this, ${s.id});">
            <h2>Habilitar venta #${esc(s.number)}</h2>
            <p>Actualmente está marcada como <strong>${s.status === 'out_of_stock' || s.requiresReschedule ? 'SIN STOCK' : 'CANCELADA'}</strong>${s.reportNote ? ` (${esc(s.reportNote)})` : ''}. Al habilitarla vuelve a quedar cargada para ajustar su receta o mandarla de nuevo a surtir.</p>
            <label>NUEVA FECHA Y HORA DE ENTREGA <b>*</b></label>
            <div class="date-fields">
              <input type="date" name="deliveryDate" value="${esc(defDate)}" required>
              <input type="time" name="deliveryTime" value="${esc(defTime)}" required>
            </div>
            <div class="modal-actions">
              <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="submit" class="confirm-enable">Habilitar venta</button>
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
              <h2>${isCancel ? 'Cancelar venta' : 'Reportar sin stock'}</h2>
              <p>${isCancel ? 'La venta quedará cancelada y no podrá marcarse como salida de almacén.' : 'La venta regresará a Carga de ventas diarias como SIN STOCK para habilitarla de nuevo.'}</p>
              <label>MOTIVO <b>*</b>
                <input name="note" minlength="3" required placeholder="${isCancel ? 'Ej. cancelada por el cliente' : 'Ej. sin disponibilidad física'}">
                <small>Mínimo 3 caracteres.</small>
              </label>
              <div class="modal-actions">
                <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeModal()">Cancelar</button>
                <button type="submit" class="confirm-cancellation">Confirmar</button>
              </div>
            </form>
          </div>`;
      }

      return `
        <div class="report-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <form class="report-modal" onsubmit="event.preventDefault(); HubViewsVentas.submitReport(this, ${saleId});">
            <header>
              <h2>Reporte</h2>
              <button type="button" onclick="HubViewsVentas.closeModal()">×</button>
            </header>
            <div class="report-modal-content">
              <p>Indica el motivo. La venta regresa a Carga de ventas diarias, donde se puede habilitar de nuevo.</p>
              <label>MOTIVO <b>*</b></label>
              <label class="report-option"><input type="radio" name="rtype" value="out_of_stock" onchange="const f=this.form, c=f.querySelector('.report-note-label'), on=this.value==='cancelled'; c.hidden=!on; c.querySelector('textarea').required=on;" ${defaultType === 'cancelled' ? '' : 'checked'}><span>Sin stock físico</span></label>
              <label class="report-option"><input type="radio" name="rtype" value="cancelled" onchange="const f=this.form, c=f.querySelector('.report-note-label'), on=this.value==='cancelled'; c.hidden=!on; c.querySelector('textarea').required=on;" ${defaultType === 'cancelled' ? 'checked' : ''}><span>Venta cancelada</span></label>
              <label class="report-note-label" ${defaultType === 'cancelled' ? '' : 'hidden'}>MOTIVO DE CANCELACIÓN <b>*</b>
                <textarea name="note" minlength="3" ${defaultType === 'cancelled' ? 'required' : ''} placeholder="Describe el motivo de la cancelación"></textarea>
                <small>Mínimo 3 caracteres.</small>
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
      const totalCost = allocs.reduce((a, x) => a + x.qty * (x.unitCostMxn || 0), 0);
      const returns = s.returns || [];
      const returnLines = returns.flatMap((r) => r.lines.map((l) => ({ ...l, at: r.at, reason: r.reason, by: r.by })));
      const lastReturn = returns[returns.length - 1];
      const backOf = (a, merma) => returnLines
        .filter((l) => l.np === a.np && l.sourceEntry === a.entryNumber && !!l.merma === merma)
        .reduce((t, l) => t + Number(l.qty || 0), 0);
      const dash = '<small>—</small>';
      const pedimentoCell = (p) => (p
        ? `${esc(p)}${/^\s*\d+(?:[.,]\d+)?e[+-]?\d+\s*$/i.test(p) ? '<small class="pedimento-damaged">⚠ Notación científica · corregir</small>' : ''}`
        : dash);
      return `
        <div class="sale-trace-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <section class="sale-trace-modal">
            <header>
              <h2>Trazabilidad · venta ${esc(s.number)}</h2>
              <button type="button" onclick="HubViewsVentas.closeModal()">×</button>
            </header>
            ${s.exited ? `<p class="sale-trace-meta">Salida de ${esc(s.exitedWarehouse || 'AZ')} · ${esc(s.exitedAt)}${s.returned ? ` · devuelta ${esc(lastReturn ? lastReturn.at : '')} (${esc(s.returnReason || '—')})` : ''}</p>` : ''}
            ${allocs.length
              ? `<table>
              <thead>
                <tr><th>Pieza</th><th>Cant.</th><th>Entrada</th><th>Orden</th><th>Release</th><th>Proveedor</th><th>Pedimento / folio</th><th>Recepción</th><th>Costo</th></tr>
              </thead>
              <tbody>
                ${allocs
                  .map((a) => {
                    const back = backOf(a, false);
                    const waste = backOf(a, true);
                    return `<tr>
                          <td><strong>${esc(a.np)}</strong>${back ? `<small>devueltas ${esc(qtyUnit(back, a.np))}</small>` : ''}${waste ? `<small>merma ${esc(qtyUnit(waste, a.np))}</small>` : ''}</td>
                          <td>${esc(qtyUnit(a.qty, a.np))}</td>
                          <td>${esc(a.entryNumber)} · ${esc(s.exitedWarehouse || 'AZ')}</td>
                          <td>${a.oc ? esc(a.oc) : '<small>Sin orden</small>'}</td>
                          <td>${a.releaseNumber ? esc(a.releaseNumber) : dash}</td>
                          <td>${a.supplier ? esc(a.supplier) : dash}</td>
                          <td>${pedimentoCell(a.pedimento)}</td>
                          <td>${a.receivedAt ? esc(a.receivedAt) : dash}</td>
                          <td>${a.unitCostMxn == null || a.unitCostMxn === '' ? '—' : money(a.qty * a.unitCostMxn)}</td>
                        </tr>`;
                  })
                  .join('')}
              </tbody>
              <tfoot>
                <tr><td colspan="8">Costo total de la venta</td><td>${money(totalCost)}</td></tr>
              </tfoot>
            </table>`
              : `<p class="sale-trace-meta">${s.exited ? 'La venta salió sin registro de las entradas de sus piezas.' : 'La venta todavía no tiene salida de almacén.'}</p>`}
            ${returnLines.length
              ? `<h3 class="sale-trace-subtitle">Devoluciones</h3>
            <table>
              <thead><tr><th>Pieza</th><th>Cant.</th><th>Destino</th><th>Entrada</th><th>Fecha</th><th>Motivo</th><th>Usuario</th></tr></thead>
              <tbody>${returnLines
                .map((l) => `<tr>
                  <td><strong>${esc(l.np)}</strong></td>
                  <td>${esc(qtyUnit(l.qty, l.np))}</td>
                  <td>${l.merma ? '<span class="waste-tag">Merma (no regresa a DEV)</span>' : 'DEV'}</td>
                  <td>${l.entryNumber ? esc(l.entryNumber) : dash}</td>
                  <td>${esc(l.at)}</td>
                  <td>${esc(l.reason)}</td>
                  <td>${esc(l.by || 'GOD')}</td>
                </tr>`)
                .join('')}</tbody>
            </table>`
              : ''}
          </section>
        </div>`;
    }

    if (type === 'sale_return') {
      const s = payload;
      const lines = HubDB.actions.getReturnLines(s.id);
      const isWaste = (l) => ['cm²', 'g'].includes(unitOf(l.np));
      const entryDate = (number) => {
        const e = ((HubDB.state.ops && HubDB.state.ops.entries) || []).find((x) => x.entryNumber === number);
        return e && e.receivedAt ? ` · ${e.receivedAt}` : '';
      };
      const rows = lines.map((l) => {
        const waste = isWaste(l);
        const origin = waste
          ? '<span class="waste-tag">Merma (no regresa a DEV)</span>'
          : l.traced
          ? esc(l.entryNumber)
          : `<select data-entry disabled aria-label="Entrada de ${esc(l.np)}">${l.options.map((o) => `<option value="${esc(o)}">${esc(o + entryDate(o))}</option>`).join('')}<option value="">No sé / sin entrada</option></select>`;
        return `<tr data-key="${esc(l.key)}" data-np="${esc(l.np)}" data-merma="${waste ? '1' : '0'}" data-unit="${esc(unitOf(l.np))}">
          <td><input type="checkbox" data-pick aria-label="Devolver ${esc(l.np)}"></td>
          <td><strong>${esc(l.np)}</strong></td>
          <td>${esc(qtyUnit(l.pending, l.np))}${l.pending < l.sold ? `<small>de ${esc(qtyUnit(l.sold, l.np))}</small>` : ''}</td>
          <td><input type="number" data-qty min="1" step="1" max="${l.pending}" value="${l.pending}" disabled aria-label="Cantidad de ${esc(l.np)}"> ${esc(unitOf(l.np))}</td>
          <td>${origin}</td>
        </tr>`;
      }).join('');
      return `
        <div class="sale-trace-backdrop" onclick="if(event.target===this) HubViewsVentas.closeModal()">
          <form class="sale-trace-modal return" oninput="HubViewsVentas.updateReturnSummary(this)" onsubmit="event.preventDefault(); HubViewsVentas.submitReturnParts(this, ${s.id});">
            <header>
              <h2>Devolución · venta ${esc(s.number)}</h2>
              <button type="button" onclick="HubViewsVentas.closeModal()">×</button>
            </header>
            <p class="sale-trace-meta">Marca los números de parte que <strong>sí regresan</strong> y cuántas piezas. Las piezas entran al almacén DEV${lines.some(isWaste) ? '; la fibra cortada (cm²) y la resina o catalizador (g) se registran como <strong>merma</strong>, sin sumar a existencias' : ''}.</p>
            ${lines.some((l) => !l.traced && !isWaste(l)) ? '<p class="sale-trace-error">Esta venta no guardó de qué entradas salieron todas sus piezas. Confirma la entrada de cada una; lo que no tenga entrada ingresa a DEV como entrada de devolución, sin pedimento ni costo.</p>' : ''}
            <table>
              <thead><tr><th>Regresa</th><th>Número de parte</th><th>Pendiente</th><th>Cantidad</th><th>Destino / entrada</th></tr></thead>
              <tbody>${rows || '<tr><td colspan="5">No hay piezas pendientes por devolver.</td></tr>'}</tbody>
            </table>
            <label>Motivo *<textarea name="reason" rows="3" minlength="3" maxlength="255" required placeholder="Ej. Cliente devolvió el kit sin abrir"></textarea></label>
            <p class="sale-trace-meta" data-summary>Aún no has marcado ninguna pieza.</p>
            <footer>
              <button type="button" onclick="HubViewsVentas.closeModal()">Cancelar</button>
              <button type="submit" class="primary" data-submit disabled>Confirmar devolución</button>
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
    const reqEnabled = true; const pending = !!db.requestedChangesEnabled;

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
            const scheduled = st !== 'paused' && r.durationType === 'temporary' && r.validFrom && r.validFrom > new Date().toISOString().slice(0, 10);
            const stLabel = scheduled ? 'Programada' : st === 'valid' ? 'Activa' : st === 'paused' ? 'Inactiva' : 'Vencida';
            const stKind = scheduled ? 'scheduled' : st === 'valid' ? 'active' : st === 'paused' ? 'inactive' : 'expired';
            const stClass = st === 'valid' ? 'exc-status-valid' : st === 'paused' ? 'exc-status-paused' : 'exc-status-expired';
            const partObj = parts.find((p) => String(p.np || '').toUpperCase() === String(r.requestedNp || '').toUpperCase());
            const codes = HubDB.getExceptionCodes ? HubDB.getExceptionCodes(r) : [r.acceptedCode].filter(Boolean);

            const acceptedHtml = esc(codes.join(', '));

            return `<tr>
              <td><strong>${esc(r.requestedNp)}</strong></td>
              <td>${r.ruleType === 'substitute' ? 'Pieza equivalente' : 'Código UPC'}</td>
              <td>${acceptedHtml}</td>
              <td>${r.durationType === 'temporary' ? `${esc(r.validFrom || '—')} → ${esc(r.validUntil || '—')}` : 'Indeterminada'}</td>
              <td><small>${esc(r.reason || '—')}</small></td>
              <td><span class="exception-status ${stKind}">${stLabel}</span></td>
              <td>
                <div class="row-actions-cell">
                  <button type="button" class="sale-status-btn" onclick="HubViewsVentas.openExceptionModal(${r.id})">Editar</button>
                  <button type="button" class="sale-status-btn" onclick="HubDB.actions.toggleException(${r.id})">${r.active ? 'Desactivar' : 'Activar'}</button>
                  <button type="button" class="sale-status-btn danger" onclick="HubViewsVentas.deleteException(${r.id})">Eliminar</button>
                </div>
              </td>
            </tr>`;
          })
          .join('')
      : '<tr><td colspan="7" class="empty">Aún no hay excepciones. El escáner solo acepta la clave exacta de la receta.</td></tr>';

    return {
      scope: 'data-v-a5c0360c',
      html: `
        <div class="sales-page">
          <header class="exceptions-header">
            <div>
              <h1>Excepciones de surtido</h1>
              <p>Reglas exclusivas del escáner del Panel de surtido: admitir una pieza equivalente o el código UPC del envase. No modifican recetas ni inventario.</p>
            </div>
            <button type="button" class="primary" onclick="HubViewsVentas.openExceptionModal()">＋ Nueva excepción</button>
          </header>

          <section class="card table-wrap">
            <table class="exceptions-table">
              <thead>
                <tr>
                  <th>PIDE LA RECETA</th>
                  <th>TIPO</th>
                  <th>SE ADMITE</th>
                  <th>VIGENCIA</th>
                  <th>MOTIVO</th>
                  <th>ESTATUS</th>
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
    const selectedSubs = Array.isArray(m.acceptedCodes) ? m.acceptedCodes : [];

    HubPartPicker.registerCallback('exc-req-np', (np) => {
      HubViewsVentas.updateExceptionField('requestedNp', np, true);
    });
    HubPartPicker.registerCallback('exc-sub-np', (np) => {
      HubViewsVentas.addSubstituteNp(np);
    });

    const radio = (field, value, checked, text) =>
      `<label class="report-option"><input type="radio" name="exc-${field}" ${checked ? 'checked' : ''} onchange="HubViewsVentas.updateExceptionField('${field}', '${value}', true)"><span>${text}</span></label>`;

    return `
      <div class="modal-backdrop" onclick="if(event.target===this) HubViewsVentas.closeExceptionModal()">
        <form class="recipe-editor-modal" onsubmit="event.preventDefault(); HubViewsVentas.submitExceptionForm();">
          <h2>${m.editId ? 'Editar excepción' : 'Nueva excepción'}</h2>
          <label>NÚMERO DE PARTE QUE PIDE LA RECETA <b>*</b>${HubPartPicker.render({ id: 'exc-req-np', value: m.requestedNp })}</label>
          <div class="exception-options">
            ${radio('ruleType', 'substitute', isSub, 'Pieza equivalente (sale del almacén la pieza escaneada)')}
            ${radio('ruleType', 'upc_alias', !isSub, 'Código UPC del envase (sale la misma pieza)')}
          </div>
          ${isSub
            ? `<label>PIEZAS EQUIVALENTES ADMITIDAS <b>*</b></label>
              ${selectedSubs.map((code) => `<div class="recipe-editor-row single"><div class="part-picker"><input value="${esc(code)}" readonly></div><button type="button" class="icon-button" onclick="HubViewsVentas.removeSubstituteNp('${esc(code)}')">×</button></div>`).join('')}
              <div class="recipe-editor-row single">${HubPartPicker.render({ id: 'exc-sub-np', value: '', placeholder: '＋ Agregar equivalente' })}</div>`
            : `<label>CÓDIGO UPC / ALIAS <b>*</b><input id="exc-upc-input" placeholder="Ej. 7503029184012" value="${esc(m.acceptedCode)}" oninput="HubViewsVentas.updateExceptionField('acceptedCode', this.value)"></label>`}
          <div class="exception-options">
            ${radio('durationType', 'indefinite', !isTemp, 'Indeterminada')}
            ${radio('durationType', 'temporary', isTemp, 'Por tiempo')}
          </div>
          ${isTemp
            ? `<div class="date-fields">
                <label>DESDE<input type="date" value="${esc(m.validFrom)}" onchange="HubViewsVentas.updateExceptionField('validFrom', this.value)"></label>
                <label>HASTA<input type="date" value="${esc(m.validUntil)}" onchange="HubViewsVentas.updateExceptionField('validUntil', this.value)"></label>
              </div>`
            : ''}
          <label>MOTIVO<input id="exc-reason-input" placeholder="Ej. surtir la misma junta en otro material mientras llega el embarque" value="${esc(m.reason)}" oninput="HubViewsVentas.updateExceptionField('reason', this.value)"></label>
          ${m.error ? `<p class="delete-error">${esc(m.error)}</p>` : ''}
          <div class="modal-actions">
            <span class="spacer"></span>
            <button type="button" class="modal-cancel" onclick="HubViewsVentas.closeExceptionModal()">Cancelar</button>
            <button type="submit" class="confirm-enable">Guardar excepción</button>
          </div>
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

    clearRoleSession() {
      Object.assign(salesState, {
        ownerId: '', saleNumber: '', full: false, pubs: [''], customComponentsByIdx: {}, pubErrors: {},
        fiscalEntityError: '', saleNumberError: '', selectedLoaded: {}, recipeEditor: null, exceptionModal: null,
        scanSaleId: null, scanWorkItems: null, scanInput: '', scanError: '', scanSuccess: '',
        selectedReviews: {}, drawerSaleId: null, modal: null, toast: null
      });
    },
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
      if (true) {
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
        ruleType: 'substitute',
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
        base,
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
        base: (item.originalComponents || item.components).map((c) => ({ np: c.np, qty: c.qty })),
        changed: recipeChangedToday(item),
        current: currentHubPieces(item),
        comps: item.components.map((c) => ({ np: c.np, qty: c.qty }))
      };
      HubApp.render();
    },
    useCurrentRecipe() {
      if (!salesState.recipeEditor) return;
      salesState.recipeEditor.comps = salesState.recipeEditor.current.map((c) => ({ ...c }));
      HubApp.render();
    },
    closeRecipeEditor() {
      salesState.recipeEditor = null;
      HubApp.render();
    },
    updateEditorComp(i, field, val) {
      if (!salesState.recipeEditor || !salesState.recipeEditor.comps[i]) return;
      salesState.recipeEditor.error = '';
      salesState.recipeEditor.comps[i][field] = field === 'qty' ? val : val;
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
      const reqOn = !!(HubDB.state && HubDB.state.requestedChangesEnabled);
      if (reqOn) {
        for (const c of ed.comps) {
          const q = Number(c.qty);
          if (!c.np || !String(c.np).trim()) {
            ed.error = 'Selecciona un número de parte en cada renglón.';
            HubApp.render();
            return;
          }
          if (!Number.isInteger(q) || q < 1) {
            ed.error = `Cantidad inválida ("${c.qty}") en ${c.np}: solo se permiten números enteros mayores o iguales a 1 (no decimales como 1.5).`;
            HubApp.render();
            return;
          }
        }
      }
      const normalizedComps = ed.comps.map((c) => ({ np: c.np, qty: reqOn ? Math.round(Number(c.qty)) : Math.max(1, HubDB.num(c.qty)) }));
      if (ed.mode === 'draft') {
        salesState.customComponentsByIdx[ed.idx] = normalizedComps;
      } else {
        const res = HubDB.actions.updateSaleItemRecipe(ed.saleId, ed.itemIdx, normalizedComps);
        if (res && res.ok === false) {
          ed.error = res.error;
          HubApp.render();
          return;
        }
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
      if (fullCount) {
        const toPanel = ids.length - fullCount;
        showToast('Ventas enviadas', `${toPanel} al Panel de surtido · ${fullCount} Full a Ver ventas para validación.`);
        return;
      }
      showToast('Enviadas a surtido', `${ids.length} venta(s) pasaron al Panel de surtido.`);
    },
    openDeleteSale(id) {
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === id);
      if (s && global.HubRoles?.canDeleteSale(s) !== false) { salesState.modal = { type: 'delete_sale', payload: s }; HubApp.render(); }
    },
    openDeleteCancelled() {
      const list = (HubDB.state.derived.sales || []).filter((x) =>
        (x.status === 'cancelled' || x.reportType === 'cancelled') && global.HubRoles?.canDeleteSale(x) !== false
      );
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
      salesState.modal = { type: 'print_preview', payload: { saleId: id, seqInfo: null } };
      HubApp.render();
      showToast('Comanda enviada a impresora', `Formato ${salesState.printerFormat.toUpperCase()}`);
    },
    previewComanda(id, seq, total) {
      salesState.modal = { type: 'print_preview', payload: { saleId: id, seqInfo: seq && total ? { seq, total } : null } };
      HubApp.render();
    },
    printAllPending() {
      if (true) {
        // Cambio #16: respetar el orden exacto de la lista en pantalla y enviar en secuencia.
        const queue = getSurtidoShown(HubDB.state).filter((s) => !s.printed && !s.pendingStock);
        if (!queue.length) { showToast('Sin comandas pendientes', 'Todas las ventas de la lista ya tienen comanda impresa.'); return; }
        HubDB.actions.markPrinted(queue.map((s) => s.id));
        salesState.modal = {
          type: 'print_queue',
          payload: queue.map((s, i) => ({ saleId: s.id, seq: i + 1, number: s.number, channel: channelDisplayName(s.channel) }))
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
      if (true) {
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
        const msg = true
          ? 'No has terminado de escanear toda la venta. El sistema NO guarda escaneos incompletos y el conteo volverá a 0. ¿Cerrar de todos modos?'
          : 'Aún no terminas de escanear. En el modo actual se guardará el avance parcial. ¿Cerrar de todos modos?';
        if (!window.confirm(msg)) return;
        if (false) {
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
          salesState.scanError = true
            ? `El código "${cleanCode}" no corresponde a un artículo pendiente ni a una excepción vigente de esta venta.`
            : `El código "${cleanCode}" no corresponde a un artículo pendiente de esta receta.`;
        }
        salesState.scanSuccess = '';
      } else {
        salesState.scanActiveItemIdx = matchedItemIdx;
        const partsRef = (HubDB.state.ops && HubDB.state.ops.parts) || [];
        const singleScan = !!(
          true &&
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
          at: nowLocalDefaults().time,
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
      HubDB.actions.reportFulfillmentIssue(saleId, rtype, rtype === 'cancelled' ? fd.get('note') : 'Sin stock físico');
      salesState.modal = null;
      showToast(
        'Reporte enviado',
        true
          ? 'La venta regresó a Carga de ventas diarias para ajustar receta, reprogramar o habilitar.'
          : rtype === 'out_of_stock'
          ? 'La venta quedó en Panel de surtido como pendiente por falta de stock.'
          : 'Venta cancelada desde surtido. Se envió a Ver ventas.'
      );
    },
    submitReviewReport(form, saleId, rtype) {
      const note = new FormData(form).get('note');
      HubDB.actions.reportFulfillmentIssue(saleId, rtype, note, true);
      salesState.modal = null;
      showToast(
        'Reporte enviado',
        true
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
    exitSingleSale(saleId) {
      const result = HubDB.actions.exitSalesFromWarehouse([saleId]);
      salesState.selectedReviews = {};
      salesState.modal = { type: 'warehouse_exit_summary', payload: result };
      HubApp.render();
    },
    exportSales() {
      const rows = (salesState.lastFilteredReviews || []).map((s) => {
        const first = (s.items && s.items[0]) || {};
        const expectedTxt = (s.items || []).flatMap((it) => (it.components || []).map((c) => `${c.qty}x ${c.np}`)).join('; ');
        const pickedTxt = (s.items || []).flatMap((it) => (it.components || []).map((c) => `${c.pickedQty != null ? c.pickedQty : c.qty}x ${c.pickedNp || c.np}`)).join('; ');
        const devTxt = (s.returns || []).flatMap((r) => (r.lines || []).filter((l) => !l.merma).map((l) => `${l.np} ×${l.qty} (DEV)`)).join('; ');
        const mermaTxt = (s.returns || []).flatMap((r) => (r.lines || []).filter((l) => l.merma).map((l) => `${l.np} ×${l.qty} ${l.unit || ''} (MERMA)`)).join('; ');
        return [
          String(s.number || ''),
          channelDisplayName(s.channel),
          s.full ? 'FULL' : 'Normal',
          s.owner || '',
          first.title || '',
          expectedTxt,
          pickedTxt,
          s.fulfilledAt || s.loadedAt || '',
          s.reviewStatus || '',
          s.returned ? 'Devuelta' : s.exited ? 'Con salida' : 'Sin salida',
          [devTxt, mermaTxt].filter(Boolean).join(' | ') || '—'
        ];
      });
      const headers = ['ID Venta', 'Canal', 'Full', 'Propietario', 'Producto', 'Receta esperada', 'Surtido', 'Fecha', 'Revisión', 'Salida', 'Devolución / Merma'];
      if (typeof XLSX !== 'undefined') {
        const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
        rows.forEach((r, idx) => {
          const ref = XLSX.utils.encode_cell({ r: idx + 1, c: 0 });
          if (ws[ref]) { ws[ref].t = 's'; ws[ref].v = String(r[0]); ws[ref].z = '@'; }
        });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Ventas');
        XLSX.writeFile(wb, 'Ventas_HUB.xlsx');
      } else {
        const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'Ventas_HUB.csv';
        a.click();
      }
      showToast('Descarga generada', `Se exportaron ${rows.length} venta(s) respetando los filtros aplicados.`);
    },
    markWarehouseExit() {
      // Cambio #32 verificado en línea (29-dic-2026): modal de resumen activo en ambos modos
      const reqEnabled = true;
      const ids = Object.keys(salesState.selectedReviews).filter((k) => salesState.selectedReviews[k]).map(Number);
      if (!ids.length) return;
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
    readReturnPicks(form) {
      return [...form.querySelectorAll('tr[data-key]')]
        .filter((tr) => tr.querySelector('[data-pick]').checked)
        .map((tr) => ({
          key: tr.dataset.key,
          np: tr.dataset.np,
          merma: tr.dataset.merma === '1',
          unit: tr.dataset.unit || 'pza',
          qty: Number(tr.querySelector('[data-qty]').value),
          max: Number(tr.querySelector('[data-qty]').max),
          entryNumber: (tr.querySelector('[data-entry]') || {}).value || ''
        }));
    },
    updateReturnSummary(form) {
      form.querySelectorAll('tr[data-key]').forEach((tr) => {
        const off = !tr.querySelector('[data-pick]').checked;
        tr.querySelectorAll('[data-qty], [data-entry]').forEach((el) => { el.disabled = off; });
      });
      const picks = HubViewsVentas.readReturnPicks(form);
      const total = form.querySelectorAll('tr[data-key]').length;
      const valid = picks.length > 0 && picks.every((p) => Number.isInteger(p.qty) && p.qty > 0 && p.qty <= p.max);
      const partial = picks.length < total || picks.some((p) => p.qty < p.max);
      form.querySelector('[data-submit]').disabled = !valid;
      const toDev = picks.filter((p) => !p.merma);
      const toMerma = picks.filter((p) => p.merma);
      const list = (arr) => arr.map((p) => `${p.np} · ${p.qty.toLocaleString('es-MX')} ${p.unit}`).join(', ');
      form.querySelector('[data-summary]').textContent = !picks.length
        ? 'Aún no has marcado ninguna pieza.'
        : !valid
        ? 'Revisa las cantidades: deben ser enteros mayores a 0 y no pasar de lo pendiente.'
        : `${toDev.length ? `Regresan a DEV: ${list(toDev)}. ` : ''}${toMerma.length ? `Se registran como merma: ${list(toMerma)}. ` : ''}${partial ? 'El resto no se devuelve; se puede registrar después.' : 'Se devuelve todo lo pendiente.'}`;
    },
    submitReturnParts(form, saleId) {
      const reason = String(new FormData(form).get('reason') || '').trim();
      const picks = HubViewsVentas.readReturnPicks(form);
      if (!reason || !HubDB.actions.returnSaleParts(saleId, picks, reason)) return;
      const s = (HubDB.state.derived.sales || []).find((x) => x.id === saleId);
      salesState.modal = s ? { type: 'sale_trace', payload: s } : null;
      const hasMerma = picks.some((p) => p.merma);
      const hasDev = picks.some((p) => !p.merma);
      const msg = hasMerma && hasDev
        ? 'Piezas (pza) reingresadas a DEV; fibra y resina registradas como merma sin sumar a inventario.'
        : hasMerma
        ? 'Fibra/resina registrada como merma sin sumarse a existencias disponibles.'
        : 'Las piezas confirmadas ingresaron al almacén DEV.';
      showToast('Devolución registrada', msg);
    },
    closeModal() { salesState.modal = null; HubApp.render(); }
  };

  global.HubViewsVentas = HubViewsVentas;
})(window);
