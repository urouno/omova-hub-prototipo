// Renderizador fiel de todas las pantallas inherentes a Omova HUB
// Usa exactamente las clases reales capturadas de Omova HUB + Laravel Nova

(function (global) {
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

  const searchSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" class="fill-current absolute search-icon-center ml-3 text-70"><path fill-rule="nonzero" d="M14.32 12.906l5.387 5.387a1 1 0 0 1-1.414 1.414l-5.387-5.387a8 8 0 1 1 1.414-1.414zM8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12z"></path></svg>';

  // Estampa el atributo data-v-* para que los estilos reales scoped de Vue en hub-real.css apliquen 1:1
  function stampScope(rootEl, attr) {
    if (!rootEl || !attr) return;
    rootEl.setAttribute(attr, '');
    rootEl.querySelectorAll('*').forEach((el) => el.setAttribute(attr, ''));
  }

  function showModal(title, bodyHtml) {
    const existing = document.getElementById('hub-modal-root');
    if (existing) existing.remove();
    const wrap = document.createElement('div');
    wrap.id = 'hub-modal-root';
    wrap.className = 'hub-modal-backdrop';
    wrap.innerHTML = `
      <div class="hub-modal-card" role="dialog" aria-modal="true">
        <div class="hub-modal-header">
          <h3>${esc(title)}</h3>
          <button type="button" class="hub-modal-close" id="hub-modal-close-btn">Cerrar ✕</button>
        </div>
        <div>${bodyHtml}</div>
      </div>`;
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) wrap.remove();
    });
    document.body.appendChild(wrap);
    document.getElementById('hub-modal-close-btn').onclick = () => wrap.remove();
  }

  function connectionBannerHtml(db) {
    if (db.status === 'connected') return '';
    if (db.status === 'loading') {
      return `<div class="hub-alert-banner">
        <div><strong>Cargando base de datos desde Google Sheets…</strong> Leyendo las 8 pestañas configuradas.</div>
      </div>`;
    }
    return `<div class="hub-alert-banner">
      <div>
        <strong>Base de datos de Google Sheets pendiente de acceso público de lectura.</strong><br>
        Abre la hoja de cálculo y haz clic en <b>Compartir → Cualquier persona con el enlace (Lector)</b>, luego presiona <b>Recargar datos</b>.
      </div>
      <div class="hub-alert-actions">
        <a class="hub-btn-sm" href="${esc(HubDB.getSheetUrl())}" target="_blank" rel="noopener">Abrir Google Sheet ↗</a>
        <button type="button" class="hub-btn-sm primary" onclick="HubApp.reloadSheets()">↻ Recargar datos</button>
        <button type="button" class="hub-btn-sm" onclick="HubApp.openSheetsConfig()">Cambiar ID</button>
      </div>
    </div>`;
  }

  function emptyRow(colspan, msg) {
    return `<tr><td colspan="${colspan}" class="hub-empty-state">${esc(msg || 'Sin registros cargados desde Google Sheets.')}</td></tr>`;
  }

  // =========================================================================
  // 0. PANEL DE CONTROL (Resumen del HUB)
  // =========================================================================
  function renderDashboard(db) {
    const d = db.derived || {};
    const partes = (d.numerosDeParte || []).length;
    const recetas = (d.recetas || []).length;
    const ordenes = (d.ordenes || []).length;
    const ventas = (d.ventas || []).length;
    const usuarios = (d.usuarios || []).length;
    const roles = (d.roles || []).length;
    const azTotal = (d.existencias || []).reduce((a, b) => a + (b.AZ || 0), 0);

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Panel de Control · Omova HUB</h1>
            <p>Prototipo visual fiel conectado en vivo a Google Sheets (sin datos fijos en el código).</p>
          </div>
          <div class="header-actions">
            <a class="hub-btn-sm" href="${esc(HubDB.getSheetUrl())}" target="_blank" rel="noopener">Abrir base en Google Sheets ↗</a>
            <button type="button" class="upload" onclick="HubApp.reloadSheets()">↻ Sincronizar Sheets</button>
          </div>
        </header>

        <section class="summary-grid">
          <article class="summary-card" style="cursor:pointer" onclick="HubApp.go('/inventario/numeros-de-parte')">
            <small>NÚMEROS DE PARTE</small>
            <strong>${partes}</strong>
            <span>Catálogo oficial en Sheets</span>
          </article>
          <article class="summary-card" style="cursor:pointer" onclick="HubApp.go('/inventario/existencias')">
            <small>EXISTENCIAS AZ</small>
            <strong>${azTotal.toLocaleString('es-MX')}</strong>
            <span>Piezas disponibles en almacén principal</span>
          </article>
          <article class="summary-card" style="cursor:pointer" onclick="HubApp.go('/omova-hub')">
            <small>RECETAS OMOVA HUB</small>
            <strong>${recetas}</strong>
            <span>Publicaciones y kits activos</span>
          </article>
          <article class="summary-card" style="cursor:pointer" onclick="HubApp.go('/ventas/surtido')">
            <small>VENTAS EN PANEL</small>
            <strong>${ventas}</strong>
            <span>Órdenes para surtido y revisión</span>
          </article>
        </section>

        <section class="catalog-card" style="margin-top:1.25rem;padding:1.25rem;">
          <h2 style="margin:0 0 0.75rem 0;font-size:1.05rem;font-weight:800;color:#1e293b;">Accesos rápidos del HUB</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:0.75rem;">
            <button class="hub-btn-sm" style="justify-content:space-between;padding:0.75rem;" onclick="HubApp.go('/inventario/entidades-fiscales')"><span>Listados base (4 pestañas)</span><span>→</span></button>
            <button class="hub-btn-sm" style="justify-content:space-between;padding:0.75rem;" onclick="HubApp.go('/inventario/ordenes-de-compra')"><span>Órdenes y releases (${ordenes})</span><span>→</span></button>
            <button class="hub-btn-sm" style="justify-content:space-between;padding:0.75rem;" onclick="HubApp.go('/inventario/recepcion-de-material')"><span>Recepción e Ingresos</span><span>→</span></button>
            <button class="hub-btn-sm" style="justify-content:space-between;padding:0.75rem;" onclick="HubApp.go('/ventas/cargar')"><span>Carga de ventas diarias</span><span>→</span></button>
            <button class="hub-btn-sm" style="justify-content:space-between;padding:0.75rem;" onclick="HubApp.go('/resources/users')"><span>Usuarios (${usuarios})</span><span>→</span></button>
            <button class="hub-btn-sm" style="justify-content:space-between;padding:0.75rem;" onclick="HubApp.go('/resources/roles')"><span>Roles y Permisos (${roles})</span><span>→</span></button>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 1. OMOVA HUB TOOL (/omova-hub)
  // =========================================================================
  function renderOmovaHubTool(db) {
    const recetas = (db.derived && db.derived.recetas) || [];
    const pick = HubDB.pick;

    const rowsHtml = recetas.length
      ? recetas
          .map((r, i) => {
            const comps = (pick(r, ['RECETA']) || '')
              .split(/\||\n/)
              .filter(Boolean).length;
            return `<tr>
              <td>${i + 2}</td>
              <td><strong>${esc(pick(r, ['ID_Omova']))}</strong></td>
              <td>${esc(pick(r, ['Clasificación_Producto']))}</td>
              <td>${esc(pick(r, ['Transmisión']))}</td>
              <td>${esc(pick(r, ['Marca_Auto']))}</td>
              <td>${esc(pick(r, ['Modelo_Auto']))}</td>
              <td>${money(HubDB.num(pick(r, ['Precio_lista'])))}</td>
              <td>${comps} componentes</td>
              <td><span class="nova-resource-badge green">Válida</span></td>
            </tr>`;
          })
          .join('')
      : emptyRow(9, 'Sin recetas cargadas en la pestaña Recetario_OMOVA_HUB.');

    return {
      scope: 'data-v-9aff52a8',
      html: `
      <div class="omova-page">
        <div class="toolbar">
          <div class="title-block">
            <h1>Omova Hub</h1>
            <p>Carga, valida, corrobora y confirma recetarios masivos.</p>
          </div>
          <div class="toolbar-actions">
            <button type="button" class="secondary-button" onclick="HubApp.go('/resources/omova-hub-recipes')">IR A RECETAS</button>
            <label class="upload-button" onclick="HubApp.openSheetsConfig()">
              <span>SUBIR ARCHIVO / SHEETS</span>
            </label>
          </div>
        </div>

        <div class="summary-grid">
          <div class="summary-card"><span>Total filas</span><strong>${recetas.length}</strong></div>
          <div class="summary-card"><span>Válidas</span><strong>${recetas.length}</strong></div>
          <div class="summary-card"><span>Inválidas</span><strong>0</strong></div>
          <div class="summary-card"><span>Con warning</span><strong>0</strong></div>
          <div class="summary-card"><span>Errores</span><strong>0</strong></div>
          <div class="summary-card"><span>Warnings</span><strong>0</strong></div>
          <div class="summary-card"><span>Estatus</span><strong>${db.status === 'connected' ? 'confirmed' : 'pendiente'}</strong></div>
        </div>

        <div class="panel success-panel">
          <div>
            <h2>Importación confirmada</h2>
            <p>Datos sincronizados desde la pestaña <strong>Recetario_OMOVA_HUB</strong> en Google Sheets.</p>
          </div>
          <button type="button" class="confirm-button" onclick="HubApp.reloadSheets()">ACTUALIZAR DESDE SHEETS</button>
        </div>

        <div class="panel">
          <div class="table-toolbar" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem;">
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="secondary-button">Todas (${recetas.length})</button>
              <button type="button" class="hub-btn-sm">Válidas (${recetas.length})</button>
              <button type="button" class="hub-btn-sm">Inválidas (0)</button>
              <button type="button" class="hub-btn-sm">Con warning (0)</button>
            </div>
          </div>
          <div class="nova-table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Fila</th>
                  <th>ID Omova</th>
                  <th>Clasificación</th>
                  <th>Transmisión</th>
                  <th>Marca</th>
                  <th>Modelo</th>
                  <th>Precio</th>
                  <th>Componentes</th>
                  <th>Estatus</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      </div>`
    };
  }

  // =========================================================================
  // 2. LISTADOS BASE (/inventario/entidades-fiscales) — 4 Sub-tabs
  // =========================================================================
  let listadosTab = 'Entidades fiscales';
  function renderListadosBase(db) {
    const all = (db.derived && db.derived.listados) || [];
    const pick = HubDB.pick;
    const tabs = ['Entidades fiscales', 'Proveedores', 'Almacenes', 'Números de importación'];
    const filtered = all.filter((r) => (pick(r, ['Tipo']) || '').toLowerCase() === listadosTab.toLowerCase());

    const placeholders = {
      'Entidades fiscales': ['RFC (12 o 13 caracteres)', 'Nombre o razón social', ['Entidad propia', 'Cliente', 'Proveedor']],
      Proveedores: ['Clave proveedor', 'Razón social del proveedor', ['Nacional', 'Internacional']],
      Almacenes: ['Clave almacén (ej. AZ, FULL)', 'Nombre del almacén', ['Principal', 'Fulfillment', 'Devoluciones']],
      'Números de importación': ['Clave (ej. 6TH, 7TH)', 'Descripción / Pedimento', ['Marítima', 'Aérea', 'Terrestre']]
    }[listadosTab];

    const colHeaders = {
      'Entidades fiscales': ['RFC', 'NOMBRE / RAZÓN SOCIAL', 'RELACIÓN', 'ESTADO'],
      Proveedores: ['CLAVE', 'PROVEEDOR', 'TIPO', 'ESTADO'],
      Almacenes: ['CLAVE', 'ALMACÉN', 'TIPO', 'ESTADO'],
      'Números de importación': ['IMPORTACIÓN', 'DESCRIPCIÓN / PEDIMENTO', 'VÍA', 'ESTADO']
    }[listadosTab];

    const rowsHtml = filtered.length
      ? filtered
          .map(
            (r) => `<tr>
            <td><strong>${esc(pick(r, ['Clave_RFC']))}</strong></td>
            <td><span>${esc(pick(r, ['Nombre_Razon_Social']))}</span></td>
            <td><span>${esc(pick(r, ['Relacion_Tipo']))}</span></td>
            <td><span class="entity-status">${esc((pick(r, ['Estado']) || 'ACTIVO').toUpperCase())}</span></td>
            <td class="entity-actions">
              <button type="button" onclick="HubApp.openSheetHint('Listados_base')">Editar</button>
              <button type="button" onclick="HubApp.openSheetHint('Listados_base')">Inactivar</button>
              <button type="button" class="delete-record" onclick="HubApp.openSheetHint('Listados_base')">Eliminar</button>
            </td>
          </tr>`
          )
          .join('')
      : emptyRow(5, `Sin registros en Listados_base para "${listadosTab}".`);

    return `
      <main class="inventory-page fiscal-entities-page">
        <header class="catalog-header">
          <div>
            <h1>Listados base</h1>
            <p>Catálogos oficiales que alimentan los demás paneles.</p>
          </div>
        </header>
        <div class="base-listing-tabs">
          ${tabs
            .map(
              (t) =>
                `<button type="button" class="${t === listadosTab ? 'active' : ''}" onclick="HubViews.setListadosTab('${esc(t)}')">${esc(t)}</button>`
            )
            .join('')}
        </div>
        <section class="catalog-card fiscal-entities-card">
          <form class="supplier-form" onsubmit="event.preventDefault();HubApp.openSheetHint('Listados_base');">
            <input placeholder="${esc(placeholders[0])}" required>
            <input placeholder="${esc(placeholders[1])}" required>
            <select>${placeholders[2].map((o) => `<option>${esc(o)}</option>`).join('')}</select>
            <button type="submit" class="upload">Agregar</button>
          </form>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>${colHeaders[0]}</th>
                  <th>${colHeaders[1]}</th>
                  <th>${colHeaders[2]}</th>
                  <th>${colHeaders[3]}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 3. NÚMEROS DE PARTE (/inventario/numeros-de-parte)
  // =========================================================================
  let partsQuery = '';
  let partsCat = '';
  function renderNumerosDeParte(db) {
    const all = (db.derived && db.derived.numerosDeParte) || [];
    const cats = [...new Set(all.map((p) => p.cat).filter(Boolean))].sort();
    const list = all.filter((p) => {
      const q = partsQuery.toLowerCase();
      const matchQ = !q || p.np.toLowerCase().includes(q) || p.oem.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q);
      const matchC = !partsCat || p.cat === partsCat;
      return matchQ && matchC;
    });

    const rowsHtml = list.length
      ? list
          .map(
            (p) => `<tr>
            <td><strong>${esc(p.np)}</strong></td>
            <td>${esc(p.oem)}</td>
            <td>${esc(p.desc)}</td>
            <td>${esc(p.cat)}</td>
            <td>${esc(p.unidad)}</td>
            <td><strong>${p.existencia.toLocaleString('es-MX')}</strong></td>
            <td>${esc(p.r1)}</td>
            <td>${esc(p.r3)}</td>
            <td>${esc(p.r6)}</td>
            <td>${esc(p.r12)}</td>
            <td class="row-actions">
              <button type="button" onclick="HubViews.showPartDetail('${esc(p.np)}')">Detalle</button>
              <button type="button" onclick="HubApp.openSheetHint('Numeros_de_parte')">Editar</button>
            </td>
          </tr>`
          )
          .join('')
      : emptyRow(11, 'Sin números de parte que coincidan con el filtro.');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Números de parte</h1>
            <p>Base oficial de claves operativas.</p>
          </div>
          <div class="header-actions">
            <button type="button" onclick="HubViews.exportCsv('Numeros_de_parte')">${downloadSvg}Descargar XLSX / CSV</button>
            <button type="button" class="upload" onclick="HubApp.openSheetHint('Numeros_de_parte')">↑ Subir archivo</button>
            <button type="button" class="upload" onclick="HubApp.openSheetHint('Numeros_de_parte')">＋ Nuevo número de parte</button>
          </div>
        </header>
        <section class="catalog-card">
          <div class="catalog-controls">
            <input type="search" class="catalog-search" placeholder="Buscar por clave, OEM o descripción" value="${esc(partsQuery)}" oninput="HubViews.setPartsQuery(this.value)">
            <select onchange="HubViews.setPartsCat(this.value)">
              <option value="">Todas las categorías</option>
              ${cats.map((c) => `<option value="${esc(c)}" ${c === partsCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
            <div class="filter-buttons">
              <button type="button" class="active">Todos</button>
              <button type="button">Por completar</button>
            </div>
            <span>${list.length} números de parte</span>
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
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 4. MOVIMIENTOS (/inventario/movimientos)
  // =========================================================================
  let movQuery = '';
  let movType = '';
  function renderMovimientos(db) {
    const all = (db.derived && db.derived.movimientos) || [];
    const list = all.filter((m) => {
      const q = movQuery.toLowerCase();
      const matchQ = !q || m.np.toLowerCase().includes(q) || m.origen.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
      const matchT = !movType || m.tipo === movType;
      return matchQ && matchT;
    });

    const rowsHtml = list.length
      ? list
          .map(
            (m) => `<tr>
            <td><strong>${esc(m.id)}</strong></td>
            <td>${esc(m.fecha)}</td>
            <td><b class="status-badge movement-type">${esc(m.tipo)}</b></td>
            <td><strong>${esc(m.np)}</strong><small>${esc(m.desc)}</small></td>
            <td><strong>${esc(m.entrada)}</strong><small>${esc(m.owner)}</small></td>
            <td>${esc(m.wh)}</td>
            <td><strong>${esc(m.cantidad)}</strong></td>
            <td>${esc(m.saldo)}</td>
            <td>${esc(m.origen)}</td>
          </tr>`
          )
          .join('')
      : emptyRow(9, 'Sin movimientos registrados.');

    return `
      <main class="inventory-page movements-page">
        <header class="catalog-header">
          <div>
            <h1>Movimientos</h1>
            <p>Kardex de inventario generado por las operaciones del HUB.</p>
          </div>
          <button type="button" class="upload" onclick="HubViews.exportCsv('Base_inicial_HUB')">${downloadSvg}Descargar XLSX / CSV</button>
        </header>
        <section class="catalog-card catalog-controls filter-bar">
          <input placeholder="Parte, venta, release, folio u orden" value="${esc(movQuery)}" oninput="HubViews.setMovQuery(this.value)">
          <select onchange="HubViews.setMovType(this.value)">
            <option value="">Todos los tipos</option>
            <option value="INGRESO" ${movType === 'INGRESO' ? 'selected' : ''}>INGRESO</option>
            <option value="TRASLADO" ${movType === 'TRASLADO' ? 'selected' : ''}>TRASLADO</option>
            <option value="VENTA" ${movType === 'VENTA' ? 'selected' : ''}>VENTA</option>
          </select>
          <select><option value="">Todos los almacenes</option><option>AZ</option><option>FULL</option><option>DEV</option></select>
          <label>Desde<input type="date"></label>
          <label>Hasta<input type="date"></label>
          <button type="button" onclick="HubApp.render()">Buscar</button>
        </section>
        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Fecha</th><th>Tipo</th><th>Parte</th><th>Entrada · Propietario</th><th>Almacén</th><th>Cantidad</th><th>Saldo entrada</th><th>Origen</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 5. CARGA INICIAL (/inventario/carga-inicial)
  // =========================================================================
  function renderCargaInicial(db) {
    const raw = db.raw || {};
    const files = [
      { name: 'Plantilla_Numeros_de_parte.xlsx (Google Sheets: Numeros_de_parte)', type: 'Números de parte', status: db.status === 'connected' ? 'SINCRONIZADO' : 'PENDIENTE', rows: (raw.Numeros_de_parte || []).length },
      { name: 'Plantilla_Base_inicial_HUB.xlsx (Google Sheets: Base_inicial_HUB)', type: 'Releases · Hoja 6 (Base inicial)', status: db.status === 'connected' ? 'SINCRONIZADO' : 'PENDIENTE', rows: (raw.Base_inicial_HUB || []).length },
      { name: 'Plantilla_Recetario_OMOVA_HUB.xlsx (Google Sheets: Recetario_OMOVA_HUB)', type: 'Recetario', status: db.status === 'connected' ? 'SINCRONIZADO' : 'PENDIENTE', rows: (raw.Recetario_OMOVA_HUB || []).length }
    ];
    const nowStr = db.lastSync ? db.lastSync.toLocaleString('es-MX') : '—';

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Carga inicial</h1>
            <p>Valida cada archivo antes de que cualquier dato entre al HUB.</p>
          </div>
        </header>
        <section class="catalog-card initial-import-card">
          <form onsubmit="event.preventDefault();HubApp.reloadSheets();">
            <label>Archivo
              <select>
                <option value="releases">Releases · Hoja 6 (Base inicial)</option>
                <option value="parts">Números de parte</option>
                <option value="recipes">Recetario</option>
                <option value="stock">Existencias iniciales</option>
              </select>
            </label>
            <label>Archivo XLSX<input type="file" accept=".xlsx"></label>
            <button type="submit" class="upload">Validar / Sincronizar Sheets</button>
          </form>
          <p class="hint">En este prototipo, las 3 plantillas viven en Google Sheets y se sincronizan en tiempo real.</p>
        </section>
        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead><tr><th>ARCHIVO</th><th>TIPO</th><th>ESTADO</th><th>FILAS</th><th>FECHA</th></tr></thead>
              <tbody>
                ${files
                  .map(
                    (f) => `<tr>
                    <td><strong>${esc(f.name)}</strong></td>
                    <td>${esc(f.type)}</td>
                    <td><span class="nova-resource-badge ${f.status === 'SINCRONIZADO' ? 'green' : 'amber'}">${f.status}</span></td>
                    <td>${f.rows}</td>
                    <td>${esc(nowStr)}</td>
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
  // 6. ÓRDENES Y RELEASES (/inventario/ordenes-de-compra)
  // =========================================================================
  function renderOrdenes(db) {
    const ordenes = (db.derived && db.derived.ordenes) || [];
    const abiertas = ordenes.filter((o) => o.estado === 'ABIERTA').length;
    const autorizadas = ordenes.reduce((a, o) => a + o.autorizadas, 0);
    const porPedir = ordenes.reduce((a, o) => a + Math.max(0, o.autorizadas - o.ingresadas), 0);
    const montoTotal = ordenes.reduce((a, o) => a + o.monto, 0);

    const rowsHtml = ordenes.length
      ? ordenes
          .map(
            (o) => `<tr>
            <td><strong class="order-number">${esc(o.oc)}</strong><small>${esc(o.op)}</small></td>
            <td>${esc(o.prov)}</td>
            <td>${esc(o.owner)}</td>
            <td>${o.partidas.map((p) => `<div>${esc(p)}</div>`).join('')}</td>
            <td>${o.autorizadas}</td>
            <td>${o.pedidas}</td>
            <td>${o.ingresadas}</td>
            <td>${money(o.monto)}</td>
            <td><span class="purchase-order-status">${esc(o.estado)}</span></td>
            <td class="row-actions">
              <button type="button" onclick="HubApp.openSheetHint('Base_inicial_HUB')">Detalle</button>
              <button type="button" onclick="HubApp.openSheetHint('Base_inicial_HUB')">＋ Ampliar</button>
            </td>
          </tr>`
          )
          .join('')
      : emptyRow(10, 'Sin órdenes cargadas en Base_inicial_HUB.');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Órdenes y releases</h1>
            <p>Control de partidas, saldos y releases por orden.</p>
          </div>
          <button type="button" class="upload" onclick="HubApp.openSheetHint('Base_inicial_HUB')">＋ Nueva orden</button>
        </header>
        <section class="purchase-summary">
          <article><span>ÓRDENES ABIERTAS</span><strong>${abiertas}</strong></article>
          <article><span>PIEZAS AUTORIZADAS</span><strong>${autorizadas.toLocaleString('es-MX')}</strong></article>
          <article><span>POR INGRESAR</span><strong>${porPedir.toLocaleString('es-MX')}</strong></article>
          <article><span>MONTO COMPROMETIDO MXN</span><strong>${money(montoTotal)}</strong></article>
        </section>
        <section class="catalog-card">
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
        </section>
      </main>`;
  }

  // =========================================================================
  // 7 & 8. RECEPCIÓN DE MATERIAL E INGRESOS
  // =========================================================================
  function renderReleasesScreen(db, mode) {
    const releases = (db.derived && db.derived.releases) || [];
    const isReception = mode === 'recepcion';
    const porRecibir = releases.filter((r) => r.etapa === 'En recepción').length;
    const porIngresar = releases.filter((r) => r.etapa === 'Por ingresar').length;
    const pendientes = releases.reduce((a, r) => a + r.pendientes, 0);
    const ingresadas = releases.reduce((a, r) => a + r.ingresadas, 0);

    const rowsHtml = releases.length
      ? releases
          .map(
            (r) => `<tr>
            <td><strong>${esc(r.release)}</strong></td>
            <td><strong>${esc(r.oc)}</strong><small>${esc(r.owner)}</small></td>
            <td>${esc(r.prov)}</td>
            <td>${r.partidas.join(', ')}</td>
            <td>${r.pedidas}</td>
            <td>${r.ingresadas}</td>
            <td>${r.pendientes}</td>
            <td><span class="purchase-order-status">${esc(r.etapa.toUpperCase())}</span></td>
            <td class="row-actions">
              <button type="button" onclick="HubApp.openSheetHint('Base_inicial_HUB')">${isReception ? 'Recibir' : 'Ingresar'}</button>
            </td>
          </tr>`
          )
          .join('')
      : emptyRow(9, 'Sin releases en Base_inicial_HUB.');

    return `
      <main class="inventory-page ingress-page">
        <header class="catalog-header">
          <div>
            <h1>${isReception ? 'Recepción de material' : 'Ingresos'}</h1>
            <p>${
              isReception
                ? 'Llegada física del release. No crea existencias: eso se hace en Ingresos.'
                : 'Confirma el ingreso físico al almacén principal (AZ) para generar existencias.'
            }</p>
          </div>
          <div class="header-actions">
            <button type="button" class="upload" onclick="HubApp.openSheetHint('Base_inicial_HUB')">${
              isReception ? '＋ Recibir material' : '＋ Registrar ingreso'
            }</button>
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
            <select><option value="">Todas las etapas</option><option>En recepción</option><option>Por ingresar</option><option>Ingresado</option></select>
            <select><option value="">Todos los propietarios</option><option>MOVO9710209P9</option></select>
            <span>${releases.length} releases</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>RELEASE</th><th>ORDEN · PROPIETARIO</th><th>PROVEEDOR</th><th>PARTIDAS</th><th>PEDIDAS</th><th>INGRESADAS</th><th>PENDIENTES</th><th>ETAPA</th><th></th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 9. EXISTENCIAS (/inventario/existencias)
  // =========================================================================
  let stockQuery = '';
  function renderExistencias(db) {
    const all = (db.derived && db.derived.existencias) || [];
    const list = all.filter((s) => {
      const q = stockQuery.toLowerCase();
      return !q || s.np.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q);
    });
    const az = all.reduce((a, s) => a + s.AZ, 0);
    const full = all.reduce((a, s) => a + s.FULL, 0);
    const dev = all.reduce((a, s) => a + s.DEV, 0);

    const rowsHtml = list.length
      ? list
          .map(
            (s) => `<tr>
            <td><strong>${esc(s.np)}</strong><small>${esc(s.desc)}</small></td>
            <td>${esc(s.owner)}</td>
            <td>${s.AZ.toLocaleString('es-MX')}</td>
            <td>${s.FULL.toLocaleString('es-MX')}</td>
            <td>${s.DEV.toLocaleString('es-MX')}</td>
            <td><strong>${s.total.toLocaleString('es-MX')}</strong></td>
            <td class="row-actions">
              <button type="button" onclick="HubViews.showPartDetail('${esc(s.np)}')">Trazabilidad</button>
            </td>
          </tr>`
          )
          .join('')
      : emptyRow(7, 'Sin existencias calculadas desde Base_inicial_HUB.');

    return `
      <main class="inventory-page stock-page">
        <header class="catalog-header">
          <div>
            <h1>Existencias</h1>
            <p>Existencia por número de parte, propietario y almacén. Lo de compras se consulta en la ventana de trazabilidad.</p>
          </div>
          <button type="button" class="upload" onclick="HubViews.exportCsv('Base_inicial_HUB')">${downloadSvg}Descargar XLSX / CSV</button>
        </header>
        <section class="summary-grid">
          <article class="summary-card"><small>AZ</small><strong>${az.toLocaleString('es-MX')}</strong><span>Almacén principal</span></article>
          <article class="summary-card"><small>FULL</small><strong>${full.toLocaleString('es-MX')}</strong><span>Mercado Libre Full</span></article>
          <article class="summary-card"><small>DEV</small><strong>${dev.toLocaleString('es-MX')}</strong><span>Devoluciones</span></article>
          <article class="summary-card"><small>SURTIDAS SIN SALIDA</small><strong>0</strong><span>Ventas surtidas que faltan por salir</span></article>
        </section>
        <section class="catalog-card filters">
          <label>Buscar<input placeholder="Clave o descripción" value="${esc(stockQuery)}" oninput="HubViews.setStockQuery(this.value)"></label>
          <label>Almacén<select><option value="">Todos</option><option>AZ</option><option>FULL</option><option>DEV</option></select></label>
          <label>Propietario<select><option value="">Todos</option><option>MOVO9710209P9</option></select></label>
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
      </main>`;
  }

  // =========================================================================
  // 10. TRASLADOS (/inventario/traslados)
  // =========================================================================
  function renderTraslados(db) {
    const list = (db.derived && db.derived.traslados) || [];
    const pick = HubDB.pick;
    const rowsHtml = list.length
      ? list
          .map(
            (t) => `<tr>
            <td><strong>${esc(pick(t, ['Traslado']))}</strong></td>
            <td>${esc(pick(t, ['Fecha']))}</td>
            <td><strong>${esc(pick(t, ['Numero_de_parte']))}</strong></td>
            <td>${esc(pick(t, ['De']))} → ${esc(pick(t, ['A']))}</td>
            <td><strong>${esc(pick(t, ['Piezas']))}</strong></td>
            <td>${esc(pick(t, ['Entradas']))}</td>
            <td>${esc(pick(t, ['Motivo']))}</td>
            <td>${esc(pick(t, ['Usuario']))}</td>
          </tr>`
          )
          .join('')
      : emptyRow(8, 'Sin traslados en la pestaña Traslados.');

    return `
      <main class="inventory-page">
        <header class="catalog-header">
          <div>
            <h1>Traslados</h1>
            <p>Mueve piezas entre AZ, FULL y DEV. Cada pieza conserva su entrada, su release y su costo.</p>
          </div>
          <button type="button" class="upload" onclick="HubApp.openSheetHint('Traslados')">＋ Nuevo traslado</button>
        </header>
        <section class="catalog-card">
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>TRASLADO</th><th>FECHA</th><th>NÚMERO DE PARTE</th><th>DE → A</th><th>PIEZAS</th><th>ENTRADAS</th><th>MOTIVO</th><th>USUARIO</th></tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      </main>`;
  }

  // =========================================================================
  // 11. CARGAR VENTAS (/ventas/cargar)
  // =========================================================================
  let selectedChannel = 'Mercado Libre';
  function renderCargarVentas(db) {
    const ventas = (db.derived && db.derived.ventas) || [];
    const pick = HubDB.pick;
    const channels = ['Mercado Libre', 'Amazon', 'Web Afinazone', 'Omova URL', 'Directo'];

    const rowsHtml = ventas.length
      ? ventas
          .map(
            (v) => `<tr>
            <td>${esc(pick(v, ['Fecha_Carga']))}</td>
            <td><strong>${esc(pick(v, ['No_Venta']))}</strong></td>
            <td>${esc(pick(v, ['Canal']))}</td>
            <td>${esc(pick(v, ['Fecha_Entrega']))}</td>
            <td>${esc(pick(v, ['Formato']))}</td>
            <td>${esc(pick(v, ['Titulo']))}</td>
            <td><small>${esc(pick(v, ['Receta']))}</small></td>
            <td>${money(HubDB.num(pick(v, ['Precio'])))}</td>
          </tr>`
          )
          .join('')
      : emptyRow(8, 'Sin ventas cargadas en la pestaña Ventas.');

    return {
      scope: 'data-v-7fbad023',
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
              ${channels
                .map(
                  (c) =>
                    `<button type="button" class="${c === selectedChannel ? 'active' : ''}" onclick="HubViews.setChannel('${esc(c)}')">${esc(c)}</button>`
                )
                .join('')}
            </div>
            <label>ENTIDAD FISCAL <b>*</b></label>
            <select class="fiscal-entity-select">
              <option value="MOVO9710209P9">MOVO9710209P9 · OMOVA COMERCIALIZADORA S.A. DE C.V.</option>
            </select>
            <small>ⓘ Define a qué RFC pertenece la venta y de qué inventario se descuenta.</small>
            <label># VENTA <b>*</b></label>
            <div class="sale-number-row">
              <input inputmode="numeric" placeholder="Número de venta">
              <div class="full-field">
                <label class="switch ${selectedChannel !== 'Mercado Libre' ? 'disabled' : ''}">
                  <span class="switch-slider"></span><span>Full</span>
                </label>
                <small>ⓘ Solo Mercado Libre.</small>
              </div>
            </div>
            <div style="margin-top:1rem;">
              <button type="button" class="hub-btn-sm primary" onclick="HubApp.openSheetHint('Ventas')">Registrar venta en Google Sheets</button>
            </div>
          </div>
        </section>
        <section class="card" style="margin-top:1.25rem;padding:1rem;">
          <div class="nova-table-scroll">
            <table class="table w-full">
              <thead>
                <tr>
                  <th>FECHA Y HORA DE CARGA</th><th># VENTA</th><th>CANAL</th><th>FECHA/HORA DE ENTREGA</th><th>FORMATO</th><th>TÍTULO</th><th>RECETA</th><th>PRECIO</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      </div>`
    };
  }

  // =========================================================================
  // 12. PANEL DE SURTIDO (/ventas/surtido)
  // =========================================================================
  let surtidoFilter = 'Todas';
  function renderPanelSurtido(db) {
    const ventas = (db.derived && db.derived.ventas) || [];
    const pick = HubDB.pick;
    const porSurtir = ventas.filter((v) => pick(v, ['Estado_Surtido']) !== 'Surtido');
    const urgentes = ventas.filter((v) => ['Pendiente', 'Sin stock'].includes(pick(v, ['Estado_Surtido'])));
    const surtidas = ventas.filter((v) => pick(v, ['Estado_Surtido']) === 'Surtido');

    const shown =
      surtidoFilter === 'Urgentes'
        ? urgentes
        : surtidoFilter === 'Surtidas'
        ? surtidas
        : ventas;

    const cardsHtml = shown.length
      ? shown
          .map((v) => {
            const est = pick(v, ['Estado_Surtido']) || 'Pendiente';
            const badgeCls = est === 'Surtido' ? 'green' : est === 'Sin stock' ? 'red' : 'amber';
            return `<article class="card" style="padding:1.1rem 1.25rem;margin-bottom:0.85rem;border-left:4px solid ${
              est === 'Sin stock' ? '#dc2626' : est === 'Surtido' ? '#16a34a' : '#f59e0b'
            };">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:1rem;align-items:flex-start;">
                <div style="min-width:220px;">
                  <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.4rem;">
                    <strong>${esc(pick(v, ['Canal']))}</strong>
                    <span class="nova-resource-badge ${badgeCls}">${esc(est.toUpperCase())}</span>
                  </div>
                  <div style="font-size:0.82rem;color:#64748b;">Fecha entrega: <strong style="color:#b91c1c;">${esc(pick(v, ['Fecha_Entrega']))}</strong></div>
                  <div style="font-size:0.82rem;color:#64748b;"># Venta: <strong>${esc(pick(v, ['No_Venta']))}</strong> · ID: ${esc(pick(v, ['ID_Omova']))}</div>
                </div>
                <div style="flex:1;min-width:260px;">
                  <div style="font-size:0.72rem;font-weight:800;color:#64748b;text-transform:uppercase;">NOMBRE DE LA PUBLICACIÓN</div>
                  <div style="font-weight:800;color:#1e293b;margin:0.15rem 0 0.35rem 0;">${esc(pick(v, ['Titulo']))}</div>
                  <div style="font-size:0.82rem;color:#334155;"><strong>Receta:</strong> ${esc(pick(v, ['Receta']))}</div>
                  <div style="font-size:0.78rem;color:#64748b;margin-top:0.2rem;">${esc(pick(v, ['Surtido_Detalle']))}</div>
                </div>
                <div style="display:flex;gap:0.4rem;">
                  <button type="button" class="hub-btn-sm" onclick="HubApp.openSheetHint('Ventas')">Imprimir comanda</button>
                  <button type="button" class="hub-btn-sm primary" onclick="HubApp.openSheetHint('Ventas')">Surtir</button>
                </div>
              </div>
            </article>`;
          })
          .join('')
      : `<div class="card hub-empty-state">Sin ventas en esta vista de surtido.</div>`;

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
              <div class="printer-picker-heading"><span>IMPRESORA DE COMANDAS</span></div>
              <div class="printer-select-row">
                <span class="qz-status-dot error"></span>
                <select disabled><option>QZ Tray no disponible (modo prototipo)</option></select>
              </div>
              <label class="printer-profile">
                <span>FORMATO DE IMPRESIÓN</span>
                <select><option>Etiqueta 4×2 (TSPL)</option><option>Ticket térmico (ESC/POS)</option></select>
              </label>
              <small>QZ Tray opera solo en el equipo de almacén.</small>
            </div>
          </div>
        </header>

        <section class="metrics-grid" style="margin-bottom:1rem;">
          <article class="metric-card"><span>TOTAL POR SURTIR</span><strong>${porSurtir.length}</strong></article>
          <article class="metric-card urgent"><span>URGENTES / SIN STOCK</span><strong>${urgentes.length}</strong></article>
          <article class="metric-card"><span>COMANDAS IMPRESAS HOY</span><strong>${surtidas.length}</strong></article>
          <article class="metric-card success"><span>VENTAS SURTIDAS</span><strong>${surtidas.length}</strong></article>
        </section>

        <section class="card" style="padding:0.9rem 1.1rem;margin-bottom:1rem;display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;">
          <span style="font-size:0.75rem;font-weight:800;color:#64748b;margin-right:0.35rem;">VER</span>
          <button type="button" class="hub-btn-sm ${surtidoFilter === 'Todas' ? 'primary' : ''}" onclick="HubViews.setSurtidoFilter('Todas')">Todas las ventas</button>
          <button type="button" class="hub-btn-sm ${surtidoFilter === 'Urgentes' ? 'primary' : ''}" onclick="HubViews.setSurtidoFilter('Urgentes')">Solo urgentes</button>
          <button type="button" class="hub-btn-sm ${surtidoFilter === 'Surtidas' ? 'primary' : ''}" onclick="HubViews.setSurtidoFilter('Surtidas')">Surtidas</button>
        </section>

        ${cardsHtml}
      </div>`
    };
  }

  // =========================================================================
  // 13. VER VENTAS (/ventas)
  // =========================================================================
  function renderVerVentas(db) {
    const ventas = (db.derived && db.derived.ventas) || [];
    const pick = HubDB.pick;
    const porRevisar = ventas.filter((v) => pick(v, ['Revision']) === 'Pendiente').length;
    const discrepancia = ventas.filter((v) => pick(v, ['Revision']) === 'Alerta stock').length;
    const autorizadas = ventas.filter((v) => pick(v, ['Revision']) === 'Aprobada').length;

    const rowsHtml = ventas.length
      ? ventas
          .map(
            (v) => `<tr>
            <td><strong>${esc(pick(v, ['No_Venta']))}</strong></td>
            <td>${esc(pick(v, ['Canal']))}</td>
            <td>${esc(pick(v, ['Titulo']))}</td>
            <td><small>${esc(pick(v, ['Receta']))}</small></td>
            <td><small>${esc(pick(v, ['Surtido_Detalle']))}</small></td>
            <td>${esc(pick(v, ['Fecha_Carga']))}</td>
            <td><span class="nova-resource-badge ${
              pick(v, ['Revision']) === 'Aprobada' ? 'green' : pick(v, ['Revision']) === 'Alerta stock' ? 'red' : 'amber'
            }">${esc(pick(v, ['Revision']))}</span></td>
          </tr>`
          )
          .join('')
      : emptyRow(7, 'Sin ventas registradas en Google Sheets.');

    return {
      scope: 'data-v-7fbad023',
      html: `
      <div class="sales-page">
        <header class="reviews-header">
          <h1>Ventas de hoy</h1>
          <p>Revisa el surtido contra la receta y autoriza la salida de almacén.</p>
        </header>
        <section class="metrics-grid review-metrics">
          <article class="metric-card"><span>SURTIDAS POR REVISAR</span><strong>${porRevisar}</strong></article>
          <article class="metric-card urgent"><span>CON DISCREPANCIA</span><strong>${discrepancia}</strong></article>
          <article class="metric-card success"><span>AUTORIZADAS</span><strong>${autorizadas}</strong></article>
          <article class="metric-card"><span>SALIDAS MARCADAS HOY</span><strong>${autorizadas}</strong></article>
        </section>
        <section class="card" style="margin-top:1.25rem;padding:1rem;">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0.5rem;margin-bottom:0.85rem;">
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="hub-btn-sm primary">Hoy</button>
              <button type="button" class="hub-btn-sm">Días anteriores</button>
              <button type="button" class="hub-btn-sm">Meses anteriores</button>
            </div>
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="hub-btn-sm" onclick="HubApp.openSheetHint('Ventas')">⊙ Autorizar seleccionadas</button>
              <button type="button" class="hub-btn-sm primary" onclick="HubApp.openSheetHint('Ventas')">Marcar salida de almacén</button>
            </div>
          </div>
          <div class="nova-table-scroll">
            <table class="table w-full">
              <thead>
                <tr>
                  <th>ID VENTA</th><th>CANAL</th><th>TÍTULO</th><th>RECETA (ESPERADO)</th><th>LO QUE SE SURTIÓ</th><th>FECHA Y HORA</th><th>REVISIÓN</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>
      </div>`
    };
  }

  // =========================================================================
  // 14-20. RECURSOS LARAVEL NOVA (Omova Hub 4 + Usuarios, Roles, Permisos)
  // =========================================================================
  function renderNovaResource({ title, createLabel, columns, rows, sheetTab }) {
    const bodyHtml = rows.length
      ? rows
          .map(
            (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}
            <td class="td-fit text-right pr-6 align-middle">
              <button type="button" class="hub-btn-sm" onclick="HubApp.openSheetHint('${esc(sheetTab)}')">Ver / Editar</button>
            </td></tr>`
          )
          .join('')
      : emptyRow(columns.length + 1, `Sin registros en Google Sheets (${sheetTab}).`);

    return `
      <div>
        <div class="flex items-center mb-3">
          <h1 class="text-90 font-normal text-2xl">${esc(title)}</h1>
        </div>
        <div class="flex mb-6 items-center justify-between flex-wrap" style="gap:0.75rem;">
          <div class="relative h-9 flex items-center" style="min-width:260px;">
            ${searchSvg}
            <input type="search" placeholder="Buscar" class="appearance-none form-search w-search pl-search shadow" oninput="HubViews.filterNovaTable(this.value)">
          </div>
          <div class="flex items-center">
            <button type="button" class="btn btn-default btn-primary" onclick="HubApp.openSheetHint('${esc(sheetTab)}')">${esc(createLabel)}</button>
          </div>
        </div>
        <div class="card">
          <div class="nova-table-scroll">
            <table class="table w-full" id="nova-resource-table">
              <thead>
                <tr>
                  ${columns.map((c) => `<th class="text-left">${esc(c)}</th>`).join('')}
                  <th></th>
                </tr>
              </thead>
              <tbody>${bodyHtml}</tbody>
            </table>
          </div>
          <div class="bg-20 rounded-b px-4 py-3 text-xs text-80 flex justify-between">
            <span>Mostrando ${rows.length} registros desde Google Sheets (${esc(sheetTab)})</span>
            <span>Omova HUB · Laravel Nova</span>
          </div>
        </div>
      </div>`;
  }

  function renderResourceByRoute(route, db) {
    const d = db.derived || {};
    const pick = HubDB.pick;

    if (route === '/resources/omova-hub-recipes') {
      return renderNovaResource({
        title: 'Recetas Omova Hub',
        createLabel: 'Crear Receta Omova Hub',
        sheetTab: 'Recetario_OMOVA_HUB',
        columns: ['ID Omova', 'Entidad Fiscal', 'Publicación ML', 'ASIN Amazon', 'Clasificación', 'Transmisión', 'Marca', 'Modelo', 'Precio'],
        rows: (d.recetas || []).map((r) => [
          `<strong>${esc(pick(r, ['ID_Omova']))}</strong>`,
          esc(pick(r, ['Entidad_Fiscal'])),
          esc(pick(r, ['#_Publicación_ML'])),
          esc(pick(r, ['#_ASIN_AMZ']) || '—'),
          `<span class="nova-resource-badge blue">${esc(pick(r, ['Clasificación_Producto']))}</span>`,
          esc(pick(r, ['Transmisión'])),
          esc(pick(r, ['Marca_Auto'])),
          esc(pick(r, ['Modelo_Auto'])),
          money(HubDB.num(pick(r, ['Precio_lista'])))
        ])
      });
    }

    if (route === '/resources/omova-hub-recipe-components') {
      return renderNovaResource({
        title: 'Componentes Omova Hub',
        createLabel: 'Crear Componente',
        sheetTab: 'Recetario_OMOVA_HUB',
        columns: ['ID', 'Receta', 'Slot', 'Índice Item', 'Clave Componente', 'Código Componente', 'Cantidad', 'Orden'],
        rows: (d.componentes || []).map((c) => [
          c.id,
          `<strong>${esc(c.receta)}</strong>`,
          esc(c.slot),
          c.indice,
          esc(c.clave),
          `<strong>${esc(c.codigo)}</strong>`,
          esc(c.cantidad),
          c.orden
        ])
      });
    }

    if (route === '/resources/omova-hub-imports') {
      const count = (d.recetas || []).length;
      return renderNovaResource({
        title: 'Importaciones Omova Hub',
        createLabel: 'Nueva Importación',
        sheetTab: 'Recetario_OMOVA_HUB',
        columns: ['ID', 'Archivo', 'Estatus', 'Subido Por', 'Total Filas', 'Filas Válidas', 'Filas Inválidas', 'Finalizado'],
        rows: count
          ? [
              [
                '1',
                '<strong>Google Sheets · Recetario_OMOVA_HUB</strong>',
                '<span class="nova-resource-badge green">confirmed</span>',
                'Admin HUB',
                count,
                count,
                0,
                db.lastSync ? db.lastSync.toLocaleString('es-MX') : '—'
              ]
            ]
          : []
      });
    }

    if (route === '/resources/omova-hub-import-errors') {
      return renderNovaResource({
        title: 'Errores Omova Hub',
        createLabel: 'Exportar Errores',
        sheetTab: 'Recetario_OMOVA_HUB',
        columns: ['ID', 'Importación', 'Hoja', 'Fila', 'Severidad', 'Rule Code', 'Campo'],
        rows: []
      });
    }

    if (route === '/resources/users') {
      return renderNovaResource({
        title: 'Usuarios',
        createLabel: 'Crear Usuario',
        sheetTab: 'Usuarios',
        columns: ['ID', 'ALIAS', 'EMAIL', 'NOMBRE', 'PRIMER APELLIDO', 'SEGUNDO APELLIDO', 'Teléfono', 'Rol', 'Estado'],
        rows: (d.usuarios || []).map((u) => [
          esc(pick(u, ['ID'])),
          `<strong>${esc(pick(u, ['Alias']))}</strong>`,
          esc(pick(u, ['Email'])),
          esc(pick(u, ['Nombre'])),
          esc(pick(u, ['Primer_Apellido'])),
          esc(pick(u, ['Segundo_Apellido'])),
          esc(pick(u, ['Telefono'])),
          `<span class="nova-resource-badge blue">${esc(pick(u, ['Rol']))}</span>`,
          `<span class="nova-resource-badge green">${esc(pick(u, ['Estado']))}</span>`
        ])
      });
    }

    if (route === '/resources/roles') {
      return renderNovaResource({
        title: 'Roles',
        createLabel: 'Crear Rol',
        sheetTab: 'Roles_Permisos',
        columns: ['ID', 'Nombre', 'Nombre de guardia', 'Fecha de creación', 'Fecha de actualización', 'Permisos / Alcance'],
        rows: (d.roles || []).map((r) => [
          esc(pick(r, ['ID'])),
          `<strong>${esc(pick(r, ['Nombre']))}</strong>`,
          `<span class="nova-resource-badge">${esc(pick(r, ['Guardia']))}</span>`,
          esc(pick(r, ['Fecha_Creacion'])),
          esc(pick(r, ['Fecha_Actualizacion'])),
          esc(pick(r, ['Asignaciones']))
        ])
      });
    }

    if (route === '/resources/permissions') {
      return renderNovaResource({
        title: 'Permisos',
        createLabel: 'Crear Permiso',
        sheetTab: 'Roles_Permisos',
        columns: ['ID', 'Nombre', 'Nombre de guardia', 'Fecha de creación', 'Fecha de actualización', 'Roles asignados'],
        rows: (d.permisos || []).map((p) => [
          esc(pick(p, ['ID'])),
          `<code>${esc(pick(p, ['Nombre']))}</code>`,
          `<span class="nova-resource-badge">${esc(pick(p, ['Guardia']))}</span>`,
          esc(pick(p, ['Fecha_Creacion'])),
          esc(pick(p, ['Fecha_Actualizacion'])),
          esc(pick(p, ['Asignaciones']))
        ])
      });
    }

    return renderDashboard(db);
  }

  // Helpers interactivos expuestos
  const HubViews = {
    render(route, db, container) {
      let out = null;
      switch (route) {
        case '/dashboards/main': out = renderDashboard(db); break;
        case '/omova-hub': out = renderOmovaHubTool(db); break;
        case '/inventario/entidades-fiscales': out = renderListadosBase(db); break;
        case '/inventario/numeros-de-parte': out = renderNumerosDeParte(db); break;
        case '/inventario/movimientos': out = renderMovimientos(db); break;
        case '/inventario/carga-inicial': out = renderCargaInicial(db); break;
        case '/inventario/ordenes-de-compra': out = renderOrdenes(db); break;
        case '/inventario/recepcion-de-material': out = renderReleasesScreen(db, 'recepcion'); break;
        case '/inventario/ingresos': out = renderReleasesScreen(db, 'ingresos'); break;
        case '/inventario/existencias': out = renderExistencias(db); break;
        case '/inventario/traslados': out = renderTraslados(db); break;
        case '/ventas/cargar': out = renderCargarVentas(db); break;
        case '/ventas/surtido': out = renderPanelSurtido(db); break;
        case '/ventas': out = renderVerVentas(db); break;
        default: out = renderResourceByRoute(route, db); break;
      }

      const banner = connectionBannerHtml(db);
      if (typeof out === 'object' && out && out.html) {
        container.innerHTML = banner + `<div id="scoped-view-root">${out.html}</div>`;
        stampScope(document.getElementById('scoped-view-root'), out.scope);
      } else {
        container.innerHTML = banner + (out || '');
      }
    },

    setListadosTab(t) { listadosTab = t; HubApp.render(); },
    setPartsQuery(q) { partsQuery = q; HubApp.render(); },
    setPartsCat(c) { partsCat = c; HubApp.render(); },
    setMovQuery(q) { movQuery = q; HubApp.render(); },
    setMovType(t) { movType = t; HubApp.render(); },
    setStockQuery(q) { stockQuery = q; HubApp.render(); },
    setChannel(c) { selectedChannel = c; HubApp.render(); },
    setSurtidoFilter(f) { surtidoFilter = f; HubApp.render(); },

    filterNovaTable(q) {
      const term = (q || '').toLowerCase();
      document.querySelectorAll('#nova-resource-table tbody tr').forEach((tr) => {
        tr.style.display = tr.textContent.toLowerCase().includes(term) ? '' : 'none';
      });
    },

    showPartDetail(np) {
      const base = (HubDB.state.raw.Base_inicial_HUB || []).filter(
        (b) => HubDB.pick(b, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)']) === np
      );
      const html = base.length
        ? `<div class="hub-kv-grid">
            <div class="hub-kv-item"><small>Número de parte</small><strong>${esc(np)}</strong></div>
            <div class="hub-kv-item"><small>Entradas registradas</small><strong>${base.length}</strong></div>
          </div>
          <div class="nova-table-scroll">
            <table class="table w-full">
              <thead><tr><th>OC</th><th>Pedimento</th><th>Proveedor</th><th>Almacén</th><th>Disponible</th><th>Costo MXN</th></tr></thead>
              <tbody>
                ${base
                  .map(
                    (b) => `<tr>
                    <td>${esc(HubDB.pick(b, ['ORDEN DE COMPRA']))}</td>
                    <td>${esc(HubDB.pick(b, ['PEDIMENTO']))}</td>
                    <td>${esc(HubDB.pick(b, ['PROVEEDOR']))}</td>
                    <td>${esc(HubDB.pick(b, ['ALMACEN']))}</td>
                    <td><strong>${esc(HubDB.pick(b, ['CANTIDAD DISPONIBLE *', 'CANTIDAD DISPONIBLE']))}</strong></td>
                    <td>${money(HubDB.num(HubDB.pick(b, ['COSTO NETO MXN (POR PIEZA)'])))}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : `<p>Sin entradas registradas en <strong>Base_inicial_HUB</strong> para ${esc(np)}.</p>`;
      showModal(`Trazabilidad · ${np}`, html);
    },

    exportCsv(tabName) {
      const rows = HubDB.state.raw[tabName] || [];
      if (!rows.length) {
        showModal('Exportar CSV', `No hay filas cargadas en la pestaña <strong>${esc(tabName)}</strong>.`);
        return;
      }
      const headers = Object.keys(rows[0]);
      const csv = [
        headers.join(','),
        ...rows.map((r) => headers.map((h) => `"${String(r[h] || '').replace(/"/g, '""')}"`).join(','))
      ].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${tabName}.csv`;
      a.click();
    },

    showModal
  };

  global.HubViews = HubViews;
})(window);
