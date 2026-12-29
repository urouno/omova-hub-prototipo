// Vistas de Panel de Control, Omova Hub (/omova-hub), Recursos Nova y Referencias del Sidebar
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

  const searchSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" aria-labelledby="search" role="presentation" class="fill-current absolute search-icon-center ml-3 text-70"><path fill-rule="nonzero" d="M14.32 12.906l5.387 5.387a1 1 0 0 1-1.414 1.414l-5.387-5.387a8 8 0 1 1 1.414-1.414zM8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12z"></path></svg>';

  const eyeSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="18" viewBox="0 0 22 16" aria-labelledby="view" role="presentation" class="fill-current"><path d="M16.56 13.66a8 8 0 0 1-11.32 0L.3 8.7a1 1 0 0 1 0-1.42l4.95-4.95a8 8 0 0 1 11.32 0l4.95 4.95a1 1 0 0 1 0 1.42l-4.95 4.95-.01.01zm-9.9-1.42a6 6 0 0 0 8.48 0L19.38 8l-4.24-4.24a6 6 0 0 0-8.48 0L2.4 8l4.25 4.24h.01zM10.9 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-2a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"></path></svg>';

  const editSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" aria-labelledby="edit" role="presentation" class="fill-current"><path d="M4.3 10.3l10-10a1 1 0 0 1 1.4 0l4 4a1 1 0 0 1 0 1.4l-10 10a1 1 0 0 1-.7.3H5a1 1 0 0 1-1-1v-4a1 1 0 0 1 .3-.7zM6 14h2.59l9-9L15 2.41l-9 9V14zm10-2a1 1 0 0 1 2 0v6a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V4c0-1.1.9-2 2-2h6a1 1 0 1 1 0 2H2v14h14v-6z"></path></svg>';

  const trashSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" aria-labelledby="delete" role="presentation" class="fill-current"><path fill-rule="nonzero" d="M6 4V2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2h5a1 1 0 0 1 0 2h-1v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6H1a1 1 0 1 1 0-2h5zM4 6v12h12V6H4zm8-2V2H8v2h4zM8 8a1 1 0 0 1 1 1v6a1 1 0 0 1-2 0V9a1 1 0 0 1 1-1zm4 0a1 1 0 0 1 1 1v6a1 1 0 0 1-2 0V9a1 1 0 0 1 1-1z"></path></svg>';

  const filterSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" aria-labelledby="filter" role="presentation" class="fill-current text-80"><path fill-rule="nonzero" d="M.293 5.707A1 1 0 0 1 0 4.999V1A1 1 0 0 1 1 0h18a1 1 0 0 1 1 1v4a1 1 0 0 1-.293.707L13 12.413v2.585a1 1 0 0 1-.293.708l-4 4c-.63.629-1.707.183-1.707-.708v-6.585L.293 5.707zM2 2v2.585l6.707 6.707a1 1 0 0 1 .293.707v4.585l2-2V12a1 1 0 0 1 .293-.707L18 4.585V2H2z"></path></svg>';

  const arrowDownSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="6" viewBox="0 0 10 6" class="ml-2"><path fill="var(--90)" d="M8.292893.292893c.390525-.390524 1.023689-.390524 1.414214 0 .390524.390525.390524 1.023689 0 1.414214l-4 4c-.390525.390524-1.023689.390524-1.414214 0l-4-4c-.390524-.390525-.390524-1.023689 0-1.414214.390525-.390524 1.023689-.390524 1.414214 0L5 3.585786 8.292893.292893z"></path></svg>';

  // Estado UI de /omova-hub
  const hubState = {
    selectedImportId: null,
    selectedRowNumber: null,
    rowFilter: 'all', // all | valid | invalid | warning
    issueFilter: 'all', // all | error | warning
    rowsPerPage: 25,
    rowsPage: 1,
    issuesPage: 1,
    issuesPerPage: 25,
    importsPerPage: 10,
    importsPage: 1,
    message: '',
    novaQuery: '',
    novaPage: 1,
    novaPerPage: 25,
    revealedRaw: {},
    hubLineFilter: 'all', // all | afz | ocf
    hubOcfCat: '',
    ocfSpecOpen: true,
    ocfSpecTab: 'cats', // cats | slots | parts
    novaLineFilter: 'all', // all | afz | ocf
    novaOcfCat: ''
  };

  function renderOcfSpecPanel(db) {
    const ocf = HubDB.ocf;
    if (!ocf) return '';
    const parts = (db.derived && db.derived.numerosDeParte) || [];
    const reqOn = true;

    const catRows = [
      ['KIT FIBRA', '109', 'KFI', 'Sí (107) / No (2)', 'OM1 + CF1', 'No', 'O: Tejido (3K/12K Twill, Honeycomb, Camouflage) · P: Color'],
      ['KIT FORRAR', '48', 'KFO', 'Sí (48/48)', 'RN1 + CN1 + OM1 + CF1', 'No', 'O: Tejido (3K/12K Twill 2X2) · P: Color (NEGRO, AZUL)'],
      ['FIBRA', '23', 'FIB', 'Sí (23/23)', 'No', 'No', 'O: Tejido · P: Color (NEGRO, ROJO)'],
      ['RESINA', '13', 'RES', 'No (Q y R vacías)', 'OM1+CF1 / RN1+CN1 / OMUV2+CFUV2', 'No', 'O: Tipo de resina (OM1, RN1, OMUV2) · P: Vacío'],
      ['KIT FORRAR + FLAKES', '3', 'KFF', 'Sí (3/3)', 'RN1 + CN1 + OM1 + CF1', 'Sí (3/3)', 'O: 12K TWILL 2X2 · P: NEGRO'],
      ['KIT FIBRA + FLAKES', '1', 'KFI', 'Sí (1/1)', 'OM1 + CF1', 'Sí (1/1)', 'O: 3K TWILL 2X2 · P: NEGRO'],
      ['FIBRA + FLAKES', '1', 'FIB', 'Sí (1/1)', 'No', 'Sí (1/1)', 'O: 3K TWILL 2X2 · P: NEGRO']
    ];

    const colMapRows = [
      ['M', 'Transmisión', 'Ej. JF016 CVT', 'No aplica (siempre vacía)', 'No'],
      ['N', 'Clasificación_Producto', 'KF, KAT, FILTRO…', 'Una de las 7 categorías OCF (activa perfil OCF)', 'Sí'],
      ['O', 'Marca_Auto', 'Ej. NISSAN', 'Tejido (en fibra) o Tipo de resina (OM1, RN1, OMUV2)', 'Sí'],
      ['P', 'Modelo_Auto', 'Ej. X-TRAIL', 'Color (NEGRO, ROJO, AZUL, DORADO, VERDE)', 'Sí en fibra · No en RESINA'],
      ['Q', 'Año_Inicio', 'Año 4 dígitos (2015)', 'Largo (cm) > 0 (sin rango de año ni Q ≤ R)', 'Sí en fibra · No en RESINA'],
      ['R', 'Año_Final', 'Año 4 dígitos (2020)', 'Alto / Ancho (cm) > 0 · Regla: Q × R = cm³ de fibra', 'Sí en fibra · No en RESINA']
    ];

    let tabBody = '';
    if (hubState.ocfSpecTab === 'cats') {
      tabBody = `
        <div class="ocf-rule-callout">
          <strong>Regla operativa de descuento:</strong> Fibra (<code>OCF-*</code>) se descuenta en <strong>cm³</strong> = <code>Largo (Q) × Alto (R)</code> (ej. <code>100 × 25 = 2,500 cm³</code>; incluso ventas por peso 1 kg = <code>100 × 154 = 15,400 cm³</code>). Resinas y catalizadores en <strong>gramos (GR)</strong> con hasta <strong>3 decimales</strong> (ej. <code>28.125</code>). Flakes (<code>CFF-*</code>) por <strong>pieza (PZA)</strong>.
        </div>
        <h3 class="ocf-subhead">1. Las 7 categorías de Fibra y Resina (198 recetas reales)</h3>
        <div class="omova-table-wrap">
          <table class="data-table ocf-compact-table">
            <thead><tr><th>Categoría (Col. N)</th><th>Recetas</th><th>Prefijo ID</th><th>Fibra (Q × R)</th><th>Resina / Cat.</th><th>Flakes</th><th>Uso de Col. O y Col. P</th></tr></thead>
            <tbody>
              ${catRows.map(([cat, cnt, pref, fib, res, flk, op]) => `<tr>
                <td><span class="ocf-cat-badge ${ocf.getOcfCategoryBadgeClass(cat)}">${esc(cat)}</span></td>
                <td><strong>${cnt}</strong></td>
                <td><code>${pref}</code></td>
                <td>${esc(fib)}</td>
                <td>${esc(res)}</td>
                <td>${esc(flk)}</td>
                <td>${esc(op)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <h3 class="ocf-subhead" style="margin-top:16px;">2. Mapeo de columnas M–R (Automotriz vs Fibra/Resina OCF)</h3>
        <div class="omova-table-wrap">
          <table class="data-table ocf-compact-table">
            <thead><tr><th>Col.</th><th>Encabezado plantilla</th><th>Automotriz (AFZ)</th><th>Fibra / Resina (OCF)</th><th>Obligatoria OCF</th></tr></thead>
            <tbody>
              ${colMapRows.map(([c, h, afz, ocfUse, req]) => `<tr>
                <td><strong>${c}</strong></td>
                <td><code>${esc(h)}</code></td>
                <td>${esc(afz)}</td>
                <td><strong>${esc(ocfUse)}</strong></td>
                <td>${esc(req)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (hubState.ocfSpecTab === 'slots') {
      tabBody = `
        <div class="ocf-rule-callout">
          <strong>Cambios en el validador de slots (Cols. 73–92):</strong> habilitar códigos cortos sin guion (<code>OM1</code>, <code>CF1</code>, <code>RN1</code>, <code>CN1</code>, <code>OMUV2</code>, <code>CFUV2</code>), prefijo oficial <code>CFF-###</code> para flakes (corrigiendo <code>CCF-</code> y typo <code>Flarkes</code> → <code>Flakes</code>), código oficial <code>CN1</code> en el slot de catalizador RN1, soporte de hasta 3 decimales y bloqueo <code>component-missing-code</code> si hay cantidad sin código.
        </div>
        <div class="omova-table-wrap">
          <table class="data-table ocf-compact-table">
            <thead><tr><th>Cols.</th><th>Encabezado</th><th>Códigos válidos</th><th>Unidad</th><th>Nota para desarrollo</th></tr></thead>
            <tbody>
              ${ocf.SLOTS.map((s) => `<tr>
                <td><strong>${esc(s.cols)}</strong></td>
                <td><code>${esc(s.header)}</code></td>
                <td><strong>${esc(s.codes)}</strong></td>
                <td><span class="ocf-unit-pill">${esc(s.unit)}</span></td>
                <td>${esc(s.note)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } else {
      const counts = {
        CM3: ocf.PARTS_CATALOG.filter((p) => p.unit === 'CM3').length,
        PZA: ocf.PARTS_CATALOG.filter((p) => p.unit === 'PZA').length,
        GR: ocf.PARTS_CATALOG.filter((p) => p.unit === 'GR').length
      };
      tabBody = `
        <div class="ocf-rule-callout" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <strong>Alta en Números de parte (21 claves · hoy 0 en producción) y unidades:</strong>
            <span class="ocf-unit-pill">CM3</span> (${counts.CM3} fibras) ·
            <span class="ocf-unit-pill">PZA</span> (${counts.PZA} flakes) ·
            <span class="ocf-unit-pill">GR</span> (${counts.GR} resinas/catalizadores).
          </div>
          <button type="button" class="secondary-button" onclick="HubApp.go('/inventario/numeros-de-parte')">Ver en Números de parte →</button>
        </div>
        <div class="omova-table-wrap">
          <table class="data-table ocf-compact-table">
            <thead><tr><th>#</th><th>Número de parte</th><th>Grupo</th><th>Descripción sugerida</th><th>Unidad</th><th>Estado en prototipo</th></tr></thead>
            <tbody>
              ${ocf.PARTS_CATALOG.map((p, i) => {
                const exists = parts.some((x) => String(x.np || '').toUpperCase() === p.np);
                return `<tr>
                  <td>${i + 1}</td>
                  <td><strong><code>${esc(p.np)}</code></strong></td>
                  <td>${esc(p.group)}</td>
                  <td>${esc(p.desc)}</td>
                  <td><span class="ocf-unit-pill">${esc(p.unit)}</span></td>
                  <td>${exists ? '<span class="ocf-status-ok">✓ Cargado en demo (alta pendiente en prod.)</span>' : '<span class="ocf-status-warn">Pendiente</span>'}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    }

    return `
      <div class="panel ocf-spec-panel">
        <div class="panel-header" style="margin-bottom:${hubState.ocfSpecOpen ? '12px' : '0'};">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 style="margin:0;">Especificación Fibra y Resina (OCF)</h2>
              <span class="ocf-badge-brand">Cambio #29 · Referencia Luis Eric</span>
              <span class="ocf-status-pill ${reqOn ? 'on' : 'off'}">${reqOn ? 'Perfil OCF ACTIVO' : 'Modo actual en línea (apagado)'}</span>
            </div>
            <p style="margin:4px 0 0;color:#64748b;font-size:13px;">Reglas de validación OCF, mapeo O–R, 8 slots (cols. 73–92) y 21 números de parte con unidades CM3, GR y PZA.</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            ${hubState.hubLineFilter !== 'ocf'
              ? `<button type="button" class="secondary-button" onclick="HubViewsHub.setHubLineFilter('ocf')">Filtrar 8 ejemplos OCF</button>`
              : ''}
            <button type="button" class="secondary-button" onclick="HubViewsHub.toggleOcfSpec()">${hubState.ocfSpecOpen ? 'Ocultar guía' : 'Ver reglas OCF'}</button>
          </div>
        </div>
        ${hubState.ocfSpecOpen
          ? `<div class="ocf-tabs">
              <button type="button" class="filter-button ${hubState.ocfSpecTab === 'cats' ? 'active' : ''}" onclick="HubViewsHub.setOcfSpecTab('cats')">1. 7 categorías y mapeo O–R</button>
              <button type="button" class="filter-button ${hubState.ocfSpecTab === 'slots' ? 'active' : ''}" onclick="HubViewsHub.setOcfSpecTab('slots')">2. 8 slots y códigos (73–92)</button>
              <button type="button" class="filter-button ${hubState.ocfSpecTab === 'parts' ? 'active' : ''}" onclick="HubViewsHub.setOcfSpecTab('parts')">3. 21 números de parte y unidades</button>
            </div>
            ${tabBody}`
          : ''}
      </div>`;
  }

  // =========================================================================
  // 1. PANEL DE CONTROL (/dashboards/main) — Cambio #41 verificado en línea (29-dic-2026)
  // =========================================================================
  function renderDashboard(db) {
    if (!db) {
      return `<div dusk="dashboard-main"><div class="mb-3"></div></div>`;
    }
    const d = db.derived || {};
    const sales = d.sales || [];
    const releases = d.releases || [];
    const entries = d.entries || [];

    const porSurtir = sales.filter((s) => s.status === 'in_fulfillment').length;
    const porRevisar = sales.filter((s) => s.status === 'fulfilled' && !s.exited && s.reviewStatus === 'pending').length;
    const relActivos = releases.filter((r) => r.stage === 'to_receive' || r.stage === 'to_ingress').length;
    const stockParts = new Set(entries.filter((e) => e.status !== 'CANCELADA' && ((e.stock && (e.stock.AZ + e.stock.FULL + e.stock.DEV)) > 0)).map((e) => e.np)).size;

    return `
      <main class="inventory-page dashboard-page" dusk="dashboard-main">
        <header class="catalog-header">
          <div>
            <h1>Panel de Control</h1>
            <p>Resumen operativo del día en Omova HUB.</p>
          </div>
          <span class="dashboard-console-ok" title="Cambio #41: sin error Uncaught TypeError (booting) en consola">✓ Consola sin errores de arranque</span>
        </header>

        <section class="purchase-summary dashboard-kpis">
          <button type="button" class="dashboard-kpi-card" onclick="HubApp.go('/ventas/surtido')">
            <span>VENTAS POR SURTIR</span>
            <strong>${porSurtir}</strong>
            <small>Abrir Panel de surtido →</small>
          </button>
          <button type="button" class="dashboard-kpi-card" onclick="HubApp.go('/ventas')">
            <span>VENTAS POR REVISAR</span>
            <strong>${porRevisar}</strong>
            <small>Abrir Ver ventas →</small>
          </button>
          <button type="button" class="dashboard-kpi-card" onclick="HubApp.go('/inventario/ingresos')">
            <span>RELEASES POR RECIBIR / INGRESAR</span>
            <strong>${relActivos}</strong>
            <small>Abrir Ingresos →</small>
          </button>
          <button type="button" class="dashboard-kpi-card" onclick="HubApp.go('/inventario/existencias')">
            <span>PARTES CON EXISTENCIA</span>
            <strong>${stockParts}</strong>
            <small>Abrir Existencias →</small>
          </button>
        </section>

        <section class="catalog-card dashboard-quick-card">
          <div class="dashboard-quick-head">
            <h2>Accesos rápidos</h2>
            <p>Pantallas de operación diaria de Ventas e Inventario.</p>
          </div>
          <div class="dashboard-quick-grid">
            <button type="button" class="dashboard-quick-btn" onclick="HubApp.go('/ventas/cargar')"><strong>Cargar ventas</strong><span>Registrar ventas del día</span></button>
            <button type="button" class="dashboard-quick-btn" onclick="HubApp.go('/ventas/surtido')"><strong>Panel de surtido</strong><span>Escanear e imprimir comandas</span></button>
            <button type="button" class="dashboard-quick-btn" onclick="HubApp.go('/ventas')"><strong>Ver ventas</strong><span>Autorizar y dar salida de almacén</span></button>
            <button type="button" class="dashboard-quick-btn" onclick="HubApp.go('/inventario/ordenes-de-compra')"><strong>Órdenes y releases</strong><span>Seguimiento de compras y ajustes</span></button>
            <button type="button" class="dashboard-quick-btn" onclick="HubApp.go('/inventario/recepcion-de-material')"><strong>Recepción de material</strong><span>Registrar llegada física</span></button>
            <button type="button" class="dashboard-quick-btn" onclick="HubApp.go('/inventario/ingresos')"><strong>Ingresos</strong><span>Subir material recibido a stock</span></button>
            <button type="button" class="dashboard-quick-btn" onclick="HubApp.go('/inventario/existencias')"><strong>Existencias</strong><span>Consultar saldo por almacén</span></button>
            <button type="button" class="dashboard-quick-btn" onclick="HubApp.go('/omova-hub')"><strong>Omova Hub</strong><span>Validar y cargar recetario</span></button>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 2. VISTAS DE REFERENCIA DEL SIDEBAR (#/ref/...)
  // =========================================================================
  const REF_LABELS = {
    '/ref/products': 'Productos',
    '/ref/shopping-cart': 'Carrito de Compra',
    '/ref/policy-privacy': 'Políticas de Privacidad',
    '/ref/whatsapp': 'Contacto por WhatsApp',
    '/ref/resources/afinazone-orders': 'Afinazone · Afinazone Ordenes',
    '/ref/resources/carters': 'Afinazone · Carter',
    '/ref/resources/descuentos': 'Afinazone · Descuentos',
    '/ref/resources/enfriadors': 'Afinazone · Enfriador',
    '/ref/resources/marca-afinazones': 'Afinazone · Marcas Afinazone',
    '/ref/resources/modelo-afinazones': 'Afinazone · Modelos Afinazone',
    '/ref/resources/best-sellers': 'Afinazone · Más Vendidos',
    '/ref/resources/variante-afinazones': 'Afinazone · Variantes Afinazone',
    '/ref/resources/afinazone-aceites': 'Afinazone Items · Aceite Afinazone',
    '/ref/resources/afinazone-carters': 'Afinazone Items · Cárter Afinazone',
    '/ref/resources/afinazone-enfriadors': 'Afinazone Items · Enfriador Afinazone',
    '/ref/resources/technical-sheets': 'Afinazone Items · Fichas técnicas',
    '/ref/resources/afinazone-kats': 'Afinazone Items · Kat Afinazone',
    '/ref/resources/caracteristicas': 'Categoria Aceites · Caracteristica',
    '/ref/resources/marcas': 'Categoria Aceites · Marca',
    '/ref/resources/tipo-productos': 'Categoria Aceites · Tipo Producto',
    '/ref/resources/unidads': 'Categoria Aceites · Unidad',
    '/ref/resources/medio-mayorista-base-costs': 'Medio Mayorista · Costos Base Medio Mayorista',
    '/ref/resources/medio-mayorista-fibers': 'Medio Mayorista · Fibra',
    '/ref/resources/medio-mayorista-flakes': 'Medio Mayorista · Flakes',
    '/ref/resources/medio-mayorista-resins': 'Medio Mayorista · Resina',
    '/ref/resources/pricing-configs': 'Minorista · Configuraciones de Precio',
    '/ref/resources/base-costs': 'Minorista · Costos Base Minorista',
    '/ref/resources/flakes': 'Minorista · Flakes',
    '/ref/resources/kit-omova-presets': 'Minorista · Presets Kit Omova',
    '/ref/resources/carbon-fiber-products': 'Minorista · Productos de Fibra de Carbono',
    '/ref/resources/resins': 'Minorista · Resinas',
    '/ref/resources/area-price-tabulators': 'Minorista · Tabuladores de Precio por Área',
    '/ref/resources/categories': 'OMOVA · Categorías',
    '/ref/resources/quotes': 'OMOVA · Cotizaciones',
    '/ref/resources/brands': 'OMOVA · Marcas',
    '/ref/resources/products': 'OMOVA · Productos',
    '/ref/resources/sectors': 'OMOVA · Sectores',
    '/ref/resources/orders': 'OMOVA · Órdenes',
    '/ref/resources/ecommerce-orders': 'Ventas Ecommerce · Pedidos Ecommerce',
    '/ref/resources/ecommerce-order-items': 'Ventas Ecommerce · Productos de Pedidos Ecommerce'
  };

  function renderReferenceView(route) {
    const label = REF_LABELS[route] || 'Módulo del portal OMOVA';
    return `
      <div class="hub-ref-card">
        <span class="hub-ref-badge">Referencia visual de menú lateral</span>
        <h1 class="text-90 font-normal text-2xl mb-3" style="margin-top:0;">${esc(label)}</h1>
        <p style="color:#60718a;line-height:1.55;margin:0 0 18px 0;">
          Esta sección pertenece al portal general de OMOVA y aparece en la barra lateral izquierda únicamente como referencia visual para mantener la estructura exacta de la plataforma en línea.
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button type="button" class="btn btn-default btn-primary" onclick="HubApp.go('/omova-hub')">Ir a Omova Hub</button>
          <button type="button" class="hub-btn-sm" onclick="HubApp.go('/inventario/numeros-de-parte')">Ir a Inventario</button>
          <button type="button" class="hub-btn-sm" onclick="HubApp.go('/ventas/cargar')">Ir a Ventas</button>
        </div>
      </div>`;
  }

  // =========================================================================
  // 3. HERRAMIENTA PRINCIPAL OMOVAHUB (/omova-hub) — data-v-9aff52a8
  // =========================================================================
  function renderOmovaHubTool(db) {
    const imports = (db.derived && db.derived.hubImports) || [];
    const currentImport =
      imports.find((i) => i.id === hubState.selectedImportId) || imports[0] || {
        id: 0,
        fileName: 'Sin archivo',
        status: 'pending',
        totalRows: 0,
        validRows: 0,
        invalidRows: 0,
        withWarningRows: 0,
        errorsCount: 0,
        warningsCount: 0,
        rows: [],
        issues: []
      };

    if (!hubState.selectedImportId && currentImport.id) {
      hubState.selectedImportId = currentImport.id;
    }

    const ocf = HubDB.ocf;
    const allRows = currentImport.rows || [];
    const ocfRowsCount = allRows.filter((r) => r.isOcf).length;
    const afzRowsCount = allRows.length - ocfRowsCount;

    const filteredRows = allRows.filter((r) => {
      if (hubState.hubLineFilter === 'ocf' && !r.isOcf) return false;
      if (hubState.hubLineFilter === 'afz' && r.isOcf) return false;
      if (hubState.hubOcfCat) {
        const cls = String(r.classification || '').toUpperCase();
        if (hubState.hubOcfCat === 'FLAKES') {
          if (!cls.includes('FLAKES')) return false;
        } else if (cls !== hubState.hubOcfCat) {
          return false;
        }
      }
      if (hubState.rowFilter === 'valid') return r.errorsCount === 0;
      if (hubState.rowFilter === 'invalid') return r.errorsCount > 0;
      if (hubState.rowFilter === 'warning') return r.warningsCount > 0;
      return true;
    });

    const totalRowPages = Math.max(1, Math.ceil(filteredRows.length / hubState.rowsPerPage));
    if (hubState.rowsPage > totalRowPages) hubState.rowsPage = totalRowPages;
    const startRow = (hubState.rowsPage - 1) * hubState.rowsPerPage;
    const pageRows = filteredRows.slice(startRow, startRow + hubState.rowsPerPage);

    const selectedRow =
      filteredRows.find((r) => r.rowNumber === hubState.selectedRowNumber) ||
      pageRows[0] ||
      filteredRows[0] ||
      null;

    if (selectedRow && hubState.selectedRowNumber !== selectedRow.rowNumber && !filteredRows.some((r) => r.rowNumber === hubState.selectedRowNumber)) {
      hubState.selectedRowNumber = selectedRow.rowNumber;
    }

    const filteredIssues = (currentImport.issues || []).filter((iss) => {
      if (hubState.issueFilter === 'error') return iss.severity === 'error';
      if (hubState.issueFilter === 'warning') return iss.severity === 'warning';
      return true;
    });
    const totalIssuePages = Math.max(1, Math.ceil(filteredIssues.length / hubState.issuesPerPage));
    if (hubState.issuesPage > totalIssuePages) hubState.issuesPage = totalIssuePages;
    const startIssue = (hubState.issuesPage - 1) * hubState.issuesPerPage;
    const pageIssues = filteredIssues.slice(startIssue, startIssue + hubState.issuesPerPage);

    const totalImpPages = Math.max(1, Math.ceil(imports.length / hubState.importsPerPage));
    if (hubState.importsPage > totalImpPages) hubState.importsPage = totalImpPages;
    const startImp = (hubState.importsPage - 1) * hubState.importsPerPage;
    const pageImports = imports.slice(startImp, startImp + hubState.importsPerPage);

    const reqOn = !!db.requestedChangesEnabled;
    const hasInvalid = (currentImport.invalidRows || 0) > 0 || (currentImport.errorsCount || 0) > 0;
    const blockConfirm = reqOn && hasInvalid;
    const statusBanner =
      currentImport.status === 'confirmed'
        ? `<div class="panel success-panel">
            <div>
              <h2>Importación confirmada</h2>
              <p>La importación ya terminó. Te redirigiré a <code>Recetas Omova Hub</code>.</p>
            </div>
            <button type="button" class="secondary-button" onclick="HubApp.go('/resources/omova-hub-recipes')">IR A RECETAS</button>
          </div>`
        : currentImport.validRows > 0 || hasInvalid
        ? `<div class="actions" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <button type="button" class="confirm-button" ${blockConfirm ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : ''} onclick="HubViewsHub.confirmImport(${currentImport.id})">CONFIRMAR IMPORTACIÓN</button>
            ${blockConfirm
              ? `<span style="padding:6px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.84rem;font-weight:600;">⚠ Bloqueado: corrige las ${currentImport.invalidRows} fila(s) con error antes de confirmar (Cambio #48).</span>`
              : hasInvalid
              ? `<span style="padding:6px 10px;border-radius:8px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:0.82rem;">En línea permite confirmar parcialmente aun con ${currentImport.invalidRows} fila(s) inválida(s).</span>`
              : ''}
          </div>`
        : '';

    const partsList = (db.derived && db.derived.numerosDeParte) || [];
    const detailHtml = selectedRow
      ? selectedRow.isOcf
        ? `<div class="panel">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <h2 style="margin:0;">Detalle fila ${selectedRow.rowNumber} · Producto Fibra / Resina (OCF)</h2>
              <span class="ocf-cat-badge ${ocf.getOcfCategoryBadgeClass(selectedRow.classification)}">${esc(selectedRow.classification)}</span>
            </div>
            <div class="detail-grid">
              <div class="detail-card">
                <h3>Ficha del producto OCF</h3>
                <ul class="detail-list">
                  <li><strong>ID Omova:</strong> ${esc(selectedRow.idOmova || '—')}</li>
                  <li><strong>Entidad fiscal:</strong> ${esc(selectedRow.entity || 'MOVO9710209P9')}</li>
                  ${selectedRow.description ? `<li><strong>Descripción:</strong> ${esc(selectedRow.description)}</li>` : ''}
                  <li><strong>Publicación ML:</strong> ${esc(selectedRow.pubMl || '—')}</li>
                  <li><strong>Categoría (Col. N):</strong> <span class="ocf-cat-badge ${ocf.getOcfCategoryBadgeClass(selectedRow.classification)}">${esc(selectedRow.classification)}</span></li>
                  <li><strong>${selectedRow.isOcfResina ? 'Tipo de resina (Col. O)' : 'Tejido (Col. O)'}:</strong> ${esc(selectedRow.brand || '—')}</li>
                  <li><strong>Color (Col. P):</strong> ${selectedRow.isOcfResina ? '— (no aplica en RESINA)' : esc(selectedRow.model || '—')}</li>
                  <li><strong>Medida (Cols. Q × R):</strong> ${selectedRow.isOcfResina ? '— (no aplica en RESINA)' : (selectedRow.largoCm && selectedRow.altoCm ? `<strong>${selectedRow.largoCm} × ${selectedRow.altoCm} cm</strong>` : '—')}</li>
                  ${!selectedRow.isOcfResina && selectedRow.fiberExpectedCm3 > 0
                    ? `<li><strong>Verificación Largo × Alto:</strong>
                        ${selectedRow.fiberMatch
                          ? `<span class="ocf-check-ok">${selectedRow.largoCm} × ${selectedRow.altoCm} = ${ocf.formatNumberSmart(selectedRow.fiberActualCm3)} cm³ ✓</span>`
                          : `<span class="ocf-check-warn">${selectedRow.largoCm} × ${selectedRow.altoCm} = ${ocf.formatNumberSmart(selectedRow.fiberExpectedCm3)} cm³ ≠ ${ocf.formatNumberSmart(selectedRow.fiberActualCm3)} cm³</span>`}
                      </li>`
                    : ''}
                  <li><strong>Precio lista:</strong> ${money(selectedRow.price)}</li>
                </ul>
              </div>
              <div class="detail-card">
                <h3>Desglose de receta a descontar</h3>
                <div class="recipe-raw">${esc(selectedRow.recipeRaw || 'Sin receta')}</div>
                <table class="inner-table">
                  <thead>
                    <tr><th>Código</th><th>Nombre</th><th>Cantidad</th><th>Unidad</th><th>Números de parte</th></tr>
                  </thead>
                  <tbody>
                    ${(selectedRow.components || []).length
                      ? selectedRow.components
                          .map((c) => {
                            const codeU = String(c.codigo || '').trim().toUpperCase();
                            const partObj = partsList.find((p) => String(p.np || '').toUpperCase() === codeU);
                            const specObj = ocf.PARTS_MAP[codeU];
                            const unit = ocf.getPartUnit(codeU, partsList);
                            const name = (partObj && partObj.desc) || (specObj && specObj.desc) || c.clave;
                            const statusBadge = partObj
                              ? (partObj.ocfCatalog ? '<span class="ocf-status-ok">✓ Alta OCF (demo)</span>' : '<span class="ocf-status-ok">✓ Existe</span>')
                              : '<span class="ocf-status-warn">Falta dar de alta</span>';
                            return `<tr>
                              <td><strong>${esc(c.codigo)}</strong></td>
                              <td>${esc(name)}</td>
                              <td><strong>${esc(ocf.formatNumberSmart(c.cantidad))}</strong></td>
                              <td><span class="ocf-unit-pill">${esc(ocf.unitShort(unit))}</span></td>
                              <td>${statusBadge}</td>
                            </tr>`;
                          })
                          .join('')
                      : '<tr><td colspan="5">Sin componentes detectados.</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>
          </div>`
        : `<div class="panel">
            <h2>Detalle fila ${selectedRow.rowNumber}</h2>
            <div class="detail-grid">
              <div class="detail-card">
                <h3>Cabecera</h3>
                <ul class="detail-list">
                  <li><strong>ID Omova:</strong> ${esc(selectedRow.idOmova || '—')}</li>
                  ${selectedRow.description ? `<li><strong>Descripción:</strong> ${esc(selectedRow.description)}</li>` : ''}
                  <li><strong>Publicación ML:</strong> ${esc(selectedRow.pubMl || '—')}</li>
                  <li><strong>ASIN:</strong> ${esc(selectedRow.asin || '—')}</li>
                  ${selectedRow.idWeb ? `<li><strong>ID Web AFZ:</strong> ${esc(selectedRow.idWeb)}</li>` : ''}
                  ${selectedRow.directo ? `<li><strong>Ref Directo:</strong> ${esc(selectedRow.directo)}</li>` : ''}
                  <li><strong>Clasificación:</strong> ${esc(selectedRow.classification || '—')}</li>
                  <li><strong>Transmisión:</strong> ${esc(selectedRow.transmission || '—')}</li>
                  <li><strong>Marca:</strong> ${esc(selectedRow.brand || '—')}</li>
                  <li><strong>Modelo:</strong> ${esc(selectedRow.model || '—')}</li>
                  <li><strong>Años:</strong> ${esc(selectedRow.years || '—')}</li>
                  <li><strong>Final producción:</strong> ${esc(selectedRow.endProduction || '—')}</li>
                  <li><strong>Volumen:</strong> ${esc(selectedRow.volume || '—')}</li>
                  <li><strong>Cilindros:</strong> ${esc(selectedRow.cylinders || '—')}</li>
                  <li><strong>Detalle cilindros:</strong> ${esc(selectedRow.cylDetail || '—')}</li>
                  <li><strong>Precio lista:</strong> ${money(selectedRow.price)}</li>
                </ul>
              </div>
              <div class="detail-card">
                <h3>Receta y componentes</h3>
                <div class="recipe-raw">${esc(selectedRow.recipeRaw || 'Sin receta')}</div>
                <table class="inner-table">
                  <thead>
                    <tr><th>Slot</th><th>Clave</th><th>Código</th><th>Cantidad</th></tr>
                  </thead>
                  <tbody>
                    ${(selectedRow.components || []).length
                      ? selectedRow.components
                          .map(
                            (c) => `<tr>
                              <td>${esc(c.slot)}</td>
                              <td>${esc(c.clave)}</td>
                              <td><strong>${esc(c.codigo)}</strong></td>
                              <td><strong>${esc(c.cantidad)}</strong>${c.pairedFrom ? ` <span class="nova-resource-badge green" title="Emparejado desde ${esc(c.pairedFrom)}" style="font-size:10px;padding:1px 6px;">emparejado</span>` : ''}</td>
                            </tr>`
                          )
                          .join('')
                      : '<tr><td colspan="4">Sin componentes detectados.</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>
          </div>`
      : '';

    // Con el switch apagado: la página tal como está en el HUB en línea
    if (!db.requestedChangesEnabled) {
      const sel = selectedRow;
      const btn = (on, label, fn) => `<button type="button" class="filter-button ${on ? 'active' : ''}" onclick="${fn}">${label}</button>`;
      const li = (label, value) => `<li><strong>${label}:</strong> ${esc(value || '—')}</li>`;
      const size = (r) => (r.largoCm && r.altoCm ? `${r.largoCm} × ${r.altoCm} cm` : '');
      const perPage = (list, value, fn) => `<select onchange="${fn}">${list.map((n) => `<option value="${n}" ${value === n ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
      const pager = (info, page, pages, fn) => `<div class="pagination"><span>${info}</span><div><button type="button" class="secondary-button" ${page <= 1 ? 'disabled' : ''} onclick="${fn}(${page - 1})">Anterior</button> <span>Página ${page} de ${pages}</span> <button type="button" class="secondary-button" ${page >= pages ? 'disabled' : ''} onclick="${fn}(${page + 1})">Siguiente</button></div></div>`;
      const ocfLine = hubState.hubLineFilter === 'ocf';
      const detail = !sel ? '' : `<div class="panel">
        <h2>Detalle fila ${sel.rowNumber}</h2>
        <div class="detail-grid">
          <div class="detail-card">
            <h3>Cabecera</h3>
            <ul class="detail-list">
              ${li('ID Omova', sel.idOmova)}${li('Publicación ML', sel.pubMl)}${li('ASIN', sel.asin)}${li('Clasificación', sel.classification)}${li('Transmisión', sel.transmission)}
              ${sel.isOcf
                ? li(sel.isOcfResina ? 'Tipo de resina' : 'Tejido', sel.brand) + (sel.isOcfResina ? '' : li('Color', sel.model) + li('Largo × Alto', size(sel)))
                : li('Marca', sel.brand) + li('Modelo', sel.model) + li('Años', sel.years)}
              ${li('Final producción', sel.endProduction)}${li('Volumen', sel.volume)}${li('Cilindros', sel.cylinders)}${li('Detalle cilindros', sel.cylDetail)}${li('Precio lista', sel.price)}
            </ul>
          </div>
          <div class="detail-card">
            <h3>Receta y componentes</h3>
            <div class="recipe-raw">${esc(sel.recipeRaw || '—')}</div>
            <table class="inner-table">
              <thead><tr><th>Slot</th><th>Clave</th><th>Código</th><th>Cantidad</th></tr></thead>
              <tbody>${(sel.components || []).map((c) => `<tr><td>${esc(c.slot)}</td><td>${esc(c.clave)}</td><td>${esc(c.codigo || '—')}</td><td>${esc(c.cantidad || '—')}</td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>`;
      return {
        scope: 'data-v-51158b52',
        html: `
        <div class="omova-page">
          <div class="toolbar">
            <div class="title-block"><h1>Omova Hub</h1> <p>Carga, valida, corrobora y confirma recetarios masivos.</p></div>
            <div class="toolbar-actions">
              ${(currentImport.issues || []).length ? `<a href="javascript:void(0)" class="secondary-button" onclick="HubViewsHub.downloadIssuesCsv(${currentImport.id})">DESCARGAR ISSUES</a>` : ''}
              <label class="upload-button"><input type="file" accept=".xlsx" onchange="HubViewsHub.handleUpload(this)"> <span>SUBIR ARCHIVO</span></label>
            </div>
          </div>
          ${hubState.message ? `<div class="message">${esc(hubState.message)}</div>` : ''}
          <div class="summary-grid">
            ${[['Total filas', currentImport.totalRows], ['Válidas', currentImport.validRows], ['Inválidas', currentImport.invalidRows], ['Con warning', currentImport.withWarningRows], ['Errores', currentImport.errorsCount], ['Warnings', currentImport.warningsCount], ['Estatus', currentImport.status]]
              .map(([l, v]) => `<div class="summary-card"><span>${l}</span> <strong>${esc(v)}</strong></div>`).join('')}
          </div>
          ${statusBanner.replace('<code>Recetas Omova Hub</code>', '`Recetas Omova Hub`')}
          <div class="panel">
            <div class="panel-header">
              <h2>Corroboración</h2>
              <div class="table-controls">
                <div class="filters">${[['all', 'Todas'], ['afz', 'Automotriz (AFZ)'], ['ocf', 'Fibra y Resina (OCF)']].map(([v, l]) => btn(hubState.hubLineFilter === v, l, `HubViewsHub.setHubLineFilter('${v}')`)).join('')}</div>
                <div class="filters">${[['all', 'Todas'], ['valid', 'Válidas'], ['invalid', 'Inválidas'], ['warning', 'Con warning']].map(([v, l]) => btn(hubState.rowFilter === v, l, `HubViewsHub.setRowFilter('${v}')`)).join('')}</div>
                <label class="per-page-control">Mostrar ${perPage([25, 50, 100], hubState.rowsPerPage, 'HubViewsHub.setRowsPerPage(this.value)')} filas</label>
              </div>
            </div>
            <table class="data-table">
              <thead><tr><th>Fila</th><th>ID Omova</th><th>Clasificación</th><th>Transmisión</th><th>${ocfLine ? 'Tejido / Resina' : 'Marca'}</th><th>${ocfLine ? 'Color' : 'Modelo'}</th><th>Precio</th><th>Componentes</th><th>Errores</th><th>Warnings</th><th>Estatus</th></tr></thead>
              <tbody>${pageRows.map((r) => `<tr class="${sel && sel.rowNumber === r.rowNumber ? 'selected' : ''}" onclick="HubViewsHub.selectRow(${r.rowNumber})">
                <td>${r.rowNumber}</td><td>${esc(r.idOmova || '—')}</td><td>${esc(r.classification || '—')}</td><td>${esc(r.transmission || '—')}</td><td>${esc(r.brand || '—')}</td>
                <td>${esc(r.model || '—')}${r.isOcf && size(r) ? `<small class="ocf-size">${size(r)}</small>` : ''}</td>
                <td>${esc(r.price || '—')}</td><td>${(r.components || []).length}</td><td>${r.errorsCount || 0}</td><td>${r.warningsCount || 0}</td>
                <td><span class="${r.status === 'OK' ? 'ok' : 'error'}">${r.status === 'OK' ? 'OK' : 'ERROR'}</span></td>
              </tr>`).join('')}</tbody>
            </table>
            ${filteredRows.length ? pager(`Mostrando ${startRow + 1}–${startRow + pageRows.length} de ${filteredRows.length} filas`, hubState.rowsPage, totalRowPages, 'HubViewsHub.setRowsPage') : ''}
          </div>
          ${detail}
          ${(currentImport.issues || []).length ? `<div class="panel">
            <div class="panel-header"><h2>Issues</h2><div class="filters">${[['all', 'Todos'], ['error', 'Errores'], ['warning', 'Warnings']].map(([v, l]) => btn(hubState.issueFilter === v, l, `HubViewsHub.setIssueFilter('${v}')`)).join('')}</div></div>
            <table class="data-table">
              <thead><tr><th>Fila</th><th>Severidad</th><th>Rule</th><th>Campo</th><th>Mensaje</th><th>Valor raw</th></tr></thead>
              <tbody>${filteredIssues.map((i) => `<tr><td>${i.row || '—'}</td><td><span class="${i.severity === 'warning' ? 'warning' : 'error'}">${esc(String(i.severity).toUpperCase())}</span></td><td>${esc(i.rule || '—')}</td><td>${esc(i.field || '—')}</td><td>${esc(i.message)}</td><td>${esc(i.raw || '—')}</td></tr>`).join('')}</tbody>
            </table>
          </div>` : ''}
          <div class="panel">
            <div class="panel-header"><h2>Historial de importaciones</h2><label class="per-page-control">Mostrar ${perPage([10, 25, 50, 100], hubState.importsPerPage, 'HubViewsHub.setImportsPerPage(this.value)')} por página</label></div>
            <table class="data-table">
              <thead><tr><th>ID</th><th>Archivo</th><th>Estatus</th><th>Válidas</th><th>Inválidas</th><th>Warnings</th><th>Creado</th><th></th></tr></thead>
              <tbody>${pageImports.map((m) => `<tr><td>${m.id}</td><td>${esc(m.fileName)}</td><td>${esc(m.status)}</td><td>${m.validRows}</td><td>${m.invalidRows}</td><td>${m.withWarningRows || 0}</td><td>${esc(m.createdAt)}</td><td><button type="button" class="link-button" onclick="HubViewsHub.selectImport(${m.id})">Ver</button></td></tr>`).join('')}</tbody>
            </table>
            ${imports.length ? pager(`Mostrando ${startImp + 1}–${startImp + pageImports.length} de ${imports.length} importaciones`, hubState.importsPage, totalImpPages, 'HubViewsHub.setImportsPage') : ''}
          </div>
        </div>`
      };
    }

    return {
      scope: 'data-v-51158b52',
      html: `
        <div class="omova-page">
          <div class="toolbar">
            <div class="title-block">
              <h1>Omova Hub</h1>
              <p>Carga, valida, corrobora y confirma recetarios masivos.</p>
            </div>
            <div class="toolbar-actions">
              ${(currentImport.issues || []).length ? `<a href="javascript:void(0)" class="secondary-button" onclick="HubViewsHub.downloadIssuesCsv(${currentImport.id})">DESCARGAR ISSUES</a>` : ''}
              <label class="upload-button">
                <span>SUBIR ARCHIVO</span>
                <input type="file" accept=".xlsx,.csv" onchange="HubViewsHub.handleUpload(this)">
              </label>
            </div>
          </div>

          ${hubState.message ? `<div class="message">${esc(hubState.message)}</div>` : ''}

          <div class="summary-grid">
            <div class="summary-card"><span>Total filas</span><strong>${currentImport.totalRows}</strong></div>
            <div class="summary-card"><span>Válidas</span><strong>${currentImport.validRows}</strong></div>
            <div class="summary-card"><span>Inválidas</span><strong>${currentImport.invalidRows}</strong></div>
            <div class="summary-card"><span>Con warning</span><strong>${currentImport.withWarningRows}</strong></div>
            <div class="summary-card"><span>Errores</span><strong>${currentImport.errorsCount}</strong></div>
            <div class="summary-card"><span>Warnings</span><strong>${currentImport.warningsCount}</strong></div>
            <div class="summary-card"><span>Estatus</span><strong>${esc(currentImport.status)}</strong></div>
          </div>

          ${statusBanner}

          ${renderOcfSpecPanel(db)}

          <div class="panel">
            <div class="panel-header">
              <h2>Corroboración</h2>
              <div class="table-controls">
                <div class="filters">
                  <button type="button" class="filter-button ${hubState.hubLineFilter === 'all' ? 'active' : ''}" onclick="HubViewsHub.setHubLineFilter('all')">Todas (${allRows.length})</button>
                  <button type="button" class="filter-button ${hubState.hubLineFilter === 'afz' ? 'active' : ''}" onclick="HubViewsHub.setHubLineFilter('afz')">Automotriz AFZ (${afzRowsCount})</button>
                  <button type="button" class="filter-button ${hubState.hubLineFilter === 'ocf' ? 'active' : ''}" onclick="HubViewsHub.setHubLineFilter('ocf')">Fibra y Resina OCF (${ocfRowsCount})</button>
                </div>
                ${hubState.hubLineFilter === 'ocf'
                  ? `<select class="ocf-cat-select" onchange="HubViewsHub.setHubOcfCat(this.value)">
                      <option value="">Todas las categorías OCF</option>
                      <option value="KIT FIBRA" ${hubState.hubOcfCat === 'KIT FIBRA' ? 'selected' : ''}>KIT FIBRA</option>
                      <option value="KIT FORRAR" ${hubState.hubOcfCat === 'KIT FORRAR' ? 'selected' : ''}>KIT FORRAR</option>
                      <option value="FIBRA" ${hubState.hubOcfCat === 'FIBRA' ? 'selected' : ''}>FIBRA</option>
                      <option value="RESINA" ${hubState.hubOcfCat === 'RESINA' ? 'selected' : ''}>RESINA</option>
                      <option value="FLAKES" ${hubState.hubOcfCat === 'FLAKES' ? 'selected' : ''}>+ FLAKES (todas)</option>
                      <option value="KIT FORRAR + FLAKES" ${hubState.hubOcfCat === 'KIT FORRAR + FLAKES' ? 'selected' : ''}>KIT FORRAR + FLAKES</option>
                      <option value="KIT FIBRA + FLAKES" ${hubState.hubOcfCat === 'KIT FIBRA + FLAKES' ? 'selected' : ''}>KIT FIBRA + FLAKES</option>
                      <option value="FIBRA + FLAKES" ${hubState.hubOcfCat === 'FIBRA + FLAKES' ? 'selected' : ''}>FIBRA + FLAKES</option>
                    </select>`
                  : ''}
                <div class="filters">
                  <button type="button" class="filter-button ${hubState.rowFilter === 'all' ? 'active' : ''}" onclick="HubViewsHub.setRowFilter('all')">Todas</button>
                  <button type="button" class="filter-button ${hubState.rowFilter === 'valid' ? 'active' : ''}" onclick="HubViewsHub.setRowFilter('valid')">Válidas</button>
                  <button type="button" class="filter-button ${hubState.rowFilter === 'invalid' ? 'active' : ''}" onclick="HubViewsHub.setRowFilter('invalid')">Inválidas</button>
                  <button type="button" class="filter-button ${hubState.rowFilter === 'warning' ? 'active' : ''}" onclick="HubViewsHub.setRowFilter('warning')">Con warning</button>
                </div>
                <label class="per-page-control">
                  <span>Mostrar</span>
                  <select onchange="HubViewsHub.setRowsPerPage(this.value)">
                    <option value="25" ${hubState.rowsPerPage === 25 ? 'selected' : ''}>25</option>
                    <option value="50" ${hubState.rowsPerPage === 50 ? 'selected' : ''}>50</option>
                    <option value="100" ${hubState.rowsPerPage === 100 ? 'selected' : ''}>100</option>
                  </select>
                  <span>filas</span>
                </label>
              </div>
            </div>

            <div class="omova-table-wrap">
              <table class="data-table">
                <thead>
                  ${hubState.hubLineFilter === 'ocf'
                    ? `<tr>
                        <th>Fila</th>
                        <th>ID Omova</th>
                        <th>Categoría</th>
                        <th>Tejido / Resina (O)</th>
                        <th>Color (P)</th>
                        <th>Medida (Q × R)</th>
                        <th>Descuento Fibra</th>
                        <th>Componentes</th>
                        <th>Errores</th>
                        <th>Warnings</th>
                        <th>Estatus</th>
                      </tr>`
                    : `<tr>
                        <th>Fila</th>
                        <th>ID Omova</th>
                        <th>Clasificación</th>
                        <th>Transmisión</th>
                        <th>Marca / Tejido</th>
                        <th>Modelo / Color</th>
                        <th>Precio</th>
                        <th>Componentes</th>
                        <th>Errores</th>
                        <th>Warnings</th>
                        <th>Estatus</th>
                      </tr>`}
                </thead>
                <tbody>
                  ${pageRows.length
                    ? pageRows
                        .map((r) =>
                          hubState.hubLineFilter === 'ocf'
                            ? `<tr class="${selectedRow && selectedRow.rowNumber === r.rowNumber ? 'selected' : ''}" onclick="HubViewsHub.selectRow(${r.rowNumber})">
                                <td>${r.rowNumber}</td>
                                <td><strong>${esc(r.idOmova)}</strong></td>
                                <td><span class="ocf-cat-badge ${ocf.getOcfCategoryBadgeClass(r.classification)}">${esc(r.classification)}</span></td>
                                <td>${esc(r.brand || '—')}</td>
                                <td>${r.isOcfResina ? '—' : esc(r.model || '—')}</td>
                                <td>${r.isOcfResina ? '—' : (r.largoCm && r.altoCm ? `<strong>${r.largoCm} × ${r.altoCm} cm</strong>` : '—')}</td>
                                <td>${r.isOcfResina ? '—' : (r.fiberActualCm3 ? `<strong>${ocf.formatNumberSmart(r.fiberActualCm3)} cm³</strong> <span class="ocf-calc-hint">(${r.largoCm}×${r.altoCm})</span>` : '—')}</td>
                                <td>${(r.components || []).length}</td>
                                <td>${r.errorsCount}</td>
                                <td>${r.warningsCount}</td>
                                <td class="${r.status === 'OK' ? 'ok' : 'error'}">${esc(r.status)}</td>
                              </tr>`
                            : `<tr class="${selectedRow && selectedRow.rowNumber === r.rowNumber ? 'selected' : ''}" onclick="HubViewsHub.selectRow(${r.rowNumber})">
                                <td>${r.rowNumber}</td>
                                <td><strong>${esc(r.idOmova)}</strong></td>
                                <td>${r.isOcf ? `<span class="ocf-cat-badge ${ocf.getOcfCategoryBadgeClass(r.classification)}">${esc(r.classification)}</span>` : esc(r.classification)}</td>
                                <td>${r.isOcf ? (r.isOcfResina ? '<span style="color:#94a3b8;">— (OCF)</span>' : `<span class="ocf-calc-hint">${r.largoCm} × ${r.altoCm} cm</span>`) : esc(r.transmission)}</td>
                                <td>${esc(r.brand)}</td>
                                <td>${esc(r.model || '—')}</td>
                                <td>${money(r.price)}</td>
                                <td>${(r.components || []).length}</td>
                                <td>${r.errorsCount}</td>
                                <td>${r.warningsCount}</td>
                                <td class="${r.status === 'OK' ? 'ok' : 'error'}">${esc(r.status)}</td>
                              </tr>`
                        )
                        .join('')
                    : '<tr><td colspan="11" style="text-align:center;color:#6b7280;padding:24px;">Sin filas para este filtro.</td></tr>'}
                </tbody>
              </table>
            </div>

            ${filteredRows.length > 0
              ? `<div class="pagination">
                  <span>Mostrando ${startRow + 1}–${Math.min(startRow + pageRows.length, filteredRows.length)} de ${filteredRows.length} filas</span>
                  <div>
                    <button type="button" class="secondary-button" ${hubState.rowsPage <= 1 ? 'disabled' : ''} onclick="HubViewsHub.setRowsPage(${hubState.rowsPage - 1})">Anterior</button>
                    <span>Página ${hubState.rowsPage} de ${totalRowPages}</span>
                    <button type="button" class="secondary-button" ${hubState.rowsPage >= totalRowPages ? 'disabled' : ''} onclick="HubViewsHub.setRowsPage(${hubState.rowsPage + 1})">Siguiente</button>
                  </div>
                </div>`
              : ''}
          </div>

          ${detailHtml}

          <div class="panel">
            <div class="panel-header">
              <h2>Issues</h2>
              <div class="filters">
                <button type="button" class="filter-button ${hubState.issueFilter === 'all' ? 'active' : ''}" onclick="HubViewsHub.setIssueFilter('all')">Todos</button>
                <button type="button" class="filter-button ${hubState.issueFilter === 'error' ? 'active' : ''}" onclick="HubViewsHub.setIssueFilter('error')">Errores</button>
                <button type="button" class="filter-button ${hubState.issueFilter === 'warning' ? 'active' : ''}" onclick="HubViewsHub.setIssueFilter('warning')">Warnings</button>
              </div>
            </div>
            <div class="omova-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Fila</th>
                    <th>Severidad</th>
                    <th>Rule</th>
                    <th>Campo</th>
                    <th>Mensaje</th>
                    <th>Valor raw</th>
                  </tr>
                </thead>
                <tbody>
                  ${pageIssues.length
                    ? pageIssues
                        .map(
                          (iss) => `<tr>
                            <td>${iss.row}</td>
                            <td class="${iss.severity === 'error' ? 'error' : 'warning'}">${esc(iss.severity)}</td>
                            <td><code>${esc(iss.rule)}</code></td>
                            <td>${esc(iss.field)}</td>
                            <td>${esc(iss.message)}</td>
                            <td>${esc(iss.raw || '—')}</td>
                          </tr>`
                        )
                        .join('')
                    : '<tr><td colspan="6" style="text-align:center;color:#6b7280;padding:24px;">Sin issues para este filtro.</td></tr>'}
                </tbody>
              </table>
            </div>
            ${filteredIssues.length > hubState.issuesPerPage
              ? `<div class="pagination">
                  <span>Mostrando ${startIssue + 1}–${Math.min(startIssue + pageIssues.length, filteredIssues.length)} de ${filteredIssues.length} issues</span>
                  <div>
                    <button type="button" class="secondary-button" ${hubState.issuesPage <= 1 ? 'disabled' : ''} onclick="HubViewsHub.setIssuesPage(${hubState.issuesPage - 1})">Anterior</button>
                    <span>Página ${hubState.issuesPage} de ${totalIssuePages}</span>
                    <button type="button" class="secondary-button" ${hubState.issuesPage >= totalIssuePages ? 'disabled' : ''} onclick="HubViewsHub.setIssuesPage(${hubState.issuesPage + 1})">Siguiente</button>
                  </div>
                </div>`
              : ''}
          </div>

          <div class="panel">
            <div class="panel-header">
              <h2>Historial de importaciones</h2>
              <label class="per-page-control">
                <span>Mostrar</span>
                <select onchange="HubViewsHub.setImportsPerPage(this.value)">
                  <option value="10" ${hubState.importsPerPage === 10 ? 'selected' : ''}>10</option>
                  <option value="25" ${hubState.importsPerPage === 25 ? 'selected' : ''}>25</option>
                  <option value="50" ${hubState.importsPerPage === 50 ? 'selected' : ''}>50</option>
                  <option value="100" ${hubState.importsPerPage === 100 ? 'selected' : ''}>100</option>
                </select>
                <span>por página</span>
              </label>
            </div>
            <div class="omova-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Archivo</th>
                    <th>Estatus</th>
                    <th>Válidas</th>
                    <th>Inválidas</th>
                    <th>Warnings</th>
                    <th>Creado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  ${pageImports
                    .map(
                      (imp) => `<tr class="${imp.id === currentImport.id ? 'selected' : ''}">
                        <td>${imp.id}</td>
                        <td><strong>${esc(imp.fileName)}</strong></td>
                        <td>${esc(imp.status)}</td>
                        <td>${imp.validRows}</td>
                        <td>${imp.invalidRows}</td>
                        <td>${imp.warningsCount}</td>
                        <td>${esc(imp.createdAt)}</td>
                        <td><button type="button" class="link-button" onclick="HubViewsHub.selectImport(${imp.id})">Ver</button></td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
            <div class="pagination">
              <span>Mostrando ${startImp + 1}–${Math.min(startImp + pageImports.length, imports.length)} de ${imports.length} importaciones</span>
              <div>
                <button type="button" class="secondary-button" ${hubState.importsPage <= 1 ? 'disabled' : ''} onclick="HubViewsHub.setImportsPage(${hubState.importsPage - 1})">Anterior</button>
                <span>Página ${hubState.importsPage} de ${totalImpPages}</span>
                <button type="button" class="secondary-button" ${hubState.importsPage >= totalImpPages ? 'disabled' : ''} onclick="HubViewsHub.setImportsPage(${hubState.importsPage + 1})">Siguiente</button>
              </div>
            </div>
          </div>
        </div>`
    };
  }

  // =========================================================================
  // 4. RECURSOS LARAVEL NOVA (4 Omova Hub + Usuarios + Roles + Permisos)
  // =========================================================================
  function getNovaResourceConfig(baseRoute, db) {
    const d = db.derived || {};
    if (baseRoute === '/resources/omova-hub-recipes') {
      const ocf = HubDB.ocf;
      const allRecs = d.recetas || [];
      const ocfCount = allRecs.filter((r) => ocf.isOcfRecipe(r)).length;
      const afzCount = allRecs.length - ocfCount;
      const filteredRecs = allRecs.filter((r) => {
        const isOcf = ocf.isOcfRecipe(r);
        if (hubState.novaLineFilter === 'ocf' && !isOcf) return false;
        if (hubState.novaLineFilter === 'afz' && isOcf) return false;
        if (hubState.novaLineFilter === 'ocf' && hubState.novaOcfCat) {
          const cls = String(r.Clasificación_Producto || '').toUpperCase();
          if (hubState.novaOcfCat === 'FLAKES') {
            if (!cls.includes('FLAKES')) return false;
          } else if (cls !== hubState.novaOcfCat) {
            return false;
          }
        }
        return true;
      });
      const isOcfView = hubState.novaLineFilter === 'ocf';
      return {
        key: 'recipes',
        title: 'Recetas Omova Hub',
        singular: 'Receta Omova Hub',
        createLabel: 'Crear Receta Omova Hub',
        recipeCounts: { all: allRecs.length, afz: afzCount, ocf: ocfCount },
        columns: isOcfView
          ? ['ID', 'ID Omova', 'Publicación ML', 'Categoría', 'Tejido / Resina', 'Color', 'Medida (Q × R)', 'Descuento Fibra', 'Componentes', 'Precio Lista']
          : ['ID', 'ID Omova', 'Publicación ML', 'ASIN Amazon', 'ID Web Afinazone', 'Directo', 'Clasificación', 'Transmisión', 'Marca Auto / Tejido OCF', 'Modelo Auto / Color OCF', 'Año Inicio / Largo cm', 'Año Final / Alto cm', 'Final Producción', 'Marca Aceite', 'Especificación Aceite', 'Precio Lista'],
        items: filteredRecs.map((r) => {
          const isOcf = ocf.isOcfRecipe(r);
          const cls = r.Clasificación_Producto || '—';
          const isResina = String(cls).trim().toUpperCase() === 'RESINA';
          const qCm = HubDB.num(r.Año_Inicio);
          const rCm = HubDB.num(r.Año_Final);
          const comps = HubDB.parseRecipeComponents(r.RECETA);
          const fibComp = comps.find((c) => /^OCF-\d+$/i.test(c.codigo));
          if (isOcfView) {
            return {
              id: r.id,
              raw: r,
              cells: [
                r.id,
                `<strong>${esc(r.ID_Omova)}</strong>`,
                esc(r['#_Publicación_ML'] || '—'),
                `<span class="ocf-cat-badge ${ocf.getOcfCategoryBadgeClass(cls)}">${esc(cls)}</span>`,
                `<strong>${esc(r.Marca_Auto || '—')}</strong>`,
                isResina ? '—' : esc(r.Modelo_Auto || '—'),
                isResina ? '—' : (qCm && rCm ? `<strong>${qCm} × ${rCm} cm</strong>` : '—'),
                isResina ? '—' : (fibComp ? `<strong>${ocf.formatNumberSmart(fibComp.cantidad)} cm³</strong> <span class="ocf-calc-hint">(${qCm}×${rCm})</span>` : '—'),
                comps.map((c) => `${esc(c.codigo)}: ${ocf.formatQtyWithUnit(c.cantidad, c.codigo, d.numerosDeParte)}`).join(' · ') || '—',
                money(HubDB.num(r.Precio_lista))
              ]
            };
          }
          return {
            id: r.id,
            raw: r,
            cells: [
              r.id,
              `<strong>${esc(r.ID_Omova)}</strong>`,
              esc(r['#_Publicación_ML'] || '—'),
              esc(r['#_ASIN_AMZ'] || '—'),
              esc(r.ID_Web_AFZ || r['#_UPC_Web_AFZ'] || '—'),
              esc(r.Directo || r['#_Ref_Directo'] || '—'),
              isOcf ? `<span class="ocf-cat-badge ${ocf.getOcfCategoryBadgeClass(cls)}">${esc(cls)}</span>` : esc(cls),
              isOcf ? (isResina ? '—' : `${qCm} × ${rCm} cm`) : esc(r.Transmisión || '—'),
              esc(r.Marca_Auto || '—'),
              esc(r.Modelo_Auto || '—'),
              esc(r.Año_Inicio || '—'),
              esc(r.Año_Final || '—'),
              esc(r.Final_Producción || '—'),
              esc(r.Marca_Aceite || '—'),
              esc(r.Especificación_Aceite || '—'),
              money(HubDB.num(r.Precio_lista))
            ]
          };
        })
      };
    }

    if (baseRoute === '/resources/omova-hub-recipe-components') {
      return {
        key: 'components',
        title: 'Componentes Omova Hub',
        singular: 'Componente Omova Hub',
        createLabel: 'Crear Componente Omova Hub',
        columns: ['ID', 'Receta', 'Slot', 'Índice Item', 'Clave Componente', 'Código Componente', 'Cantidad', 'Orden'],
        items: (d.componentes || []).map((c) => ({
          id: c.id,
          raw: c,
          cells: [c.id, `<strong>${esc(c.receta)}</strong>`, esc(c.slot), c.indice, esc(c.clave), `<strong>${esc(c.codigo)}</strong>`, esc(c.cantidad), c.orden]
        }))
      };
    }

    if (baseRoute === '/resources/omova-hub-import-errors') {
      return {
        key: 'errors',
        title: 'Errores Omova Hub',
        singular: 'Error Omova Hub',
        createLabel: 'Crear Error Omova Hub',
        columns: ['ID', 'Importación', 'Hoja', 'Fila', 'Severidad', 'Rule Code', 'Campo'],
        items: (d.hubErrors || []).map((e) => ({
          id: e.id,
          raw: e,
          cells: [e.id, `Importación #${e.importId}`, esc(e.sheet), e.row, `<span class="nova-resource-badge ${e.severity === 'error' ? 'red' : 'amber'}">${esc(e.severity)}</span>`, `<code>${esc(e.ruleCode)}</code>`, esc(e.field)]
        }))
      };
    }

    if (baseRoute === '/resources/omova-hub-imports') {
      return {
        key: 'imports',
        title: 'Importaciones Omova Hub',
        singular: 'Importación Omova Hub',
        createLabel: 'Crear Importación Omova Hub',
        columns: ['ID', 'Archivo', 'Estatus', 'Subido Por', 'Total Filas', 'Filas Válidas', 'Filas Inválidas', 'Finalizado'],
        items: (d.hubImports || []).map((i) => ({
          id: i.id,
          raw: i,
          cells: [i.id, `<strong>${esc(i.fileName)}</strong>`, `<span class="nova-resource-badge ${i.status === 'confirmed' ? 'green' : 'amber'}">${esc(i.status)}</span>`, esc(i.uploadedBy), i.totalRows, i.validRows, i.invalidRows, esc(i.finishedAt || '—')]
        }))
      };
    }

    if (baseRoute === '/resources/users') {
      return {
        key: 'users',
        title: 'Usuarios',
        singular: 'Usuario',
        createLabel: 'Crear Usuario',
        columns: ['ID', '', 'ALIAS', 'EMAIL', 'NOMBRE', 'PRIMER APELLIDO', 'SEGUNDO APELLIDO', 'Teléfono', 'Whatsapp', 'FECHA DE REGISTRO', 'DESCUENTO', 'Nivel', 'RFC', 'CURP', 'CODIGO POSTAL', 'CALLE', 'COLONIA', 'CIUDAD', 'LOCALIDAD', 'ESTADO', 'NUMERO EXTERIOR', 'NUMERO INTERIOR', 'REGIMEN', 'USO DE CFDI', 'FORMA DE PAGO', 'Sector', 'Agente', 'MÉTODO DE PAGO', 'CONDICION DE CREDITO'],
        items: (d.users || []).map((u) => ({
          id: u.id,
          raw: u,
          cells: [
            u.id,
            `<img src="https://secure.gravatar.com/avatar/3628b323eabcbf76e66baf61712fda51?size=64" class="rounded-full w-8 h-8" alt="${esc(u.alias)}">`,
            `<strong>${esc(u.alias)}</strong>`,
            esc(u.email),
            esc(u.nombre),
            esc(u.primerApellido),
            esc(u.segundoApellido),
            esc(u.telefono),
            esc(u.whatsapp),
            esc(u.fechaRegistro),
            esc(u.descuento),
            esc(u.nivel),
            esc(u.rfc),
            esc(u.curp),
            esc(u.cp),
            esc(u.calle),
            esc(u.colonia),
            esc(u.ciudad),
            esc(u.localidad),
            esc(u.estado),
            esc(u.numExt),
            esc(u.numInt),
            esc(u.regimen),
            esc(u.usoCfdi),
            esc(u.formaPago),
            esc(u.sector),
            esc(u.agente),
            esc(u.metodoPago),
            esc(u.credito)
          ]
        }))
      };
    }

    if (baseRoute === '/resources/roles') {
      return {
        key: 'roles',
        title: 'Roles',
        singular: 'Rol',
        createLabel: 'Crear Rol',
        columns: ['ID', 'Nombre', 'Nombre de guardia', 'Fecha de creación', 'Fecha de actualización', 'Permisos'],
        items: (d.roles || []).map((r) => ({
          id: r.id,
          raw: r,
          cells: [r.id, `<strong>${esc(r.name)}</strong>`, `<span class="nova-resource-badge">${esc(r.guard)}</span>`, esc(r.createdAt), esc(r.updatedAt), `<a href="#/resources/permissions" class="text-primary font-bold no-underline">Ver (${r.permissionsCount})</a>`]
        }))
      };
    }

    if (baseRoute === '/resources/permissions') {
      return {
        key: 'permissions',
        title: 'Permisos',
        singular: 'Permiso',
        createLabel: 'Crear Permiso',
        columns: ['ID', 'Nombre', 'Nombre de guardia', 'Fecha de creación', 'Fecha de actualización', 'Roles'],
        items: (d.permissions || []).map((p) => ({
          id: p.id,
          raw: p,
          cells: [p.id, `<code>${esc(p.name)}</code>`, `<span class="nova-resource-badge">${esc(p.guard)}</span>`, esc(p.createdAt), esc(p.updatedAt), `<a href="#/resources/roles" class="text-primary font-bold no-underline">Ver</a>`]
        }))
      };
    }

    return null;
  }

  function renderNovaResourceRoute(route, db) {
    const parts = route.split('/').filter(Boolean); // ['resources', 'slug', idOrNew?]
    const baseRoute = `/${parts[0]}/${parts[1]}`;
    const subId = parts[2] || '';
    const cfg = getNovaResourceConfig(baseRoute, db);
    if (!cfg) return renderReferenceView(route);

    // Vista detalle (/resources/{slug}/{id})
    if (subId && subId !== 'new') {
      const item = cfg.items.find((x) => String(x.id) === String(subId));
      if (!item) return renderNovaIndex(cfg, baseRoute);
      return renderNovaDetail(cfg, baseRoute, item, db);
    }

    // Vista creación (/resources/{slug}/new)
    if (subId === 'new') {
      return renderNovaCreate(cfg, baseRoute);
    }

    return renderNovaIndex(cfg, baseRoute);
  }

  function renderNovaIndex(cfg, baseRoute) {
    const sortSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="14" viewBox="0 0 8 14" class="ml-2 flex-no-shrink"><path class="fill-60" d="M1.707 4.707a1 1 0 0 1-1.414-1.414l3-3a1 1 0 0 1 1.414 0l3 3a1 1 0 0 1-1.414 1.414L4 2.414z"></path><path class="fill-60" d="M6.293 9.293a1 1 0 0 1 1.414 1.414l-3 3a1 1 0 0 1-1.414 0l-3-3a1 1 0 0 1 1.414-1.414L4 11.586z"></path></svg>';
    const q = hubState.novaQuery.trim().toLowerCase();
    const filtered = cfg.items.filter((it) => !q || it.cells.join(' ').toLowerCase().includes(q));
    const totalPages = Math.max(1, Math.ceil(filtered.length / hubState.novaPerPage));
    if (hubState.novaPage > totalPages) hubState.novaPage = totalPages;
    const start = (hubState.novaPage - 1) * hubState.novaPerPage;
    const pageItems = filtered.slice(start, start + hubState.novaPerPage);

    return `
      <div>
        <div class="mb-3"></div>
        <h1 class="mb-3 text-90 font-normal text-2xl">${esc(cfg.title)}</h1>
        <div class="flex">
          <div class="relative h-9 flex-no-shrink mb-6">
            ${searchSvg}
            <input id="nova-resource-search" type="search" placeholder="Buscar" value="${esc(hubState.novaQuery)}" class="appearance-none form-search w-search pl-search shadow" oninput="HubViewsHub.setNovaQuery(this.value)">
          </div>
          <div class="w-full flex items-center mb-6"><div class="flex-no-shrink ml-auto">
            <a href="#${baseRoute}/new" class="btn btn-default btn-primary no-underline">${esc(cfg.createLabel)}</a>
          </div></div>
        </div>

        <div class="card">
          ${HubDB.state.requestedChangesEnabled && cfg.key === 'recipes' && cfg.recipeCounts
            ? `<div class="ocf-nova-filterbar">
                <div class="ocf-segmented">
                  <button type="button" class="${hubState.novaLineFilter === 'all' ? 'active' : ''}" onclick="HubViewsHub.setNovaLineFilter('all')">Todas (${cfg.recipeCounts.all})</button>
                  <button type="button" class="${hubState.novaLineFilter === 'afz' ? 'active' : ''}" onclick="HubViewsHub.setNovaLineFilter('afz')">Automotriz (AFZ) (${cfg.recipeCounts.afz})</button>
                  <button type="button" class="${hubState.novaLineFilter === 'ocf' ? 'active' : ''}" onclick="HubViewsHub.setNovaLineFilter('ocf')">Fibra y Resina (OCF) (${cfg.recipeCounts.ocf})</button>
                </div>
                ${hubState.novaLineFilter === 'ocf'
                  ? `<select class="ocf-cat-select" onchange="HubViewsHub.setNovaOcfCat(this.value)">
                      <option value="">Todas las categorías OCF</option>
                      <option value="KIT FIBRA" ${hubState.novaOcfCat === 'KIT FIBRA' ? 'selected' : ''}>KIT FIBRA</option>
                      <option value="KIT FORRAR" ${hubState.novaOcfCat === 'KIT FORRAR' ? 'selected' : ''}>KIT FORRAR</option>
                      <option value="FIBRA" ${hubState.novaOcfCat === 'FIBRA' ? 'selected' : ''}>FIBRA</option>
                      <option value="RESINA" ${hubState.novaOcfCat === 'RESINA' ? 'selected' : ''}>RESINA</option>
                      <option value="FLAKES" ${hubState.novaOcfCat === 'FLAKES' ? 'selected' : ''}>+ FLAKES (todas)</option>
                      <option value="KIT FORRAR + FLAKES" ${hubState.novaOcfCat === 'KIT FORRAR + FLAKES' ? 'selected' : ''}>KIT FORRAR + FLAKES</option>
                      <option value="KIT FIBRA + FLAKES" ${hubState.novaOcfCat === 'KIT FIBRA + FLAKES' ? 'selected' : ''}>KIT FIBRA + FLAKES</option>
                      <option value="FIBRA + FLAKES" ${hubState.novaOcfCat === 'FIBRA + FLAKES' ? 'selected' : ''}>FIBRA + FLAKES</option>
                    </select>`
                  : ''}
              </div>`
            : ''}
          <div class="flex items-center py-3 border-b border-50">
            <div class="flex items-center px-3" dusk="select-all-dropdown">
              <input type="checkbox" class="checkbox mr-2" aria-label="Seleccionar todo">
              ${arrowDownSvg}
            </div>
            <div class="flex items-center ml-auto px-3" dusk="filter-selector">
              <div class="dropdown-trigger h-dropdown-trigger flex items-center cursor-pointer select-none bg-30 px-3 border-2 border-30 rounded">${filterSvg}${arrowDownSvg}</div>
            </div>
          </div>

          <div class="overflow-hidden overflow-x-auto relative">
            <table class="table w-full table-default" cellpadding="0" cellspacing="0">
              <thead>
                <tr>
                  <th class="w-16">&nbsp;</th>
                  ${cfg.columns.map((c) => `<th class="text-left"><span class="cursor-pointer inline-flex items-center">${esc(c)}${sortSvg}</span></th>`).join('')}
                  <th>&nbsp;</th>
                </tr>
              </thead>
              <tbody>
                ${pageItems.length
                  ? pageItems
                      .map(
                        (it) => `<tr>
                          <td class="w-16"><input type="checkbox" class="checkbox"></td>
                          ${it.cells.map((raw) => String(raw).replace(/^\s*<strong>([\s\S]*)<\/strong>\s*$/, '$1')).map((c, n) => `<td><div class="text-left">${n === 0 && !/^\s*</.test(String(c)) ? `<a href="#${baseRoute}/${it.id}" class="no-underline dim text-primary font-bold">${c}</a>` : /^\s*</.test(String(c)) ? c : `<span class="whitespace-no-wrap">${c}</span>`}</div></td>`).join('')}
                          <td class="td-fit text-right pr-6 align-middle">
                            <div class="inline-flex items-center">
                              <a href="#${baseRoute}/${it.id}" title="Ver" class="nova-icon-btn mr-2">${eyeSvg}</a>
                              <a href="#${baseRoute}/${it.id}" ${global.HubRoles?.simulating() ? 'hidden' : ''} title="Editar" class="nova-icon-btn mr-2">${editSvg}</a>
                              <button type="button" data-hub-permission="${cfg.key === 'recipes' ? 'recipeEdit' : 'unavailable'}" title="Eliminar" class="nova-icon-btn danger" onclick="HubViewsHub.deleteNova('${cfg.key}', '${it.id}')">${trashSvg}</button>
                            </div>
                          </td>
                        </tr>`
                      )
                      .join('')
                  : `<tr><td colspan="${cfg.columns.length + 2}" style="text-align:center;color:#64748b;padding:28px;">No se encontraron registros.</td></tr>`}
              </tbody>
            </table>
          </div>

          <div class="bg-20 rounded-b">
            <nav class="flex justify-between items-center">
              <button type="button" class="btn btn-link py-3 px-4 ${hubState.novaPage <= 1 ? 'text-80 opacity-50' : 'text-primary'}" ${hubState.novaPage <= 1 ? 'disabled' : ''} onclick="HubViewsHub.setNovaPage(${hubState.novaPage - 1})">Anterior</button>
              <span class="text-sm text-80 px-4">${filtered.length ? `${start + 1}-${start + pageItems.length} de ${filtered.length}` : '0-0 de 0'}</span>
              <button type="button" class="btn btn-link py-3 px-4 ${hubState.novaPage >= totalPages ? 'text-80 opacity-50' : 'text-primary'}" ${hubState.novaPage >= totalPages ? 'disabled' : ''} onclick="HubViewsHub.setNovaPage(${hubState.novaPage + 1})">Siguiente</button>
            </nav>
          </div>
        </div>
      </div>`;
  }

  function renderNovaDetail(cfg, baseRoute, item, db) {
    const raw = item.raw || {};
    const fields = [];
    if (cfg.key === 'recipes') {
      const ocf = HubDB.ocf;
      const comps = HubDB.parseRecipeComponents(raw.RECETA);
      const isOcf = ocf && ocf.isOcfRecipe(raw);
      const isResina = String(raw.Clasificación_Producto || '').trim().toUpperCase() === 'RESINA';
      const qCm = HubDB.num(raw.Año_Inicio);
      const rCm = HubDB.num(raw.Año_Final);
      const fibComp = comps.find((c) => /^OCF-\d+$/i.test(c.codigo));
      if (isOcf) {
        fields.push(
          ['ID', raw.id],
          ['ID Omova', raw.ID_Omova],
          ['Entidad Fiscal', raw.Entidad_Fiscal || 'MOVO9710209P9'],
          ['Descripción', raw.Descripción || '—'],
          ['Publicación ML', raw['#_Publicación_ML'] || '—'],
          ['URL OCF', raw.URL_OCF || raw.URL_Web_OCF || '—'],
          ['Categoría (Col. N)', raw.Clasificación_Producto || '—'],
          [isResina ? 'Tipo de Resina (Col. O)' : 'Tejido (Col. O)', raw.Marca_Auto || '—'],
          ['Color (Col. P)', isResina ? '— (no aplica en RESINA)' : (raw.Modelo_Auto || '—')],
          ['Medida (Cols. Q × R)', isResina ? '— (no aplica en RESINA)' : (qCm && rCm ? `${qCm} × ${rCm} cm` : '—')],
          ['Descuento Fibra', isResina ? '—' : (fibComp ? `${ocf.formatNumberSmart(fibComp.cantidad)} cm³ (${qCm} × ${rCm} ✓)` : '—')],
          ['Precio Lista', money(HubDB.num(raw.Precio_lista))]
        );
      } else {
        fields.push(
          ['ID', raw.id],
          ['ID Omova', raw.ID_Omova],
          ['Descripción', raw.Descripción || '—'],
          ['Publicación ML', raw['#_Publicación_ML'] || '—'],
          ['ASIN Amazon', raw['#_ASIN_AMZ'] || '—'],
          ['ID Web Afinazone', raw.ID_Web_AFZ || raw['#_UPC_Web_AFZ'] || '—'],
          ['Directo', raw.Directo || raw['#_Ref_Directo'] || '—'],
          ['URL OCF', raw.URL_OCF || raw.URL_Web_OCF || '—'],
          ['Clasificación', raw.Clasificación_Producto || '—'],
          ['Transmisión', raw.Transmisión || '—'],
          ['Marca Auto', raw.Marca_Auto || '—'],
          ['Modelo Auto', raw.Modelo_Auto || '—'],
          ['Año Inicio', raw.Año_Inicio || '—'],
          ['Año Final', raw.Año_Final || '—'],
          ['Final Producción', raw.Final_Producción || '—'],
          ['Volumen Cilindros', raw.Volumen_Cilindros || raw.Motor_Litros || '—'],
          ['Cantidad Cilindros', raw.Cantidad_Cilindros || raw.Cilindros || '—'],
          ['Detalle Cilindros', raw.Detalle_Cilindros || raw.Conf_Motor || '—'],
          ['Marca Aceite', raw.Marca_Aceite || '—'],
          ['Especificación Aceite', raw.Especificación_Aceite || '—'],
          ['Precio Lista', money(HubDB.num(raw.Precio_lista))]
        );
      }
      const rawKey = `rec_${raw.id}`;
      const isShown = !!hubState.revealedRaw[rawKey];
      return `
        <div>
          <div class="flex items-center justify-between mb-3">
            <h1 class="text-90 font-normal text-2xl">Detalle de ${esc(cfg.singular)}: ${esc(raw.ID_Omova)}</h1>
            <a href="#${baseRoute}" class="hub-btn-sm">← Volver</a>
          </div>
          <div class="card mb-6">
            ${fields.map(([k, v]) => `<div class="nova-detail-row"><div class="nova-detail-label">${esc(k)}</div><div class="nova-detail-val">${esc(v)}</div></div>`).join('')}
            <div class="nova-detail-row">
              <div class="nova-detail-label">Receta Raw</div>
              <div class="nova-detail-val">
                <button type="button" class="link-button font-bold text-primary" onclick="HubViewsHub.toggleRaw('${rawKey}')">${isShown ? 'Ocultar Contenido' : 'Mostrar Contenido'}</button>
                ${isShown ? `<pre style="background:#f8fafc;padding:12px;border-radius:8px;margin-top:8px;">${esc(raw.RECETA)}</pre>` : ''}
              </div>
            </div>
          </div>

          <div class="flex items-center justify-between mb-3">
            <h2 class="text-90 font-normal text-xl">Componentes</h2>
            <a href="#/resources/omova-hub-recipe-components/new" class="btn btn-default btn-primary no-underline">Crear Componente Omova Hub</a>
          </div>
          <div class="card">
            <div class="nova-table-scroll">
              <table class="table w-full">
                <thead><tr><th>Slot</th><th>Índice</th><th>Clave</th><th>Código</th><th>Cantidad</th><th>Unidad</th><th>Orden</th></tr></thead>
                <tbody>
                  ${comps.map((c) => {
                    const u = HubDB.ocf ? HubDB.ocf.unitShort(HubDB.ocf.getPartUnit(c.codigo, db.derived && db.derived.numerosDeParte)) : 'pza';
                    return `<tr><td>${esc(c.slot)}</td><td>${c.indice}</td><td>${esc(c.clave)}</td><td><strong>${esc(c.codigo)}</strong></td><td>${esc(HubDB.ocf ? HubDB.ocf.formatNumberSmart(c.cantidad) : c.cantidad)}</td><td><span class="ocf-unit-pill">${esc(u)}</span></td><td>${c.orden}</td></tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>`;
    }

    Object.keys(raw).forEach((k) => {
      if (k === 'rows' || k === 'issues' || k === 'rawRecipes') return;
      fields.push([k, raw[k]]);
    });
    return `
      <div>
        <div class="flex items-center justify-between mb-3">
          <h1 class="text-90 font-normal text-2xl">Detalle de ${esc(cfg.singular)} #${esc(item.id)}</h1>
          <a href="#${baseRoute}" class="hub-btn-sm">← Volver</a>
        </div>
        <div class="card">
          ${fields.map(([k, v]) => `<div class="nova-detail-row"><div class="nova-detail-label">${esc(k)}</div><div class="nova-detail-val">${esc(v)}</div></div>`).join('')}
        </div>
      </div>`;
  }

  function renderNovaCreate(cfg, baseRoute) {
    let fieldsHtml = '';
    if (cfg.key === 'recipes') {
      fieldsHtml = `
        <div class="nova-field-row"><label>ID Omova *</label><input id="nc-id-omova" required placeholder="Ej. KFT-0099 o cualquier clave alfanumérica"></div>
        <div class="nova-field-row"><label>Publicación ML</label><input id="nc-ml" placeholder="Ej. 1842905512 o X-TRAIL-2.5-15-16"></div>
        <div class="nova-field-row"><label>ASIN Amazon</label><input id="nc-asin" placeholder="Ej. B09X1KFT99"></div>
        <div class="nova-field-row"><label>Clasificación *</label><input id="nc-clas" required value="KAT"></div>
        <div class="nova-field-row"><label>Transmisión</label><input id="nc-trans" value="JF011E" placeholder="Opcional si la categoría es Aceite, Fibra o Fibra de carbono"></div>
        <div class="nova-field-row"><label>Marca Auto</label><input id="nc-marca" value="NISSAN" placeholder="Opcional si la categoría es Fibra de carbono"></div>
        <div class="nova-field-row"><label>Modelo Auto</label><input id="nc-modelo" value="SENTRA" placeholder="Opcional si la categoría es Fibra de carbono"></div>
        <div class="nova-field-row"><label>Precio Lista</label><input id="nc-precio" type="number" value="1490"></div>
        <div class="nova-field-row"><label>Receta (Componentes) *</label><input id="nc-receta" required value="OMF-006, 1 | OMJ-011, 1" placeholder="Ej. OMF-006, 1 | OMJ-011, 1 (Fibra de carbono: OM1, 1 | CF1, 1)"></div>`;
    } else if (cfg.key === 'users') {
      fieldsHtml = `
        <div class="nova-field-row"><label>Alias *</label><input id="nc-alias" required></div>
        <div class="nova-field-row"><label>Email *</label><input id="nc-email" type="email" required></div>
        <div class="nova-field-row"><label>Nombre *</label><input id="nc-nombre" required></div>
        <div class="nova-field-row"><label>Primer Apellido</label><input id="nc-ap1"></div>
        <div class="nova-field-row"><label>Rol</label><select id="nc-rol"><option>admin</option><option>Submaster</option><option>Contabilidad</option><option>Operador de inventario</option><option>Despachador</option></select></div>`;
    } else {
      fieldsHtml = `
        <div class="nova-field-row"><label>Nombre *</label><input id="nc-name" required></div>
        <div class="nova-field-row"><label>Nombre de guardia</label><input id="nc-guard" value="web"></div>`;
    }

    return `
      <div>
        <div class="flex items-center justify-between mb-3">
          <h1 class="text-90 font-normal text-2xl">${esc(cfg.createLabel)}</h1>
          <a href="#${baseRoute}" class="hub-btn-sm">Cancelar</a>
        </div>
        <form class="card" onsubmit="event.preventDefault(); HubViewsHub.submitNovaCreate('${cfg.key}', '${baseRoute}');">
          <div class="nova-field-group">${fieldsHtml}</div>
          <div class="bg-20 px-6 py-3 flex justify-end gap-3">
            <a href="#${baseRoute}" class="hub-btn-sm">Cancelar</a>
            <button type="submit" class="btn btn-default btn-primary">${esc(cfg.createLabel)}</button>
          </div>
        </form>
      </div>`;
  }

  // ---------- Handlers públicos del módulo HUB ----------
  const HubViewsHub = {
    selectImport(id) {
      hubState.selectedImportId = id;
      hubState.selectedRowNumber = null;
      hubState.rowsPage = 1;
      hubState.issuesPage = 1;
      hubState.message = '';
      HubApp.render();
    },
    selectRow(rowNumber) {
      hubState.selectedRowNumber = rowNumber;
      HubApp.render();
    },
    selectRowByIdOmova(idOmova) {
      const target = String(idOmova || '').trim().toUpperCase();
      hubState.hubLineFilter = 'all';
      hubState.rowFilter = 'all';
      hubState.rowsSearch = '';
      const imports = (HubDB.state.derived && HubDB.state.derived.hubImports) || [];
      const imp = imports.find((i) => i.id === hubState.selectedImportId) || imports[0];
      if (imp && Array.isArray(imp.rows)) {
        const idx = imp.rows.findIndex((r) => String(r.idOmova || '').trim().toUpperCase() === target);
        if (idx !== -1) {
          hubState.selectedRowNumber = imp.rows[idx].rowNumber;
          hubState.rowsPage = Math.floor(idx / hubState.rowsPerPage) + 1;
        }
      }
      HubApp.render();
    },
    setRowFilter(f) {
      hubState.rowFilter = f;
      hubState.rowsPage = 1;
      HubApp.render();
    },
    setHubLineFilter(f) {
      hubState.hubLineFilter = f;
      if (f !== 'ocf') hubState.hubOcfCat = '';
      hubState.rowsPage = 1;
      hubState.selectedRowNumber = null;
      HubApp.render();
    },
    setHubOcfCat(cat) {
      hubState.hubOcfCat = cat;
      hubState.rowsPage = 1;
      hubState.selectedRowNumber = null;
      HubApp.render();
    },
    toggleOcfSpec() {
      hubState.ocfSpecOpen = !hubState.ocfSpecOpen;
      HubApp.render();
    },
    setOcfSpecTab(tab) {
      hubState.ocfSpecTab = tab;
      hubState.ocfSpecOpen = true;
      HubApp.render();
    },
    setNovaLineFilter(f) {
      hubState.novaLineFilter = f;
      if (f !== 'ocf') hubState.novaOcfCat = '';
      hubState.novaPage = 1;
      HubApp.render();
    },
    setNovaOcfCat(cat) {
      hubState.novaOcfCat = cat;
      hubState.novaPage = 1;
      HubApp.render();
    },
    setRowsPerPage(val) {
      hubState.rowsPerPage = Number(val) || 25;
      hubState.rowsPage = 1;
      HubApp.render();
    },
    setRowsPage(p) {
      hubState.rowsPage = Math.max(1, p);
      HubApp.render();
    },
    setIssueFilter(f) {
      hubState.issueFilter = f;
      hubState.issuesPage = 1;
      HubApp.render();
    },
    setIssuesPage(p) {
      hubState.issuesPage = Math.max(1, p);
      HubApp.render();
    },
    setImportsPerPage(val) {
      hubState.importsPerPage = Number(val) || 10;
      hubState.importsPage = 1;
      HubApp.render();
    },
    setImportsPage(p) {
      hubState.importsPage = Math.max(1, p);
      HubApp.render();
    },
    handleUpload(input) {
      const file = input && input.files && input.files[0];
      if (!file) return;
      if (typeof XLSX === 'undefined') {
        hubState.message = 'No se pudo cargar el lector de Excel en este momento.';
        HubApp.render();
        return;
      }
      const generation = global.HubRoles?.generation();
      const reader = new FileReader();
      reader.onload = function (e) {
        if (generation !== global.HubRoles?.generation()) return;
        try {
          const wb = XLSX.read(e.target.result, { type: 'array' });
          const sheetName = wb.SheetNames.includes('OMOVA HUB') ? 'OMOVA HUB' : wb.SheetNames[0];
          const json = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
          if (!json.length) {
            hubState.message = `El archivo ${file.name} no contiene filas.`;
            HubApp.render();
            return;
          }
          const imp = HubDB.actions.uploadHubImport(file.name, json);
          if (!imp || imp.ok === false) return;
          hubState.selectedImportId = imp.id;
          hubState.selectedRowNumber = null;
          hubState.rowsPage = 1;
          hubState.message = `Archivo "${file.name}" validado: ${imp.validRows} válidas, ${imp.invalidRows} inválidas, ${imp.warningsCount} warnings.`;
          HubApp.render();
        } catch (err) {
          hubState.message = `Error al leer ${file.name}: ${err.message}`;
          HubApp.render();
        }
      };
      reader.readAsArrayBuffer(file);
    },
    confirmImport(id) {
      const res = HubDB.actions.confirmHubImport(id);
      if (res === true) {
        hubState.message = 'Importación confirmada correctamente. Redirigiendo a Recetas Omova Hub…';
        HubApp.render();
        setTimeout(() => HubApp.go('/resources/omova-hub-recipes'), 900);
      } else if (res && res.ok === false && res.error) {
        hubState.message = `⚠ ${res.error}`;
        HubApp.render();
      }
    },
    downloadIssuesCsv(id) {
      const imp = (HubDB.state.derived.hubImports || []).find((x) => x.id === id);
      if (!imp || !(imp.issues || []).length) return;
      const lines = ['Fila,Severidad,Rule,Campo,Mensaje,Valor_raw'];
      imp.issues.forEach((iss) => {
        lines.push([iss.row, iss.severity, iss.rule, iss.field, iss.message, iss.raw].map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(','));
      });
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `issues-importacion-${id}.csv`;
      a.click();
    },
    setNovaQuery(q) {
      hubState.novaQuery = q;
      hubState.novaPage = 1;
      HubApp.render();
    },
    setNovaPage(p) {
      hubState.novaPage = Math.max(1, p);
      HubApp.render();
    },
    toggleRaw(key) {
      hubState.revealedRaw[key] = !hubState.revealedRaw[key];
      HubApp.render();
    },
    deleteNova(key, id) {
      HubDB.actions.deleteNovaRecord(key, id);
    },
    submitNovaCreate(key, baseRoute) {
      if (key === 'recipes') {
        HubDB.actions.createNovaRecord('recipes', {
          ID_Omova: document.getElementById('nc-id-omova').value.trim(),
          Entidad_Fiscal: 'MOVO9710209P9',
          '#_Publicación_ML': document.getElementById('nc-ml').value.trim(),
          '#_ASIN_AMZ': document.getElementById('nc-asin').value.trim(),
          Clasificación_Producto: document.getElementById('nc-clas').value.trim(),
          Transmisión: document.getElementById('nc-trans').value.trim(),
          Marca_Auto: document.getElementById('nc-marca').value.trim(),
          Modelo_Auto: document.getElementById('nc-modelo').value.trim(),
          Precio_lista: document.getElementById('nc-precio').value,
          RECETA: document.getElementById('nc-receta').value.trim()
        });
      } else if (key === 'users') {
        HubDB.actions.createNovaRecord('users', {
          alias: document.getElementById('nc-alias').value.trim(),
          email: document.getElementById('nc-email').value.trim(),
          nombre: document.getElementById('nc-nombre').value.trim(),
          primerApellido: document.getElementById('nc-ap1').value.trim(),
          segundoApellido: '—',
          rol: document.getElementById('nc-rol').value,
          activo: 'Activo'
        });
      } else {
        HubDB.actions.createNovaRecord(key, {
          name: document.getElementById('nc-name').value.trim(),
          guard: document.getElementById('nc-guard').value.trim() || 'web',
          roles: 'admin'
        });
      }
      HubApp.go(baseRoute);
    }
  };

  global.HubViewsHub = Object.assign(HubViewsHub, {
    esc,
    money,
    renderDashboard,
    renderReferenceView,
    renderOmovaHubTool,
    renderNovaResourceRoute
  });
})(window);
