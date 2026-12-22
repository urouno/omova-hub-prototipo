// Vistas del bloque Finanzas (Etapa 2) + Expediente digital de orden (4 pestañas)
// 1. Resumen financiero (/finanzas/resumen)
// 2. Órdenes de pago y gastos (/finanzas/ordenes-de-pago)
// 3. Cuentas por pagar (/finanzas/cuentas-por-pagar)
// 4. Precios y comparador (/finanzas/precios)
// 5. Facturación y conciliación (/finanzas/facturacion — Reservado Fase 2C)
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

  const fState = {
    query: '',
    owner: '',
    currency: 'MXN',
    fromDate: '',
    toDate: '',
    showMoreFilters: false,
    supplier: '',
    category: '',
    opStatus: '',
    finStatus: '',
    condition: '',
    expenseTab: 'Todas',
    cxpBucket: '', // '', 'este_mes', 'proximo_mes', 'proximos_7', 'vencido'
    compPart: 'OMA-001',
    compQty: 20,
    compCurrency: 'MXN',
    compShipping: 450,
    compOther: 0,
    priceSearch: ''
  };

  function exportXlsx(filename, headers, rows) {
    if (typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Finanzas');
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

  function opBadge(status) {
    const map = {
      Borrador: 'op-borrador',
      Solicitada: 'op-solicitada',
      'En validación': 'op-validacion',
      Autorizada: 'op-autorizada',
      Enviada: 'op-enviada',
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

  function renderFilterBar(db, opts) {
    const options = opts || {};
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((e) => e.relationship === 'own');
    const suppliers = FinStore.getAllSuppliers(db);

    return `
      <div class="fin-filter-bar">
        <input id="fin-search-input" type="search" placeholder="Buscar folio, proveedor, concepto o importación…" value="${esc(fState.query)}" oninput="HubViewsFin.setFilter('query', this.value)">
        <select title="Propietario (Entidad fiscal)" onchange="HubViewsFin.setFilter('owner', this.value)">
          <option value="">Todos los propietarios (RFC)</option>
          ${owners.map((o) => `<option value="${esc(o.rfc)}" ${fState.owner === o.rfc ? 'selected' : ''}>${esc(o.rfc)} · ${esc(o.name.split(' ')[0])}</option>`).join('')}
        </select>
        ${options.hideCurrency ? '' : `
          <div class="fin-currency-pills" role="group" aria-label="Moneda activa">
            ${['MXN', 'USD', 'EUR', 'CNY'].map((c) => `<button type="button" class="fin-currency-pill ${fState.currency === c ? 'is-active' : ''}" onclick="HubViewsFin.setFilter('currency', '${c}')">${c}</button>`).join('')}
          </div>
          <span class="fin-no-conversion-tag" title="Los totales nunca se suman entre monedas distintas">⚠ Importes sin conversión</span>
        `}
        <input type="date" title="Desde" value="${esc(fState.fromDate)}" onchange="HubViewsFin.setFilter('fromDate', this.value)">
        <input type="date" title="Hasta" value="${esc(fState.toDate)}" onchange="HubViewsFin.setFilter('toDate', this.value)">
        <button type="button" class="fin-btn" onclick="HubViewsFin.toggleMoreFilters()">⚙ Filtros ${fState.showMoreFilters ? '▴' : '▾'}</button>
        ${fState.showMoreFilters ? `
          <div class="fin-extra-filters">
            <select onchange="HubViewsFin.setFilter('supplier', this.value)">
              <option value="">Proveedor (todos)</option>
              ${suppliers.map((s) => `<option value="${esc(s.name)}" ${fState.supplier === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
            </select>
            <select onchange="HubViewsFin.setFilter('category', this.value)">
              <option value="">Categoría / Tipo (todas)</option>
              ${['Material directo', 'Importación', 'Material indirecto', 'Órdenes de pago', 'Compras extraordinarias'].map((c) => `<option value="${c}" ${fState.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <select onchange="HubViewsFin.setFilter('opStatus', this.value)">
              <option value="">Estatus operativo (todos)</option>
              ${['Borrador', 'Solicitada', 'En validación', 'Autorizada', 'Enviada', 'Recepción parcial', 'Recibida', 'Cancelada'].map((s) => `<option value="${s}" ${fState.opStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
            <select onchange="HubViewsFin.setFilter('finStatus', this.value)">
              <option value="">Estatus financiero (todos)</option>
              ${['Sin compromiso', 'Pendiente', 'Próximo a vencer', 'Vencido', 'Sin vencimiento', 'Pago parcial', 'Liquidado'].map((s) => `<option value="${s}" ${fState.finStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
            <select onchange="HubViewsFin.setFilter('condition', this.value)">
              <option value="">Condición de pago (todas)</option>
              ${['Contado', 'Crédito', 'Anticipo + saldo', 'Tarjeta'].map((c) => `<option value="${c}" ${fState.condition === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <button type="button" class="fin-btn" onclick="HubViewsFin.clearFilters()">Limpiar filtros</button>
          </div>
        ` : ''}
      </div>`;
  }

  function applyFilters(list, enforceCurrency) {
    const q = fState.query.trim().toLowerCase();
    return list.filter((o) => {
      if (enforceCurrency && o.currency !== fState.currency) return false;
      if (fState.owner && o.owner !== fState.owner) return false;
      if (fState.supplier && o.supplier !== fState.supplier) return false;
      if (fState.category && o.category !== fState.category) return false;
      if (fState.opStatus && o.opStatus !== fState.opStatus) return false;
      if (fState.finStatus && o.fin.finStatus !== fState.finStatus) return false;
      if (fState.condition && o.paymentCondition !== fState.condition) return false;
      if (fState.fromDate && o.issueDate && o.issueDate < fState.fromDate) return false;
      if (fState.toDate && o.issueDate && o.issueDate > fState.toDate) return false;
      if (q) {
        const hay = `${o.folio} ${o.linkedOp || ''} ${o.supplier} ${o.category} ${o.area} ${o.requester} ${o.notes} ${o.importNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderRoleBanner() {
    const role = FinStore.getRole();
    return `
      <div class="fin-role-banner">
        <div><strong>Rol activo: ${esc(role.badge)}</strong> — ${esc(role.summary)}</div>
        <button type="button" class="v2-role-matrix-btn" onclick="HubAppV2.openRoleMatrix()">Ver matriz de permisos</button>
      </div>`;
  }

  // =========================================================================
  // 1. RESUMEN FINANCIERO (/finanzas/resumen)
  // =========================================================================
  function renderResumen(db) {
    if (!FinStore.can('viewSummary')) {
      const role = FinStore.getRole();
      return `
        <main class="inventory-page">
          <header class="catalog-header">
            <div><h1>Resumen financiero</h1><p>Tablero ejecutivo de compras, compromisos y vencimientos.</p></div>
          </header>
          <section class="catalog-card" style="padding:28px;text-align:center;">
            <h3 style="margin-top:0;color:#0f172a;">Vista restringida para el rol "${esc(role.label)}"</h3>
            <p style="color:#475569;font-size:13.5px;max-width:520px;margin:0 auto 14px;">Según la matriz de permisos (Sección 5), <strong>Resumen financiero</strong> está habilitado para <em>Validador / Autorizador</em>, <em>Finanzas / CXP</em> y <em>Dirección</em>. Cambia de rol en la barra superior para probar esta vista.</p>
            <div style="display:flex;gap:8px;justify-content:center;">
              <button type="button" class="fin-btn primary" onclick="HubAppV2.switchRole('finanzas')">Cambiar a Finanzas / CXP (Perla)</button>
              <button type="button" class="fin-btn" onclick="HubAppV2.switchRole('direccion')">Cambiar a Dirección (Omar)</button>
            </div>
          </section>
        </main>`;
    }

    const cur = fState.currency;
    const all = applyFilters(FinStore.getAllUnifiedOrders(db), true);
    const committed = all.filter((o) => o.fin.isCommitted);

    const kpiAuthTotal = committed.reduce((s, o) => s + o.total, 0);
    const kpiSaldoTotal = committed.reduce((s, o) => s + o.fin.balance, 0);
    const kpiSaldoCount = committed.filter((o) => o.fin.balance > 0.01).length;
    const kpiPaidTotal = committed.reduce((s, o) => s + o.fin.paid, 0);
    const overdue = committed.filter((o) => o.fin.finStatus === 'Vencido');
    const kpiOverdueTotal = overdue.reduce((s, o) => s + o.fin.balance, 0);

    const upcoming = committed
      .filter((o) => o.fin.balance > 0.01 && (o.fin.finStatus === 'Vencido' || o.fin.finStatus === 'Próximo a vencer'))
      .sort((a, b) => (a.fin.daysLeft == null ? 999 : a.fin.daysLeft) - (b.fin.daysLeft == null ? 999 : b.fin.daysLeft));

    const categories = ['Material directo', 'Material indirecto', 'Importación', 'Órdenes de pago', 'Compras extraordinarias'];
    const catTotals = categories.map((c) => {
      const items = committed.filter((o) => o.category === c);
      const sum = items.reduce((s, o) => s + o.total, 0);
      const pct = kpiAuthTotal > 0 ? Math.round((sum / kpiAuthTotal) * 1000) / 10 : 0;
      return { name: c, count: items.length, sum, pct };
    });

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Resumen financiero</h1>
            <p>Visibilidad ejecutiva de compras autorizadas, saldo por pagar y vencimientos (${esc(cur)} · sin conversión).</p>
          </div>
          <div class="header-actions">
            <button type="button" class="download" onclick="HubViewsFin.exportResumenXlsx()">${downloadSvg}Descargar XLSX</button>
            <button type="button" class="upload" onclick="window.print()">Imprimir / PDF</button>
          </div>
        </header>

        ${renderRoleBanner()}
        ${renderFilterBar(db)}

        <section class="fin-kpi-grid">
          <article class="fin-kpi-card">
            <span class="fin-kpi-label">COMPRAS AUTORIZADAS (${esc(cur)})</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(kpiAuthTotal, cur)}</strong>
            <span class="fin-kpi-sub">${committed.length} órdenes autorizadas</span>
          </article>
          <article class="fin-kpi-card is-amber">
            <span class="fin-kpi-label">SALDO POR PAGAR (${esc(cur)})</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(kpiSaldoTotal, cur)}</strong>
            <span class="fin-kpi-sub">${kpiSaldoCount} compromisos activos</span>
          </article>
          <article class="fin-kpi-card is-green">
            <span class="fin-kpi-label">TOTAL PAGADO (${esc(cur)})</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(kpiPaidTotal, cur)}</strong>
            <span class="fin-kpi-sub">Pagos y anticipos aplicados</span>
          </article>
          <article class="fin-kpi-card is-danger is-clickable" onclick="HubViewsFin.goCxpBucket('vencido')">
            <span class="fin-kpi-label">PAGOS VENCIDOS (${esc(cur)})</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(kpiOverdueTotal, cur)}</strong>
            <span class="fin-kpi-sub">${overdue.length} órdenes en alerta · Clic para ver</span>
          </article>
        </section>

        <section class="fin-two-col">
          <div class="fin-panel">
            <div class="fin-panel-header">
              <div>
                <h2>Compromisos próximos y vencidos</h2>
                <small>Vencidos y por vencer en los próximos 7 días (${esc(cur)})</small>
              </div>
              <button type="button" class="fin-btn primary" onclick="HubAppV2.go('/finanzas/cuentas-por-pagar')">Ver cuentas por pagar →</button>
            </div>
            ${upcoming.length ? `
              <div class="table-wrap">
                <table style="width:100%;font-size:12.5px;">
                  <thead><tr><th>FOLIO</th><th>PROVEEDOR</th><th>LÍMITE</th><th>SALDO</th><th>ESTATUS</th></tr></thead>
                  <tbody>
                    ${upcoming.map((o) => `<tr style="cursor:pointer;" onclick="HubViewsFin.openExpediente('${esc(o.folio)}')">
                      <td><strong>${esc(o.folio)}</strong></td>
                      <td>${esc(o.supplier)}</td>
                      <td>${esc(o.fin.dueDate || '—')}</td>
                      <td><strong>${FinStore.moneyFmt(o.fin.balance, cur)}</strong></td>
                      <td><span class="fin-badge ${o.fin.finClass}">${esc(o.fin.finStatus)}</span></td>
                    </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            ` : '<p style="font-size:13px;color:#64748b;margin:8px 0;">Sin compromisos vencidos ni por vencer en 7 días en ' + esc(cur) + '.</p>'}
          </div>

          <div class="fin-panel">
            <div class="fin-panel-header">
              <div>
                <h2>Compras por categoría</h2>
                <small>Desglose autorizado en ${esc(cur)} (% del total)</small>
              </div>
            </div>
            <div class="fin-cat-list">
              ${catTotals.map((c) => `
                <div class="fin-cat-row">
                  <div class="fin-cat-meta">
                    <span><strong>${esc(c.name)}</strong> <span style="color:#64748b;">(${c.count})</span></span>
                    <span><strong>${FinStore.moneyFmt(c.sum, cur)}</strong> <span style="color:#64748b;">· ${c.pct}%</span></span>
                  </div>
                  <div class="fin-cat-track"><div class="fin-cat-fill" style="width:${Math.min(100, c.pct)}%;"></div></div>
                </div>
              `).join('')}
            </div>
          </div>
        </section>

        <section class="catalog-card">
          <div class="fin-panel-header" style="padding:14px 16px 0;">
            <div>
              <h2>Últimas órdenes (${esc(cur)})</h2>
              <small>Incluye Órdenes de inventario y Órdenes de pago / gastos</small>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>FOLIO</th><th>TIPO</th><th>PROVEEDOR</th><th>PROPIETARIO</th><th>EMISIÓN</th><th>TOTAL</th><th>OPERATIVO</th><th>FINANCIERO</th><th></th></tr>
              </thead>
              <tbody>
                ${all.length ? all.slice(0, 12).map((o) => `<tr>
                  <td><strong>${esc(o.folio)}</strong></td>
                  <td>${typePill(o.category)}</td>
                  <td>${esc(o.supplier)}</td>
                  <td>${esc(o.owner)}</td>
                  <td>${esc(o.issueDate)}</td>
                  <td><strong>${FinStore.moneyFmt(o.total, o.currency)}</strong> <span class="fin-currency-chip">${esc(o.currency)}</span></td>
                  <td>${opBadge(o.opStatus)}</td>
                  <td><span class="fin-badge ${o.fin.finClass}">${esc(o.fin.finStatus)}</span></td>
                  <td><button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(o.folio)}')">Expediente</button></td>
                </tr>`).join('') : `<tr><td colspan="9" class="empty">Sin órdenes en ${esc(cur)} con los filtros actuales.</td></tr>`}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 2. ÓRDENES DE PAGO Y GASTOS (/finanzas/ordenes-de-pago)
  // =========================================================================
  function renderOrdenesDePago(db) {
    const allExp = FinStore.getAllExpenseOrders();
    const tabs = ['Todas', 'Material indirecto', 'Órdenes de pago', 'Compras extraordinarias'];
    const filteredByTab = fState.expenseTab === 'Todas' ? allExp : allExp.filter((e) => e.category === fState.expenseTab);
    const list = applyFilters(filteredByTab, false);

    const canDraft = FinStore.can('createDraft');
    const canSubmit = FinStore.can('submitOrder');
    const canValidate = FinStore.can('validateOrder');
    const canAuthorize = FinStore.can('authorizeOrder');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Órdenes de pago y gastos</h1>
            <p>Material indirecto (IND), Órdenes de pago a terceros / aduanas / fletes (ODP) y Compras extraordinarias (EXT).</p>
          </div>
          <div class="header-actions">
            <button type="button" class="upload" ${canDraft ? '' : 'disabled title="Tu rol actual no crea solicitudes"'} onclick="HubViewsFin.openNewExpenseModal()">＋ Nueva solicitud</button>
          </div>
        </header>

        ${renderRoleBanner()}
        ${renderFilterBar(db, { hideCurrency: true })}

        <section class="catalog-card">
          <div class="fin-subtabs" style="padding:14px 14px 0;">
            ${tabs.map((t) => {
              const cnt = t === 'Todas' ? allExp.length : allExp.filter((e) => e.category === t).length;
              return `<button type="button" class="fin-subtab ${fState.expenseTab === t ? 'is-active' : ''}" onclick="HubViewsFin.setExpenseTab('${esc(t)}')">${esc(t)} <span class="count">${cnt}</span></button>`;
            }).join('')}
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>FOLIO</th>
                  <th>TIPO</th>
                  <th>PROVEEDOR</th>
                  <th>ÁREA / SOLICITANTE</th>
                  <th>PROPIETARIO</th>
                  <th>EMISIÓN</th>
                  <th>TOTAL (MONEDA)</th>
                  <th>OPERATIVO</th>
                  <th>FINANCIERO</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                ${list.length ? list.map((o) => `<tr>
                  <td>
                    <strong>${esc(o.folio)}</strong>
                    ${o.importNumber ? `<div style="font-size:11px;color:#6d28d9;">Imp: ${esc(o.importNumber)}</div>` : ''}
                    ${o.linkedOc ? `<div style="font-size:11px;color:#475569;">OC: ${esc(o.linkedOc)}</div>` : ''}
                  </td>
                  <td>${typePill(o.category)}</td>
                  <td><strong>${esc(o.supplier)}</strong><div style="font-size:11px;color:#64748b;">${esc(o.notes.slice(0, 44))}</div></td>
                  <td>${esc(o.area)}<div style="font-size:11px;color:#64748b;">${esc(o.requester)}</div></td>
                  <td>${esc(o.owner)}</td>
                  <td>${esc(o.issueDate)}</td>
                  <td><strong>${FinStore.moneyFmt(o.total, o.currency)}</strong><span class="fin-currency-chip">${esc(o.currency)}</span></td>
                  <td>${opBadge(o.opStatus)}</td>
                  <td><span class="fin-badge ${o.fin.finClass}">${esc(o.fin.finStatus)}</span></td>
                  <td class="fin-actions">
                    <button type="button" class="fin-btn primary" onclick="HubViewsFin.openExpediente('${esc(o.folio)}')">Expediente</button>
                    ${o.opStatus === 'Borrador' ? `<button type="button" class="fin-btn" ${canSubmit ? '' : 'disabled'} onclick="FinStore.actions.transitionOrderStatus('${esc(o.folio)}','Solicitada')">Solicitar</button>` : ''}
                    ${o.opStatus === 'Solicitada' ? `<button type="button" class="fin-btn" ${canValidate ? '' : 'disabled'} onclick="FinStore.actions.transitionOrderStatus('${esc(o.folio)}','En validación')">Validar</button>` : ''}
                    ${['Solicitada', 'En validación'].includes(o.opStatus) ? `<button type="button" class="fin-btn success" ${canAuthorize ? '' : 'disabled'} onclick="FinStore.actions.transitionOrderStatus('${esc(o.folio)}','Autorizada')">Autorizar</button>` : ''}
                    ${!['Cancelada', 'Recibida'].includes(o.opStatus) ? `<button type="button" class="fin-btn danger" ${canAuthorize ? '' : 'disabled'} onclick="FinStore.actions.transitionOrderStatus('${esc(o.folio)}','Cancelada')">Cancelar</button>` : ''}
                  </td>
                </tr>`).join('') : '<tr><td colspan="10" class="empty">Sin solicitudes con los filtros seleccionados.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 3. CUENTAS POR PAGAR (/finanzas/cuentas-por-pagar)
  // =========================================================================
  function renderCuentasPorPagar(db) {
    const cur = fState.currency;
    const allAuthorized = applyFilters(FinStore.getAllUnifiedOrders(db), true).filter((o) => o.fin.isCommitted);

    const sumBucket = (b) => {
      const items = allAuthorized.filter((o) => o.fin.bucket === b);
      return { count: items.length, sum: items.reduce((s, o) => s + o.fin.balance, 0) };
    };
    const bEsteMes = sumBucket('este_mes');
    const bProxMes = sumBucket('proximo_mes');
    const bProx7 = sumBucket('proximos_7');
    const bVencido = sumBucket('vencido');

    const rows = fState.cxpBucket ? allAuthorized.filter((o) => o.fin.bucket === fState.cxpBucket) : allAuthorized;
    const canPay = FinStore.can('registerPayment');
    const canDoc = FinStore.can('uploadFiscalDoc');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Cuentas por pagar (CXP)</h1>
            <p>Compromisos unificados de Órdenes y releases + Órdenes de pago y gastos una vez Autorizadas (${esc(cur)}).</p>
          </div>
          <div class="header-actions">
            <button type="button" class="download" onclick="HubViewsFin.exportCxpXlsx()">${downloadSvg}Descargar XLSX</button>
          </div>
        </header>

        ${renderRoleBanner()}
        ${renderFilterBar(db)}

        <section class="fin-kpi-grid">
          <article class="fin-kpi-card is-clickable ${fState.cxpBucket === 'este_mes' ? 'is-selected' : ''}" onclick="HubViewsFin.toggleCxpBucket('este_mes')">
            <span class="fin-kpi-label">ESTE MES (${esc(cur)})</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(bEsteMes.sum, cur)}</strong>
            <span class="fin-kpi-sub">${bEsteMes.count} compromisos</span>
          </article>
          <article class="fin-kpi-card is-clickable ${fState.cxpBucket === 'proximo_mes' ? 'is-selected' : ''}" onclick="HubViewsFin.toggleCxpBucket('proximo_mes')">
            <span class="fin-kpi-label">PRÓXIMO MES (${esc(cur)})</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(bProxMes.sum, cur)}</strong>
            <span class="fin-kpi-sub">${bProxMes.count} compromisos</span>
          </article>
          <article class="fin-kpi-card is-amber is-clickable ${fState.cxpBucket === 'proximos_7' ? 'is-selected' : ''}" onclick="HubViewsFin.toggleCxpBucket('proximos_7')">
            <span class="fin-kpi-label">PRÓXIMOS 7 DÍAS (${esc(cur)})</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(bProx7.sum, cur)}</strong>
            <span class="fin-kpi-sub">${bProx7.count} por vencer pronto</span>
          </article>
          <article class="fin-kpi-card is-danger is-clickable ${fState.cxpBucket === 'vencido' ? 'is-selected' : ''}" onclick="HubViewsFin.toggleCxpBucket('vencido')">
            <span class="fin-kpi-label">VENCIDO (${esc(cur)})</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(bVencido.sum, cur)}</strong>
            <span class="fin-kpi-sub">${bVencido.count} vencidos</span>
          </article>
        </section>

        <section class="catalog-card">
          <div class="catalog-controls" style="justify-content:space-between;">
            <span>Mostrando <strong>${rows.length}</strong> compromisos en <strong>${esc(cur)}</strong>${fState.cxpBucket ? ` · Filtro previsión activo <button type="button" class="fin-btn" style="margin-left:6px;" onclick="HubViewsFin.toggleCxpBucket('')">Quitar filtro</button>` : ''}</span>
            <span style="font-size:12px;color:#64748b;">Haz clic en cualquier tarjeta superior para filtrar por horizonte de pago.</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>FOLIO / TIPO</th>
                  <th>PROVEEDOR</th>
                  <th>PROPIETARIO</th>
                  <th>CONDICIÓN / FECHA BASE</th>
                  <th>FECHA LÍMITE</th>
                  <th>TOTAL</th>
                  <th>PAGADO (INC. ANT.)</th>
                  <th>SALDO PENDIENTE</th>
                  <th>ESTATUS FIN.</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                ${rows.length ? rows.map((o) => `<tr>
                  <td><strong>${esc(o.folio)}</strong><div style="margin-top:2px;">${typePill(o.category)}</div></td>
                  <td><strong>${esc(o.supplier)}</strong></td>
                  <td>${esc(o.owner)}</td>
                  <td>${esc(o.paymentCondition)} · ${o.creditDays}d<div style="font-size:11px;color:#64748b;">Base: ${esc(o.dueBase)} (${esc(o.fin.baseDate || 'pendiente')})</div></td>
                  <td>
                    <strong>${esc(o.fin.dueDate || 'Sin fecha')}</strong>
                    ${o.fin.daysLeft != null && o.fin.balance > 0.01 ? `<div style="font-size:11px;color:${o.fin.daysLeft < 0 ? '#b91c1c' : o.fin.daysLeft <= 7 ? '#b45309' : '#64748b'};">${o.fin.daysLeft < 0 ? `Vencido hace ${Math.abs(o.fin.daysLeft)}d` : `En ${o.fin.daysLeft}d`}</div>` : ''}
                  </td>
                  <td><strong>${FinStore.moneyFmt(o.total, cur)}</strong></td>
                  <td style="color:#15803d;">${FinStore.moneyFmt(o.fin.paid, cur)}</td>
                  <td><strong style="color:${o.fin.balance > 0.01 ? '#0f172a' : '#15803d'};">${FinStore.moneyFmt(o.fin.balance, cur)}</strong></td>
                  <td><span class="fin-badge ${o.fin.finClass}">${esc(o.fin.finStatus)}</span></td>
                  <td class="fin-actions">
                    <button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(o.folio)}')">Expediente</button>
                    ${o.fin.balance > 0.01 ? `<button type="button" class="fin-btn primary" ${canPay ? '' : 'disabled title="Solo Finanzas / CXP registra pagos"'} onclick="HubViewsFin.openPaymentModal('${esc(o.folio)}')">＋ Pago / anticipo</button>` : ''}
                    <button type="button" class="fin-btn" ${canDoc ? '' : 'disabled title="Solo Finanzas / CXP sube facturas"'} onclick="HubViewsFin.openUploadDocModal('${esc(o.folio)}')">Subir PDF/XML</button>
                  </td>
                </tr>`).join('') : `<tr><td colspan="10" class="empty">Sin compromisos en ${esc(cur)} con los filtros seleccionados.</td></tr>`}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 4. PRECIOS Y COMPARADOR (/finanzas/precios)
  // =========================================================================
  function renderPrecios(db) {
    const parts = ((db.derived && db.derived.numerosDeParte) || []).slice(0, 40);
    const selectedPart = parts.find((p) => p.np === fState.compPart) || parts[0] || { np: 'OMA-001', desc: '' };
    const pMeta = FinStore.getPartMeta(selectedPart.np);
    const latestPrices = FinStore.getLatestPricesByPart(selectedPart.np);

    const qty = Number(fState.compQty || 1);
    const ship = Number(fState.compShipping || 0);
    const other = Number(fState.compOther || 0);
    const ivaPct = Number(pMeta.ivaRate || 0);

    const cards = latestPrices
      .filter((pr) => !fState.compCurrency || pr.currency === fState.compCurrency)
      .map((pr) => {
        const sub = pr.priceExVat * qty;
        const iva = sub * (ivaPct / 100);
        const total = sub + iva + ship + other;
        const perLiter = pr.litersPerBox ? pr.priceExVat / pr.litersPerBox : (pMeta.hasBoxLiters && pMeta.litersPerBox ? pr.priceExVat / pMeta.litersPerBox : null);
        return { ...pr, sub, iva, total, perLiter };
      })
      .sort((a, b) => a.total - b.total);

    const histQuery = fState.priceSearch.trim().toLowerCase();
    const history = (FinStore.state.priceHistory || []).filter((h) => {
      if (!histQuery) return true;
      return `${h.np} ${h.supplierPart} ${h.supplier} ${h.currency}`.toLowerCase().includes(histQuery);
    });

    const canEdit = FinStore.can('editPrices');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Precios y comparador</h1>
            <p>Comparador lado a lado por proveedor con equivalencia Caja/Litros e historial inmutable de vigencias.</p>
          </div>
          <div class="header-actions">
            <button type="button" class="download" onclick="HubViewsFin.openImportPriceListModal()">Importar lista (XLSX/PDF)</button>
            <button type="button" class="upload" ${canEdit ? '' : 'disabled title="Tu rol actual no registra vigencias"'} onclick="HubViewsFin.openNewPriceModal()">＋ Registrar vigencia</button>
          </div>
        </header>

        ${renderRoleBanner()}

        <section class="fin-panel" style="margin-bottom:18px;">
          <div class="fin-panel-header">
            <div>
              <h2>Comparador de proveedores</h2>
              <small>Selecciona parte, cantidad y moneda para comparar el precio vigente de cada proveedor sin conversión automática.</small>
            </div>
          </div>
          <div class="fin-filter-bar" style="margin-bottom:0;box-shadow:none;background:#f8fafc;">
            <select style="min-width:260px;flex:1;" onchange="HubViewsFin.setCompField('compPart', this.value)">
              ${parts.map((p) => `<option value="${esc(p.np)}" ${selectedPart.np === p.np ? 'selected' : ''}>${esc(p.np)} · ${esc(p.desc.slice(0, 48))}</option>`).join('')}
            </select>
            <label style="font-size:12px;font-weight:700;color:#475569;">Cant:
              <input type="number" min="1" value="${qty}" style="width:76px;margin-left:4px;" onchange="HubViewsFin.setCompField('compQty', this.value)">
            </label>
            <select onchange="HubViewsFin.setCompField('compCurrency', this.value)">
              <option value="" ${fState.compCurrency === '' ? 'selected' : ''}>Todas las monedas</option>
              ${['MXN', 'USD', 'EUR', 'CNY'].map((c) => `<option value="${c}" ${fState.compCurrency === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <label style="font-size:12px;font-weight:700;color:#475569;">Envío:
              <input type="number" step="0.01" value="${ship}" style="width:90px;margin-left:4px;" onchange="HubViewsFin.setCompField('compShipping', this.value)">
            </label>
            <label style="font-size:12px;font-weight:700;color:#475569;">Otros:
              <input type="number" step="0.01" value="${other}" style="width:90px;margin-left:4px;" onchange="HubViewsFin.setCompField('compOther', this.value)">
            </label>
          </div>

          <div class="fin-compare-grid">
            ${cards.length ? cards.map((c, idx) => `
              <div class="fin-compare-card ${idx === 0 && cards.length > 1 ? 'is-best' : ''}">
                ${idx === 0 && cards.length > 1 ? '<span class="fin-best-tag">Mejor precio</span>' : ''}
                <div>
                  <strong style="font-size:14px;color:#0f172a;">${esc(c.supplier)}</strong>
                  <div style="font-size:11.5px;color:#64748b;">Parte prov: ${esc(c.supplierPart || '—')} · Vigente desde ${esc(c.validFrom)}</div>
                </div>
                <div style="font-size:20px;font-weight:800;color:#0f172a;">
                  ${FinStore.moneyFmt(c.priceExVat, c.currency)} <span class="fin-currency-chip">${esc(c.currency)}</span>
                  <span style="font-size:11.5px;font-weight:600;color:#64748b;">/ ${esc(c.presentation)}</span>
                </div>
                ${c.perLiter ? `<div style="font-size:12px;color:#047857;font-weight:700;">≈ ${FinStore.moneyFmt(c.perLiter, c.currency)} ${c.currency} por litro (${c.litersPerBox || pMeta.litersPerBox} L/caja)</div>` : ''}
                <div style="border-top:1px dashed #e2e8f0;padding-top:8px;font-size:12px;color:#475569;display:flex;flex-direction:column;gap:3px;">
                  <div style="display:flex;justify-content:space-between;"><span>Subtotal (${qty}):</span><strong>${FinStore.moneyFmt(c.sub, c.currency)}</strong></div>
                  <div style="display:flex;justify-content:space-between;"><span>IVA (${ivaPct}%):</span><strong>${FinStore.moneyFmt(c.iva, c.currency)}</strong></div>
                  <div style="display:flex;justify-content:space-between;"><span>Envío + otros:</span><strong>${FinStore.moneyFmt(ship + other, c.currency)}</strong></div>
                  <div style="display:flex;justify-content:space-between;font-size:13.5px;color:#0f172a;margin-top:4px;padding-top:4px;border-top:1px solid #e2e8f0;"><span>Total estimado:</span><strong>${FinStore.moneyFmt(c.total, c.currency)} ${c.currency}</strong></div>
                </div>
              </div>
            `).join('') : '<p style="font-size:13px;color:#64748b;margin:10px 0 0;">Sin vigencias registradas para esta parte en la moneda seleccionada. Prueba seleccionando "Todas las monedas" o registra una nueva vigencia.</p>'}
          </div>
        </section>

        <section class="catalog-card">
          <div class="catalog-controls">
            <input id="fin-price-search" type="search" placeholder="Buscar por número de parte, parte proveedor o proveedor…" value="${esc(fState.priceSearch)}" oninput="HubViewsFin.setCompField('priceSearch', this.value)">
            <span>${history.length} vigencias históricas (nunca se sobreescriben)</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>NÚMERO DE PARTE / PARTE PROV.</th><th>PROVEEDOR</th><th>PRECIO SIN IVA</th><th>MONEDA</th><th>PRESENTACIÓN</th><th>VIGENTE DESDE</th><th>REGISTRADO POR</th></tr>
              </thead>
              <tbody>
                ${history.map((h) => `<tr>
                  <td><strong>${esc(h.np)}</strong><div style="font-size:11px;color:#64748b;">${esc(h.supplierPart || '—')}</div></td>
                  <td>${esc(h.supplier)}</td>
                  <td><strong>${FinStore.moneyFmt(h.priceExVat, h.currency)}</strong></td>
                  <td><span class="fin-currency-chip">${esc(h.currency)}</span></td>
                  <td>${esc(h.presentation)}</td>
                  <td>${esc(h.validFrom)}</td>
                  <td>${esc(h.registeredBy)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 5. FACTURACIÓN Y CONCILIACIÓN (/finanzas/facturacion — Reservado Fase 2C)
  // =========================================================================
  function renderFacturacion() {
    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Facturación y conciliación <span class="v2-stage-pill" style="vertical-align:middle;margin-left:6px;">Reservado Fase 2C</span></h1>
            <p>Cierre de Etapa 2: ingresos, facturación y conciliación bancaria sobre la misma base de ventas del HUB.</p>
          </div>
        </header>
        <section class="fin-kpi-grid">
          <article class="fin-kpi-card"><span class="fin-kpi-label">FACTURA A CLIENTE (EST.)</span><strong class="fin-kpi-value">~17%</strong><span class="fin-kpi-sub">Ventas con RFC solicitado</span></article>
          <article class="fin-kpi-card"><span class="fin-kpi-label">FACTURA GLOBAL (EST.)</span><strong class="fin-kpi-value">~83%</strong><span class="fin-kpi-sub">Público en general (ML / Ecommerce)</span></article>
          <article class="fin-kpi-card"><span class="fin-kpi-label">CONCILIACIÓN BANCARIA</span><strong class="fin-kpi-value">Fase 2C</strong><span class="fin-kpi-sub">Cruce de depósitos y pagos CXP</span></article>
          <article class="fin-kpi-card"><span class="fin-kpi-label">GASTOS FIJOS</span><strong class="fin-kpi-value">Fase 2C</strong><span class="fin-kpi-sub">Proyección mensual recurrente</span></article>
        </section>
        <section class="catalog-card" style="padding:20px;">
          <h3 style="margin-top:0;color:#0f172a;">Alcance reservado para Fase 2C</h3>
          <ul style="color:#475569;font-size:13.5px;line-height:1.6;margin-bottom:0;">
            <li><strong>Cruce de ventas vs. facturación:</strong> vincular cada venta surtida del HUB a su CFDI de cliente (~17%) o al corte de factura global (~83%).</li>
            <li><strong>Conciliación de pagos y bancos:</strong> empatar movimientos bancarios con pagos aplicados en <em>Cuentas por pagar</em> y cobranza de canales.</li>
            <li><strong>Proyección de gastos fijos:</strong> calendario recurrente de nómina, renta, servicios e impuestos integrado al flujo de efectivo por RFC.</li>
          </ul>
        </section>
      </main>`;
  }

  // =========================================================================
  // EXPEDIENTE DIGITAL DE LA ORDEN (4 PESTAÑAS) + MODALES
  // =========================================================================
  function openExpediente(folio, activeTab) {
    const o = FinStore.findUnifiedByFolio(HubDB.state, folio);
    if (!o) return;
    const tab = activeTab || 'resumen';
    const canPay = FinStore.can('registerPayment');
    const canDoc = FinStore.can('uploadFiscalDoc') || FinStore.can('createDraft');

    let tabHtml = '';
    if (tab === 'resumen') {
      const itemsRows = o.source === 'inventario'
        ? (o.lines || []).map((l) => `<tr><td><strong>${esc(l.np)}</strong></td><td>${l.authorized}</td><td>${FinStore.moneyFmt(l.unitCost, o.currency)}</td><td><strong>${FinStore.moneyFmt(l.lineSubtotal, o.currency)}</strong></td></tr>`).join('')
        : (o.items || []).map((it) => `<tr><td><strong>${esc(it.concept)}</strong></td><td>${it.qty}</td><td>${FinStore.moneyFmt(it.unitPrice, o.currency)} (IVA ${it.ivaRate}%)</td><td><strong>${FinStore.moneyFmt(it.qty * it.unitPrice, o.currency)}</strong></td></tr>`).join('');

      tabHtml = `
        <div class="fin-exp-summary-grid">
          <div class="fin-exp-kv"><span>PROVEEDOR</span><strong>${esc(o.supplier)}</strong></div>
          <div class="fin-exp-kv"><span>PROPIETARIO (RFC)</span><strong>${esc(o.owner)}</strong></div>
          <div class="fin-exp-kv"><span>CONDICIÓN / BASE</span><strong>${esc(o.paymentCondition)} · ${o.creditDays}d (${esc(o.dueBase)})</strong></div>
          <div class="fin-exp-kv"><span>FECHA LÍMITE CXP</span><strong>${esc(o.fin.dueDate || 'Pendiente de fecha base')}</strong></div>
        </div>
        <div class="table-wrap">
          <table style="width:100%;font-size:12.5px;">
            <thead><tr><th>CONCEPTO / PARTE</th><th>CANT.</th><th>PRECIO UNIT.</th><th>SUBTOTAL</th></tr></thead>
            <tbody>${itemsRows || '<tr><td colspan="4" class="empty">Sin partidas.</td></tr>'}</tbody>
          </table>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:12px;">
          <div style="min-width:260px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;font-size:12.5px;">
            <div style="display:flex;justify-content:space-between;"><span>Subtotal:</span><strong>${FinStore.moneyFmt(o.subtotalRaw, o.currency)}</strong></div>
            ${o.discountAmt > 0 ? `<div style="display:flex;justify-content:space-between;color:#b45309;"><span>Descuento (${o.discountPct}%):</span><strong>-${FinStore.moneyFmt(o.discountAmt, o.currency)}</strong></div>` : ''}
            <div style="display:flex;justify-content:space-between;"><span>IVA:</span><strong>${FinStore.moneyFmt(o.ivaAmt, o.currency)}</strong></div>
            ${o.shippingCost + o.otherCosts > 0 ? `<div style="display:flex;justify-content:space-between;"><span>Envío / otros:</span><strong>${FinStore.moneyFmt(o.shippingCost + o.otherCosts, o.currency)}</strong></div>` : ''}
            <div style="display:flex;justify-content:space-between;font-size:14px;color:#0f172a;border-top:1px solid #cbd5e1;margin-top:6px;padding-top:6px;"><span>Total (${esc(o.currency)}):</span><strong>${FinStore.moneyFmt(o.total, o.currency)}</strong></div>
          </div>
        </div>`;
    } else if (tab === 'pagos') {
      tabHtml = `
        <div class="fin-exp-summary-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
          <div class="fin-exp-kv"><span>NETO POR PAGAR</span><strong>${FinStore.moneyFmt(o.total, o.currency)} ${esc(o.currency)}</strong></div>
          <div class="fin-exp-kv"><span>PAGADO (INC. ANTICIPOS)</span><strong style="color:#15803d;">${FinStore.moneyFmt(o.fin.paid, o.currency)} ${esc(o.currency)}</strong></div>
          <div class="fin-exp-kv"><span>SALDO PENDIENTE</span><strong style="color:${o.fin.balance > 0.01 ? '#b91c1c' : '#15803d'};">${FinStore.moneyFmt(o.fin.balance, o.currency)} ${esc(o.currency)}</strong></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:13px;">Pagos y anticipos aplicados</strong>
          <button type="button" class="fin-btn primary" ${canPay && o.fin.isCommitted && o.fin.balance > 0.01 ? '' : 'disabled title="Requiere orden autorizada con saldo y rol Finanzas / CXP"'} onclick="HubViewsFin.openPaymentModal('${esc(o.folio)}')">＋ Registrar pago</button>
        </div>
        <div class="table-wrap">
          <table style="width:100%;font-size:12.5px;">
            <thead><tr><th>FECHA</th><th>TIPO</th><th>MÉTODO / CUENTA</th><th>REFERENCIA</th><th>MONTO</th><th>REGISTRÓ</th></tr></thead>
            <tbody>
              ${(o.payments || []).length ? o.payments.map((p) => `<tr>
                <td>${esc(p.date)}</td>
                <td><span class="fin-type-pill">${esc(p.type)}</span></td>
                <td>${esc(p.method)}</td>
                <td>${esc(p.reference || '—')}</td>
                <td><strong>${FinStore.moneyFmt(p.amount, o.currency)} ${esc(o.currency)}</strong></td>
                <td>${esc(p.by)}</td>
              </tr>`).join('') : '<tr><td colspan="6" class="empty">Sin pagos registrados aún.</td></tr>'}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'documentos') {
      tabHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-size:12.5px;color:#475569;">Soporta PDF, XML, JPG y PNG (hasta 15 MB) etiquetados por tipo documental.</span>
          <button type="button" class="fin-btn primary" ${canDoc ? '' : 'disabled'} onclick="HubViewsFin.openUploadDocModal('${esc(o.folio)}')">＋ Adjuntar documento</button>
        </div>
        <div class="table-wrap">
          <table style="width:100%;font-size:12.5px;">
            <thead><tr><th>ARCHIVO</th><th>ETIQUETA</th><th>FECHA</th><th>SUBIDO POR</th><th>TAMAÑO</th></tr></thead>
            <tbody>
              ${(o.documents || []).length ? o.documents.map((doc) => `<tr>
                <td><strong>📄 ${esc(doc.name)}</strong></td>
                <td><span class="fin-type-pill">${esc(doc.tag)}</span></td>
                <td>${esc(doc.date)}</td>
                <td>${esc(doc.by)}</td>
                <td>${esc(doc.size || '—')}</td>
              </tr>`).join('') : '<tr><td colspan="5" class="empty">Sin documentos adjuntos todavía.</td></tr>'}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'movimientos') {
      tabHtml = `
        <div class="fin-timeline">
          ${(o.logs || []).length ? o.logs.map((l) => `
            <div class="fin-timeline-item">
              <span class="fin-timeline-dot"></span>
              <div>
                <div><strong>${esc(l.user)}</strong> <span style="color:#64748b;font-size:11.5px;">· ${esc(l.date)}</span></div>
                <div style="color:#334155;margin-top:2px;">${esc(l.action)}</div>
              </div>
            </div>`).join('') : '<p style="font-size:13px;color:#64748b;">Sin movimientos registrados.</p>'}
        </div>`;
    }

    HubViews.showModal(
      `Expediente · ${o.folio} (${o.category})`,
      `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        ${opBadge(o.opStatus)}
        <span class="fin-badge ${o.fin.finClass}">${esc(o.fin.finStatus)}</span>
        <span class="fin-currency-chip">${esc(o.currency)}</span>
        ${o.importNumber ? `<span class="fin-type-pill importacion">Importación: ${esc(o.importNumber)}</span>` : ''}
        ${o.linkedOp ? `<span class="fin-type-pill odp">OP vinculada: ${esc(o.linkedOp)}</span>` : ''}
      </div>
      <div class="fin-exp-tabs">
        ${[
          ['resumen', '1. Resumen'],
          ['pagos', `2. Pagos (${(o.payments || []).length})`],
          ['documentos', `3. Documentos (${(o.documents || []).length})`],
          ['movimientos', `4. Movimientos (${(o.logs || []).length})`]
        ].map(([k, lbl]) => `<button type="button" class="fin-exp-tab ${tab === k ? 'is-active' : ''}" onclick="HubViewsFin.openExpediente('${esc(o.folio)}','${k}')">${lbl}</button>`).join('')}
      </div>
      ${tabHtml}`,
      'fin-modal-wide'
    );
  }

  function openPaymentModal(folio) {
    const o = FinStore.findUnifiedByFolio(HubDB.state, folio);
    if (!o) return;
    HubViews.showModal(
      `Registrar pago / anticipo · ${o.folio}`,
      `<form onsubmit="event.preventDefault(); HubViewsFin.submitPaymentForm(this, '${esc(o.folio)}');">
        <p style="margin-top:0;font-size:12.5px;color:#475569;">Saldo pendiente actual: <strong>${FinStore.moneyFmt(o.fin.balance, o.currency)} ${esc(o.currency)}</strong></p>
        <div class="fin-form-grid">
          <label>Fecha de pago *<input name="date" type="date" required value="${FinStore.isoOffset(0)}"></label>
          <label>Tipo de pago *
            <select name="type">
              <option value="Parcial">Parcial</option>
              <option value="Anticipo">Anticipo</option>
              <option value="Liquidación" selected>Liquidación</option>
            </select>
          </label>
          <label>Monto (${esc(o.currency)}) *<input name="amount" type="number" step="0.01" min="0.01" max="${o.fin.balance}" required value="${o.fin.balance}"></label>
          <label>Método / Cuenta *
            <select name="method">
              <option value="SPEI BBVA">SPEI BBVA</option>
              <option value="Transferencia USD">Transferencia USD</option>
              <option value="Tarjeta Corporativa *4821">Tarjeta Corporativa *4821</option>
              <option value="Cheque / Otro">Cheque / Otro</option>
            </select>
          </label>
          <label>Referencia bancaria<input name="reference" placeholder="Ej. SPEI-994021"></label>
          <label>Comprobante (PDF/JPG)<input name="proof" value="comprobante_${esc(o.folio)}_${FinStore.isoOffset(0)}.pdf"></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(o.folio)}','pagos')">Cancelar</button>
          <button type="submit" class="fin-btn primary">Aplicar pago</button>
        </div>
      </form>`
    );
  }

  function submitPaymentForm(form, folio) {
    const fd = new FormData(form);
    FinStore.actions.registerPayment(folio, {
      date: fd.get('date'),
      type: fd.get('type'),
      amount: Number(fd.get('amount') || 0),
      method: fd.get('method'),
      reference: fd.get('reference'),
      proof: fd.get('proof')
    });
    openExpediente(folio, 'pagos');
  }

  function openUploadDocModal(folio) {
    HubViews.showModal(
      `Adjuntar documento · ${folio}`,
      `<form onsubmit="event.preventDefault(); HubViewsFin.submitDocForm(this, '${esc(folio)}');">
        <div class="fin-form-grid">
          <label class="full">Tipo de documento *
            <select name="tag">
              ${['Factura PDF/XML', 'Orden firmada', 'Cotización', 'Proforma', 'Pedimento', 'Comprobante de pago', 'Evidencia de recepción'].map((t) => `<option value="${t}">${t}</option>`).join('')}
            </select>
          </label>
          <label class="full">Nombre de archivo (PDF, XML, JPG, PNG máx. 15 MB) *
            <input name="name" required value="FAC_${esc(folio)}_${FinStore.isoOffset(0)}.pdf">
          </label>
          <label>Fecha del documento<input name="date" type="date" value="${FinStore.isoOffset(0)}"></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(folio)}','documentos')">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar en expediente</button>
        </div>
      </form>`
    );
  }

  function submitDocForm(form, folio) {
    const fd = new FormData(form);
    FinStore.actions.addDocument(folio, {
      tag: fd.get('tag'),
      name: fd.get('name'),
      date: fd.get('date')
    });
    openExpediente(folio, 'documentos');
  }

  function openLinkOpModal(folio) {
    const o = FinStore.findUnifiedByFolio(HubDB.state, folio);
    if (!o) return;
    const suggested = o.linkedOp || ('OP-' + String(Math.floor(100 + Math.random() * 899)).padStart(6, '0'));
    HubViews.showModal(
      `Confirmar creación / vínculo de Orden de pago · ${o.folio}`,
      `<p style="margin-top:0;font-size:13px;color:#334155;"><strong>Mejora UX Etapa 2:</strong> antes de generar o asignar un folio <code>OP-XXXXXX</code> a la orden <strong>${esc(o.folio)}</strong> (${esc(o.supplier)}), confirma el folio o abre su expediente de pagos.</p>
       <form onsubmit="event.preventDefault(); FinStore.actions.linkOpToOrder('${esc(o.folio)}', this.opFolio.value); HubViewsFin.openExpediente('${esc(o.folio)}','pagos');">
         <div class="fin-form-grid">
           <label class="full">Folio de Orden de pago a vincular *<input name="opFolio" required value="${esc(suggested)}"></label>
         </div>
         <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
           <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
           <button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(o.folio)}','pagos')">Ver expediente de pagos</button>
           <button type="submit" class="fin-btn primary">Confirmar y vincular OP</button>
         </div>
       </form>`
    );
  }

  function openNewExpenseModal() {
    const db = HubDB.state;
    const suppliers = FinStore.getAllSuppliers(db);
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((e) => e.relationship === 'own');
    const imports = (db.derived && db.derived.importNumbers) || [];
    const invOrders = FinStore.getAllInvOrders(db);

    HubViews.showModal(
      'Nueva solicitud (Órdenes de pago y gastos)',
      `<form onsubmit="event.preventDefault(); HubViewsFin.submitExpenseForm(this);">
        <div class="fin-form-grid">
          <label>Tipo de solicitud *
            <select name="category" onchange="document.getElementById('v2-exp-link-box').style.display = this.value === 'Órdenes de pago' ? 'grid' : 'none'">
              <option value="Órdenes de pago">Órdenes de pago (ODP — servicios, fletes, aduanas)</option>
              <option value="Material indirecto">Material indirecto (IND — insumos, empaque, papelería)</option>
              <option value="Compras extraordinarias">Compras extraordinarias (EXT — equipo, proyectos)</option>
            </select>
          </label>
          <label>Propietario (RFC) *
            <select name="owner">${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)}</option>`).join('')}</select>
          </label>
          <label>Proveedor *
            <select name="supplier">${suppliers.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('')}</select>
          </label>
          <label>Área solicitante<input name="area" value="Operaciones / Logística"></label>
          <label>Moneda
            <select name="currency"><option value="MXN">MXN</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="CNY">CNY</option></select>
          </label>
          <label>Condición / Días crédito
            <div style="display:flex;gap:6px;">
              <select name="paymentCondition" style="width:62%;"><option value="Crédito">Crédito</option><option value="Contado">Contado</option><option value="Tarjeta">Tarjeta</option><option value="Anticipo + saldo">Anticipo + saldo</option></select>
              <input name="creditDays" type="number" min="0" value="15" style="width:38%;">
            </div>
          </label>
          <div id="v2-exp-link-box" class="fin-form-grid full" style="background:#f8fafc;padding:10px;border:1px solid #e2e8f0;border-radius:8px;">
            <label>Vincular a Importación (opcional)
              <select name="linkedImport">
                <option value="">Ninguna</option>
                ${imports.map((im) => `<option value="${esc(im.number)}">${esc(im.number)} · ${esc(im.description)}</option>`).join('')}
              </select>
            </label>
            <label>Vincular a OC (opcional)
              <select name="linkedOc">
                <option value="">Ninguna</option>
                ${invOrders.map((o) => `<option value="${esc(o.folio)}">${esc(o.folio)} · ${esc(o.supplier)}</option>`).join('')}
              </select>
            </label>
          </div>
          <label class="full">Concepto principal *<input name="concept" required placeholder="Ej. Flete nacional o insumos de almacén"></label>
          <label>Cantidad<input name="qty" type="number" min="1" value="1"></label>
          <label>Importe unitario sin IVA *<input name="unitPrice" type="number" step="0.01" required value="5000"></label>
          <label>IVA (%)<select name="ivaRate"><option value="16">16%</option><option value="8">8%</option><option value="0">0%</option></select></label>
          <label>Notas<input name="notes" placeholder="Observaciones"></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar como Borrador</button>
        </div>
      </form>`,
      'fin-modal-wide'
    );
  }

  function submitExpenseForm(form) {
    const fd = new FormData(form);
    FinStore.actions.createExpenseOrder({
      category: fd.get('category'),
      owner: fd.get('owner'),
      supplier: fd.get('supplier'),
      area: fd.get('area'),
      currency: fd.get('currency'),
      paymentCondition: fd.get('paymentCondition'),
      creditDays: Number(fd.get('creditDays') || 0),
      dueBase: 'Factura',
      linkedImport: fd.get('linkedImport') || '',
      linkedOc: fd.get('linkedOc') || '',
      notes: fd.get('notes') || fd.get('concept'),
      items: [
        {
          concept: fd.get('concept'),
          qty: Number(fd.get('qty') || 1),
          unitPrice: Number(fd.get('unitPrice') || 0),
          ivaRate: Number(fd.get('ivaRate') || 16)
        }
      ]
    });
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function openNewPriceModal() {
    const db = HubDB.state;
    const parts = ((db.derived && db.derived.numerosDeParte) || []).slice(0, 40);
    const suppliers = FinStore.getAllSuppliers(db);
    HubViews.showModal(
      'Registrar nueva vigencia de precio (no sobreescribe históricos)',
      `<form onsubmit="event.preventDefault(); HubViewsFin.submitPriceForm(this);">
        <div class="fin-form-grid">
          <label>Número de parte *
            <select name="np">${parts.map((p) => `<option value="${esc(p.np)}" ${p.np === fState.compPart ? 'selected' : ''}>${esc(p.np)} · ${esc(p.desc.slice(0, 36))}</option>`).join('')}</select>
          </label>
          <label>Proveedor *
            <select name="supplier">${suppliers.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('')}</select>
          </label>
          <label>Parte proveedor<input name="supplierPart" placeholder="Ej. ST-CVT-946"></label>
          <label>Precio sin IVA *<input name="priceExVat" type="number" step="0.01" required value="130.00"></label>
          <label>Moneda<select name="currency"><option value="MXN">MXN</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="CNY">CNY</option></select></label>
          <label>Presentación<input name="presentation" value="Caja (12 L)"></label>
          <label>Litros por caja (opcional)<input name="litersPerBox" type="number" step="0.5" placeholder="Ej. 12"></label>
          <label>Vigente desde *<input name="validFrom" type="date" required value="${FinStore.isoOffset(0)}"></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Registrar vigencia</button>
        </div>
      </form>`
    );
  }

  function submitPriceForm(form) {
    const fd = new FormData(form);
    FinStore.actions.addPriceValidity({
      np: fd.get('np'),
      supplier: fd.get('supplier'),
      supplierPart: fd.get('supplierPart'),
      priceExVat: Number(fd.get('priceExVat') || 0),
      currency: fd.get('currency'),
      presentation: fd.get('presentation'),
      litersPerBox: fd.get('litersPerBox') ? Number(fd.get('litersPerBox')) : null,
      validFrom: fd.get('validFrom')
    });
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function openImportPriceListModal() {
    HubViews.showModal(
      'Importar lista de precios (Fase 2B)',
      `<p style="margin-top:0;font-size:13px;color:#334155;">Esta función permite cargar listas de precios masivas desde XLSX o PDF (definido como opcional en Fase 2B). Cada carga crea nuevas vigencias por fecha sin alterar órdenes pasadas ni precios históricos.</p>
       <div style="display:flex;justify-content:flex-end;"><button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove()">Entendido</button></div>`
    );
  }

  function exportResumenXlsx() {
    const list = applyFilters(FinStore.getAllUnifiedOrders(HubDB.state), true);
    exportXlsx(
      `omova_resumen_financiero_${fState.currency}`,
      ['Folio', 'Tipo', 'Proveedor', 'Propietario', 'Moneda', 'Emisión', 'Total', 'Pagado', 'Saldo', 'Estatus Operativo', 'Estatus Financiero'],
      list.map((o) => [o.folio, o.category, o.supplier, o.owner, o.currency, o.issueDate, o.total, o.fin.paid, o.fin.balance, o.opStatus, o.fin.finStatus])
    );
  }

  function exportCxpXlsx() {
    const list = applyFilters(FinStore.getAllUnifiedOrders(HubDB.state), true).filter((o) => o.fin.isCommitted);
    exportXlsx(
      `omova_cuentas_por_pagar_${fState.currency}`,
      ['Folio', 'Tipo', 'Proveedor', 'Propietario', 'Condición', 'Fecha base', 'Fecha límite', 'Moneda', 'Total', 'Pagado', 'Saldo pendiente', 'Estatus CXP'],
      list.map((o) => [o.folio, o.category, o.supplier, o.owner, o.paymentCondition, o.dueBase, o.fin.dueDate, o.currency, o.total, o.fin.paid, o.fin.balance, o.fin.finStatus])
    );
  }

  global.HubViewsFin = {
    renderResumen,
    renderOrdenesDePago,
    renderCuentasPorPagar,
    renderPrecios,
    renderFacturacion,
    openExpediente,
    openPaymentModal,
    submitPaymentForm,
    openUploadDocModal,
    submitDocForm,
    openLinkOpModal,
    openNewExpenseModal,
    submitExpenseForm,
    openNewPriceModal,
    submitPriceForm,
    openImportPriceListModal,
    exportResumenXlsx,
    exportCxpXlsx,
    setFilter(k, v) { fState[k] = v; HubAppV2.render(); },
    toggleMoreFilters() { fState.showMoreFilters = !fState.showMoreFilters; HubAppV2.render(); },
    clearFilters() {
      fState.query = ''; fState.owner = ''; fState.fromDate = ''; fState.toDate = '';
      fState.supplier = ''; fState.category = ''; fState.opStatus = ''; fState.finStatus = ''; fState.condition = '';
      HubAppV2.render();
    },
    setExpenseTab(t) { fState.expenseTab = t; HubAppV2.render(); },
    toggleCxpBucket(b) { fState.cxpBucket = fState.cxpBucket === b ? '' : b; HubAppV2.render(); },
    goCxpBucket(b) { fState.cxpBucket = b; HubAppV2.go('/finanzas/cuentas-por-pagar'); },
    setCompField(k, v) { fState[k] = v; HubAppV2.render(); },
    openComparatorForPart(np) { fState.compPart = np; fState.compCurrency = ''; HubAppV2.go('/finanzas/precios'); }
  };
})(window);
