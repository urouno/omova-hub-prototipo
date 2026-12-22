// Vistas de Inventario enriquecidas para Etapa 2 (Finanzas) en Omova HUB v2
// Mantiene intactas las 4 vistas no modificadas (delegando a HubViewsInv) y evoluciona las 5 vistas del plan:
// 1. Listados base (Proveedores estructurados + Números de importación)
// 2. Números de parte (Categoría de compra, IVA, Caja/Litros, Precios vigentes en Detalle)
// 3. Órdenes y releases (Flujo de aprobación, doble estatus, +OP con confirmación, Expediente)
// 4. Recepción de material (Evidencia adjunta + disparo automático de vencimiento CXP)
// 5. Ingresos (Visibilidad de moneda original y tipo de cambio)
(function (global) {
  'use strict';

  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const st = {
    listadosTab: 'Proveedores',
    partsQuery: '',
    partsCat: '',
    ordQuery: '',
    ordOpStatus: '',
    ordFinStatus: '',
    ordOwner: '',
    ordCurrency: '',
    expandedOrders: {},
    recQuery: '',
    ingQuery: ''
  };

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

  function roleBannerHtml(contextNote) {
    const role = FinStore.getRole();
    return `
      <div class="fin-role-banner">
        <div>
          <strong>Rol activo: ${esc(role.badge)}</strong> — ${esc(contextNote || role.summary)}
        </div>
        <button type="button" class="v2-role-matrix-btn" onclick="HubAppV2.openRoleMatrix()">Ver matriz de permisos</button>
      </div>`;
  }

  // =========================================================================
  // 1. LISTADOS BASE (/inventario/entidades-fiscales)
  // =========================================================================
  function renderListadosBase(db) {
    const d = db.derived || {};
    const tab = st.listadosTab;
    const tabs = ['Entidades fiscales', 'Proveedores', 'Almacenes', 'Números de importación'];
    const canEditSup = FinStore.can('editSuppliersFin');

    let bodyHtml = '';

    if (tab === 'Entidades fiscales') {
      const list = d.fiscalEntities || [];
      const relLabel = { own: 'Entidad propia', customer: 'Cliente', supplier: 'Proveedor' };
      bodyHtml = `
        <div class="table-wrap">
          <table>
            <thead><tr><th>RFC</th><th>NOMBRE / RAZÓN SOCIAL</th><th>RELACIÓN</th><th>ESTADO</th></tr></thead>
            <tbody>
              ${list.map((it) => `<tr>
                <td><strong>${esc(it.rfc)}</strong></td>
                <td>${esc(it.name)}</td>
                <td><span class="relationship-badge ${esc(it.relationship)}">${esc(relLabel[it.relationship] || it.relationship)}</span></td>
                <td><span class="entity-status ${it.active ? '' : 'inactive'}">${it.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'Almacenes') {
      const list = d.warehouses || [];
      bodyHtml = `
        <div class="table-wrap">
          <table>
            <thead><tr><th>CLAVE</th><th>ALMACÉN</th><th>ESTADO</th></tr></thead>
            <tbody>
              ${list.map((w) => `<tr>
                <td><strong>${esc(w.code)}</strong></td>
                <td>${esc(w.name)}</td>
                <td><span class="entity-status ${w.active ? '' : 'inactive'}">${w.active ? 'ACTIVO' : 'INACTIVO'}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'Proveedores') {
      const suppliers = FinStore.getAllSuppliers(db);
      bodyHtml = `
        <div class="catalog-controls" style="justify-content:space-between;">
          <span style="font-size:12.5px;color:#475569;">Condiciones de pago estructuradas (moneda, días de crédito, % anticipo, fecha base y datos bancarios).</span>
          <button type="button" class="fin-btn primary" ${canEditSup ? '' : 'disabled title="Sin permiso para editar proveedores"'} onclick="HubViewsInvV2.openSupplierModal()">＋ Nuevo proveedor</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID FISCAL</th>
                <th>PROVEEDOR / RAZÓN SOCIAL</th>
                <th>ORIGEN</th>
                <th>MONEDA</th>
                <th>CONDICIÓN / CRÉDITO</th>
                <th>FECHA BASE</th>
                <th>CONTACTO / PAGOS</th>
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
                  : f.paymentCondition || '—';
                return `<tr>
                  <td><strong>${esc(s.taxId)}</strong></td>
                  <td>
                    <strong>${esc(f.commercialName || s.name)}</strong>
                    <div style="font-size:11.5px;color:#64748b;">${esc(f.legalName || s.name)}</div>
                  </td>
                  <td><span class="relationship-badge ${s.origin === 'Internacional' ? 'international' : 'national'}">${esc(s.origin)}</span></td>
                  <td><span class="fin-currency-chip">${esc(f.defaultCurrency || 'MXN')}</span></td>
                  <td>
                    <strong>${esc(condTxt)}</strong>
                    ${f.notes ? `<div style="font-size:11px;color:#64748b;max-width:210px;">${esc(f.notes)}</div>` : ''}
                  </td>
                  <td><span class="fin-type-pill">${esc(f.dueBase || 'Factura')}</span></td>
                  <td>
                    <div style="font-size:12px;">${esc(f.contact || '—')}</div>
                    <div style="font-size:11px;color:#64748b;">${esc(f.paymentEmail || '—')}</div>
                  </td>
                  <td class="fin-actions">
                    <button type="button" class="fin-btn" onclick="HubViewsInvV2.openSupplierModal('${esc(s.name)}')">${canEditSup ? '✎ Editar' : 'Ver ficha'}</button>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'Números de importación') {
      const imports = d.importNumbers || [];
      const allOrders = FinStore.getAllUnifiedOrders(db);
      bodyHtml = `
        <div class="catalog-controls" style="justify-content:space-between;">
          <span style="font-size:12.5px;color:#475569;">Vista consolidada de importaciones: Incoterm, agente aduanal, tipo de cambio y órdenes/pagos vinculados.</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>IMPORTACIÓN / PEDIMENTO</th>
                <th>ORIGEN / INCOTERM</th>
                <th>AGENTE ADUANAL</th>
                <th>TC MXN</th>
                <th>GASTOS EST. MXN</th>
                <th>VINCULADOS</th>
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
                    <div style="font-size:11.5px;color:#64748b;">Ped: ${esc(im.pedimento || '—')}</div>
                    <div style="font-size:11px;color:#475569;">${esc(im.description || '')}</div>
                  </td>
                  <td><strong>${esc(m.originCountry)}</strong><div style="font-size:11.5px;color:#64748b;">${esc(m.incoterm)}</div></td>
                  <td>${esc(m.customsBroker || '—')}</td>
                  <td><strong>$${Number(m.exchangeRateMxn || 0).toFixed(2)}</strong></td>
                  <td>${FinStore.moneyFmt(m.estimatedCustomsMxn, 'MXN')}</td>
                  <td><span class="fin-badge op-enviada">${linked.length} órdenes</span></td>
                  <td class="fin-actions">
                    <button type="button" class="fin-btn primary" onclick="HubViewsInvV2.openImportSummaryModal('${esc(im.number)}')">Ver órdenes y pagos</button>
                    <button type="button" class="fin-btn" ${canEditSup ? '' : 'disabled'} onclick="HubViewsInvV2.openEditImportModal('${esc(im.number)}')">✎ Editar</button>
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
            <h1>Listados base <span class="v2-stage-pill" style="vertical-align:middle;margin-left:6px;">Etapa 2</span></h1>
            <p>Catálogos base del HUB enriquecidos con condiciones financieras de proveedores y control de importaciones.</p>
          </div>
        </header>
        ${roleBannerHtml()}
        <section class="catalog-card">
          <div class="fin-subtabs" style="padding:14px 14px 0;">
            ${tabs.map((t) => `<button type="button" class="fin-subtab ${tab === t ? 'is-active' : ''}" onclick="HubViewsInvV2.setListadosTab('${esc(t)}')">${esc(t)}</button>`).join('')}
          </div>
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
    const filtered = parts.filter((p) => {
      const m = FinStore.getPartMeta(p.np);
      if (st.partsCat && m.purchaseCategory !== st.partsCat) return false;
      if (q && !(p.np + ' ' + p.oem + ' ' + p.desc + ' ' + p.cat).toLowerCase().includes(q)) return false;
      return true;
    }).slice(0, 60);

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Números de parte <span class="v2-stage-pill" style="vertical-align:middle;margin-left:6px;">Etapa 2</span></h1>
            <p>Catálogo de partes con categoría de compra, IVA aplicable, presentación caja/litros y precios vigentes por proveedor.</p>
          </div>
          <div class="header-actions">
            <button type="button" class="download" onclick="HubAppV2.go('/finanzas/precios')">Ir a Precios y comparador ↗</button>
          </div>
        </header>
        ${roleBannerHtml()}
        <section class="catalog-card">
          <div class="catalog-controls">
            <input id="v2-parts-q" type="search" placeholder="Buscar clave, OEM o descripción…" value="${esc(st.partsQuery)}" oninput="HubViewsInvV2.setPartsFilter('partsQuery', this.value)">
            <select onchange="HubViewsInvV2.setPartsFilter('partsCat', this.value)">
              <option value="">Todas las categorías de compra</option>
              ${['Material directo', 'Material indirecto', 'Importación'].map((c) => `<option value="${c}" ${st.partsCat === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <span>Mostrando ${filtered.length} de ${parts.length} partes</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>CLAVE / OEM</th>
                  <th>DESCRIPCIÓN</th>
                  <th>CATEGORÍA COMPRA</th>
                  <th>IVA</th>
                  <th>PRESENTACIÓN</th>
                  <th>PRECIO VIGENTE</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map((p) => {
                  const m = FinStore.getPartMeta(p.np);
                  const prices = FinStore.getLatestPricesByPart(p.np);
                  const best = prices[0];
                  return `<tr>
                    <td><strong>${esc(p.np)}</strong><div style="font-size:11px;color:#64748b;">${esc(p.oem || '—')}</div></td>
                    <td>${esc(p.desc)}<div style="font-size:11px;color:#64748b;">Unidad: ${esc(p.unit || 'PZA')}</div></td>
                    <td>${typePill(m.purchaseCategory)}</td>
                    <td><strong>${m.ivaRate}%</strong></td>
                    <td>${m.hasBoxLiters ? `<span class="fin-badge op-solicitada">Caja · ${m.litersPerBox || 12} L</span>` : esc(p.unit || 'PZA')}</td>
                    <td>${best ? `<strong>${FinStore.moneyFmt(best.priceExVat, best.currency)} ${best.currency}</strong><div style="font-size:11px;color:#64748b;">${prices.length} prov.</div>` : '<span style="color:#94a3b8;">Sin vigencia</span>'}</td>
                    <td class="fin-actions">
                      <button type="button" class="fin-btn" onclick="HubViewsInvV2.openPartDetailModal('${esc(p.np)}')">Detalle</button>
                      <button type="button" class="fin-btn" ${canEdit ? '' : 'disabled'} onclick="HubViewsInvV2.openPartFinEditModal('${esc(p.np)}')">✎ Config. compra</button>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 3. ÓRDENES Y RELEASES (/inventario/ordenes-de-compra)
  // =========================================================================
  function renderOrdenes(db) {
    const orders = FinStore.getAllInvOrders(db);
    const releases = (db.derived && db.derived.releases) || [];
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((e) => e.relationship === 'own');

    const filtered = orders.filter((o) => {
      if (st.ordOpStatus && o.opStatus !== st.ordOpStatus) return false;
      if (st.ordFinStatus && o.fin.finStatus !== st.ordFinStatus) return false;
      if (st.ordOwner && o.owner !== st.ordOwner) return false;
      if (st.ordCurrency && o.currency !== st.ordCurrency) return false;
      const q = st.ordQuery.trim().toLowerCase();
      if (q && !(o.folio + ' ' + o.linkedOp + ' ' + o.supplier + ' ' + o.notes).toLowerCase().includes(q)) return false;
      return true;
    });

    const inDraft = orders.filter((o) => ['Borrador', 'Solicitada', 'En validación'].includes(o.opStatus)).length;
    const authorized = orders.filter((o) => o.fin.isCommitted).length;
    const mxnBalance = orders.filter((o) => o.currency === 'MXN' && o.fin.isCommitted).reduce((s, o) => s + o.fin.balance, 0);
    const usdBalance = orders.filter((o) => o.currency === 'USD' && o.fin.isCommitted).reduce((s, o) => s + o.fin.balance, 0);

    const canDraft = FinStore.can('createDraft');
    const canSubmit = FinStore.can('submitOrder');
    const canValidate = FinStore.can('validateOrder');
    const canAuthorize = FinStore.can('authorizeOrder');
    const canRelease = FinStore.can('createRelease');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Órdenes y releases <span class="v2-stage-pill" style="vertical-align:middle;margin-left:6px;">Etapa 2</span></h1>
            <p>Ciclo integrado Borrador → Solicitada → En validación → Autorizada, doble estatus y Expediente digital de orden.</p>
          </div>
          <div class="header-actions">
            <button type="button" class="upload" ${canDraft ? '' : 'disabled title="Tu rol actual no puede crear órdenes"'} onclick="HubViewsInvV2.openNewOrderModal()">＋ Nueva orden</button>
          </div>
        </header>

        ${roleBannerHtml('Solo las órdenes Autorizadas permiten crear Releases y generan compromiso en Cuentas por pagar.')}

        <section class="fin-kpi-grid">
          <article class="fin-kpi-card">
            <span class="fin-kpi-label">EN FLUJO DE APROBACIÓN</span>
            <strong class="fin-kpi-value">${inDraft}</strong>
            <span class="fin-kpi-sub">Borrador / Solicitada / En validación</span>
          </article>
          <article class="fin-kpi-card is-green">
            <span class="fin-kpi-label">ÓRDENES AUTORIZADAS</span>
            <strong class="fin-kpi-value">${authorized}</strong>
            <span class="fin-kpi-sub">Habilitadas para Release y CXP</span>
          </article>
          <article class="fin-kpi-card">
            <span class="fin-kpi-label">SALDO PENDIENTE MXN</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(mxnBalance, 'MXN')}</strong>
            <span class="fin-kpi-sub">Importes sin conversión</span>
          </article>
          <article class="fin-kpi-card">
            <span class="fin-kpi-label">SALDO PENDIENTE USD</span>
            <strong class="fin-kpi-value">${FinStore.moneyFmt(usdBalance, 'USD')}</strong>
            <span class="fin-kpi-sub">Importes sin conversión</span>
          </article>
        </section>

        <section class="catalog-card">
          <div class="catalog-controls">
            <input id="v2-ord-q" type="search" placeholder="Buscar por OC, OP, proveedor o notas…" value="${esc(st.ordQuery)}" oninput="HubViewsInvV2.setOrdFilter('ordQuery', this.value)">
            <select onchange="HubViewsInvV2.setOrdFilter('ordOpStatus', this.value)">
              <option value="">Estatus operativo (todos)</option>
              ${['Borrador', 'Solicitada', 'En validación', 'Autorizada', 'Enviada', 'Recepción parcial', 'Recibida', 'Cancelada'].map((x) => `<option value="${x}" ${st.ordOpStatus === x ? 'selected' : ''}>${x}</option>`).join('')}
            </select>
            <select onchange="HubViewsInvV2.setOrdFilter('ordFinStatus', this.value)">
              <option value="">Estatus financiero (todos)</option>
              ${['Sin compromiso', 'Pendiente', 'Próximo a vencer', 'Vencido', 'Sin vencimiento', 'Pago parcial', 'Liquidado'].map((x) => `<option value="${x}" ${st.ordFinStatus === x ? 'selected' : ''}>${x}</option>`).join('')}
            </select>
            <select onchange="HubViewsInvV2.setOrdFilter('ordOwner', this.value)">
              <option value="">Todos los propietarios</option>
              ${owners.map((o) => `<option value="${esc(o.rfc)}" ${st.ordOwner === o.rfc ? 'selected' : ''}>${esc(o.rfc)}</option>`).join('')}
            </select>
            <select onchange="HubViewsInvV2.setOrdFilter('ordCurrency', this.value)">
              <option value="">Moneda (todas)</option>
              ${['MXN', 'USD', 'EUR', 'CNY'].map((c) => `<option value="${c}" ${st.ordCurrency === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <span>${filtered.length} órdenes</span>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ORDEN / TIPO</th>
                  <th>PROVEEDOR</th>
                  <th>PROPIETARIO</th>
                  <th>TOTAL (MONEDA)</th>
                  <th>ESTATUS OPERATIVO</th>
                  <th>ESTATUS FINANCIERO (CXP)</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length ? filtered.map((o) => {
                  const isExp = !!st.expandedOrders[o.folio];
                  const oRels = releases.filter((r) => r.oc === o.folio);
                  const canCreateRel = o.fin.isCommitted && canRelease;
                  return `
                    <tr>
                      <td>
                        <button type="button" class="fin-btn" style="padding:2px 6px;margin-right:4px;" onclick="HubViewsInvV2.toggleOrderExpand('${esc(o.folio)}')">${isExp ? '▾' : '▸'}</button>
                        <strong>${esc(o.folio)}</strong>
                        ${o.linkedOp ? `<span class="fin-type-pill odp" style="margin-left:4px;">${esc(o.linkedOp)}</span>` : ''}
                        <div style="margin-top:3px;">${typePill(o.category)} ${o.importNumber ? `<span class="fin-type-pill">Imp: ${esc(o.importNumber)}</span>` : ''}</div>
                      </td>
                      <td>
                        <strong>${esc(o.supplier)}</strong>
                        <div style="font-size:11px;color:#64748b;">${esc(o.paymentCondition)} · ${o.creditDays}d (${esc(o.dueBase)})</div>
                      </td>
                      <td><strong>${esc(o.owner)}</strong><div style="font-size:11px;color:#64748b;">${esc(o.requester)}</div></td>
                      <td>
                        <strong>${FinStore.moneyFmt(o.total, o.currency)}</strong><span class="fin-currency-chip">${esc(o.currency)}</span>
                        ${o.fin.paid > 0 ? `<div style="font-size:11px;color:#15803d;">Pagado: ${FinStore.moneyFmt(o.fin.paid, o.currency)}</div>` : ''}
                      </td>
                      <td>${opBadge(o.opStatus)}</td>
                      <td>
                        <span class="fin-badge ${o.fin.finClass}">${esc(o.fin.finStatus)}</span>
                        ${o.fin.dueDate && o.fin.isCommitted && o.fin.balance > 0 ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">Límite: ${esc(o.fin.dueDate)}</div>` : ''}
                      </td>
                      <td class="fin-actions">
                        <button type="button" class="fin-btn primary" onclick="HubViewsFin.openExpediente('${esc(o.folio)}')">Expediente</button>
                        ${o.opStatus === 'Borrador' ? `<button type="button" class="fin-btn" ${canSubmit ? '' : 'disabled'} onclick="FinStore.actions.transitionOrderStatus('${esc(o.folio)}','Solicitada')">Solicitar</button>` : ''}
                        ${o.opStatus === 'Solicitada' ? `<button type="button" class="fin-btn" ${canValidate ? '' : 'disabled'} onclick="FinStore.actions.transitionOrderStatus('${esc(o.folio)}','En validación')">Validar</button>` : ''}
                        ${o.opStatus === 'En validación' ? `<button type="button" class="fin-btn success" ${canAuthorize ? '' : 'disabled'} onclick="FinStore.actions.transitionOrderStatus('${esc(o.folio)}','Autorizada')">Autorizar</button>` : ''}
                        <button type="button" class="fin-btn" onclick="HubViewsFin.openLinkOpModal('${esc(o.folio)}')" title="Crear o vincular Orden de pago con confirmación">＋ OP</button>
                        <button type="button" class="fin-btn" ${canCreateRel ? '' : 'disabled title="Requiere orden Autorizada y rol Solicitante"'} onclick="HubViewsInvV2.openQuickReleaseNotice('${esc(o.folio)}')">Nuevo release</button>
                      </td>
                    </tr>
                    ${isExp ? `<tr><td colspan="7" style="background:#f8fafc;padding:12px 16px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                        <strong style="font-size:12.5px;color:#0f172a;">Partidas (${o.lines.length}) y Releases (${oRels.length})</strong>
                        <span style="font-size:12px;color:#64748b;">${esc(o.notes || 'Sin notas')}</span>
                      </div>
                      <table style="width:100%;font-size:12px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;">
                        <thead><tr><th>PARTE</th><th>AUTORIZADO</th><th>PRESENTACIÓN</th><th>PRECIO UNIT (${esc(o.currency)})</th><th>SUBTOTAL</th></tr></thead>
                        <tbody>
                          ${o.lines.map((l) => `<tr>
                            <td><strong>${esc(l.np)}</strong></td>
                            <td>${l.authorized}</td>
                            <td>${l.boxCount ? `${l.boxCount} cajas × ${l.litersPerBox}L` : 'Unidad'}</td>
                            <td>${FinStore.moneyFmt(l.unitCost, o.currency)}</td>
                            <td><strong>${FinStore.moneyFmt(l.lineSubtotal, o.currency)}</strong></td>
                          </tr>`).join('')}
                        </tbody>
                      </table>
                    </td></tr>` : ''}`;
                }).join('') : '<tr><td colspan="7" class="empty">Sin órdenes con los filtros seleccionados.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 4 & 5. RECEPCIÓN DE MATERIAL E INGRESOS
  // =========================================================================
  function renderRecepcion(db) {
    const releases = (db.derived && db.derived.releases) || [];
    const canRec = FinStore.can('receiveIngress');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Recepción de material <span class="v2-stage-pill" style="vertical-align:middle;margin-left:6px;">Etapa 2</span></h1>
            <p>Sin recaptura para almacén: al confirmar fecha de llegada se actualiza automáticamente el vencimiento en Cuentas por pagar y se guarda la evidencia en el Expediente.</p>
          </div>
          <div class="header-actions">
            <button type="button" class="upload" ${canRec ? '' : 'disabled title="Solo el rol Almacén registra recepciones"'} onclick="HubViewsInvV2.openReceiveModal()">＋ Recibir material</button>
          </div>
        </header>
        ${roleBannerHtml('Al confirmar llegada en Recepción, si la orden tiene Fecha base = Recepción, el HUB recalcula automáticamente su fecha límite en CXP.')}
        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>RELEASE / OC</th>
                  <th>PROVEEDOR</th>
                  <th>PROPIETARIO</th>
                  <th>IMPORTACIÓN / FOLIO</th>
                  <th>FECHA LLEGADA</th>
                  <th>REGLA CXP DE LA OC</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${releases.map((r) => {
                  const ord = FinStore.findUnifiedByFolio(db, r.oc);
                  const arrDate = (ord && ord.receivedDate) || r.arrivedAt || '';
                  return `<tr>
                    <td><strong>${esc(r.number)}</strong><div style="font-size:11px;color:#64748b;">${esc(r.oc)}</div></td>
                    <td>${esc(r.supplier)}</td>
                    <td><strong>${esc(r.owner)}</strong></td>
                    <td>${esc(r.importNumber || r.invoiceFolio || '—')}</td>
                    <td>${arrDate ? `<span class="fin-badge op-recibida">${esc(arrDate)}</span>` : '<span class="fin-badge op-validacion">Por recibir</span>'}</td>
                    <td>${ord ? `<span class="fin-type-pill">${esc(ord.dueBase)} + ${ord.creditDays}d</span> <span class="fin-badge ${ord.fin.finClass}">${esc(ord.fin.finStatus)}</span>` : '—'}</td>
                    <td class="fin-actions">
                      <button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(r.oc)}')">Expediente OC</button>
                      <button type="button" class="fin-btn primary" ${canRec ? '' : 'disabled'} onclick="HubViewsInvV2.openReceiveModal('${esc(r.oc)}','${esc(r.number)}')">Registrar llegada</button>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  function renderIngresos(db) {
    const entries = (db.derived && db.derived.ingresos) || [];
    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Ingresos (ENT-XXXXXX) <span class="v2-stage-pill" style="vertical-align:middle;margin-left:6px;">Etapa 2</span></h1>
            <p>Conserva la herencia PEPS actual y muestra la moneda original y tipo de cambio aplicado cuando la orden fue en USD/EUR/CNY.</p>
          </div>
        </header>
        ${roleBannerHtml()}
        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ENTRADA</th>
                  <th>OC / RELEASE</th>
                  <th>PROVEEDOR</th>
                  <th>PROPIETARIO / ALMACÉN</th>
                  <th>MONEDA / TC APLICADO</th>
                  <th>FECHA</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${entries.length ? entries.slice(0, 30).map((e) => {
                  const ord = FinStore.findUnifiedByFolio(db, e.oc);
                  const cur = ord ? ord.currency : 'MXN';
                  const tc = ord ? ord.exchangeRateMxn : 1;
                  return `<tr>
                    <td><strong>${esc(e.entryNumber || e.folio || ('ENT-' + String(e.id || 1).padStart(6, '0')))}</strong></td>
                    <td><strong>${esc(e.oc || '—')}</strong><div style="font-size:11px;color:#64748b;">${esc(e.releaseNumber || 'Carga directa')}</div></td>
                    <td>${esc(e.supplier || (ord && ord.supplier) || '—')}</td>
                    <td>${esc(e.owner || '—')} · ${esc(e.warehouse || 'AZ')}</td>
                    <td>
                      <span class="fin-currency-chip">${esc(cur)}</span>
                      ${cur !== 'MXN' ? `<span style="font-size:11.5px;color:#475569;margin-left:4px;">TC $${Number(tc).toFixed(2)} MXN</span>` : '<span style="font-size:11.5px;color:#64748b;margin-left:4px;">Nacional</span>'}
                    </td>
                    <td>${esc(e.date || e.createdAt || '—')}</td>
                    <td>${ord ? `<button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(ord.folio)}')">Ver expediente</button>` : ''}</td>
                  </tr>`;
                }).join('') : '<tr><td colspan="7" class="empty">Sin ingresos registrados.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // MODALES DE INVENTARIO ETAPA 2
  // =========================================================================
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
          <label>% Anticipo pactado (opcional)<input name="advancePct" type="number" min="0" max="100" value="${Number(f.advancePct || 0)}" ${readOnly ? 'disabled' : ''}></label>
          <label>Fecha base de vencimiento<select name="dueBase" ${readOnly ? 'disabled' : ''}>
            ${['Emisión', 'Factura', 'Recepción', 'Otra'].map((b) => `<option value="${b}" ${(f.dueBase || 'Factura') === b ? 'selected' : ''}>${b}</option>`).join('')}
          </select></label>
          <label>Contacto<input name="contact" value="${esc(f.contact || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label>Teléfono<input name="phone" value="${esc(f.phone || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label>Correo de pagos<input name="paymentEmail" type="email" value="${esc(f.paymentEmail || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label class="full">Dirección<input name="address" value="${esc(f.address || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label class="full">Datos bancarios / CLABE / SWIFT<input name="bankClabe" value="${esc(f.bankClabe || '')}" ${readOnly ? 'disabled' : ''}></label>
          <label class="full">Notas de condiciones (migración)<textarea name="notes" ${readOnly ? 'disabled' : ''}>${esc(f.notes || '')}</textarea></label>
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
    HubViews.showModal(
      `Detalle de Número de parte · ${np}`,
      `<div class="fin-exp-summary-grid">
        <div class="fin-exp-kv"><span>CLAVE / OEM</span><strong>${esc(part.np)} · ${esc(part.oem || '—')}</strong></div>
        <div class="fin-exp-kv"><span>CATEGORÍA COMPRA</span><strong>${esc(m.purchaseCategory)}</strong></div>
        <div class="fin-exp-kv"><span>IVA APLICABLE</span><strong>${m.ivaRate}%</strong></div>
        <div class="fin-exp-kv"><span>PRESENTACIÓN</span><strong>${m.hasBoxLiters ? `Caja (${m.litersPerBox || 12} L)` : esc(part.unit || 'PZA')}</strong></div>
      </div>
      <p style="font-size:13px;color:#334155;">${esc(part.desc)}</p>
      <div class="fin-section-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h4 style="margin:0;">Precios vigentes por proveedor (solo lectura)</h4>
          <button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove(); HubViewsFin.openComparatorForPart('${esc(np)}');">Comparar en Precios ↗</button>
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
      </div>`
    );
  }

  function openPartFinEditModal(np) {
    const m = FinStore.getPartMeta(np);
    HubViews.showModal(
      `Configuración de compra · ${np}`,
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.savePartFinForm(this, '${esc(np)}');">
        <div class="fin-form-grid">
          <label>Categoría de compra<select name="purchaseCategory">
            ${['Material directo', 'Material indirecto', 'Importación'].map((c) => `<option value="${c}" ${m.purchaseCategory === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select></label>
          <label>IVA aplicable<select name="ivaRate">
            ${[0, 8, 16].map((r) => `<option value="${r}" ${Number(m.ivaRate) === r ? 'selected' : ''}>${r}%</option>`).join('')}
          </select></label>
          <label class="full" style="flex-direction:row;align-items:center;gap:8px;margin-top:6px;">
            <input type="checkbox" name="hasBoxLiters" ${m.hasBoxLiters ? 'checked' : ''} onchange="document.getElementById('v2-lpb-wrap').style.display = this.checked ? 'flex' : 'none'">
            Presentación en caja y litros (habilita equivalencia por litro)
          </label>
          <label id="v2-lpb-wrap" style="display:${m.hasBoxLiters ? 'flex' : 'none'};">Litros por caja<input name="litersPerBox" type="number" step="0.5" min="1" value="${m.litersPerBox || 12}"></label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar</button>
        </div>
      </form>`
    );
  }

  function savePartFinForm(form, np) {
    const fd = new FormData(form);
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

  function openNewOrderModal() {
    const db = HubDB.state;
    const suppliers = FinStore.getAllSuppliers(db);
    const owners = ((db.derived && db.derived.fiscalEntities) || []).filter((e) => e.relationship === 'own');
    const parts = ((db.derived && db.derived.numerosDeParte) || []).slice(0, 40);
    const imports = (db.derived && db.derived.importNumbers) || [];

    HubViews.showModal(
      'Nueva orden de compra (se guarda en Borrador)',
      `<form id="v2-new-oc-form" onsubmit="event.preventDefault(); HubViewsInvV2.submitNewOrderForm(this);">
        <div class="fin-form-grid">
          <label>Tipo de orden *
            <select name="orderType" onchange="document.getElementById('v2-imp-block').style.display = this.value === 'Importación' ? 'block' : 'none'">
              <option value="Material directo">Material directo</option>
              <option value="Importación">Importación</option>
            </select>
          </label>
          <label>Propietario (RFC) *
            <select name="owner">
              ${owners.map((o) => `<option value="${esc(o.rfc)}">${esc(o.rfc)} · ${esc(o.name)}</option>`).join('')}
            </select>
          </label>
          <label>Proveedor * (precarga condiciones)
            <select name="supplier" onchange="HubViewsInvV2.onNewOrderSupplierChange(this.value)">
              ${suppliers.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('')}
            </select>
          </label>
          <label>Área solicitante<input name="area" value="Compras / Inventario"></label>
          <label>Moneda *
            <select name="currency" id="v2-oc-cur">
              <option value="MXN">MXN</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="CNY">CNY</option>
            </select>
          </label>
          <label>Entrega estimada<input name="etaDate" type="date" value="${FinStore.isoOffset(15)}"></label>
          <label>Condición de pago
            <select name="paymentCondition" id="v2-oc-cond">
              <option value="Crédito">Crédito</option><option value="Contado">Contado</option><option value="Anticipo + saldo">Anticipo + saldo</option><option value="Tarjeta">Tarjeta</option>
            </select>
          </label>
          <label>Días de crédito<input name="creditDays" id="v2-oc-days" type="number" min="0" value="15"></label>
          <label>Fecha base vencimiento
            <select name="dueBase" id="v2-oc-base">
              <option value="Factura">Factura</option><option value="Recepción">Recepción</option><option value="Emisión">Emisión</option><option value="Otra">Otra</option>
            </select>
          </label>
          <label>Descuento (%) / IVA (%)
            <div style="display:flex;gap:6px;">
              <input name="discountPct" type="number" step="0.5" min="0" value="0" placeholder="Desc %" style="width:50%;">
              <select name="ivaRate" style="width:50%;"><option value="16">IVA 16%</option><option value="8">IVA 8%</option><option value="0">IVA 0%</option></select>
            </div>
          </label>
        </div>

        <div id="v2-imp-block" class="fin-section-box" style="display:none;">
          <h4>Bloque de importación</h4>
          <div class="fin-form-grid">
            <label>Número de importación
              <select name="importNumber">
                <option value="">Sin ligar aún</option>
                ${imports.map((im) => `<option value="${esc(im.number)}">${esc(im.number)} · ${esc(im.description)}</option>`).join('')}
              </select>
            </label>
            <label>Incoterm<input name="incoterm" value="FOB Ningbo"></label>
            <label>% Anticipo<input name="advancePct" type="number" min="0" max="100" value="30"></label>
            <label>Tipo de cambio MXN (informativo)<input name="exchangeRateMxn" type="number" step="0.01" value="19.85"></label>
            <label>Envío estimado<input name="shippingCost" type="number" step="0.01" value="0"></label>
            <label>Otros gastos<input name="otherCosts" type="number" step="0.01" value="0"></label>
          </div>
        </div>

        <div class="fin-section-box">
          <h4>Partida inicial (autocompleta precio vigente del comparador)</h4>
          <div class="fin-form-grid">
            <label>Número de parte *
              <select name="np" id="v2-oc-np" onchange="HubViewsInvV2.suggestPartPrice()">
                ${parts.map((p) => `<option value="${esc(p.np)}">${esc(p.np)} · ${esc(p.desc.slice(0, 42))}</option>`).join('')}
              </select>
            </label>
            <label>Cantidad *<input name="qty" type="number" min="1" value="50"></label>
            <label>Precio unitario sin IVA *<input name="unitCost" id="v2-oc-price" type="number" step="0.01" value="132.00"></label>
            <label>Notas<input name="notes" placeholder="Observaciones de compra"></label>
          </div>
          <div id="v2-oc-price-hint" style="font-size:11.5px;color:#047857;margin-top:6px;"></div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cancelar</button>
          <button type="submit" class="fin-btn primary">Guardar en Borrador</button>
        </div>
      </form>`,
      'fin-modal-wide'
    );
    setTimeout(() => {
      const supEl = document.querySelector('#v2-new-oc-form select[name="supplier"]');
      if (supEl) onNewOrderSupplierChange(supEl.value);
    }, 30);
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
    suggestPartPrice();
  }

  function suggestPartPrice() {
    const form = document.getElementById('v2-new-oc-form');
    if (!form) return;
    const np = form.querySelector('select[name="np"]').value;
    const sup = form.querySelector('select[name="supplier"]').value;
    const pr = FinStore.getLatestPrice(np, sup) || FinStore.getLatestPrice(np);
    const hint = document.getElementById('v2-oc-price-hint');
    const inp = document.getElementById('v2-oc-price');
    if (pr && inp) {
      inp.value = pr.priceExVat;
      if (hint) hint.textContent = `Precio vigente sugerido (${pr.supplier}, desde ${pr.validFrom}): ${FinStore.moneyFmt(pr.priceExVat, pr.currency)} ${pr.currency} / ${pr.presentation}`;
    } else if (hint) {
      hint.textContent = 'Sin vigencia previa para esta combinación parte-proveedor.';
    }
  }

  function submitNewOrderForm(form) {
    const fd = new FormData(form);
    const np = fd.get('np');
    const pm = FinStore.getPartMeta(np);
    const qty = Number(fd.get('qty') || 1);
    const unitCost = Number(fd.get('unitCost') || 0);
    FinStore.actions.createInvOrder({
      orderType: fd.get('orderType'),
      owner: fd.get('owner'),
      supplier: fd.get('supplier'),
      area: fd.get('area'),
      currency: fd.get('currency'),
      etaDate: fd.get('etaDate'),
      paymentCondition: fd.get('paymentCondition'),
      creditDays: Number(fd.get('creditDays') || 0),
      dueBase: fd.get('dueBase'),
      discountPct: Number(fd.get('discountPct') || 0),
      ivaRate: Number(fd.get('ivaRate') || 0),
      importNumber: fd.get('importNumber') || '',
      incoterm: fd.get('incoterm') || '',
      advancePct: Number(fd.get('advancePct') || 0),
      exchangeRateMxn: Number(fd.get('exchangeRateMxn') || 1),
      shippingCost: Number(fd.get('shippingCost') || 0),
      otherCosts: Number(fd.get('otherCosts') || 0),
      notes: fd.get('notes') || '',
      lines: [
        {
          np,
          authorized: qty,
          costMxn: unitCost,
          ordered: 0,
          closedShort: 0,
          boxCount: pm.hasBoxLiters && pm.litersPerBox ? Math.round((qty / pm.litersPerBox) * 10) / 10 : null,
          litersPerBox: pm.litersPerBox || null
        }
      ]
    });
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function openReceiveModal(defaultOc, defaultRel) {
    const orders = FinStore.getAllInvOrders(HubDB.state).filter((o) => o.fin.isCommitted);
    HubViews.showModal(
      `Recibir material ${defaultRel ? '· ' + defaultRel : ''}`,
      `<form onsubmit="event.preventDefault(); HubViewsInvV2.submitReceiveForm(this);">
        <div class="fin-form-grid">
          <label class="full">Orden de compra autorizada *
            <select name="oc">
              ${orders.map((o) => `<option value="${esc(o.folio)}" ${o.folio === defaultOc ? 'selected' : ''}>${esc(o.folio)} · ${esc(o.supplier)} (Fecha base: ${esc(o.dueBase)})</option>`).join('')}
            </select>
          </label>
          <label>Fecha de llegada *<input name="arrivalDate" type="date" required value="${FinStore.isoOffset(0)}"></label>
          <label>Folio de factura o remisión<input name="remision" placeholder="Ej. REM-8821 / FAC-4410"></label>
          <label class="full">Evidencia / remisión (opcional, cae directo a Documentos de la orden)
            <input name="evidenceName" placeholder="Ej. evidencia_recepcion_almacen.pdf" value="evidencia_recepcion_${FinStore.isoOffset(0)}.pdf">
          </label>
        </div>
        <div style="margin-top:10px;padding:9px 11px;border-radius:8px;background:#eff6ff;border:1px solid #bfdbfe;font-size:12px;color:#1e3a8a;">
          <strong>Puente automático con Finanzas:</strong> al confirmar la recepción, el HUB actualiza la fecha de llegada de la orden y, si su regla de vencimiento es <em>Recepción</em>, recalcula al instante su Fecha límite en <strong>Cuentas por pagar</strong>.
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
    FinStore.actions.onMaterialReceived(fd.get('oc'), fd.get('arrivalDate'), fd.get('evidenceName'));
    const m = document.getElementById('hub-modal-root');
    if (m) m.remove();
  }

  function openQuickReleaseNotice(oc) {
    HubViews.showModal(
      `Nuevo release · ${oc}`,
      `<p style="margin-top:0;font-size:13px;color:#334155;">La orden <strong>${esc(oc)}</strong> está <strong>Autorizada</strong> y tu rol actual permite generar releases. En producción se abre el selector de cantidades por partida y el release viaja a <em>Recepción de material</em>.</p>
       <div style="display:flex;justify-content:flex-end;gap:8px;">
         <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Cerrar</button>
         <button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove(); HubAppV2.go('/inventario/recepcion-de-material');">Ir a Recepción de material ↗</button>
       </div>`
    );
  }

  global.HubViewsInvV2 = {
    renderListadosBase,
    renderNumerosDeParte,
    renderOrdenes,
    renderRecepcion,
    renderIngresos,
    setListadosTab(t) { st.listadosTab = t; HubAppV2.render(); },
    setPartsFilter(k, v) { st[k] = v; HubAppV2.render(); },
    setOrdFilter(k, v) { st[k] = v; HubAppV2.render(); },
    toggleOrderExpand(oc) { st.expandedOrders[oc] = !st.expandedOrders[oc]; HubAppV2.render(); },
    openSupplierModal,
    saveSupplierForm,
    openEditImportModal,
    saveImportForm,
    openImportSummaryModal,
    openPartDetailModal,
    openPartFinEditModal,
    savePartFinForm,
    openNewOrderModal,
    onNewOrderSupplierChange,
    suggestPartPrice,
    submitNewOrderForm,
    openReceiveModal,
    submitReceiveForm,
    openQuickReleaseNotice
  };
})(window);
