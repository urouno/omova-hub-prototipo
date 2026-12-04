// Conector en vivo con Google Sheets para Omova HUB Prototipo
// Ningún dato operativo está fijo en el HTML: todo se lee desde Google Sheets.

(function (global) {
  const DEFAULT_SHEET_ID = '1sc78wLjmQJXNyr18GVo8gaaSMM3JYRsQXa4jToez5gY';
  const STORAGE_KEY = 'omova_hub_sheet_id';

  const TABS = [
    'Numeros_de_parte',
    'Base_inicial_HUB',
    'Recetario_OMOVA_HUB',
    'Listados_base',
    'Traslados',
    'Ventas',
    'Usuarios',
    'Roles_Permisos'
  ];

  function getSheetId() {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('sheet');
    if (fromUrl) {
      const cleaned = extractSheetId(fromUrl);
      if (cleaned) {
        localStorage.setItem(STORAGE_KEY, cleaned);
        return cleaned;
      }
    }
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_SHEET_ID;
  }

  function extractSheetId(input) {
    if (!input) return '';
    const trimmed = input.trim();
    const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : trimmed;
  }

  function setSheetId(input) {
    const id = extractSheetId(input);
    if (!id) return null;
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  }

  function getSheetUrl(id) {
    return `https://docs.google.com/spreadsheets/d/${id || getSheetId()}/edit`;
  }

  // Carga una pestaña vía JSONP (google.visualization.Query.setResponse) para evitar problemas de CORS en GitHub Pages
  function fetchTabJsonp(sheetId, tabName) {
    return new Promise((resolve, reject) => {
      const cbName = '__gviz_cb_' + tabName.replace(/[^a-zA-Z0-9]/g, '_') + '_' + Math.random().toString(36).slice(2, 8);
      const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:json;responseHandler:${cbName}&sheet=${encodeURIComponent(tabName)}`;

      const script = document.createElement('script');
      let done = false;

      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error(`Tiempo agotado al leer la pestaña ${tabName}. Verifica que la hoja esté compartida como "Cualquier persona con el enlace (Lector)".`));
      }, 12000);

      function cleanup() {
        clearTimeout(timer);
        delete window[cbName];
        if (script.parentNode) script.parentNode.removeChild(script);
      }

      window[cbName] = function (resp) {
        if (done) return;
        done = true;
        cleanup();
        if (!resp || resp.status === 'error') {
          reject(new Error((resp && resp.errors && resp.errors[0] && resp.errors[0].detailed_message) || `Error leyendo ${tabName}`));
          return;
        }
        resolve(parseGvizTable(resp.table));
      };

      script.onerror = function () {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error(`No se pudo leer ${tabName}. Asegúrate de compartir la hoja como "Cualquier persona con el enlace (Lector)".`));
      };

      script.src = url;
      document.head.appendChild(script);
    });
  }

  function parseGvizTable(table) {
    if (!table || !table.cols) return [];
    const cols = table.cols.map((c, idx) => (c.label || c.id || `Col_${idx}`).trim());
    const rows = table.rows || [];

    // Si gviz no detectó encabezados en cols (labels vacíos), usar primera fila como encabezados
    let headers = cols;
    let startIdx = 0;
    const hasLabels = cols.some((h) => h && !/^Col_\d+$/.test(h) && !/^[A-Z]+$/.test(h));
    if (!hasLabels && rows.length > 0) {
      headers = rows[0].c.map((cell, idx) => (cell && cell.v != null ? String(cell.v).trim() : `Col_${idx}`));
      startIdx = 1;
    }

    const out = [];
    for (let i = startIdx; i < rows.length; i++) {
      const r = rows[i];
      if (!r || !r.c) continue;
      const obj = {};
      let nonEmpty = false;
      headers.forEach((h, idx) => {
        const cell = r.c[idx];
        const val = cell ? (cell.f != null ? String(cell.f) : (cell.v != null ? String(cell.v) : '')) : '';
        if (val !== '') nonEmpty = true;
        obj[h] = val.trim();
      });
      if (nonEmpty) out.push(obj);
    }
    return out;
  }

  // Normaliza acceso a campos con o sin asterisco/acentos
  function pick(row, keys) {
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== '') return row[k];
    }
    // fallback insensible a mayúsculas/acentos
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f*]/g, '').trim();
    const map = {};
    Object.keys(row).forEach((rk) => { map[norm(rk)] = row[rk]; });
    for (const k of keys) {
      const v = map[norm(k)];
      if (v !== undefined && v !== '') return v;
    }
    return '';
  }

  function num(val) {
    const n = parseFloat(String(val || '0').replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : n;
  }

  const state = {
    status: 'idle', // idle | loading | connected | error
    error: null,
    sheetId: getSheetId(),
    lastSync: null,
    raw: {
      Numeros_de_parte: [],
      Base_inicial_HUB: [],
      Recetario_OMOVA_HUB: [],
      Listados_base: [],
      Traslados: [],
      Ventas: [],
      Usuarios: [],
      Roles_Permisos: []
    },
    derived: {}
  };

  function computeDerived() {
    const partes = state.raw.Numeros_de_parte || [];
    const base = state.raw.Base_inicial_HUB || [];
    const recetario = state.raw.Recetario_OMOVA_HUB || [];
    const listados = state.raw.Listados_base || [];
    const traslados = state.raw.Traslados || [];
    const ventas = state.raw.Ventas || [];
    const usuarios = state.raw.Usuarios || [];
    const rolesPermisos = state.raw.Roles_Permisos || [];

    // 1. Existencias por parte + propietario + almacén
    const stockByKey = {};
    const stockByPart = {};
    base.forEach((b) => {
      const np = pick(b, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)', 'Numero_de_parte']);
      const desc = pick(b, ['Descripción *', 'Descripción']);
      const cat = pick(b, ['Categoria *', 'Categoría', 'Categoria']);
      const owner = pick(b, ['PROPIETARIO', 'Propietario']) || 'MOVO9710209P9';
      const wh = (pick(b, ['ALMACEN', 'Almacén']) || 'AZ').toUpperCase();
      const avail = num(pick(b, ['CANTIDAD DISPONIBLE *', 'CANTIDAD DISPONIBLE']));
      if (!np) return;

      const key = `${np}__${owner}`;
      if (!stockByKey[key]) {
        stockByKey[key] = { np, desc, cat, owner, AZ: 0, FULL: 0, DEV: 0, total: 0, entradas: [] };
      }
      if (wh === 'FULL') stockByKey[key].FULL += avail;
      else if (wh === 'DEV') stockByKey[key].DEV += avail;
      else stockByKey[key].AZ += avail;
      stockByKey[key].total += avail;
      stockByKey[key].entradas.push(b);

      stockByPart[np] = (stockByPart[np] || 0) + avail;
    });

    // 2. Números de parte enriquecidos con existencia total
    const numerosDeParte = partes.map((p) => {
      const np = pick(p, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)']);
      return {
        np,
        oem: pick(p, ['OEM NUMBER', 'OEM']) || 'N/A',
        desc: pick(p, ['Descripción *', 'Descripción']),
        cat: pick(p, ['Categoria *', 'Categoría', 'Categoria']),
        unidad: pick(p, ['Unidad *', 'Unidad']) || 'PZ',
        existencia: stockByPart[np] || 0,
        r1: pick(p, ['Ritmo 1M']) || '0',
        r3: pick(p, ['Ritmo 3M']) || '0',
        r6: pick(p, ['Ritmo 6M']) || '0',
        r12: pick(p, ['Ritmo 12M']) || '0'
      };
    });

    // 3. Órdenes de compra agrupadas desde Base_inicial_HUB
    const ordersMap = {};
    base.forEach((b) => {
      const oc = pick(b, ['ORDEN DE COMPRA']) || 'SIN-OC';
      const op = pick(b, ['ORDEN DE PAGO']) || 'N/A';
      const prov = pick(b, ['PROVEEDOR']);
      const owner = pick(b, ['PROPIETARIO']);
      const np = pick(b, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)']);
      const ped = num(pick(b, ['CANTIDAD DE PEDIDO']));
      const rec = num(pick(b, ['CANTIDAD RECIBIDA']));
      const costo = num(pick(b, ['COSTO NETO MXN (POR PIEZA)', 'PRECIO']));
      const etapa = pick(b, ['ETAPA']) || 'Ingresado';
      if (!ordersMap[oc]) {
        ordersMap[oc] = { oc, op, prov, owner, partidas: [], autorizadas: 0, pedidas: 0, ingresadas: 0, monto: 0, estado: etapa };
      }
      if (np && !ordersMap[oc].partidas.includes(np)) ordersMap[oc].partidas.push(np);
      ordersMap[oc].autorizadas += ped;
      ordersMap[oc].pedidas += ped;
      ordersMap[oc].ingresadas += etapa === 'Ingresado' ? rec : 0;
      ordersMap[oc].monto += ped * costo;
      if (etapa !== 'Ingresado') ordersMap[oc].estado = 'ABIERTA';
      else if (ordersMap[oc].estado !== 'ABIERTA') ordersMap[oc].estado = 'CONSUMIDA';
    });

    // 4. Releases (Recepción e Ingresos) agrupados por Pedimento/Importación/OC
    const releasesMap = {};
    base.forEach((b, idx) => {
      const pedimento = pick(b, ['PEDIMENTO']) || `REL-${idx + 1}`;
      const imp = pick(b, ['IMPORTACION']);
      const oc = pick(b, ['ORDEN DE COMPRA']) || 'N/A';
      const owner = pick(b, ['PROPIETARIO']);
      const prov = pick(b, ['PROVEEDOR']);
      const np = pick(b, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)']);
      const ped = num(pick(b, ['CANTIDAD DE PEDIDO']));
      const rec = num(pick(b, ['CANTIDAD RECIBIDA']));
      const etapa = pick(b, ['ETAPA']) || 'Ingresado';
      const key = `${oc}__${pedimento}`;
      if (!releasesMap[key]) {
        releasesMap[key] = {
          release: imp && imp !== 'N/A' ? `IMP-${imp} (${pedimento})` : `REL-${pedimento}`,
          oc, owner, prov, partidas: [], pedidas: 0, ingresadas: 0, pendientes: 0, etapa
        };
      }
      if (np && !releasesMap[key].partidas.includes(np)) releasesMap[key].partidas.push(np);
      releasesMap[key].pedidas += ped;
      if (etapa === 'Ingresado') releasesMap[key].ingresadas += rec;
      else releasesMap[key].pendientes += ped;
    });

    // 5. Movimientos (Kardex derivado de Base_inicial + Traslados + Ventas)
    const movimientos = [];
    let movId = 1;
    base.forEach((b, idx) => {
      const np = pick(b, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)']);
      const desc = pick(b, ['Descripción *', 'Descripción']);
      const rec = num(pick(b, ['CANTIDAD RECIBIDA']));
      const avail = num(pick(b, ['CANTIDAD DISPONIBLE *', 'CANTIDAD DISPONIBLE']));
      const owner = pick(b, ['PROPIETARIO']);
      const wh = pick(b, ['ALMACEN']) || 'AZ';
      const fecha = pick(b, ['FECHA RECEPCIÓN FISICA *', 'FECHA RECEPCIÓN FISICA']);
      const oc = pick(b, ['ORDEN DE COMPRA']);
      const etapa = pick(b, ['ETAPA']) || 'Ingresado';
      if (etapa === 'Ingresado') {
        movimientos.push({
          id: `MOV-${String(movId++).padStart(4, '0')}`,
          fecha: fecha || '2026-10-01',
          tipo: 'INGRESO',
          np, desc,
          entrada: `ENT-${String(idx + 1).padStart(4, '0')}`,
          owner, wh,
          cantidad: `+${rec}`,
          saldo: avail,
          origen: oc || 'Base inicial'
        });
      }
    });
    traslados.forEach((t) => {
      movimientos.push({
        id: `MOV-${String(movId++).padStart(4, '0')}`,
        fecha: pick(t, ['Fecha']),
        tipo: 'TRASLADO',
        np: pick(t, ['Numero_de_parte']),
        desc: `${pick(t, ['De'])} → ${pick(t, ['A'])}`,
        entrada: pick(t, ['Entradas']),
        owner: 'MOVO9710209P9',
        wh: `${pick(t, ['De'])}→${pick(t, ['A'])}`,
        cantidad: pick(t, ['Piezas']),
        saldo: '—',
        origen: pick(t, ['Traslado'])
      });
    });

    // 6. Componentes de Recetas parseados desde Recetario_OMOVA_HUB
    const componentes = [];
    let compId = 1;
    recetario.forEach((r) => {
      const idOmova = pick(r, ['ID_Omova']);
      const recetaStr = pick(r, ['RECETA']);
      const parts = recetaStr.split(/\||\n/).map((s) => s.trim()).filter(Boolean);
      parts.forEach((p, idx) => {
        const [clave, cant] = p.split(',').map((x) => x.trim());
        if (!clave) return;
        componentes.push({
          id: compId++,
          receta: idOmova,
          slot: `Slot ${idx + 1}`,
          indice: idx + 1,
          clave: clave.split('-')[0] || 'COMP',
          codigo: clave,
          cantidad: cant || '1',
          orden: idx + 1
        });
      });
    });

    const roles = rolesPermisos.filter((r) => (pick(r, ['Tipo']) || '').toLowerCase() === 'rol');
    const permisos = rolesPermisos.filter((r) => (pick(r, ['Tipo']) || '').toLowerCase() === 'permiso');

    state.derived = {
      numerosDeParte,
      existencias: Object.values(stockByKey),
      ordenes: Object.values(ordersMap),
      releases: Object.values(releasesMap),
      movimientos,
      recetas: recetario,
      componentes,
      listados,
      traslados,
      ventas,
      usuarios,
      roles,
      permisos
    };
  }

  async function sync(customSheetId) {
    if (customSheetId) {
      setSheetId(customSheetId);
    }
    const sheetId = getSheetId();
    state.sheetId = sheetId;
    state.status = 'loading';
    state.error = null;
    notify();

    try {
      const results = await Promise.all(
        TABS.map((tab) =>
          fetchTabJsonp(sheetId, tab).then((rows) => ({ tab, rows }))
        )
      );
      results.forEach(({ tab, rows }) => {
        state.raw[tab] = rows;
      });
      computeDerived();
      state.status = 'connected';
      state.lastSync = new Date();
      state.error = null;
    } catch (err) {
      state.status = 'error';
      state.error = err.message || String(err);
      computeDerived();
    }
    notify();
    return state;
  }

  const listeners = [];
  function subscribe(fn) {
    listeners.push(fn);
  }
  function notify() {
    listeners.forEach((fn) => {
      try { fn(state); } catch (e) { console.error(e); }
    });
  }

  global.HubDB = {
    DEFAULT_SHEET_ID,
    TABS,
    state,
    getSheetId,
    setSheetId,
    getSheetUrl,
    sync,
    subscribe,
    pick,
    num
  };
})(window);
