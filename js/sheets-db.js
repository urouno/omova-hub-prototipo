// Motor operativo + Conector en vivo con Google Sheets para Omova HUB Prototipo
(function (global) {
  'use strict';

  const DEFAULT_SHEET_ID = '1sc78wLjmQJXNyr18GVo8gaaSMM3JYRsQXa4jToez5gY';
  const STORAGE_KEY = 'omova_hub_sheet_id';
  const OPS_STORAGE_KEY = 'omova_hub_ops_v7';
  const REQ_CHANGES_KEY = 'omova_hub_req_changes';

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

  const listeners = [];
  function subscribe(fn) { listeners.push(fn); }
  function notify() {
    computeDerived();
    listeners.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });
  }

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

  function pick(row, keys) {
    if (!row) return '';
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== '') return row[k];
    }
    const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f*]/g, '').trim();
    const map = {};
    Object.keys(row).forEach((rk) => { map[norm(rk)] = row[rk]; });
    for (const k of keys) {
      const v = map[norm(k)];
      if (v !== undefined && v !== '') return v;
    }
    return '';
  }

  function num(val) {
    const n = parseFloat(String(val == null ? '0' : val).replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : n;
  }

  // =========================================================================
  // ESPECIFICACIÓN FIBRA Y RESINA (OCF) — 7 categorías, 8 slots, 21 partes
  // =========================================================================
  const OCF_CATEGORIES = [
    'KIT FIBRA',
    'KIT FORRAR',
    'FIBRA',
    'RESINA',
    'KIT FORRAR + FLAKES',
    'KIT FIBRA + FLAKES',
    'FIBRA + FLAKES'
  ];

  const OCF_SHORT_CODES = ['OM1', 'CF1', 'RN1', 'CN1', 'OMUV2', 'OMV2', 'CFUV2'];
  const OCF_FORGED_CODES = ['OCF-006', 'OCF-007'];

  const OCF_SLOTS = [
    { cols: '73 / 74', header: 'OCF_Fibra / Cant._24', codes: 'OCF-001 a OCF-011 (9 en rollo en cm² + 2 forjadas 006/007 en g)', unit: 'CM2', note: 'Fibra en rollo descuenta Largo × Alto (cm²); forjada (OCF-006/007) se pesa en g.' },
    { cols: '75 / 76', header: 'CFF_Flakes (antes CFF_Flarkes) / Cant._25', codes: 'CFF-001 a CFF-005', unit: 'PZA', note: 'Prefijo oficial CFF-### (corregir 4 filas CCF- y typo Flarkes → Flakes).' },
    { cols: '79 / 80', header: 'RN1_Resina_Negra / Cant._27', codes: 'RN1', unit: 'GR', note: 'Aceptar código corto sin guion.' },
    { cols: '83 / 84', header: 'OM1_Resina_Transparente / Cant._29', codes: 'OM1', unit: 'GR', note: 'Aceptar código corto sin guion.' },
    { cols: '85 / 86', header: 'OMUV2_Resina_UV / Cant._30', codes: 'OMUV2 / OMV2', unit: 'GR', note: 'Aceptar código corto sin guion (OMUV2 / OMV2).' },
    { cols: '87 / 88', header: 'CF1_Catalizador_OM1 / Cant._31', codes: 'CF1', unit: 'GR', note: 'Aceptar código corto sin guion.' },
    { cols: '89 / 90', header: 'CN1_Catalizador_RN1 (antes CRN1_Catalizador_RN1) / Cant._32', codes: 'CN1', unit: 'GR', note: 'Código oficial CN1 (aceptar CN1 en este slot y alinear encabezado).' },
    { cols: '91 / 92', header: 'CFUV2_Catalizador_UV / Cant._33', codes: 'CFUV2', unit: 'GR', note: 'Aceptar código corto sin guion.' }
  ];

  const OCF_PARTS_CATALOG = [
    // 9 Fibras en rollo (CM2; compra en M2 con factor 10,000 sin depender del ancho del rollo — D13 / D15)
    { np: 'OCF-001', oem: 'N/A', desc: 'FIBRA DE CARBONO 3K TWILL 2X2 NEGRO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    { np: 'OCF-002', oem: 'N/A', desc: 'FIBRA DE CARBONO 12K TWILL 2X2 NEGRO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    { np: 'OCF-003', oem: 'N/A', desc: 'FIBRA DE CARBONO 3K PLAIN NEGRO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    { np: 'OCF-004', oem: 'N/A', desc: 'FIBRA DE CARBONO 3K CAMOUFLAGE NEGRO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    { np: 'OCF-005', oem: 'N/A', desc: 'FIBRA DE CARBONO 3K HONEYCOMB NEGRO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    // 2 Fibras forjadas / chopped (GR; se pesan en g, compra en KILOS × 1,000)
    { np: 'OCF-006', oem: 'N/A', desc: 'FIBRA DE CARBONO 12K FORJADA NEGRO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'GR', purchase_unit: 'KILOS', purchase_factor: 1000, isForged: true, group: 'Fibra forjada' },
    { np: 'OCF-007', oem: 'N/A', desc: 'FIBRA DE CARBONO FORJADA DIAMANTE NEGRO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'GR', purchase_unit: 'KILOS', purchase_factor: 1000, isForged: true, group: 'Fibra forjada' },
    // 4 Fibras en rollo de color (CM2; compra en M2 × 10,000)
    { np: 'OCF-008', oem: 'N/A', desc: 'FIBRA DE CARBONO 3K TWILL 2X2 ROJO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    { np: 'OCF-009', oem: 'N/A', desc: 'FIBRA DE CARBONO 3K TWILL 2X2 AZUL', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    { np: 'OCF-010', oem: 'N/A', desc: 'FIBRA DE CARBONO 3K TWILL 2X2 VERDE', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    { np: 'OCF-011', oem: 'N/A', desc: 'FIBRA DE CARBONO 3K TWILL 2X2 DORADO', cat: 'FIBRA DE CARBONO (OCF)', unit: 'CM2', purchase_unit: 'M2', purchase_factor: 10000, rollWidthM: null, group: 'Fibra' },
    // 5 Flakes (PZA; sin conversión)
    { np: 'CFF-001', oem: 'N/A', desc: 'FLAKES METÁLICOS FIBRA FORJADA ROJO', cat: 'FLAKES (OCF)', unit: 'PZA', purchase_unit: null, purchase_factor: 1, group: 'Flakes' },
    { np: 'CFF-002', oem: 'N/A', desc: 'FLAKES METÁLICOS FIBRA FORJADA AZUL', cat: 'FLAKES (OCF)', unit: 'PZA', purchase_unit: null, purchase_factor: 1, group: 'Flakes' },
    { np: 'CFF-003', oem: 'N/A', desc: 'FLAKES METÁLICOS FIBRA FORJADA VERDE', cat: 'FLAKES (OCF)', unit: 'PZA', purchase_unit: null, purchase_factor: 1, group: 'Flakes' },
    { np: 'CFF-004', oem: 'N/A', desc: 'FLAKES METÁLICOS FIBRA FORJADA DORADO', cat: 'FLAKES (OCF)', unit: 'PZA', purchase_unit: null, purchase_factor: 1, group: 'Flakes' },
    { np: 'CFF-005', oem: 'N/A', desc: 'FLAKES METÁLICOS FIBRA FORJADA MORADO', cat: 'FLAKES (OCF)', unit: 'PZA', purchase_unit: null, purchase_factor: 1, group: 'Flakes' },
    // 6 Resinas y catalizadores (GR; compra en KILOS × 1,000)
    { np: 'OM1', oem: 'N/A', desc: 'RESINA EPÓXICA TRANSPARENTE OM1', cat: 'RESINA Y CATALIZADOR (OCF)', unit: 'GR', purchase_unit: 'KILOS', purchase_factor: 1000, group: 'Resina / Catalizador' },
    { np: 'CF1', oem: 'N/A', desc: 'CATALIZADOR PARA RESINA TRANSPARENTE OM1', cat: 'RESINA Y CATALIZADOR (OCF)', unit: 'GR', purchase_unit: 'KILOS', purchase_factor: 1000, group: 'Resina / Catalizador' },
    { np: 'RN1', oem: 'N/A', desc: 'RESINA NEGRA (GELCOAT / FORRADO) RN1', cat: 'RESINA Y CATALIZADOR (OCF)', unit: 'GR', purchase_unit: 'KILOS', purchase_factor: 1000, group: 'Resina / Catalizador' },
    { np: 'CN1', oem: 'N/A', desc: 'CATALIZADOR PARA RESINA NEGRA RN1', cat: 'RESINA Y CATALIZADOR (OCF)', unit: 'GR', purchase_unit: 'KILOS', purchase_factor: 1000, group: 'Resina / Catalizador' },
    { np: 'OMUV2', oem: 'N/A', desc: 'RESINA EPÓXICA CON PROTECCIÓN UV OMUV2', cat: 'RESINA Y CATALIZADOR (OCF)', unit: 'GR', purchase_unit: 'KILOS', purchase_factor: 1000, group: 'Resina / Catalizador' },
    { np: 'CFUV2', oem: 'N/A', desc: 'CATALIZADOR PARA RESINA UV OMUV2', cat: 'RESINA Y CATALIZADOR (OCF)', unit: 'GR', purchase_unit: 'KILOS', purchase_factor: 1000, group: 'Resina / Catalizador' }
  ];

  const OCF_PARTS_MAP = Object.fromEntries(OCF_PARTS_CATALOG.map((p) => [p.np, p]));
  // Alias OMV2 -> misma especificación que OMUV2 (Resina UV en gramos / kilos)
  OCF_PARTS_MAP.OMV2 = { ...OCF_PARTS_MAP.OMUV2, np: 'OMV2' };

  function isOcfCategory(cls) {
    const u = String(cls || '').trim().toUpperCase().replace(/\s+/g, ' ');
    if (!u) return false;
    if (OCF_CATEGORIES.includes(u)) return true;
    return /FIBRA\s*(DE\s*)?CARBONO|CARBON\s*FIBER|^CF$/i.test(u);
  }

  function isOcfRecipe(r) {
    if (!r) return false;
    if (isOcfCategory(r.Clasificación_Producto || r.Clasificacion_Producto || r.classification || r.Categoría || r.Categoria)) return true;
    const id = String(r.ID_Omova || r.idOmova || '').trim().toUpperCase();
    return /^(KFI|KFO|FIB|RES|KFF)\d/.test(id);
  }

  function isForgedFiber(np) {
    const code = String(np || '').trim().toUpperCase();
    return OCF_FORGED_CODES.includes(code);
  }

  function unitShort(unit) {
    const u = String(unit || 'PZA').trim().toUpperCase();
    if (u === 'CM2' || u === 'CM²' || u === 'CM3' || u === 'CM³') return 'cm²';
    if (u === 'M2' || u === 'M²') return 'm²';
    if (u === 'M LINEAL' || u === 'MLINEAL') return 'm lineal';
    if (u === 'KG' || u === 'KILOS' || u === 'KILO') return 'kg';
    if (u === 'GR' || u === 'G' || u === 'GRAMOS') return 'g';
    if (u === 'LTS' || u === 'LT' || u === 'LITRO' || u === 'LITROS') return 'lts';
    if (u === 'GARRAFA') return 'garrafa';
    return 'pza';
  }

  function isOcfSingleScanPart(np, partsList) {
    const code = String(np || '').trim().toUpperCase();
    if (!code) return false;
    // Flakes (CFF-### / CCF-###) se surten pieza por pieza (PZA)
    if (/^(CFF|CCF)-\d+$/i.test(code)) return false;
    // Todas las fibras (OCF-###) y códigos cortos de resinas/catalizadores se validan con 1 solo escaneo
    if (/^OCF-\d+$/i.test(code)) return true;
    if (OCF_SHORT_CODES.includes(code) || code === 'CRN1' || code === 'OMP1') return true;
    const u = getPartUnit(code, partsList);
    return ['CM2', 'CM²', 'CM3', 'CM³', 'GR', 'G', 'GRAMOS', 'M2', 'M²', 'M LINEAL', 'MLINEAL', 'KG', 'KILOS', 'KILO'].includes(u);
  }

  function getPartUnit(np, partsList) {
    const code = String(np || '').trim().toUpperCase();
    const list = Array.isArray(partsList) ? partsList : (state && state.ops && state.ops.parts) || [];
    const found = list.find((p) => String(p.np || '').trim().toUpperCase() === code);
    if (found && (found.unit || found.unidad)) {
      const raw = String(found.unit || found.unidad).trim().toUpperCase();
      if (isForgedFiber(code)) return 'GR';
      if (raw === 'CM3' || raw === 'CM³') return 'CM2';
      return raw;
    }
    if (OCF_PARTS_MAP[code]) return OCF_PARTS_MAP[code].unit;
    if (isForgedFiber(code)) return 'GR';
    if (/^OCF-\d+$/i.test(code)) return 'CM2';
    if (OCF_SHORT_CODES.includes(code) || code === 'CRN1') return 'GR';
    return 'PZA';
  }

  // Unidad base de descuento / existencias: nunca devuelve unidad de compra (M LINEAL / KILOS) ni CM3
  function getStockUnit(np, partsList) {
    const code = String(np || '').trim().toUpperCase();
    if (/^(CFF|CCF)-\d+$/i.test(code)) return 'PZA';
    if (isForgedFiber(code)) return 'GR';
    if (/^OCF-\d+$/i.test(code)) return 'CM2';
    if (OCF_SHORT_CODES.includes(code) || code === 'CRN1') return 'GR';
    const raw = getPartUnit(code, partsList);
    if (raw === 'M LINEAL' || raw === 'MLINEAL' || raw === 'M2' || raw === 'M²' || raw === 'CM3' || raw === 'CM³') return 'CM2';
    if (raw === 'KG' || raw === 'KILOS' || raw === 'KILO' || raw === 'GRAMOS' || raw === 'G') return 'GR';
    return raw || 'PZA';
  }

  // Configuración purchase_unit / purchase_factor por número de parte (Prioridad 2)
  function getPurchaseConfig(np, partsList) {
    const code = String(np || '').trim().toUpperCase();
    const stockUnit = getStockUnit(code, partsList);
    const list = Array.isArray(partsList) ? partsList : (state && state.ops && state.ops.parts) || [];
    const found = list.find((p) => String(p.np || '').trim().toUpperCase() === code);
    const spec = OCF_PARTS_MAP[code];
    const purchaseUnit = (found && found.purchase_unit !== undefined ? found.purchase_unit : null) || (spec && spec.purchase_unit) || null;
    const purchaseFactor = Number((found && found.purchase_factor) || (spec && spec.purchase_factor) || 1);
    const rollWidthM = (found && found.rollWidthM) || (spec && spec.rollWidthM) || null;
    return {
      np: code,
      stock_unit: stockUnit,
      stock_unit_short: unitShort(stockUnit),
      purchase_unit: purchaseUnit,
      purchase_unit_short: purchaseUnit ? unitShort(purchaseUnit) : unitShort(stockUnit),
      purchase_factor: purchaseUnit && purchaseFactor > 1 ? purchaseFactor : 1,
      rollWidthM
    };
  }

  function toStockQty(purchaseQty, np, partsList) {
    const cfg = getPurchaseConfig(np, partsList);
    const q = Number(purchaseQty);
    if (!Number.isFinite(q) || q <= 0) return 0;
    return Math.round(q * cfg.purchase_factor);
  }

  function toStockUnitCost(costPerPurchaseUnit, np, partsList) {
    const cfg = getPurchaseConfig(np, partsList);
    const c = Number(costPerPurchaseUnit);
    if (!Number.isFinite(c) || c < 0) return 0;
    return cfg.purchase_factor > 1 ? Number((c / cfg.purchase_factor).toFixed(6)) : Number(c.toFixed(2));
  }

  function formatNumberSmart(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return String(val ?? '0');
    const hasDec = Math.abs(n - Math.round(n)) > 1e-6;
    return n.toLocaleString('es-MX', { maximumFractionDigits: hasDec ? 3 : 0 });
  }

  function formatQtyWithUnit(qty, unitOrNp, partsList) {
    const raw = String(unitOrNp || '').trim().toUpperCase();
    const isExplicitUnit = ['CM2', 'CM²', 'CM3', 'CM³', 'M2', 'M²', 'M LINEAL', 'KG', 'KILOS', 'GR', 'G', 'PZA', 'PZ', 'LTS', 'LITRO', 'GARRAFA'].includes(raw);
    const u = isExplicitUnit ? raw : getStockUnit(unitOrNp, partsList);
    return `${formatNumberSmart(qty)} ${unitShort(u)}`;
  }

  // Cambio #43: normalización y validación de pedimentos (sin E+, sin letras, sin espacios dobles)
  function sanitizePedimento(val) {
    return String(val == null ? '' : val).replace(/\s+/g, ' ').trim();
  }

  function isScientificPedimento(val) {
    return /^\s*\d+(?:[.,]\d+)?e[+-]?\d+\s*$/i.test(String(val == null ? '' : val).trim());
  }

  function validatePedimento(val, opts) {
    const allowFolio = !!(opts && opts.allowFolio);
    const cleaned = sanitizePedimento(val);
    if (!cleaned) return { ok: true, value: '' };
    if (isScientificPedimento(cleaned)) {
      return { ok: false, error: 'El pedimento está en notación científica (E+). En Excel formatea la columna como Texto y pega los 15 dígitos completos.' };
    }
    if (!allowFolio && /[A-Za-z]/.test(cleaned)) {
      return { ok: false, error: 'El pedimento no debe contener letras ni notación científica (E+). Captura únicamente dígitos (15 dígitos como texto).' };
    }
    return { ok: true, value: cleaned };
  }

  // Cambio #52: catálogo controlado y normalización de categorías
  const OFFICIAL_CATEGORIES = [
    'ACEITE TRANSMISION AUTOMATICA',
    'ADITIVOS Y QUIMICOS',
    'ANILLOS Y SELLOS',
    'BANDA Y POLEA',
    'CARTER Y TAPONES',
    'EMPAQUES',
    'ENFRIADOR TRANSMISION AUTOMATICA',
    'FIBRA DE CARBONO (OCF)',
    'FILTROS TRANSMISION AUTOMATICA',
    'FLAKES (OCF)',
    'JUNTAS Y LIGAS',
    'O-RINGS',
    'RESINA Y CATALIZADOR (OCF)',
    'RETENES',
    'SENSORES Y SOLENOIDES',
    'STICKERS',
    'TUBO MEDIDOR CARTER TRANSMISION AUTOMATICA'
  ];

  const CATEGORY_ALIASES = {
    'ACEITE TRANSMISION AUTOMATICA': 'ACEITE TRANSMISION AUTOMATICA',
    'ENFRIADOR TRANSMISION AUTOMATICA': 'ENFRIADOR TRANSMISION AUTOMATICA',
    'ENFRIADOR TRANSMISIONN AUTOMATICA': 'ENFRIADOR TRANSMISION AUTOMATICA',
    'O-RING': 'O-RINGS',
    'O-RINGS': 'O-RINGS',
    'RETEN': 'RETENES',
    'RETENES': 'RETENES',
    'SENSOR PRESION': 'SENSORES Y SOLENOIDES',
    'STOCKERS': 'STICKERS',
    'STICKERS': 'STICKERS',
    'TUBO MEDIDRO': 'TUBO MEDIDOR CARTER TRANSMISION AUTOMATICA',
    'TUBO MEDIDOR CARTER TRANSMISION AUTOMATICA': 'TUBO MEDIDOR CARTER TRANSMISION AUTOMATICA'
  };

  function normalizeCategory(cat) {
    const clean = String(cat || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    const ascii = clean.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    return CATEGORY_ALIASES[ascii] || clean.toUpperCase();
  }

  // Cambio #52: costo unitario histórico por número de parte (para alertar costos disparados en OC)
  function getHistoricalUnitCost(np) {
    const code = String(np || '').trim().toUpperCase();
    if (!code || !state || !state.ops) return null;
    const cfg = getPurchaseConfig(code, state.ops.parts);
    const factor = (state.requestedChangesEnabled && cfg.purchase_unit && cfg.purchase_factor > 1) ? cfg.purchase_factor : 1;
    const prevOrders = (state.ops.orders || []);
    for (let i = 0; i < prevOrders.length; i += 1) {
      const l = (prevOrders[i].lines || []).find((x) => String(x.np || '').trim().toUpperCase() === code && num(x.costMxn) > 0);
      if (l) return { costMxn: num(l.costMxn), source: prevOrders[i].oc || 'OC previa' };
    }
    const prevEntries = (state.ops.entries || []).filter((e) => String(e.np || '').trim().toUpperCase() === code && num(e.costMxn) > 0 && e.status !== 'CANCELADA');
    if (prevEntries.length) {
      const last = prevEntries[prevEntries.length - 1];
      const baseCost = num(last.costMxn);
      return { costMxn: +(baseCost * factor).toFixed(2), source: last.entryNumber || 'Entrada previa' };
    }
    return null;
  }

  // Cambio #50: determinar si una orden tiene releases abiertos (Por recibir / Por ingresar)
  function hasOpenOrderReleases(oc) {
    if (!oc || !state || !state.ops) return false;
    return (state.ops.releases || []).some((r) => r.oc === oc && (r.stage === 'to_receive' || r.stage === 'to_ingress'));
  }

  function recomputeOrderStatus(o) {
    if (!o) return;
    if (o.status === 'CERRADA') return;
    const allOrdered = (o.lines || []).length > 0 && o.lines.every((l) => num(l.ordered) + num(l.closedShort) >= num(l.authorized));
    const anyOrdered = (o.lines || []).some((l) => num(l.ordered) > 0);
    if (allOrdered) {
      if (state.requestedChangesEnabled && hasOpenOrderReleases(o.oc)) {
        o.status = 'PARCIAL';
      } else {
        o.status = 'CONSUMIDA';
      }
    } else {
      o.status = anyOrdered ? 'PARCIAL' : 'PREAUTORIZADA';
    }
  }

  function getOcfCategoryBadgeClass(cls) {
    const u = String(cls || '').trim().toUpperCase();
    if (u === 'RESINA') return 'ocf-cat-resina';
    if (u.includes('FLAKES')) return 'ocf-cat-flakes';
    if (u === 'KIT FORRAR') return 'ocf-cat-forrar';
    if (u === 'KIT FIBRA') return 'ocf-cat-kit';
    return 'ocf-cat-fibra';
  }

  const OCF_SPEC = {
    CATEGORIES: OCF_CATEGORIES,
    SHORT_CODES: OCF_SHORT_CODES,
    FORGED_CODES: OCF_FORGED_CODES,
    SLOTS: OCF_SLOTS,
    PARTS_CATALOG: OCF_PARTS_CATALOG,
    PARTS_MAP: OCF_PARTS_MAP,
    UNITS: ['PZA', 'LTS', 'CM2', 'GR', 'GARRAFA'],
    isOcfCategory,
    isOcfRecipe,
    isForgedFiber,
    isOcfSingleScanPart,
    unitShort,
    getPartUnit,
    getStockUnit,
    getPurchaseConfig,
    toStockQty,
    toStockUnitCost,
    formatNumberSmart,
    formatQtyWithUnit,
    getOcfCategoryBadgeClass
  };

  function pad(n, w) {
    return String(n).padStart(w, '0');
  }

  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
  }

  function daysFromTodayIso(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
  }

  function hoursFromNowInfo(offsetHours) {
    const d = new Date(Date.now() + offsetHours * 3600 * 1000);
    const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
    const hhmm = `${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}`;
    return {
      raw: `${iso} ${hhmm}`,
      display: `${iso.slice(5)} · ${hhmm}`
    };
  }

  function todayLocalIso() {
    return todayIso();
  }

  function getExceptionCodes(rule) {
    if (!rule) return [];
    if (Array.isArray(rule.acceptedCodes) && rule.acceptedCodes.length) {
      return [...new Set(rule.acceptedCodes.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean))];
    }
    return [...new Set(String(rule.acceptedCode || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean))];
  }

  function buildDefaultExceptions() {
    const today = todayLocalIso();
    return [
      {
        id: 1,
        requestedNp: 'OMJ-003',
        acceptedCodes: ['OMJ-001', 'OMJ-002'],
        acceptedCode: 'OMJ-001, OMJ-002',
        ruleType: 'substitute', // substitute | upc_alias
        durationType: 'temporary', // temporary | indefinite
        validFrom: today,
        validUntil: '2026-12-31',
        reason: 'Surtir misma junta en materiales alternos mientras llega embarque',
        active: true,
        createdAt: today
      },
      {
        id: 2,
        requestedNp: 'OMAC-DRV-CVT',
        acceptedCodes: ['7503029184012'],
        acceptedCode: '7503029184012',
        ruleType: 'upc_alias',
        durationType: 'indefinite',
        validFrom: '',
        validUntil: '',
        reason: 'Código UPC impreso en envase de aceite OMAC-DRV-CVT',
        active: true,
        createdAt: today
      },
      {
        id: 3,
        requestedNp: 'OMAC-NSN-CVT',
        acceptedCodes: ['0820099964108'],
        acceptedCode: '0820099964108',
        ruleType: 'upc_alias',
        durationType: 'indefinite',
        validFrom: '',
        validUntil: '',
        reason: 'Código UPC botella Nissan NS-3 Original CVT',
        active: true,
        createdAt: today
      }
    ];
  }

  function nowDisplay() {
    const d = new Date();
    const dd = pad(d.getDate(), 2);
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const hh = pad(d.getHours(), 2);
    const mm = pad(d.getMinutes(), 2);
    return `${dd} ${months[d.getMonth()]} · ${hh}:${mm}`;
  }

  function nowIsoFull() {
    const d = new Date();
    return `${todayIso()} ${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}`;
  }

  // ---------- Datos iniciales realistas del HUB ----------
  function buildSeedOps() {
    const fiscalEntities = [
      { id: 1, rfc: 'MOVO9710209P9', name: 'OMOVA COMERCIALIZADORA S.A. DE C.V.', relationship: 'own', active: true }
    ];
    const suppliers = [
      { id: 1, taxId: 'LIYUN-CN01', name: 'LIYUN TRANSMISSION PARTS', origin: 'Internacional', terms: 'Crédito 30 días', active: true },
      { id: 2, taxId: 'STUNT-MX02', name: 'STUNT MÉXICO S.A.', origin: 'Nacional', terms: 'Contado', active: true },
      { id: 3, taxId: 'POWERSTAR-03', name: 'POWERSTAR AUTO', origin: 'Internacional', terms: 'T/T Anticipado', active: true }
    ];
    const warehouses = [
      { id: 1, code: 'AZ', name: 'Almacén principal AZ', active: true },
      { id: 2, code: 'FULL', name: 'Mercado Libre Full', active: true },
      { id: 3, code: 'DEV', name: 'Devoluciones', active: true }
    ];
    const importNumbers = [
      { id: 1, number: '6TH', pedimento: '261618616003697', description: 'Sexta importación transmisión', active: true },
      { id: 2, number: '3RD', pedimento: '261618616001120', description: 'Tercera importación refacciones', active: true }
    ];

    const parts = [
      { np: 'OMF-006', oem: '31726-1XF00', desc: 'FILTRO CARTUCHO JF011E NISSAN SENTRA / X-TRAIL', cat: 'FILTRO CARTUCHO JF011 IMPORTACIÓN', unit: 'PZA', r1: '42', r3: '114', r6: '210', r12: '372' },
      { np: 'OMJ-011', oem: '31397-1XF0C', desc: 'JUNTA DE CÁRTER JF011E HULE-METAL 18 HOYOS', cat: 'JUNTA JF011 NISSAN IMPORTACIÓN', unit: 'PZA', r1: '39', r3: '102', r6: '180', r12: '336' },
      { np: 'OMC-004', oem: '31728-1XF03', desc: 'FILTRO CUERPO DE VÁLVULAS JF011E TOMA CORTA', cat: 'FILTRO CUERPO VALVULAS', unit: 'PZA', r1: '27', r3: '75', r6: '132', r12: '228' },
      { np: 'OMA-001', oem: '999MP-NS200P', desc: 'ACEITE TRANSMISIÓN CVT NS-2 / NS-3 BOTELLA 946ML', cat: 'ACEITE TRANSMISION CVT', unit: 'LTS', r1: '185', r3: '492', r6: '900', r12: '1680' },
      { np: 'OMOR-002', oem: '31526-1XG0A', desc: 'O-RING ENFRIADOR TRANSMISIÓN CVT JF011E', cat: 'O-RING', unit: 'PZA', r1: '40', r3: '108', r6: '192', r12: '348' },
      { np: 'OMSL-001', oem: 'JF011-SOL-01', desc: 'KIT DE SOLENOIDES JF011E RE0F10A', cat: 'SOLENOIDE', unit: 'PZA', r1: '11', r3: '27', r6: '48', r12: '84' },
      { np: 'OMSTK-01', oem: 'N/A', desc: 'STICKER GARANTÍA Y KILOMETRAJE AFINAZONE', cat: 'STICKER', unit: 'PZA', r1: '90', r3: '255', r6: '480', r12: '900' },
      { np: 'OMAC-DRV-CVT', oem: 'N/A', desc: 'ACEITE TRANSMISIÓN CVT DRIVE', cat: 'ACEITE TRANSMISIÓN CVT', unit: 'LTS', r1: '0', r3: '0', r6: '0', r12: '0' }
    ];

    const orders = [
      {
        id: 1,
        oc: 'OC-000001',
        op: 'OP-000001',
        supplier: 'LIYUN TRANSMISSION PARTS',
        supplierOrigin: 'Internacional',
        owner: 'MOVO9710209P9',
        status: 'CONSUMIDA',
        notes: 'Pedido inicial transmisión CVT Nissan/Mitsubishi',
        closedReason: '',
        lines: [
          { np: 'OMF-006', authorized: 80, costMxn: 68.5, ordered: 80, closedShort: 0 },
          { np: 'OMJ-011', authorized: 80, costMxn: 49.0, ordered: 80, closedShort: 0 },
          { np: 'OMC-004', authorized: 50, costMxn: 112.0, ordered: 50, closedShort: 0 },
          { np: 'OMOR-002', authorized: 100, costMxn: 14.5, ordered: 100, closedShort: 0 }
        ]
      },
      {
        id: 2,
        oc: 'OC-000002',
        op: 'OP-000002',
        supplier: 'STUNT MÉXICO S.A.',
        supplierOrigin: 'Nacional',
        owner: 'MOVO9710209P9',
        status: 'PREAUTORIZADA',
        notes: 'Reposición aceites CVT y solenoides',
        closedReason: '',
        lines: [
          { np: 'OMA-001', authorized: 300, costMxn: 135.0, ordered: 200, closedShort: 0 },
          { np: 'OMSL-001', authorized: 25, costMxn: 690.0, ordered: 15, closedShort: 0 }
        ]
      }
    ];

    const releases = [
      {
        id: 1,
        number: '0000001',
        oc: 'OC-000001',
        owner: 'MOVO9710209P9',
        supplier: 'LIYUN TRANSMISSION PARTS',
        supplierOrigin: 'Internacional',
        importNumber: '6TH',
        pedimento: '261618616003697',
        invoiceFolio: '',
        confirmedAt: '2026-11-10',
        arrivedAt: '2026-11-24',
        warehouse: 'AZ',
        stage: 'complete',
        closedWithShortage: false,
        lines: [
          { np: 'OMF-006', ordered: 80, ingressed: 80, costMxn: 68.5 },
          { np: 'OMJ-011', ordered: 80, ingressed: 80, costMxn: 49.0 },
          { np: 'OMC-004', ordered: 50, ingressed: 50, costMxn: 112.0 },
          { np: 'OMOR-002', ordered: 100, ingressed: 100, costMxn: 14.5 }
        ]
      },
      {
        id: 2,
        number: '0000002',
        oc: 'OC-000002',
        owner: 'MOVO9710209P9',
        supplier: 'STUNT MÉXICO S.A.',
        supplierOrigin: 'Nacional',
        importNumber: '',
        pedimento: '',
        invoiceFolio: 'F4025',
        confirmedAt: '2026-11-28',
        arrivedAt: '2026-12-01',
        warehouse: 'AZ',
        stage: 'complete',
        closedWithShortage: false,
        lines: [
          { np: 'OMA-001', ordered: 120, ingressed: 120, costMxn: 135.0 }
        ]
      },
      {
        id: 3,
        number: '0000003',
        oc: 'OC-000002',
        owner: 'MOVO9710209P9',
        supplier: 'STUNT MÉXICO S.A.',
        supplierOrigin: 'Nacional',
        importNumber: '',
        pedimento: '',
        invoiceFolio: 'F4089',
        confirmedAt: '2026-12-02',
        arrivedAt: '2026-12-03',
        warehouse: 'AZ',
        stage: 'to_ingress',
        closedWithShortage: false,
        lines: [
          { np: 'OMA-001', ordered: 80, ingressed: 0, costMxn: 135.0 }
        ]
      },
      {
        id: 4,
        number: '0000004',
        oc: 'OC-000002',
        owner: 'MOVO9710209P9',
        supplier: 'STUNT MÉXICO S.A.',
        supplierOrigin: 'Nacional',
        importNumber: '',
        pedimento: '',
        invoiceFolio: '',
        confirmedAt: '2026-12-03',
        arrivedAt: '',
        warehouse: 'AZ',
        stage: 'to_receive',
        closedWithShortage: false,
        lines: [
          { np: 'OMSL-001', ordered: 15, ingressed: 0, costMxn: 690.0 }
        ]
      }
    ];

    const entries = [
      { id: 1, entryNumber: 'ENT-0000001', np: 'OMF-006', owner: 'MOVO9710209P9', oc: 'OC-000001', releaseNumber: '0000001', supplier: 'LIYUN TRANSMISSION PARTS', pedimento: '261618616003697', receivedAt: '2026-11-24', condition: 'Nuevo', costMxn: 68.5, costUsd: 3.42, qtyInitial: 80, stock: { AZ: 62, FULL: 15, DEV: 1 } },
      { id: 2, entryNumber: 'ENT-0000002', np: 'OMJ-011', owner: 'MOVO9710209P9', oc: 'OC-000001', releaseNumber: '0000001', supplier: 'LIYUN TRANSMISSION PARTS', pedimento: '261618616003697', receivedAt: '2026-11-24', condition: 'Nuevo', costMxn: 49.0, costUsd: 2.45, qtyInitial: 80, stock: { AZ: 64, FULL: 14, DEV: 0 } },
      { id: 3, entryNumber: 'ENT-0000003', np: 'OMC-004', owner: 'MOVO9710209P9', oc: 'OC-000001', releaseNumber: '0000001', supplier: 'LIYUN TRANSMISSION PARTS', pedimento: '261618616003697', receivedAt: '2026-11-24', condition: 'Nuevo', costMxn: 112.0, costUsd: 5.60, qtyInitial: 50, stock: { AZ: 40, FULL: 8, DEV: 0 } },
      { id: 4, entryNumber: 'ENT-0000004', np: 'OMOR-002', owner: 'MOVO9710209P9', oc: 'OC-000001', releaseNumber: '0000001', supplier: 'LIYUN TRANSMISSION PARTS', pedimento: '261618616003697', receivedAt: '2026-11-24', condition: 'Nuevo', costMxn: 14.5, costUsd: 0.72, qtyInitial: 100, stock: { AZ: 82, FULL: 16, DEV: 0 } },
      { id: 5, entryNumber: 'ENT-0000005', np: 'OMA-001', owner: 'MOVO9710209P9', oc: 'OC-000002', releaseNumber: '0000002', supplier: 'STUNT MÉXICO S.A.', pedimento: 'F4025', receivedAt: '2026-12-01', condition: 'Nuevo', costMxn: 135.0, costUsd: 6.75, qtyInitial: 120, stock: { AZ: 90, FULL: 24, DEV: 0 } }
    ];

    const transfers = [
      { id: 1, code: 'TRA-000001', date: '2026-12-02 10:15', np: 'OMF-006', owner: 'MOVO9710209P9', from: 'AZ', to: 'FULL', qty: 15, entriesText: 'ENT-0000001 (15)', allocations: [{ entryNumber: 'ENT-0000001', qty: 15 }], reason: 'Envío a Mercado Libre Full', user: 'GOD', cancelled: false },
      { id: 2, code: 'TRA-000002', date: '2026-12-02 10:22', np: 'OMJ-011', owner: 'MOVO9710209P9', from: 'AZ', to: 'FULL', qty: 14, entriesText: 'ENT-0000002 (14)', allocations: [{ entryNumber: 'ENT-0000002', qty: 14 }], reason: 'Envío a Mercado Libre Full', user: 'GOD', cancelled: false },
      { id: 3, code: 'TRA-000003', date: '2026-12-02 11:05', np: 'OMA-001', owner: 'MOVO9710209P9', from: 'AZ', to: 'FULL', qty: 24, entriesText: 'ENT-0000005 (24)', allocations: [{ entryNumber: 'ENT-0000005', qty: 24 }], reason: 'Reabasto Full semana 49', user: 'GOD', cancelled: false }
    ];

    const movements = [
      { id: 'MOV-0001', date: '2026-11-24 16:00', type: 'INGRESO', np: 'OMF-006', entryNumber: 'ENT-0000001', owner: 'MOVO9710209P9', wh: 'AZ', qty: 80, balanceBefore: 0, balanceAfter: 80, origin: '0000001', condition: 'Nuevo', supplier: 'LIYUN TRANSMISSION PARTS', reason: 'Ingreso de compra internacional', user: 'GOD' },
      { id: 'MOV-0002', date: '2026-11-24 16:02', type: 'INGRESO', np: 'OMJ-011', entryNumber: 'ENT-0000002', owner: 'MOVO9710209P9', wh: 'AZ', qty: 80, balanceBefore: 0, balanceAfter: 80, origin: '0000001', condition: 'Nuevo', supplier: 'LIYUN TRANSMISSION PARTS', reason: 'Ingreso de compra internacional', user: 'GOD' },
      { id: 'MOV-0003', date: '2026-11-24 16:05', type: 'INGRESO', np: 'OMC-004', entryNumber: 'ENT-0000003', owner: 'MOVO9710209P9', wh: 'AZ', qty: 50, balanceBefore: 0, balanceAfter: 50, origin: '0000001', condition: 'Nuevo', supplier: 'LIYUN TRANSMISSION PARTS', reason: 'Ingreso de compra internacional', user: 'GOD' },
      { id: 'MOV-0004', date: '2026-12-01 12:30', type: 'INGRESO', np: 'OMA-001', entryNumber: 'ENT-0000005', owner: 'MOVO9710209P9', wh: 'AZ', qty: 120, balanceBefore: 0, balanceAfter: 120, origin: '0000002', condition: 'Nuevo', supplier: 'STUNT MÉXICO S.A.', reason: 'Ingreso proveedor nacional', user: 'GOD' },
      { id: 'MOV-0005', date: '2026-12-02 10:15', type: 'TRASLADO', np: 'OMF-006', entryNumber: 'ENT-0000001', owner: 'MOVO9710209P9', wh: 'AZ → FULL', qty: -15, balanceBefore: 77, balanceAfter: 62, origin: 'TRA-000001', condition: 'Nuevo', supplier: 'LIYUN TRANSMISSION PARTS', reason: 'Envío a Mercado Libre Full', user: 'GOD' },
      { id: 'MOV-0006', date: '2026-12-03 14:20', type: 'VENTA', np: 'OMF-006', entryNumber: 'ENT-0000001', owner: 'MOVO9710209P9', wh: 'AZ', qty: -2, balanceBefore: 64, balanceAfter: 62, origin: '2000013894510291', condition: 'Nuevo', supplier: 'LIYUN TRANSMISSION PARTS', reason: 'Salida de almacén por venta', user: 'GOD' },
      { id: 'MOV-0007', date: '2026-12-03 17:10', type: 'DEVOLUCIÓN', np: 'OMF-006', entryNumber: 'ENT-0000001', owner: 'MOVO9710209P9', wh: 'DEV', qty: 1, balanceBefore: 0, balanceAfter: 1, origin: '2000013894510291', condition: 'Nuevo', supplier: 'LIYUN TRANSMISSION PARTS', reason: 'Devolución de cliente por compatibilidad', user: 'GOD' }
    ];

    const recipes = [
      {
        id: 487,
        ID_Omova: 'KFT-0001',
        Entidad_Fiscal: 'MOVO9710209P9',
        '#_Publicación_ML': '1842905512',
        '#_ASIN_AMZ': 'B09X1KFT01',
        ID_Web_AFZ: 'AFZ-487',
        Directo: 'DIR-001',
        URL_OCF: '',
        Clasificación_Producto: 'KAT',
        Transmisión: 'JF011E / RE0F10A',
        Marca_Auto: 'NISSAN',
        Modelo_Auto: 'SENTRA / X-TRAIL / ROGUE',
        Año_Inicio: '2007',
        Año_Final: '2016',
        Final_Producción: '2016',
        Volumen_Cilindros: '2.0L / 2.5L',
        Cantidad_Cilindros: '4',
        Detalle_Cilindros: 'L4',
        Marca_Aceite: 'AFINAZONE',
        Especificación_Aceite: 'CVT NS-2 / NS-3',
        Precio_lista: '1490',
        RECETA: 'OMF-006, 1 | OMJ-011, 1 | OMC-004, 1 | OMA-001, 5 | OMOR-002, 1'
      },
      {
        id: 486,
        ID_Omova: 'KFT-0002',
        Entidad_Fiscal: 'MOVO9710209P9',
        '#_Publicación_ML': '2194038820',
        '#_ASIN_AMZ': 'B09X1KFT02',
        ID_Web_AFZ: 'AFZ-486',
        Directo: 'DIR-002',
        URL_OCF: '',
        Clasificación_Producto: 'KAT',
        Transmisión: 'JF011E',
        Marca_Auto: 'MITSUBISHI',
        Modelo_Auto: 'LANCER / OUTLANDER',
        Año_Inicio: '2008',
        Año_Final: '2017',
        Final_Producción: '2017',
        Volumen_Cilindros: '2.0L / 2.4L',
        Cantidad_Cilindros: '4',
        Detalle_Cilindros: 'L4',
        Marca_Aceite: 'AFINAZONE',
        Especificación_Aceite: 'CVT J1 / J4',
        Precio_lista: '1580',
        RECETA: 'OMF-006, 1 | OMJ-011, 1 | OMA-001, 6 | OMOR-002, 1'
      },
      {
        id: 485,
        ID_Omova: 'FLT-0014',
        Entidad_Fiscal: 'MOVO9710209P9',
        '#_Publicación_ML': '1993021455',
        '#_ASIN_AMZ': 'B09X1FLT14',
        ID_Web_AFZ: 'AFZ-485',
        Directo: '',
        URL_OCF: '',
        Clasificación_Producto: 'FILTRO',
        Transmisión: 'JF011E',
        Marca_Auto: 'NISSAN',
        Modelo_Auto: 'SENTRA / ALTIMA',
        Año_Inicio: '2007',
        Año_Final: '2014',
        Final_Producción: '2014',
        Volumen_Cilindros: '2.0L',
        Cantidad_Cilindros: '4',
        Detalle_Cilindros: 'L4',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '420',
        RECETA: 'OMF-006, 1 | OMOR-002, 1'
      },
      {
        id: 484,
        ID_Omova: 'SOL-0008',
        Entidad_Fiscal: 'MOVO9710209P9',
        '#_Publicación_ML': '2450019283',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: 'AFZ-484',
        Directo: '',
        URL_OCF: '',
        Clasificación_Producto: 'SOLENOIDE',
        Transmisión: 'JF011E',
        Marca_Auto: 'NISSAN',
        Modelo_Auto: 'X-TRAIL',
        Año_Inicio: '2008',
        Año_Final: '2014',
        Final_Producción: '2014',
        Volumen_Cilindros: '2.5L',
        Cantidad_Cilindros: '4',
        Detalle_Cilindros: 'L4',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '1890',
        RECETA: 'OMSL-001, 1'
      },
      {
        id: 483,
        ID_Omova: 'CFB-0001',
        Entidad_Fiscal: 'MOVO9710209P9',
        '#_Publicación_ML': '2561100347',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        Directo: '',
        URL_OCF: 'https://omovacarbonfiber.com/cfb-0001',
        Clasificación_Producto: 'FIBRA DE CARBONO',
        Transmisión: '',
        Marca_Auto: '',
        Modelo_Auto: '',
        Año_Inicio: '',
        Año_Final: '',
        Final_Producción: '',
        Volumen_Cilindros: '',
        Cantidad_Cilindros: '',
        Detalle_Cilindros: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '3200',
        RECETA: 'OM1, 1 | CF1, 2'
      }
    ];

    const hubImports = buildHubImportsFromRecipes(recipes);

    const sales = [
      {
        id: 101,
        number: '2000013901124501',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId: 1,
        owner: 'MOVO9710209P9',
        full: false,
        loadedAt: '04 Dec · 08:12',
        deliveryAt: '04 Dec · 16:00',
        deliveryRaw: `${todayIso()} 16:00`,
        status: 'loaded',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KF',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMJ-011', qty: 1, scanned: 0 },
              { np: 'OMC-004', qty: 1, scanned: 0 },
              { np: 'OMA-001', qty: 5, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      {
        id: 102,
        number: '112-8849201-4401923',
        channel: 'amazon',
        channelLabel: 'Amazon FBM',
        ownerId: 1,
        owner: 'MOVO9710209P9',
        full: false,
        loadedAt: `${todayIso().slice(5)} · 07:45`,
        deliveryAt: `${daysFromTodayIso(1).slice(5)} · 13:30`,
        deliveryRaw: `${daysFromTodayIso(1)} 13:30`,
        status: 'in_fulfillment',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: 'B09X1FLT14',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho Transmisión CVT JF011E Nissan Sentra + O-Ring',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      {
        id: 103,
        number: '849201',
        channel: 'pagina_web',
        channelLabel: 'Web Afinazone',
        ownerId: 1,
        owner: 'MOVO9710209P9',
        full: false,
        loadedAt: `${daysFromTodayIso(-1).slice(5)} · 15:10`,
        deliveryAt: `${daysFromTodayIso(-1).slice(5)} · 18:00`,
        deliveryRaw: `${daysFromTodayIso(-1)} 18:00`,
        status: 'in_fulfillment',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: 'AFZ-486',
            idOmova: 'KFT-0002',
            classification: 'KF',
            title: 'Kit Afinación CVT Mitsubishi Lancer / Outlander 2008-2017',
            price: 1580,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMJ-011', qty: 1, scanned: 0 },
              { np: 'OMA-001', qty: 6, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      {
        id: 104,
        number: '2000013894510291',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId: 1,
        owner: 'MOVO9710209P9',
        full: false,
        loadedAt: '03 Dec · 16:40',
        deliveryAt: '03 Dec · 18:00',
        deliveryRaw: '2026-12-03 18:00',
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'authorized',
        exited: true,
        exitedAt: '2026-12-03 14:20',
        exitedWarehouse: 'AZ',
        returned: false,
        returnReason: '',
        allocations: [
          { np: 'OMF-006', qty: 2, entryNumber: 'ENT-0000001', oc: 'OC-000001', releaseNumber: '0000001', supplier: 'LIYUN TRANSMISSION PARTS', pedimento: '261618616003697', receivedAt: '2026-11-24', unitCostMxn: 68.5 }
        ],
        items: [
          {
            pubCode: '1993021455',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho CVT JF011E Nissan Sentra / Altima',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 2, scanned: 2, pickedNp: 'OMF-006', pickedQty: 2 }
            ]
          }
        ]
      },
      {
        id: 105,
        number: '2000013899001122',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId: 1,
        owner: 'MOVO9710209P9',
        full: false,
        loadedAt: '04 Dec · 08:25',
        deliveryAt: '04 Dec · 17:00',
        deliveryRaw: `${todayIso()} 17:00`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KF',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMJ-011', qty: 1, scanned: 1, pickedNp: 'OMJ-012', pickedQty: 1, usedException: true, exceptionNote: 'Sustituto OMJ-012' },
              { np: 'OMC-004', qty: 1, scanned: 1, pickedNp: 'OMC-004', pickedQty: 1 },
              { np: 'OMA-001', qty: 5, scanned: 5, pickedNp: 'OMA-001', pickedQty: 5 },
              { np: 'OMOR-002', qty: 1, scanned: 1, pickedNp: 'OMOR-002', pickedQty: 1 }
            ]
          }
        ]
      },
      {
        id: 106,
        number: '2000016422348969',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId: 1,
        owner: 'MOVO9710209P9',
        full: false,
        loadedAt: '03 Dec · 15:51',
        firstPickedAt: '03 Dec · 16:12',
        deliveryAt: '03 Dec · 18:00',
        deliveryRaw: '2026-12-03 18:00',
        status: 'cancelled',
        printed: true,
        pendingStock: false,
        requiresReschedule: false,
        returnedToLoad: true,
        reportType: 'cancelled',
        reportNote: 'ERROR AL SURTIDO',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KF',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMJ-011', qty: 1, scanned: 0 },
              { np: 'OMC-004', qty: 1, scanned: 0 },
              { np: 'OMA-001', qty: 5, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      {
        id: 107,
        number: '2000013905541200',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId: 1,
        owner: 'MOVO9710209P9',
        full: true,
        loadedAt: `${todayIso().slice(5)} · 09:05`,
        deliveryAt: `${todayIso().slice(5)} · 18:00`,
        deliveryRaw: `${todayIso()} 18:00`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KF',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMJ-011', qty: 1, scanned: 1, pickedNp: 'OMJ-011', pickedQty: 1 },
              { np: 'OMC-004', qty: 1, scanned: 1, pickedNp: 'OMC-004', pickedQty: 1 },
              { np: 'OMA-001', qty: 5, scanned: 5, pickedNp: 'OMA-001', pickedQty: 5 },
              { np: 'OMOR-002', qty: 1, scanned: 1, pickedNp: 'OMOR-002', pickedQty: 1 }
            ]
          }
        ]
      },
      {
        id: 108,
        number: '2000013906677889',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId: 1,
        owner: 'MOVO9710209P9',
        full: false,
        loadedAt: `${todayIso().slice(5)} · 09:18`,
        deliveryAt: `${todayIso().slice(5)} · 17:00`,
        deliveryRaw: `${todayIso()} 17:00`,
        status: 'loaded',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KF',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMJ-011', qty: 1, scanned: 0 },
              { np: 'OMA-001', qty: 5, scanned: 0 }
            ]
          },
          {
            pubCode: '1993021455',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho CVT JF011E Nissan Sentra / Altima',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      }
    ];

    const initialImports = [
      { id: 1, fileName: 'Plantilla_Numeros_de_parte.xlsx', type: 'Números de parte', status: 'CONFIRMED', rows: parts.length, date: '2026-12-03 17:10' },
      { id: 2, fileName: 'Plantilla_Base_inicial_HUB.xlsx', type: 'Releases (Hoja 6)', status: 'CONFIRMED', rows: entries.length, date: '2026-12-03 17:12' },
      { id: 3, fileName: 'Plantilla_Recetario_OMOVA_HUB.xlsx', type: 'Recetario', status: 'READY_TO_CONFIRM', rows: recipes.length, date: '2026-12-03 17:15' }
    ];

    const users = [
      { id: 1, alias: 'GOD', email: 'god@afinazone.com', nombre: 'Admin', primerApellido: 'OMOVA', segundoApellido: 'HUB', telefono: '4613126256', whatsapp: '4613126256', fechaRegistro: '2026-09-01', descuento: '0%', nivel: 'Sin nivel', rfc: 'MOVO9710209P9', curp: '—', cp: '38000', calle: 'Blvd. Adolfo López Mateos', colonia: 'Centro', ciudad: 'Celaya', localidad: 'Celaya', estado: 'Guanajuato', numExt: '100', numInt: '—', regimen: '601', usoCfdi: 'G03', formaPago: '03', sector: 'Automotriz', agente: 'Omar Montoya', metodoPago: 'PUE', credito: 'N/A', rol: 'admin', activo: 'Activo' },
      { id: 2, alias: 'Chaires', email: 'procesos@omova-comercializadora.com', nombre: 'Arturo', primerApellido: 'Chaires', segundoApellido: '—', telefono: '4610001122', whatsapp: '4610001122', fechaRegistro: '2026-09-10', descuento: '0%', nivel: 'Sin nivel', rfc: '—', curp: '—', cp: '38000', calle: '—', colonia: '—', ciudad: 'Celaya', localidad: 'Celaya', estado: 'Guanajuato', numExt: '—', numInt: '—', regimen: '—', usoCfdi: '—', formaPago: '—', sector: 'Operaciones', agente: 'Omar Montoya', metodoPago: '—', credito: '—', rol: 'Operador de inventario', activo: 'Activo' },
      { id: 3, alias: 'Armando', email: 'planeacion@omova-comercializadora.com', nombre: 'Armando', primerApellido: 'Lara', segundoApellido: '—', telefono: '4610003344', whatsapp: '4610003344', fechaRegistro: '2026-09-12', descuento: '0%', nivel: 'Sin nivel', rfc: '—', curp: '—', cp: '38000', calle: '—', colonia: '—', ciudad: 'Celaya', localidad: 'Celaya', estado: 'Guanajuato', numExt: '—', numInt: '—', regimen: '—', usoCfdi: '—', formaPago: '—', sector: 'Planeación', agente: 'Omar Montoya', metodoPago: '—', credito: '—', rol: 'Submaster', activo: 'Activo' },
      { id: 4, alias: 'Perla', email: 'finanzas@omova-comercializadora.com', nombre: 'Perla', primerApellido: 'Morales', segundoApellido: '—', telefono: '4610005566', whatsapp: '4610005566', fechaRegistro: '2026-09-15', descuento: '0%', nivel: 'Sin nivel', rfc: '—', curp: '—', cp: '38000', calle: '—', colonia: '—', ciudad: 'Celaya', localidad: 'Celaya', estado: 'Guanajuato', numExt: '—', numInt: '—', regimen: '—', usoCfdi: '—', formaPago: '—', sector: 'Finanzas', agente: 'Omar Montoya', metodoPago: '—', credito: '—', rol: 'Contabilidad', activo: 'Activo' }
    ];

    const roles = [
      { id: 1, name: 'god', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 234 },
      { id: 2, name: 'submaster', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 95 },
      { id: 3, name: 'contabilidad', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 42 },
      { id: 4, name: 'auxiliar contabilidad', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 28 },
      { id: 5, name: 'marketing', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 24 },
      { id: 6, name: 'publicador', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 16 },
      { id: 7, name: 'despachador', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 18 },
      { id: 8, name: 'Omova', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 12 },
      { id: 9, name: 'Afinazone', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 12 },
      { id: 10, name: 'E commerce landing', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 10 },
      { id: 11, name: 'omova_hub_operator', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 38 },
      { id: 12, name: 'inventory_operator', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-12-28 12:00:00', permissionsCount: 54 }
    ];

    const permissions = [
      { id: 1, name: 'omova-hub.import', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-11-13 12:00:00', roles: 'admin, Submaster' },
      { id: 2, name: 'inventory.orders.create', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-11-13 12:00:00', roles: 'admin, Submaster' },
      { id: 3, name: 'inventory.receive', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-11-13 12:00:00', roles: 'admin, Operador de inventario' },
      { id: 4, name: 'inventory.ingress', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-11-13 12:00:00', roles: 'admin, Contabilidad, Operador de inventario' },
      { id: 5, name: 'sales.fulfill', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-11-13 12:00:00', roles: 'admin, Despachador' },
      { id: 6, name: 'sales.authorize-exit', guard: 'web', createdAt: '2026-09-01 10:00:00', updatedAt: '2026-11-13 12:00:00', roles: 'admin, Operador de inventario' }
    ];

    const seeded = {
      seq: { oc: 2, op: 2, rel: 4, ent: 5, tr: 3, mov: 7, imp: 3, sale: 120, adj: 1 },
      fiscalEntities,
      suppliers,
      warehouses,
      importNumbers,
      parts,
      orders,
      releases,
      entries,
      transfers,
      stockAdjustments: [],
      movements,
      recipes,
      hubImports,
      initialImports,
      users,
      roles,
      permissions,
      sales,
      exceptions: buildDefaultExceptions()
    };
    return ensureDemoScenarios(seeded);
  }

  // Claves usadas en recetas que no están dadas de alta en Números de parte
  let recipeOnlyCodes = [];

  // Limpia de lo guardado en el navegador las piezas de relleno que se inventaban antes
  function dropFillerParts(ops) {
    const codes = new Set(Array.isArray(ops.recipeOnlyCodes) ? ops.recipeOnlyCodes : []);
    if (Array.isArray(ops.parts)) {
      ops.parts = ops.parts.filter((p) => {
        const filler = p && p.desc === 'Componente referenciado en Recetario Omova HUB';
        if (filler) codes.add(String(p.np || '').trim().toUpperCase());
        return !filler;
      });
    }
    ops.recipeOnlyCodes = Array.from(codes);
    recipeOnlyCodes = ops.recipeOnlyCodes;
  }

  // Deja los datos de prueba (hoja, demo y lo guardado en el navegador) con los nombres del HUB en línea
  const DEMO_OWNER = 'MOVO9710209P9';
  const RETIRED_OWNERS = ['AFZ210415ABC', 'AAU190722QM4'];
  const ONLINE_UNITS = { PZ: 'PZA', PIEZA: 'PZA', PIEZAS: 'PZA', LITRO: 'LTS', LITROS: 'LTS', LT: 'LTS' };

  function alignWithOnline(ops) {
    if (Array.isArray(ops.fiscalEntities)) {
      const kept = ops.fiscalEntities.filter((f) => !RETIRED_OWNERS.includes(String(f.rfc || '').toUpperCase()));
      if (kept.length) ops.fiscalEntities = kept;
    }
    const swapOwner = (node) => {
      if (!node || typeof node !== 'object') return;
      Object.keys(node).forEach((k) => {
        const v = node[k];
        if (typeof v === 'string') {
          RETIRED_OWNERS.forEach((rfc) => { if (node[k].includes(rfc)) node[k] = node[k].split(rfc).join(DEMO_OWNER); });
        } else swapOwner(v);
      });
    };
    swapOwner(ops);
    (ops.parts || []).forEach((p) => {
      const u = String(p.unit || '').trim().toUpperCase();
      if (ONLINE_UNITS[u]) p.unit = ONLINE_UNITS[u];
    });
    (ops.orders || []).forEach((o) => { if (o.status === 'ABIERTA') o.status = 'PREAUTORIZADA'; });
    (ops.recipes || []).forEach((r) => { if (r.Clasificación_Producto === 'FIBRA + FLAKES') r.Clasificación_Producto = 'KIT FIBRA'; });
    (ops.hubImports || []).forEach((imp) => (imp.rows || []).forEach((r) => { if (r.classification === 'FIBRA + FLAKES') r.classification = 'KIT FIBRA'; }));
  }

  // Garantiza escenarios de prueba visibles para todos los cambios propuestos (16-28),
  // tanto en modo local como después de sincronizar con Google Sheets.
  function ensureDemoScenarios(ops) {
    if (!ops) return ops;
    dropFillerParts(ops);
    alignWithOnline(ops);
    const owner = (ops.fiscalEntities && ops.fiscalEntities[0] && ops.fiscalEntities[0].rfc) || 'MOVO9710209P9';
    const owner2 = (ops.fiscalEntities && ops.fiscalEntities[1] && ops.fiscalEntities[1].rfc) || owner;
    const ownerId = (ops.fiscalEntities && ops.fiscalEntities[0] && ops.fiscalEntities[0].id) || 1;
    const tToday = todayIso();
    const tYest = daysFromTodayIso(-1);
    const tTom = daysFromTodayIso(1);
    const hPlus2 = hoursFromNowInfo(2);
    const hPlus10 = hoursFromNowInfo(10);

    // 1. Ventas de prueba para Cargar ventas, Panel de surtido y Ver ventas
    ops.sales = Array.isArray(ops.sales) ? ops.sales : [];
    const hasSaleNum = (numStr) => ops.sales.some((s) => String(s.number) === String(numStr));
    let nextSaleId = Math.max(200, ...ops.sales.map((s) => Number(s.id) || 0)) + 1;

    const demoSales = [
      // Cargar ventas: Amazon FBM (Cambio 26)
      {
        number: '112-9041822-7731209',
        channel: 'amazon',
        channelLabel: 'Amazon FBM',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 08:40`,
        deliveryAt: `${tToday.slice(5)} · 17:30`,
        deliveryRaw: `${tToday} 17:30`,
        status: 'loaded',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: 'B09X1FLT14',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho Transmisión CVT JF011E Nissan Sentra + O-Ring',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      // Cargar ventas: Mercado Libre Full listo para mandar directo a Ver ventas (Cambios 17, 18, 28)
      {
        number: '2000013907788990',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: true,
        loadedAt: `${tToday.slice(5)} · 09:12`,
        deliveryAt: `${tToday.slice(5)} · 18:00`,
        deliveryRaw: `${tToday} 18:00`,
        status: 'loaded',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KAT',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMJ-011', qty: 1, scanned: 0 },
              { np: 'OMC-004', qty: 1, scanned: 0 },
              { np: 'OMA-001', qty: 5, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      // Cargar ventas: Venta conjunta (2 productos) para ver Editar receta directo (Cambio 19)
      {
        number: '2000013906677889',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 09:18`,
        deliveryAt: `${tToday.slice(5)} · 17:00`,
        deliveryRaw: `${tToday} 17:00`,
        status: 'loaded',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KAT',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMJ-011', qty: 1, scanned: 0 },
              { np: 'OMA-001', qty: 5, scanned: 0 }
            ]
          },
          {
            pubCode: '1993021455',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho CVT JF011E Nissan Sentra / Altima',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      // Panel de surtido: VENCIDA · URGENTE (ayer) (Cambio 20)
      {
        number: '849201',
        channel: 'pagina_web',
        channelLabel: 'Web Afinazone',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tYest.slice(5)} · 15:10`,
        deliveryAt: `${tYest.slice(5)} · 18:00`,
        deliveryRaw: `${tYest} 18:00`,
        status: 'in_fulfillment',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: 'AFZ-486',
            idOmova: 'KFT-0002',
            classification: 'KAT',
            title: 'Kit Afinación CVT Mitsubishi Lancer / Outlander 2008-2017',
            price: 1580,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMJ-011', qty: 1, scanned: 0 },
              { np: 'OMA-001', qty: 6, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      // Panel de surtido: URGENTE hoy (+2h) (Cambio 20)
      {
        number: '2000013908811223',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 08:30`,
        deliveryAt: hPlus2.display,
        deliveryRaw: hPlus2.raw,
        status: 'in_fulfillment',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KAT',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMJ-011', qty: 1, scanned: 0 },
              { np: 'OMA-001', qty: 5, scanned: 0 }
            ]
          }
        ]
      },
      // Panel de surtido: PRONTO (+10h) (Cambio 20)
      {
        number: '2000013908811224',
        channel: 'amazon',
        channelLabel: 'Amazon FBM',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 09:00`,
        deliveryAt: hPlus10.display,
        deliveryRaw: hPlus10.raw,
        status: 'in_fulfillment',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: 'B09X1FLT14',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho Transmisión CVT JF011E Nissan Sentra + O-Ring',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      // Panel de surtido: A TIEMPO (mañana) (Cambio 20)
      {
        number: '112-8849201-4401923',
        channel: 'amazon',
        channelLabel: 'Amazon FBM',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 07:45`,
        deliveryAt: `${tTom.slice(5)} · 13:30`,
        deliveryRaw: `${tTom} 13:30`,
        status: 'in_fulfillment',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: 'B09X1FLT14',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho Transmisión CVT JF011E Nissan Sentra + O-Ring',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 0 },
              { np: 'OMOR-002', qty: 1, scanned: 0 }
            ]
          }
        ]
      },
      // Ver ventas: Full · Por revisar (Cambios 17, 21, 28)
      {
        number: '2000013905541200',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: true,
        loadedAt: `${tToday.slice(5)} · 09:05`,
        deliveryAt: `${tToday.slice(5)} · 18:00`,
        deliveryRaw: `${tToday} 18:00`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KAT',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMJ-011', qty: 1, scanned: 1, pickedNp: 'OMJ-011', pickedQty: 1 },
              { np: 'OMC-004', qty: 1, scanned: 1, pickedNp: 'OMC-004', pickedQty: 1 },
              { np: 'OMA-001', qty: 5, scanned: 5, pickedNp: 'OMA-001', pickedQty: 5 },
              { np: 'OMOR-002', qty: 1, scanned: 1, pickedNp: 'OMOR-002', pickedQty: 1 }
            ]
          }
        ]
      },
      // Ver ventas: Full · Autorizada lista para salida de almacén FULL (Cambios 17, 28)
      {
        number: '2000013905541299',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: true,
        loadedAt: `${tToday.slice(5)} · 08:15`,
        deliveryAt: `${tToday.slice(5)} · 16:00`,
        deliveryRaw: `${tToday} 16:00`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'authorized',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1993021455',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho CVT JF011E Nissan Sentra / Altima',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMOR-002', qty: 1, scanned: 1, pickedNp: 'OMOR-002', pickedQty: 1 }
            ]
          }
        ]
      },
      // Ver ventas: Surtida con pieza equivalente (excepción) (Cambio 26)
      {
        number: '2000013899001122',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 08:25`,
        deliveryAt: `${tToday.slice(5)} · 17:00`,
        deliveryRaw: `${tToday} 17:00`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KAT',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMJ-011', qty: 1, scanned: 1, pickedNp: 'OMJ-012', pickedQty: 1, usedException: true, exceptionNote: 'Sustituto OMJ-012' },
              { np: 'OMC-004', qty: 1, scanned: 1, pickedNp: 'OMC-004', pickedQty: 1 },
              { np: 'OMA-001', qty: 5, scanned: 5, pickedNp: 'OMA-001', pickedQty: 5 },
              { np: 'OMOR-002', qty: 1, scanned: 1, pickedNp: 'OMOR-002', pickedQty: 1 }
            ]
          }
        ]
      },
      // Ver ventas: Amazon FBM por revisar (Cambios 21, 26)
      {
        number: '112-7722901-3310045',
        channel: 'amazon',
        channelLabel: 'Amazon FBM',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 07:50`,
        deliveryAt: `${tToday.slice(5)} · 16:00`,
        deliveryRaw: `${tToday} 16:00`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: 'B09X1FLT14',
            idOmova: 'FLT-0014',
            classification: 'FILTRO',
            title: 'Filtro Cartucho Transmisión CVT JF011E Nissan Sentra + O-Ring',
            price: 420,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMOR-002', qty: 1, scanned: 1, pickedNp: 'OMOR-002', pickedQty: 1 }
            ]
          }
        ]
      },
      // Ver ventas: Receta actualizada después del surtido (Cambio 33 · ejemplo real 2000016657990461)
      {
        number: '2000016657990461',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 07:40`,
        deliveryAt: `${tToday.slice(5)} · 15:00`,
        deliveryRaw: `${tToday} 15:00`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'authorized',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        recipeFrozenAt: `${tToday.slice(5)} · 07:55`,
        recipeChangedAfterFulfillment: true,
        recipeChangedNote: 'El recetario agregó OMOR-009 × 1 después del surtido; se conserva la receta congelada al surtir.',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KAT',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            liveRecipeAddedParts: [{ np: 'OMOR-009', qty: 1 }],
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMJ-011', qty: 1, scanned: 1, pickedNp: 'OMJ-011', pickedQty: 1 },
              { np: 'OMC-004', qty: 1, scanned: 1, pickedNp: 'OMC-004', pickedQty: 1 },
              { np: 'OMA-001', qty: 5, scanned: 5, pickedNp: 'OMA-001', pickedQty: 5 },
              { np: 'OMOR-002', qty: 1, scanned: 1, pickedNp: 'OMOR-002', pickedQty: 1 }
            ]
          }
        ]
      },
      // Ver ventas: Discrepancia real sin excepción (Cambios 32 y 33 · bloquea salida)
      {
        number: '2000016657990888',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 07:30`,
        deliveryAt: `${tToday.slice(5)} · 15:30`,
        deliveryRaw: `${tToday} 15:30`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'authorized',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        recipeFrozenAt: `${tToday.slice(5)} · 07:45`,
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KAT',
            title: 'Kit Afinación Transmisión Cvt Nissan Sentra X-trail Jf011e + 5l Aceite',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMJ-011', qty: 1, scanned: 1, pickedNp: 'OMJ-011', pickedQty: 1 },
              { np: 'OMC-004', qty: 1, scanned: 1, pickedNp: 'OMC-004', pickedQty: 1 },
              { np: 'OMA-001', qty: 5, scanned: 4, pickedNp: 'OMA-001', pickedQty: 4 },
              { np: 'OMOR-002', qty: 1, scanned: 1, pickedNp: 'OMOR-002', pickedQty: 1 }
            ]
          }
        ]
      }
    ];

    demoSales.forEach((ds) => {
      if (!hasSaleNum(ds.number)) {
        ops.sales.push({ id: nextSaleId++, ...ds });
      }
    });
    ops.seq.sale = Math.max(ops.seq.sale || 200, nextSaleId);

    // 2. Órdenes adicionales para probar buscador, filtros, paginación y XLSX (Cambio 24)
    ops.orders = Array.isArray(ops.orders) ? ops.orders : [];
    const extraOrders = [
      {
        oc: 'OC-000003',
        op: 'OP-000003',
        supplier: 'LIYUN TRANSMISSION PARTS',
        supplierOrigin: 'Internacional',
        owner,
        status: 'PARCIAL',
        notes: 'Reposición juntas y filtros Q4',
        closedReason: '',
        lines: [
          { np: 'OMF-006', authorized: 120, costMxn: 67.0, ordered: 60, closedShort: 0 },
          { np: 'OMJ-011', authorized: 90, costMxn: 48.5, ordered: 50, closedShort: 0 }
        ]
      },
      {
        oc: 'OC-000004',
        op: 'OP-000004',
        supplier: 'TRANSPEED AUTOMOTIVE',
        supplierOrigin: 'Internacional',
        owner: owner2,
        status: 'PREAUTORIZADA',
        notes: 'Pedido sensores y cárter CVT',
        closedReason: '',
        lines: [
          { np: 'OMC-004', authorized: 40, costMxn: 115.0, ordered: 10, closedShort: 0 },
          { np: 'OMSL-001', authorized: 30, costMxn: 680.0, ordered: 0, closedShort: 0 }
        ]
      },
      {
        oc: 'OC-000005',
        op: 'OP-000005',
        supplier: 'STUNT MÉXICO S.A.',
        supplierOrigin: 'Nacional',
        owner,
        status: 'CERRADA',
        notes: 'Lote promocional cerrado por ajuste de proveedor',
        closedReason: 'Surtido parcial aceptado, resto cancelado con proveedor',
        lines: [
          { np: 'OMA-001', authorized: 200, costMxn: 132.0, ordered: 150, closedShort: 50 }
        ]
      },
      {
        oc: 'OC-000006',
        op: 'OP-000006',
        supplier: 'LIYUN TRANSMISSION PARTS',
        supplierOrigin: 'Internacional',
        owner,
        status: 'PREAUTORIZADA',
        notes: 'Stock de seguridad temporada alta',
        closedReason: '',
        lines: [
          { np: 'OMOR-002', authorized: 250, costMxn: 14.0, ordered: 100, closedShort: 0 },
          { np: 'OMF-006', authorized: 100, costMxn: 69.0, ordered: 40, closedShort: 0 }
        ]
      }
    ];
    let nextOrdId = Math.max(10, ...ops.orders.map((o) => Number(o.id) || 0)) + 1;
    extraOrders.forEach((eo) => {
      if (!ops.orders.some((o) => o.oc === eo.oc)) {
        ops.orders.push({ id: nextOrdId++, ...eo });
      }
    });
    ops.seq.oc = Math.max(ops.seq.oc || 6, ops.orders.length);

    // 3. Releases adicionales para probar buscador y paginación en Ingresos (Cambio 24, >25 filas)
    ops.releases = Array.isArray(ops.releases) ? ops.releases : [];
    if (ops.releases.length < 30) {
      let nextRelId = Math.max(100, ...ops.releases.map((r) => Number(r.id) || 0)) + 1;
      const sampleNps = ['OMF-006', 'OMJ-011', 'OMC-004', 'OMA-001', 'OMOR-002', 'OMSL-001'];
      const sampleSups = ['LIYUN TRANSMISSION PARTS', 'STUNT MÉXICO S.A.', 'TRANSPEED AUTOMOTIVE'];
      const stages = ['complete', 'to_ingress', 'to_receive'];
      const needed = 30 - ops.releases.length;
      for (let i = 1; i <= needed; i += 1) {
        const relNum = pad(9100 + i, 7);
        if (ops.releases.some((r) => r.number === relNum)) continue;
        const np = sampleNps[(i - 1) % sampleNps.length];
        const sup = sampleSups[(i - 1) % sampleSups.length];
        const stg = i <= 6 ? 'to_ingress' : stages[i % stages.length];
        const qtyOrd = 20 + (i % 5) * 10;
        const qtyIng = stg === 'complete' ? qtyOrd : 0;
        const dStr = daysFromTodayIso(-Math.min(28, i));
        ops.releases.push({
          id: nextRelId++,
          number: relNum,
          oc: `OC-00000${((i - 1) % 6) + 1}`,
          owner: i % 4 === 0 ? owner2 : owner,
          supplier: sup,
          supplierOrigin: sup.includes('STUNT') ? 'Nacional' : 'Internacional',
          importNumber: sup.includes('STUNT') ? '' : `${(i % 6) + 1}TH`,
          pedimento: sup.includes('STUNT') ? '' : `26161861600${pad(3700 + i, 4)}`,
          invoiceFolio: sup.includes('STUNT') ? `F${4100 + i}` : '',
          confirmedAt: dStr,
          arrivedAt: stg === 'to_receive' ? '' : dStr,
          warehouse: i % 5 === 0 ? 'FULL' : 'AZ',
          stage: stg,
          closedWithShortage: false,
          lines: [{ np, ordered: qtyOrd, ingressed: qtyIng, costMxn: 55 + (i % 7) * 18 }]
        });
      }
      ops.seq.rel = Math.max(ops.seq.rel || 30, ops.releases.length);
    }

    // 4. Traslados adicionales (activos y cancelados, entre AZ/FULL/DEV) (Cambio 24)
    ops.transfers = Array.isArray(ops.transfers) ? ops.transfers : [];
    const extraTransfers = [
      { code: 'TRA-000004', date: `${tYest} 11:20`, np: 'OMOR-002', owner, from: 'AZ', to: 'FULL', qty: 16, entriesText: 'ENT-0000004 (16)', allocations: [], reason: 'Reabasto Full O-Rings CVT', user: 'Chaires', cancelled: false },
      { code: 'TRA-000005', date: `${tYest} 14:45`, np: 'OMC-004', owner, from: 'AZ', to: 'FULL', qty: 8, entriesText: 'ENT-0000003 (8)', allocations: [], reason: 'Envío Full semana 50', user: 'GOD', cancelled: false },
      { code: 'TRA-000006', date: `${tToday} 09:10`, np: 'OMF-006', owner, from: 'DEV', to: 'AZ', qty: 1, entriesText: 'ENT-0000001 (1)', allocations: [], reason: 'Pieza devuelta revisada en buen estado', user: 'Chaires', cancelled: false },
      { code: 'TRA-000007', date: `${tToday} 09:40`, np: 'OMA-001', owner, from: 'AZ', to: 'FULL', qty: 10, entriesText: 'ENT-0000005 (10)', allocations: [], reason: 'Traslado capturado por error de cantidad', user: 'Armando', cancelled: true },
      { code: 'TRA-000008', date: `${tToday} 10:15`, np: 'OMJ-011', owner, from: 'AZ', to: 'DEV', qty: 2, entriesText: 'ENT-0000002 (2)', allocations: [], reason: 'Separación para inspección de calidad', user: 'GOD', cancelled: false }
    ];
    let nextTrId = Math.max(20, ...ops.transfers.map((t) => Number(t.id) || 0)) + 1;
    extraTransfers.forEach((et) => {
      if (!ops.transfers.some((t) => t.code === et.code)) {
        ops.transfers.push({ id: nextTrId++, ...et });
      }
    });
    ops.seq.tr = Math.max(ops.seq.tr || 8, ops.transfers.length);

    // 5. Movimientos adicionales (>35 filas para probar paginación 25/50/100 en Cambio 22)
    ops.movements = Array.isArray(ops.movements) ? ops.movements : [];
    if (ops.movements.length < 38) {
      const mTypes = ['INGRESO', 'VENTA', 'TRASLADO', 'DEVOLUCIÓN', 'CARGA INICIAL'];
      const mNps = ['OMF-006', 'OMJ-011', 'OMC-004', 'OMA-001', 'OMOR-002', 'OMSL-001'];
      const mWhs = ['AZ', 'FULL', 'DEV', 'AZ → FULL'];
      const needed = 38 - ops.movements.length;
      for (let i = 1; i <= needed; i += 1) {
        const movId = `MOV-1${pad(i, 3)}`;
        if (ops.movements.some((m) => m.id === movId)) continue;
        const type = mTypes[(i - 1) % mTypes.length];
        const np = mNps[(i - 1) % mNps.length];
        const wh = type === 'TRASLADO' ? 'AZ → FULL' : type === 'DEVOLUCIÓN' ? 'DEV' : mWhs[i % 2];
        const delta = type === 'VENTA' ? -((i % 3) + 1) : type === 'TRASLADO' ? -5 : 10 + (i % 4) * 5;
        const balBefore = 40 + (i % 15);
        const balAfter = Math.max(0, balBefore + delta);
        ops.movements.push({
          id: movId,
          date: `${daysFromTodayIso(-Math.min(25, Math.ceil(i / 2)))} ${pad(9 + (i % 9), 2)}:${pad((i * 7) % 60, 2)}`,
          type,
          np,
          entryNumber: `ENT-000000${((i - 1) % 5) + 1}`,
          owner: i % 5 === 0 ? owner2 : owner,
          wh,
          qty: delta,
          balanceBefore: balBefore,
          balanceAfter: balAfter,
          origin: type === 'VENTA' ? `200001389${pad(1000 + i, 7)}` : type === 'TRASLADO' ? `TRA-00000${((i - 1) % 8) + 1}` : `000000${((i - 1) % 4) + 1}`,
          condition: 'Nuevo',
          supplier: i % 2 === 0 ? 'STUNT MÉXICO S.A.' : 'LIYUN TRANSMISSION PARTS',
          reason: `Movimiento histórico de prueba #${i}`,
          user: i % 2 === 0 ? 'Chaires' : 'GOD'
        });
      }
      ops.seq.mov = Math.max(ops.seq.mov || 38, ops.movements.length);
    }

    // 6. Catálogo de 22 números de parte OCF (CM2, GR, PZA + purchase_unit/purchase_factor), stock muestra, 8 recetas reales y ventas OCF
    ops.parts = Array.isArray(ops.parts) ? ops.parts : [];
    OCF_PARTS_CATALOG.forEach((op) => {
      const existing = ops.parts.find((p) => String(p.np || '').toUpperCase() === op.np);
      if (!existing) {
        ops.parts.push({
          np: op.np,
          oem: op.oem,
          desc: op.desc,
          cat: op.cat,
          unit: op.unit,
          unidad: op.unit,
          purchase_unit: op.purchase_unit || null,
          purchase_factor: op.purchase_factor || 1,
          rollWidthM: op.rollWidthM || null,
          r1: 0,
          r3: 0,
          r6: 0,
          r12: 0,
          ocfCatalog: true
        });
      } else {
        existing.unit = op.unit;
        existing.unidad = op.unit;
        existing.purchase_unit = op.purchase_unit || null;
        existing.purchase_factor = op.purchase_factor || 1;
        existing.rollWidthM = op.rollWidthM || null;
        existing.ocfCatalog = true;
      }
    });

    // Entradas de muestra en AZ para visualizar Existencias con CM2 (cm²), GR (g) y PZA y surtir ventas OCF
    ops.entries = Array.isArray(ops.entries) ? ops.entries : [];
    let nextEntryId = Math.max(50, ...ops.entries.map((e) => Number(e.id) || 0)) + 1;
    const ocfSeedEntries = [
      { entryNumber: 'ENT-0009001', np: 'OCF-001', qtyInitial: 50000, az: 50000, costMxn: 0.010707, supplier: 'PROVEEDOR FIBRA OCF' },
      { entryNumber: 'ENT-0009002', np: 'OCF-006', qtyInitial: 30800, az: 30800, costMxn: 0.11, supplier: 'PROVEEDOR FIBRA OCF' },
      { entryNumber: 'ENT-0009003', np: 'CFF-003', qtyInitial: 40, az: 40, costMxn: 28, supplier: 'PROVEEDOR FIBRA OCF' },
      { entryNumber: 'ENT-0009004', np: 'OM1', qtyInitial: 5000, az: 5000, costMxn: 0.24, supplier: 'PROVEEDOR RESINAS MX' },
      { entryNumber: 'ENT-0009005', np: 'CF1', qtyInitial: 2500, az: 2500, costMxn: 0.28, supplier: 'PROVEEDOR RESINAS MX' },
      { entryNumber: 'ENT-0009006', np: 'RN1', qtyInitial: 2000, az: 2000, costMxn: 0.26, supplier: 'PROVEEDOR RESINAS MX' },
      { entryNumber: 'ENT-0009007', np: 'CN1', qtyInitial: 500, az: 500, costMxn: 0.35, supplier: 'PROVEEDOR RESINAS MX' },
      { entryNumber: 'ENT-0009008', np: 'OMUV2', qtyInitial: 3000, az: 3000, costMxn: 0.31, supplier: 'PROVEEDOR RESINAS MX' },
      { entryNumber: 'ENT-0009009', np: 'OCF-004', qtyInitial: 20000, az: 20000, costMxn: 0.0165, supplier: 'PROVEEDOR FIBRA OCF' }
    ];
    ocfSeedEntries.forEach((se) => {
      if (!ops.entries.some((e) => e.entryNumber === se.entryNumber)) {
        ops.entries.push({
          id: nextEntryId++,
          entryNumber: se.entryNumber,
          releaseNumber: '0009011',
          oc: 'OC-OCF-001',
          np: se.np,
          owner,
          receivedAt: tYest,
          condition: 'Nuevo',
          supplier: se.supplier,
          importNumber: '',
          pedimento: '',
          invoiceFolio: 'F-OCF-001',
          costMxn: se.costMxn,
          qtyInitial: se.qtyInitial,
          stock: { AZ: se.az, FULL: 0, DEV: 0 },
          status: 'INGRESADA'
        });
      }
    });

    // Release OCF de muestra en etapa POR INGRESAR para probar conversión automática purchase_unit (M LINEAL / KILOS -> cm² / g)
    ops.releases = Array.isArray(ops.releases) ? ops.releases : [];
    if (!ops.releases.some((r) => r.number === '0009012')) {
      const nextRelId = Math.max(50, ...ops.releases.map((r) => Number(r.id) || 0)) + 1;
      ops.releases.unshift({
        id: nextRelId,
        number: '0009012',
        oc: 'OC-OCF-002',
        owner,
        supplier: 'PROVEEDOR FIBRA OCF',
        supplierOrigin: 'Nacional',
        importNumber: '',
        pedimento: '',
        invoiceFolio: 'F-OCF-2026',
        confirmedAt: tYest,
        arrivedAt: tToday,
        warehouse: 'AZ',
        stage: 'to_ingress',
        closedWithShortage: false,
        lines: [
          { np: 'OCF-001', ordered: 2, ingressed: 0, costMxn: 160.61 },
          { np: 'OCF-004', ordered: 3, ingressed: 0, costMxn: 145.00 },
          { np: 'OCF-006', ordered: 5, ingressed: 0, costMxn: 110.00 },
          { np: 'OMUV2', ordered: 4, ingressed: 0, costMxn: 310.00 }
        ]
      });
    }

    // Cambio #42: release OCF ya ingresado (en cm²/g + 40 pza de flakes) para comparar tarjetas de PIEZAS sin sumar cm² ni g
    if (!ops.releases.some((r) => r.number === '0009011')) {
      const nextRelId = Math.max(50, ...ops.releases.map((r) => Number(r.id) || 0)) + 1;
      ops.releases.push({
        id: nextRelId,
        number: '0009011',
        oc: 'OC-OCF-001',
        owner,
        supplier: 'PROVEEDOR FIBRA OCF',
        supplierOrigin: 'Nacional',
        importNumber: '',
        pedimento: '',
        invoiceFolio: 'F-OCF-001',
        confirmedAt: tYest,
        arrivedAt: tYest,
        warehouse: 'AZ',
        stage: 'complete',
        closedWithShortage: false,
        lines: [
          { np: 'OCF-001', ordered: 50000, ingressed: 50000, costMxn: 0.010707 },
          { np: 'OCF-006', ordered: 30800, ingressed: 30800, costMxn: 0.11 },
          { np: 'OCF-004', ordered: 20000, ingressed: 20000, costMxn: 0.0165 },
          { np: 'OM1', ordered: 5000, ingressed: 5000, costMxn: 0.24 },
          { np: 'OMUV2', ordered: 3000, ingressed: 3000, costMxn: 0.31 },
          { np: 'CF1', ordered: 2500, ingressed: 2500, costMxn: 0.28 },
          { np: 'RN1', ordered: 2000, ingressed: 2000, costMxn: 0.26 },
          { np: 'CN1', ordered: 500, ingressed: 500, costMxn: 0.35 },
          { np: 'CFF-003', ordered: 40, ingressed: 40, costMxn: 28 }
        ]
      });
    }

    // Cambio #43: release histórico con pedimento en notación científica (como los dañados por Excel en producción)
    if (!ops.releases.some((r) => r.number === '0009020')) {
      const nextRelId = Math.max(50, ...ops.releases.map((r) => Number(r.id) || 0)) + 1;
      ops.releases.push({
        id: nextRelId,
        number: '0009020',
        oc: 'OC-HIST-01',
        owner,
        supplier: 'LIYUN TRANSMISSION PARTS',
        supplierOrigin: 'Internacional',
        importNumber: '4TH',
        pedimento: '2.616186160037E+14',
        invoiceFolio: '',
        confirmedAt: tYest,
        arrivedAt: tYest,
        warehouse: 'AZ',
        stage: 'complete',
        closedWithShortage: false,
        lines: [
          { np: 'OMF-006', ordered: 25, ingressed: 25, costMxn: 68.5 }
        ]
      });
      if (!ops.entries.some((e) => e.entryNumber === 'ENT-0009020')) {
        ops.entries.push({
          id: nextEntryId++,
          entryNumber: 'ENT-0009020',
          releaseNumber: '0009020',
          oc: 'OC-HIST-01',
          np: 'OMF-006',
          owner,
          receivedAt: tYest,
          condition: 'Nuevo',
          supplier: 'LIYUN TRANSMISSION PARTS',
          importNumber: '4TH',
          pedimento: '2.616186160037E+14',
          invoiceFolio: '',
          costMxn: 68.5,
          qtyInitial: 25,
          stock: { AZ: 25, FULL: 0, DEV: 0 },
          status: 'INGRESADA'
        });
      }
    }

    // Cambio #47: solicitud de ejemplo de ajuste a la baja de existencia (pendiente de confirmar por BIZOP)
    if (!Array.isArray(ops.stockAdjustments)) ops.stockAdjustments = [];
    if (!ops.seq) ops.seq = {};
    if (!ops.seq.adj) ops.seq.adj = ops.stockAdjustments.length;
    if (ops.stockAdjustments.length === 0) {
      const sampleEntry = (ops.entries || []).find((e) => e.status !== 'CANCELADA' && num(e.stock && e.stock.AZ) >= 5);
      if (sampleEntry) {
        ops.seq.adj = Math.max(1, num(ops.seq.adj));
        ops.stockAdjustments.push({
          id: 1,
          code: `AJ-${pad(1, 4)}`,
          status: 'PENDIENTE',
          np: sampleEntry.np,
          owner: sampleEntry.owner || owner,
          warehouse: 'AZ',
          entryNumber: 'PEPS',
          qty: 2,
          reason: 'Diferencia en conteo físico semanal',
          requestedBy: 'Almacén',
          requestedAt: `${tToday} 09:30`,
          resolvedBy: '',
          resolvedAt: '',
          allocations: []
        });
      }
    }

    // Escenarios demo para Cambios #48–#54 (auditoría en línea 29-dic-2026)
    ops.parts = Array.isArray(ops.parts) ? ops.parts : [];
    if (!ops.parts.some((p) => String(p.np || '').toUpperCase() === 'OMJ-452.05')) {
      ops.parts.push({
        np: 'OMJ-452.05',
        oem: '31397-1XF0D',
        desc: 'EMPAQUE CARTER CVT OMJ-452.05',
        cat: 'EMPAQUES',
        unit: 'PZA',
        purchase_unit: null,
        purchase_factor: 1,
        r1: '18',
        r3: '18',
        r6: '18',
        r12: '18'
      });
    }
    if (!ops.parts.some((p) => String(p.np || '').toUpperCase() === 'OMJ-002.3')) {
      ops.parts.push({
        np: 'OMJ-002.3',
        oem: '31397-1XF0A',
        desc: 'EMPAQUE CARTER TRANSMISION OMJ-002.3',
        cat: 'EMPAQUES',
        unit: 'PZA',
        purchase_unit: null,
        purchase_factor: 1,
        r1: '24',
        r3: '24',
        r6: '24',
        r12: '24'
      });
    }
    if (!ops.parts.some((p) => String(p.np || '').toUpperCase() === 'OMAC-NSN-CVT')) {
      ops.parts.push({
        np: 'OMAC-NSN-CVT',
        oem: '999MP-NS300P',
        desc: 'ACEITE TRANSMISION CVT NISSAN NS-3 LITRO',
        cat: 'ACEITE TRANSMISION AUTOMATICA',
        unit: 'PZA',
        purchase_unit: null,
        purchase_factor: 1,
        r1: '120',
        r3: '120',
        r6: '120',
        r12: '120'
      });
    }
    ops.parts.forEach((p) => {
      const codeU = String(p.np || '').toUpperCase();
      delete p.historyMonths;
      if (codeU === 'CF1' && (!p.r1 || p.r1 === '0')) {
        p.r1 = '2985'; p.r3 = '2985'; p.r6 = '2985'; p.r12 = '2985';
      }
      if (codeU === 'CFF-002' && (!p.r1 || p.r1 === '0')) {
        p.r1 = '1'; p.r3 = '1'; p.r6 = '1'; p.r12 = '1';
      }
    });

    // Cambio #50: OC DC165 con release abierto 0000251 (240 pzas en Por ingresar)
    ops.orders = Array.isArray(ops.orders) ? ops.orders : [];
    ops.releases = Array.isArray(ops.releases) ? ops.releases : [];
    if (!ops.orders.some((o) => o.oc === 'DC165')) {
      ops.orders.unshift({
        id: 9501,
        oc: 'DC165',
        op: '',
        supplier: 'Proveedor Nacional AFZ',
        supplierOrigin: 'Nacional',
        owner,
        status: 'CONSUMIDA',
        notes: 'Caso real DC165: todas las piezas pedidas pero con release 0000251 (240 pzas) aún en Por ingresar.',
        closedReason: '',
        lines: [{ np: 'OMAC-NSN-CVT', authorized: 480, costMxn: 150, ordered: 480, closedShort: 0 }]
      });
    }
    if (!ops.releases.some((r) => r.oc === 'DC165' && r.number === '0000251')) {
      ops.releases.unshift({
        id: 9502,
        number: '0000251',
        oc: 'DC165',
        owner,
        supplier: 'Proveedor Nacional AFZ',
        supplierOrigin: 'Nacional',
        importNumber: '',
        pedimento: '',
        invoiceFolio: 'F-DC165-251',
        confirmedAt: tYest,
        arrivedAt: tToday,
        warehouse: 'AZ',
        stage: 'to_ingress',
        closedWithShortage: false,
        lines: [{ np: 'OMAC-NSN-CVT', ordered: 240, ingressed: 0, costMxn: 150 }]
      });
    }

    // Cambio #52: Pedimento duplicado en 5TH / 6TH y espacios dobles en 5TA
    ops.importNumbers = Array.isArray(ops.importNumbers) ? ops.importNumbers : [];
    if (!ops.importNumbers.some((i) => i.number === '5TH')) {
      ops.importNumbers.push({ id: 9510, number: '5TH', pedimento: '261618616003697', description: 'Quinta importación 2026', active: true });
    }
    if (!ops.importNumbers.some((i) => i.number === '6TH')) {
      ops.importNumbers.push({ id: 9511, number: '6TH', pedimento: '261618616003697', description: 'Sexta importación (ejemplo pedimento duplicado)', active: true });
    }
    if (!ops.importNumbers.some((i) => i.number === '5TA')) {
      ops.importNumbers.push({ id: 9512, number: '5TA', pedimento: '25  16  1861  5007067', description: 'Ejemplo con espacios dobles', active: true });
    }

    // Cambio #49: Venta #2000020365301480 autorizada sin salida de almacén
    if (!hasSaleNum('2000020365301480')) {
      ops.sales.unshift({
        id: nextSaleId++,
        number: '2000020365301480',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 09:05`,
        deliveryAt: `${tToday.slice(5)} · 18:00`,
        deliveryRaw: `${tToday} 18:00`,
        fulfilledAt: `${tToday.slice(5)} · 11:15`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'authorized',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1842905512',
            idOmova: 'KFT-0001',
            classification: 'KAT',
            title: 'Kit Afinación Transmisión CVT Nissan Sentra (Caso #2000020365301480)',
            price: 1490,
            components: [
              { np: 'OMF-006', qty: 1, scanned: 1, pickedNp: 'OMF-006', pickedQty: 1 },
              { np: 'OMJ-011', qty: 1, scanned: 1, pickedNp: 'OMJ-011', pickedQty: 1 }
            ]
          }
        ]
      });
    }

    // Cambio #54: Venta devuelta #2000016704663301 con desglose DEV (piezas) y Merma (fibra/resina)
    if (!hasSaleNum('2000016704663301')) {
      ops.sales.unshift({
        id: nextSaleId++,
        number: '2000016704663301',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 08:20`,
        deliveryAt: `${tToday.slice(5)} · 14:00`,
        deliveryRaw: `${tToday} 14:00`,
        fulfilledAt: `${tToday.slice(5)} · 10:10`,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'authorized',
        exited: true,
        exitedAt: `${tToday} 10:35`,
        exitedWarehouse: 'AZ',
        returned: true,
        returnReason: 'Cliente devolvió paquete abierto (flakes intactos a DEV; fibra cortada y resina a merma)',
        allocations: [
          { np: 'CFF-001', entryNumber: 'ENT-0000335', qty: 1, wh: 'AZ' },
          { np: 'OCF-001', entryNumber: 'ENT-0000336', qty: 1200, wh: 'AZ' },
          { np: 'OM1', entryNumber: 'ENT-0000337', qty: 120, wh: 'AZ' }
        ],
        returns: [
          {
            at: `${tToday} 13:20`,
            reason: 'Cliente devolvió paquete abierto (flakes intactos a DEV; fibra cortada y resina a merma)',
            lines: [
              { np: 'CFF-001', qty: 1, unit: 'pza', entryNumber: 'ENT-0000335', merma: false },
              { np: 'OCF-001', qty: 1200, unit: 'cm²', entryNumber: 'ENT-0000336', merma: true },
              { np: 'OM1', qty: 120, unit: 'g', entryNumber: 'ENT-0000337', merma: true }
            ]
          }
        ],
        items: [
          {
            pubCode: '1495947806',
            idOmova: 'KFI10100-10104',
            classification: 'KIT FIBRA + FLAKES',
            title: 'Kit Fibra de Carbono 60×20 cm + Resina + Flakes Rojo (Devuelta)',
            price: 799,
            components: [
              { np: 'CFF-001', qty: 1, scanned: 1, pickedNp: 'CFF-001', pickedQty: 1 },
              { np: 'OCF-001', qty: 1200, scanned: 1200, pickedNp: 'OCF-001', pickedQty: 1200 },
              { np: 'OM1', qty: 120, scanned: 120, pickedNp: 'OM1', pickedQty: 120 }
            ]
          }
        ]
      });
    }

    // 8 recetas reales de Fibra y Resina (OCF) del documento de especificación
    ops.recipes = Array.isArray(ops.recipes) ? ops.recipes : [];
    let nextRecId = Math.max(100, ...ops.recipes.map((r) => Number(r.id) || 0)) + 1;
    const ocfDemoRecipes = [
      {
        ID_Omova: 'KFI10100-10104',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '1495947806',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        URL_OCF: 'omovacarbonfiber.com/kit-fibra-60x20',
        Directo: '',
        Descripción: 'Fibra Carbono Real 60 X 20 Cm + Kit Resina 3k Twill Omova',
        Transmisión: '',
        Clasificación_Producto: 'KIT FIBRA',
        Marca_Auto: '3K TWILL 2X2',
        Modelo_Auto: 'NEGRO',
        Año_Inicio: '60',
        Año_Final: '20',
        Final_Producción: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '699',
        RECETA: 'OCF-001, 1200\nOM1, 120\nCF1, 60'
      },
      {
        ID_Omova: 'KFO10100-10101',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '1475615594',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        URL_OCF: 'omovacarbonfiber.com/kit-forrar-100x25',
        Directo: '',
        Descripción: 'Fibra Carbono Real 100 X 25 Cm + Kit Forrar 3k Twill Omova',
        Transmisión: '',
        Clasificación_Producto: 'KIT FORRAR',
        Marca_Auto: '3K TWILL 2X2',
        Modelo_Auto: 'NEGRO',
        Año_Inicio: '100',
        Año_Final: '25',
        Final_Producción: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '1199',
        RECETA: 'OCF-001, 2500\nRN1, 150\nOM1, 250\nCF1, 125\nCN1, 23'
      },
      {
        ID_Omova: 'FIB10100-10105',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '1774684792',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        URL_OCF: 'omovacarbonfiber.com/fibra-100x10',
        Directo: '',
        Descripción: 'Fibra Carbono Real Medida 100 X 10 Cm 3k Twill Omova',
        Transmisión: '',
        Clasificación_Producto: 'FIBRA',
        Marca_Auto: '3K TWILL 2X2',
        Modelo_Auto: 'NEGRO',
        Año_Inicio: '100',
        Año_Final: '10',
        Final_Producción: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '349',
        RECETA: 'OCF-001, 1000'
      },
      {
        ID_Omova: 'FIB10100-10101',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '3586714002',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        URL_OCF: 'omovacarbonfiber.com/fibra-forjada-1kg',
        Directo: '',
        Descripción: '1kg Fibra De Carbono Real Forjada 12k Color Negro',
        Transmisión: '',
        Clasificación_Producto: 'FIBRA',
        Marca_Auto: '12K TWILL 2X2',
        Modelo_Auto: 'NEGRO',
        Año_Inicio: '100',
        Año_Final: '154',
        Final_Producción: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '1890',
        RECETA: 'OCF-006, 15400'
      },
      {
        ID_Omova: 'RES10100-10101',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '1449366697',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        URL_OCF: 'omovacarbonfiber.com/resina-om1-1kg',
        Directo: '',
        Descripción: '1 Kilo Resina Para Fibra De Carbono + Catalizador Omova',
        Transmisión: '',
        Clasificación_Producto: 'RESINA',
        Marca_Auto: 'OM1',
        Modelo_Auto: '',
        Año_Inicio: '',
        Año_Final: '',
        Final_Producción: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '649',
        RECETA: 'OM1, 1000\nCF1, 500'
      },
      {
        ID_Omova: 'KFF10100-10103',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '5058003052',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        URL_OCF: 'omovacarbonfiber.com/kit-forrar-flake-verde',
        Directo: '',
        Descripción: 'Fibra Carbon 100x10cm + Kit Forrar 12k Forjada + Flake Verde',
        Transmisión: '',
        Clasificación_Producto: 'KIT FORRAR + FLAKES',
        Marca_Auto: '12K TWILL 2X2',
        Modelo_Auto: 'NEGRO',
        Año_Inicio: '100',
        Año_Final: '10',
        Final_Producción: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '849',
        RECETA: 'OCF-006, 1000\nCFF-003, 1\nRN1, 60\nOM1, 100\nCF1, 50\nCN1, 9'
      },
      {
        ID_Omova: 'KFI10100-10139',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '2446339903',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        URL_OCF: 'omovacarbonfiber.com/kit-fibra-flake-morado',
        Directo: '',
        Descripción: 'Fibra Carbono 60x20cm+kit Resina 3ktwill Omova Flakes Morado',
        Transmisión: '',
        Clasificación_Producto: 'KIT FIBRA + FLAKES',
        Marca_Auto: '3K TWILL 2X2',
        Modelo_Auto: 'NEGRO',
        Año_Inicio: '60',
        Año_Final: '20',
        Final_Producción: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '789',
        RECETA: 'OCF-001, 1200\nCFF-005, 1\nOM1, 120\nCF1, 60'
      },
      {
        ID_Omova: 'FIB10100-10114',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '2702483397',
        '#_ASIN_AMZ': '',
        ID_Web_AFZ: '',
        URL_OCF: 'omovacarbonfiber.com/fibra-flake-rojo',
        Directo: '',
        Descripción: 'Fibra Carbono 100x10cm + Flake Rojo',
        Transmisión: '',
        Clasificación_Producto: 'KIT FIBRA',
        Marca_Auto: '3K TWILL 2X2',
        Modelo_Auto: 'NEGRO',
        Año_Inicio: '100',
        Año_Final: '10',
        Final_Producción: '',
        Marca_Aceite: '',
        Especificación_Aceite: '',
        Precio_lista: '449',
        RECETA: 'OCF-006, 1000\nCFF-001, 1'
      }
    ];
    // Partes y receta demo para Cambio 30: cantidades separadas por coma emparejadas con códigos
    const cambio30DemoParts = [
      { np: 'OMAC-MTL-DCT', oem: 'N/A', desc: 'ACEITE TRANSMISIÓN MOTUL MULTI DCTF', cat: 'ACEITE TRANSMISIÓN', unit: 'LTS', r1: '0', r3: '0', r6: '0', r12: '0' },
      { np: 'OMAC-MTL-MHF', oem: 'N/A', desc: 'ACEITE TRANSMISIÓN MOTUL MULTI HF', cat: 'ACEITE TRANSMISIÓN', unit: 'LTS', r1: '0', r3: '0', r6: '0', r12: '0' }
    ];
    cambio30DemoParts.forEach((p) => {
      if (!ops.parts.some((x) => String(x.np || '').toUpperCase() === p.np)) {
        ops.parts.push({ ...p });
      }
    });
    const cambio30DemoRecipes = [
      {
        ID_Omova: 'KFT-0030',
        Entidad_Fiscal: owner,
        '#_Publicación_ML': '2891045530',
        '#_ASIN_AMZ': 'B09X1DCT30',
        ID_Web_AFZ: 'AFZ-030',
        URL_OCF: '',
        Directo: '',
        Descripción: 'Kit Aceite Transmisión DCT (3 L Motul DCT + 1 L Motul MHF)',
        Transmisión: 'DQ250 / DCT',
        Clasificación_Producto: 'ACEITE',
        Marca_Auto: 'VOLKSWAGEN',
        Modelo_Auto: 'GOLF GTI / JETTA GLI',
        Año_Inicio: '2015',
        Año_Final: '2022',
        Final_Producción: '2022',
        Volumen_Cilindros: '2.0L',
        Cantidad_Cilindros: '4',
        Detalle_Cilindros: 'L4',
        Marca_Aceite: 'MOTUL',
        Especificación_Aceite: 'MULTI DCTF / MULTI HF',
        Precio_lista: '1850',
        RECETA: 'OMF-006, 1\nOMAC-MTL-DCT,OMAC-MTL-MHF + 3, 1'
      }
    ];
    let addedOcfRecipes = false;
    [...ocfDemoRecipes, ...cambio30DemoRecipes].forEach((rec) => {
      if (!ops.recipes.some((r) => String(r.ID_Omova || '').toUpperCase() === rec.ID_Omova)) {
        ops.recipes.push({ id: nextRecId++, ...rec });
        addedOcfRecipes = true;
      }
    });
    if (addedOcfRecipes || !Array.isArray(ops.hubImports) || !ops.hubImports.length) {
      ops.hubImports = buildHubImportsFromRecipes(ops.recipes, ops.parts);
    }
    // Cambio #48: importación demo #342 (OMJ-452.05 y OMJ-002.3 con punto + clave inexistente CCF-001)
    if (!ops.hubImports.some((i) => i.id === 342)) {
      const raw342 = [
        {
          ID_Omova: 'KFT-45205',
          Entidad_Fiscal: owner,
          '#_Publicación_ML': '1900452051',
          Descripción: 'Kit Empaque Cárter CVT Nissan (usa claves con punto OMJ-452.05 y OMJ-002.3)',
          Transmisión: 'JF011E',
          Clasificación_Producto: 'KAT',
          Marca_Auto: 'NISSAN',
          Modelo_Auto: 'SENTRA',
          Año_Inicio: '2013',
          Año_Final: '2019',
          Precio_lista: '650',
          RECETA: 'OMJ-452.05, 1\nOMJ-002.3, 1\nOMF-006, 1'
        },
        {
          ID_Omova: 'KFO-CCF01',
          Entidad_Fiscal: owner,
          '#_Publicación_ML': '1900452052',
          Descripción: 'Kit Fibra con clave inexistente CCF-001 (debe bloquear confirmación)',
          Clasificación_Producto: 'KIT FIBRA + FLAKES',
          Marca_Auto: '3K TWILL 2X2',
          Modelo_Auto: 'ROJO',
          Año_Inicio: '60',
          Año_Final: '20',
          Precio_lista: '799',
          RECETA: 'OCF-001, 1200\nCCF-001, 1'
        },
        {
          ID_Omova: 'KFT-0001',
          Entidad_Fiscal: owner,
          '#_Publicación_ML': '1842905512',
          Descripción: 'Kit Afinación Transmisión CVT Nissan Sentra (fila válida)',
          Transmisión: 'JF011E',
          Clasificación_Producto: 'KAT',
          Marca_Auto: 'NISSAN',
          Modelo_Auto: 'SENTRA',
          Año_Inicio: '2007',
          Año_Final: '2016',
          Precio_lista: '1490',
          RECETA: 'OMF-006, 1\nOMJ-011, 1'
        }
      ];
      const built342 = buildHubRowsFromRecipes(raw342, ops.parts);
      ops.hubImports.unshift({
        id: 342,
        fileName: 'OMOVA_HUB_Recetario X (59).xlsx',
        status: 'validated_with_errors',
        uploadedBy: 'GOD',
        createdAt: `${tToday} 10:15:00`,
        finishedAt: '',
        totalRows: built342.rows.length,
        validRows: built342.rows.filter((x) => x.errorsCount === 0).length,
        invalidRows: built342.rows.filter((x) => x.errorsCount > 0).length,
        withWarningRows: built342.rows.filter((x) => x.warningsCount > 0).length,
        errorsCount: built342.issues.filter((x) => x.severity === 'error').length,
        warningsCount: built342.issues.filter((x) => x.severity === 'warning').length,
        rows: built342.rows,
        issues: built342.issues,
        rawRecipes: raw342
      });
    }

    // 2 ventas OCF en Panel de surtido para mostrar unidades (cm³, g, pza) e instrucción de corte
    const ocfDemoSales = [
      {
        number: '2000014756155941',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 09:30`,
        deliveryAt: hPlus2.display,
        deliveryRaw: hPlus2.raw,
        status: 'in_fulfillment',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '1475615594',
            idOmova: 'KFO10100-10101',
            classification: 'KIT FORRAR',
            title: 'Fibra Carbono Real 100 X 25 Cm + Kit Forrar 3k Twill Omova',
            price: 1199,
            largoCm: 100,
            altoCm: 25,
            tejido: '3K TWILL 2X2',
            color: 'NEGRO',
            components: [
              { np: 'OCF-001', qty: 2500, scanned: 0 },
              { np: 'RN1', qty: 150, scanned: 0 },
              { np: 'OM1', qty: 250, scanned: 0 },
              { np: 'CF1', qty: 125, scanned: 0 },
              { np: 'CN1', qty: 23, scanned: 0 }
            ]
          }
        ]
      },
      {
        number: '2000015058003052',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 10:05`,
        deliveryAt: hPlus10.display,
        deliveryRaw: hPlus10.raw,
        status: 'in_fulfillment',
        printed: false,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '5058003052',
            idOmova: 'KFF10100-10103',
            classification: 'KIT FORRAR + FLAKES',
            title: 'Fibra Carbon 100x10cm + Kit Forrar 12k Forjada + Flake Verde',
            price: 849,
            largoCm: 100,
            altoCm: 10,
            tejido: '12K TWILL 2X2',
            color: 'NEGRO',
            components: [
              { np: 'OCF-006', qty: 1000, scanned: 0 },
              { np: 'CFF-003', qty: 1, scanned: 0 },
              { np: 'RN1', qty: 60, scanned: 0 },
              { np: 'OM1', qty: 100, scanned: 0 },
              { np: 'CF1', qty: 50, scanned: 0 },
              { np: 'CN1', qty: 9, scanned: 0 }
            ]
          }
        ]
      },
      {
        number: '2000015058009911',
        channel: 'mercado_libre',
        channelLabel: 'Mercado Libre',
        ownerId,
        owner,
        full: false,
        loadedAt: `${tToday.slice(5)} · 08:40`,
        deliveryAt: hPlus2.display,
        deliveryRaw: hPlus2.raw,
        status: 'fulfilled',
        printed: true,
        pendingStock: false,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items: [
          {
            pubCode: '5058009911',
            idOmova: 'KFO10100-10105',
            classification: 'KIT FORRAR',
            title: 'Fibra Carbono Real 50 X 10 Cm + Kit Resina UV Omova',
            price: 699,
            largoCm: 50,
            altoCm: 10,
            tejido: '3K TWILL 2X2',
            color: 'NEGRO',
            components: [
              { np: 'OCF-001', qty: 500, scanned: 500, pickedQty: 500, pickedNp: 'OCF-001' },
              { np: 'OMUV2', qty: 50, scanned: 50, pickedQty: 50, pickedNp: 'OMUV2' },
              { np: 'CFUV2', qty: 25, scanned: 25, pickedQty: 25, pickedNp: 'CFUV2' },
              { np: 'CFF-003', qty: 1, scanned: 1, pickedQty: 1, pickedNp: 'CFF-003' }
            ]
          }
        ]
      }
    ];
    ocfDemoSales.forEach((ds) => {
      if (!hasSaleNum(ds.number)) {
        ops.sales.push({ id: nextSaleId++, ...ds });
      }
    });

    // En línea cada traslado deja un movimiento por almacén (sale de uno y entra al otro)
    ops.movements = ops.movements.flatMap((m) => {
      const [from, to] = String(m.wh || '').split(' → ');
      if (!to) return [m];
      const qty = Math.abs(num(m.qty));
      ops.seq.mov += 1;
      return [
        { ...m, id: `MOV-${pad(ops.seq.mov, 4)}`, wh: to, qty, balanceBefore: 0, balanceAfter: qty },
        { ...m, wh: from, qty: -qty }
      ];
    });
    return ops;
  }

  function parseSlotPair(slotLabel, rawCodes, rawQty, opts) {
    const allowPaired = opts && typeof opts.allowPairedCommaQty === 'boolean'
      ? opts.allowPairedCommaQty
      : true;
    const codeStr = String(rawCodes == null ? '' : rawCodes).trim();
    const qtyStr = String(rawQty == null ? '' : rawQty).trim();
    const codes = codeStr.split(',').map((s) => s.trim()).filter(Boolean);
    const components = [];
    const issues = [];

    if (!codes.length) {
      if (qtyStr) {
        issues.push({
          severity: 'error',
          rule: 'component-missing-code',
          field: slotLabel || 'RECETA',
          message: `Hay cantidad (${qtyStr}) sin código de componente en ${slotLabel || 'RECETA'}.`,
          raw: qtyStr
        });
      }
      return { components, issues };
    }

    const isPositiveNum = (v) => /^\d+(?:\.\d+)?$/.test(v) && Number(v) > 0;
    const hasCommaInQty = qtyStr.includes(',');

    if (hasCommaInQty) {
      const qtyTokens = qtyStr.split(',').map((s) => s.trim());
      if (!allowPaired) {
        issues.push({
          severity: 'error',
          rule: 'SLOT_COMMA_QTY_NOT_SUPPORTED',
          field: slotLabel || 'RECETA',
          message: `En línea la columna Cantidad solo acepta un valor numérico único; no admite cantidades separadas por coma ("${qtyStr}") emparejadas con los códigos (ver Cambio #30).`,
          raw: `${codeStr} + ${qtyStr}`
        });
        codes.forEach((codigo, i) => {
          const clave = codigo.split('-')[0] || 'COMP';
          components.push({
            slot: slotLabel || 'Slot',
            indice: i + 1,
            clave,
            codigo,
            cantidad: qtyStr,
            orden: 0
          });
        });
        return { components, issues };
      }

      if (qtyTokens.length !== codes.length) {
        issues.push({
          severity: 'error',
          rule: 'COMPONENT_QTY_MISMATCH',
          field: slotLabel || 'RECETA',
          message: `Cantidad de valores (${qtyTokens.length}: "${qtyStr}") no coincide con los códigos del slot (${codes.length}: "${codes.join(', ')}").`,
          raw: `${codeStr} + ${qtyStr}`
        });
        return { components, issues };
      }

      const invalidIdx = qtyTokens.findIndex((q) => !isPositiveNum(q));
      if (invalidIdx !== -1) {
        issues.push({
          severity: 'error',
          rule: 'COMPONENT_QTY_INVALID',
          field: slotLabel || 'RECETA',
          message: `Cantidad inválida "${qtyTokens[invalidIdx]}" para el código ${codes[invalidIdx]} en ${slotLabel || 'RECETA'}.`,
          raw: `${codeStr} + ${qtyStr}`
        });
        return { components, issues };
      }

      codes.forEach((codigo, i) => {
        const clave = codigo.split('-')[0] || 'COMP';
        components.push({
          slot: slotLabel || 'Slot',
          indice: i + 1,
          clave,
          codigo,
          cantidad: qtyTokens[i],
          pairedFrom: `${codeStr} + ${qtyStr}`,
          orden: 0
        });
      });
      return { components, issues };
    }

    const singleQty = qtyStr || '1';
    if (qtyStr && !isPositiveNum(qtyStr)) {
      issues.push({
        severity: 'error',
        rule: 'COMPONENT_QTY_INVALID',
        field: slotLabel || 'RECETA',
        message: `Cantidad inválida "${qtyStr}" para ${codes.join(', ')} en ${slotLabel || 'RECETA'}.`,
        raw: `${codeStr} + ${qtyStr}`
      });
    }
    codes.forEach((codigo, i) => {
      const clave = codigo.split('-')[0] || 'COMP';
      components.push({
        slot: slotLabel || 'Slot',
        indice: i + 1,
        clave,
        codigo,
        cantidad: singleQty,
        orden: 0
      });
    });
    return { components, issues };
  }

  function extractSlotPairsFromRawRow(r) {
    if (!r || typeof r !== 'object') return [];
    if (Array.isArray(r.__slots) && r.__slots.length) return r.__slots;
    const keys = Object.keys(r);
    const qtyColRe = /^cant(?:\.|idad)?(?:[\s._-]*\d+)?$/i;
    const pairs = [];
    for (let i = 0; i + 1 < keys.length; i += 1) {
      if (qtyColRe.test(String(keys[i + 1] || '').trim())) {
        const codeVal = String(r[keys[i]] == null ? '' : r[keys[i]]).trim();
        const qtyVal = String(r[keys[i + 1]] == null ? '' : r[keys[i + 1]]).trim();
        if (codeVal || qtyVal) {
          pairs.push({ slot: keys[i], code: codeVal, qty: qtyVal });
        }
        i += 1;
      }
    }
    return pairs;
  }

  function parseRecipeComponentsWithIssues(recetaOrRow, opts) {
    const components = [];
    const issues = [];
    let orderSeq = 1;
    const pushParsed = (res) => {
      res.components.forEach((c) => {
        components.push({ ...c, orden: orderSeq++ });
      });
      res.issues.forEach((iss) => issues.push(iss));
    };

    const rawRow = recetaOrRow && typeof recetaOrRow === 'object' ? recetaOrRow : null;
    const recetaStr = rawRow ? String(rawRow.RECETA || '').trim() : String(recetaOrRow || '').trim();

    if (!recetaStr && rawRow) {
      const slotPairs = extractSlotPairsFromRawRow(rawRow);
      slotPairs.forEach((sp, idx) => {
        pushParsed(parseSlotPair(sp.slot || `Slot ${idx + 1}`, sp.code, sp.qty, opts));
      });
      return { components, issues };
    }

    if (!recetaStr) return { components, issues };

    // Soporta "OMF-001, 1\nOMF-003, 1" / "OMF-001, 1 | ...", "OMST-001 x1, OMF-006 x1"
    // y Cambio 30: "OMAC-MTL-DCT,OMAC-MTL-MHF + 3, 1" (códigos y cantidades emparejados por coma)
    const hasPairedSep = /(?:\s\+\s|::|→|->|;)/.test(recetaStr);
    const hasCommaQty = /,\s*\d+(?:\.\d+)?(?:\s*(?:\||\n|$))/.test(recetaStr);
    const chunks = (hasPairedSep || hasCommaQty ? recetaStr.split(/\||\n/) : recetaStr.split(/\||\n|,/))
      .map((s) => s.trim())
      .filter(Boolean);

    chunks.forEach((chunk, idx) => {
      const slotLabel = `Slot ${idx + 1}`;
      const pairedMatch = chunk.match(/^(.+?)\s*(?:\+|::|→|->|;)\s*(.+)$/);
      if (pairedMatch) {
        pushParsed(parseSlotPair(slotLabel, pairedMatch[1], pairedMatch[2], opts));
        return;
      }
      const xMatch = chunk.match(/^([A-Za-z0-9._-]+)\s*[x×]\s*(\d+(?:\.\d+)?)$/i);
      if (xMatch) {
        pushParsed(parseSlotPair(slotLabel, xMatch[1], xMatch[2], opts));
        return;
      }
      const parts = chunk.split(',').map((x) => x.trim());
      if (parts.length > 2) {
        // Detectar N códigos seguidos de M cantidades en una misma línea (ej. "OMAC-MTL-DCT, OMAC-MTL-MHF, 3, 1")
        const firstQtyIdx = parts.findIndex((p) => /^\d+(?:\.\d+)?$/.test(p));
        if (firstQtyIdx > 0 && parts.slice(firstQtyIdx).every((p) => /^\d+(?:\.\d+)?$/.test(p))) {
          pushParsed(parseSlotPair(slotLabel, parts.slice(0, firstQtyIdx).join(', '), parts.slice(firstQtyIdx).join(', '), opts));
          return;
        }
      }
      pushParsed(parseSlotPair(slotLabel, parts[0] || '', parts[1] || '1', opts));
    });

    return { components, issues };
  }

  function parseRecipeComponents(recetaStr, opts) {
    return parseRecipeComponentsWithIssues(recetaStr, opts).components;
  }

  function buildHubRowsFromRecipes(recipes, partsList) {
    const rows = [];
    const issues = [];
    const catalogSet = new Set(
      (Array.isArray(partsList) ? partsList : (state && state.ops && state.ops.parts) || [])
        .map((p) => String(p.np || '').trim().toUpperCase())
        .filter(Boolean)
    );
    recipes.forEach((r, idx) => {
      const rowNum = idx + 2;
      const parsedComps = parseRecipeComponentsWithIssues(r, { allowPairedCommaQty: true });
      const comps = parsedComps.components;
      const idWeb = r.ID_Web_AFZ || r['#_UPC_Web_AFZ'] || '';
      const urlOcf = r.URL_OCF || r.URL_Web_OCF || '';
      const directo = r.Directo || r['#_Ref_Directo'] || '';
      const vol = r.Volumen_Cilindros || r.Motor_Litros || '';
      const cyls = r.Cantidad_Cilindros || r.Cilindros || '';
      const cylDet = r.Detalle_Cilindros || r.Conf_Motor || '';
      const rowIssues = parsedComps.issues.map((iss) => ({ row: rowNum, ...iss }));
      const rawIdOmova = String(r.ID_Omova || '').trim();
      const rawClas = String(r.Clasificación_Producto || r.Clasificacion_Producto || r.Categoría || r.Categoria || '').trim();
      const clasUpper = rawClas.toUpperCase().replace(/\s+/g, ' ');
      const normClas = rawClas.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const isOcf = isOcfCategory(rawClas) || /^(KFI|KFO|FIB|RES|KFF)\d/i.test(rawIdOmova);
      const isOcfResina = clasUpper === 'RESINA';
      const isOilOrFiber = /aceite|fibra/i.test(normClas) || isOcf;
      const ocfEnabled = isOcf;

      if (!r['#_ASIN_AMZ'] && !isOcf) {
        rowIssues.push({ row: rowNum, severity: 'warning', rule: 'AMZ_OPTIONAL_EMPTY', field: '#_ASIN_AMZ', message: 'ASIN de Amazon vacío; publicación quedará solo en ML/Web.', raw: '' });
      }
      if (!urlOcf && !isOcf) {
        rowIssues.push({ row: rowNum, severity: 'warning', rule: 'URL_OCF_EMPTY', field: 'URL_Web_OCF', message: 'Sin URL de Omova Carbon Fiber asignada.', raw: '' });
      }
      if (!rawIdOmova) {
        rowIssues.push({ row: rowNum, severity: 'error', rule: 'ID_OMOVA_REQUIRED', field: 'ID_Omova', message: 'Falta clave ID_Omova.', raw: '' });
      } else if (false && !/^[A-Z]{3}(\d{5}-\d{5}|-\d{4})$/.test(rawIdOmova)) {
        rowIssues.push({
          row: rowNum,
          severity: 'error',
          rule: 'ID_OMOVA_FORMAT',
          field: 'ID_Omova',
          message: 'En línea se exige formato fijo para ID_Omova; con el cambio #12 se admiten letras y números sin extensión fija.',
          raw: rawIdOmova
        });
      }
      const rawPubMl = String(r['#_Publicación_ML'] || '').trim();
      if (rawPubMl && false && !/^\d{9,10}$/.test(rawPubMl)) {
        rowIssues.push({
          row: rowNum,
          severity: 'error',
          rule: 'ML_PUBLICATION_FORMAT',
          field: '#_Publicación_ML',
          message: 'En línea se exigen 9 o 10 dígitos numéricos para #_Publicación_ML (ej. X-TRAIL-2.5-15-16 falla sin el cambio #11).',
          raw: rawPubMl
        });
      }
      const rawTrans = String(r.Transmisión || r.Transmision || '').trim();
      if (!rawTrans && !ocfEnabled) {
        if (!isOilOrFiber) {
          rowIssues.push({
            row: rowNum,
            severity: 'error',
            rule: 'TRANSMISION_REQUIRED',
            field: 'Transmisión',
            message: 'Falta especificar Transmisión para esta clasificación de producto.',
            raw: ''
          });
        } else if (false) {
          rowIssues.push({
            row: rowNum,
            severity: 'error',
            rule: 'TRANSMISION_REQUIRED',
            field: 'Transmisión',
            message: 'En línea se exige Transmisión obligatoria incluso en Aceite o Fibra/Resina OCF.',
            raw: rawClas
          });
        }
      }

      const rawO = String(r.Marca_Auto == null ? '' : r.Marca_Auto).trim();
      const rawP = String(r.Modelo_Auto == null ? '' : r.Modelo_Auto).trim();
      const rawQ = String(r.Año_Inicio != null ? r.Año_Inicio : (r.Ano_Inicio != null ? r.Ano_Inicio : '')).trim();
      const rawR = String(r.Año_Final != null ? r.Año_Final : (r.Ano_Final != null ? r.Ano_Final : '')).trim();
      const largoCm = isOcf && !isOcfResina && rawQ ? num(rawQ) : 0;
      const altoCm = isOcf && !isOcfResina && rawR ? num(rawR) : 0;

      const isOcfOfficial = OCF_CATEGORIES.includes(clasUpper);
      if (isOcf) {
        // Perfil OCF activo: en las 7 categorías oficiales O = Tejido/Resina (obligatorio); P = Color (opcional en RESINA); Q/R = Largo × Alto cm (>0 en fibra, vacíos permitidos en RESINA). En categoría heredada "Fibra de carbono" (Cambio #14) O–R siguen opcionales.
        if (isOcfOfficial) {
          if (!rawO) {
            rowIssues.push({ row: rowNum, severity: 'error', rule: 'OCF_TEJIDO_REQUIRED', field: 'Marca_Auto (Col. O)', message: 'Falta especificar Tejido o Tipo de resina (Col. O).', raw: '' });
          }
          if (!isOcfResina) {
            if (!rawP) {
              rowIssues.push({ row: rowNum, severity: 'error', rule: 'OCF_COLOR_REQUIRED', field: 'Modelo_Auto (Col. P)', message: 'Falta especificar Color de la fibra (Col. P).', raw: '' });
            }
            if (!(largoCm > 0)) {
              rowIssues.push({ row: rowNum, severity: 'error', rule: 'OCF_LARGO_REQUIRED', field: 'Año_Inicio (Col. Q · Largo cm)', message: 'Largo (cm) debe ser un número positivo mayor a 0.', raw: rawQ });
            }
            if (!(altoCm > 0)) {
              rowIssues.push({ row: rowNum, severity: 'error', rule: 'OCF_ALTO_REQUIRED', field: 'Año_Final (Col. R · Alto cm)', message: 'Alto (cm) debe ser un número positivo mayor a 0.', raw: rawR });
            }
          }
        }
      } else {
        // Validación Automotriz (o modo actual en línea antes de activar perfil OCF)
        [
          ['Marca_Auto', 'Marca Auto', rawO],
          ['Modelo_Auto', 'Modelo Auto', rawP],
          ['Año_Inicio', 'Año Inicio', rawQ],
          ['Año_Final', 'Año Final', rawR]
        ].forEach(([field, label, val]) => {
          if (val) return;
          rowIssues.push({
            row: rowNum,
            severity: 'error',
            rule: `${field.toUpperCase().replace('Ñ', 'N')}_REQUIRED`,
            field,
            message: isOcf
              ? `En línea se exige ${label} obligatorio incluso en productos OCF (${rawClas}).`
              : `Falta especificar ${label}.`,
            raw: isOcf ? rawClas : ''
          });
        });
        if (isOcf && false && rawQ && rawR) {
          const qn = num(rawQ);
          const rn = num(rawR);
          if (qn < 1900 || rn < 1900 || qn > rn) {
            rowIssues.push({
              row: rowNum,
              severity: 'error',
              rule: 'YEAR_RANGE_INVALID',
              field: 'Año_Inicio / Año_Final',
              message: `En línea Q (${rawQ}) y R (${rawR}) se validan como años 4 dígitos con Año_Inicio <= Año_Final; en OCF son medidas Largo × Alto (cm).`,
              raw: `${rawQ} × ${rawR}`
            });
          }
        }
      }

      // Validación de códigos de receta (Cambio #48: aceptar claves con punto decimal ej. OMJ-002.3 / OMJ-452.05 en todo el HUB y bloquear inexistentes)
      const reqOn = !!(state && state.requestedChangesEnabled);
      const traditionalNp = reqOn
        ? /^[A-Z]+-[A-Z0-9]+(?:-[A-Z0-9]+)*(?:\.\d+)?$/i
        : /^[A-Z]+-[A-Z0-9]+(?:-[A-Z0-9]+)*$/i;
      const ocfFlakeWrongPrefix = /^CCF-\d+$/i;
      let fiberActualCm3 = 0;
      comps.forEach((c) => {
        const code = String(c.codigo || '').trim().toUpperCase();
        const qtyVal = num(c.cantidad);
        if (!code) {
          rowIssues.push({
            row: rowNum,
            severity: 'error',
            rule: 'component-missing-code',
            field: 'RECETA',
            message: `Hay cantidad (${c.cantidad}) sin código de componente.`,
            raw: String(c.cantidad || '')
          });
          return;
        }
        if (/^OCF-\d+$/i.test(code)) {
          fiberActualCm3 += qtyVal;
        }
        if (ocfFlakeWrongPrefix.test(code)) {
          rowIssues.push({
            row: rowNum,
            severity: reqOn ? 'error' : 'warning',
            rule: 'OCF_FLAKE_PREFIX',
            field: 'CFF_Flakes (Cols. 75/76)',
            message: `El código "${code}" usa prefijo CCF-. El prefijo oficial confirmado para flakes es CFF-### (ej. ${code.replace(/^CCF-/i, 'CFF-')}).`,
            raw: code
          });
        } else if (!traditionalNp.test(code)) {
          const isShortOcf = OCF_SHORT_CODES.includes(code);
          if (!(ocfEnabled && isShortOcf)) {
            rowIssues.push({
              row: rowNum,
              severity: 'error',
              rule: 'component-code-format',
              field: code.split('-')[0] || 'RECETA',
              message: reqOn
                ? `Número de parte "${code}" con formato inválido (se espera ej. OMJ-001, OMJ-002.3${isOcf ? ', OCF-###, CFF-### o OM1/CF1/RN1/CN1/OMUV2/CFUV2' : ''}).`
                : 'El código del componente no sigue el patrón esperado.',
              raw: code
            });
            if (!rowIssues.some((x) => x.rule === 'recipe-raw-code-format')) {
              rowIssues.push({
                row: rowNum,
                severity: 'error',
                rule: 'recipe-raw-code-format',
                field: 'recipe_raw',
                message: 'La receta compacta contiene un código con formato inválido.',
                raw: String(r.RECETA || code)
              });
            }
          }
        }
        if (catalogSet.size && !catalogSet.has(code) && !recipeOnlyCodes.includes(code)) {
          rowIssues.push({
            row: rowNum,
            severity: reqOn ? 'error' : 'warning',
            rule: 'component-not-in-catalog',
            field: 'RECETA',
            message: reqOn
              ? `${code} no existe en Números de parte (bloquea confirmación hasta darlo de alta o corregir la receta).`
              : `${code} aún no está dado de alta en Números de parte.`,
            raw: code
          });
        }
      });

      // Validación cruzada Largo × Alto = cm³ de fibra
      const fiberExpectedCm3 = isOcf && !isOcfResina && largoCm > 0 && altoCm > 0 ? Math.round(largoCm * altoCm * 1000) / 1000 : 0;
      const fiberMatch = fiberExpectedCm3 > 0 && fiberActualCm3 > 0 ? Math.abs(fiberExpectedCm3 - fiberActualCm3) < 0.01 : null;
      if (ocfEnabled && fiberExpectedCm3 > 0 && fiberActualCm3 > 0 && !fiberMatch) {
        rowIssues.push({
          row: rowNum,
          severity: 'warning',
          rule: 'OCF_AREA_MISMATCH',
          field: 'OCF_Fibra (Cant._24)',
          message: `La cantidad de fibra (${formatNumberSmart(fiberActualCm3)} cm³) no coincide con Largo × Alto (${largoCm} × ${altoCm} = ${formatNumberSmart(fiberExpectedCm3)} cm³).`,
          raw: `${largoCm}×${altoCm} vs ${fiberActualCm3}`
        });
      }

      issues.push(...rowIssues);
      rows.push({
        rowNumber: rowNum,
        idOmova: r.ID_Omova || '',
        entity: r.Entidad_Fiscal || 'MOVO9710209P9',
        pubMl: r['#_Publicación_ML'] || '',
        asin: r['#_ASIN_AMZ'] || '',
        idWeb,
        directo,
        urlOcf,
        description: r.Descripción || '',
        classification: r.Clasificación_Producto || '',
        isOcf,
        isOcfResina,
        largoCm,
        altoCm,
        fiberExpectedCm3,
        fiberActualCm3,
        fiberMatch,
        transmission: r.Transmisión || '',
        brand: r.Marca_Auto || '',
        model: r.Modelo_Auto || '',
        years: isOcf ? (largoCm && altoCm ? `${largoCm} × ${altoCm} cm` : '—') : [r.Año_Inicio, r.Año_Final].filter(Boolean).join('–'),
        endProduction: r.Final_Producción || '',
        volume: vol,
        cylinders: cyls,
        cylDetail: cylDet,
        price: num(r.Precio_lista),
        recipeRaw: r.RECETA || extractSlotPairsFromRawRow(r).map((sp) => `${sp.code} + ${sp.qty || '1'}`).join('\n'),
        components: comps,
        errorsCount: rowIssues.filter((x) => x.severity === 'error').length,
        warningsCount: rowIssues.filter((x) => x.severity === 'warning').length,
        status: rowIssues.some((x) => x.severity === 'error') ? 'ERROR' : 'OK'
      });
    });
    return { rows, issues };
  }

  function buildHubImportsFromRecipes(recipes, partsList) {
    const built = buildHubRowsFromRecipes(recipes, partsList);
    return [
      {
        id: 3,
        fileName: 'Recetario_OMOVA_HUB_validado.xlsx',
        status: 'confirmed',
        uploadedBy: 'GOD',
        createdAt: '2026-12-03 17:40:12',
        finishedAt: '2026-12-03 17:40:48',
        totalRows: built.rows.length,
        validRows: built.rows.filter((x) => x.errorsCount === 0).length,
        invalidRows: built.rows.filter((x) => x.errorsCount > 0).length,
        withWarningRows: built.rows.filter((x) => x.warningsCount > 0).length,
        errorsCount: built.issues.filter((x) => x.severity === 'error').length,
        warningsCount: built.issues.filter((x) => x.severity === 'warning').length,
        rows: built.rows,
        issues: built.issues
      },
      {
        id: 1,
        fileName: 'Plantilla_Recetario_OMOVA_HUB.xlsx',
        status: 'confirmed',
        uploadedBy: 'GOD',
        createdAt: '2026-12-01 11:20:05',
        finishedAt: '2026-12-01 11:21:10',
        totalRows: built.rows.length,
        validRows: built.rows.filter((x) => x.errorsCount === 0).length,
        invalidRows: 0,
        withWarningRows: built.rows.filter((x) => x.warningsCount > 0).length,
        errorsCount: 0,
        warningsCount: built.issues.filter((x) => x.severity === 'warning').length,
        rows: built.rows,
        issues: built.issues
      }
    ];
  }

  // Lo guardado antes del 29-dic-2026 usaba folios más cortos; en línea son ENT-0000001, TRA-000001 y releases sin prefijo
  function upgradeCodes(text) {
    return text
      .replace(/\bENT-OCF-00(\d)/g, 'ENT-000900$1')
      .replace(/\bENT-HIST-PED\b/g, 'ENT-0009020')
      .replace(/\bENT-(\d{6})\b/g, 'ENT-0$1')
      .replace(/\bTR-(\d{6})\b/g, 'TRA-$1')
      .replace(/\bREL-(\d{6})\b/g, '0$1')
      .replace(/\bREL-HIST-PED\b/g, '0009020')
      .replace(/\bREL-OCF-0(\d)\b/g, '000901$1')
      .replace(/\bREL-D0(\d{3})\b/g, '0009$1')
      .replace(/\bREL-H0(\d{4})\b/g, '000$1')
      .replace(/\bMOV-D(\d{3})\b/g, 'MOV-1$1');
  }

  function loadOps() {
    try {
      const saved = localStorage.getItem(OPS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(upgradeCodes(saved));
        if (parsed && parsed.seq && parsed.parts) {
          if (!Array.isArray(parsed.exceptions)) parsed.exceptions = buildDefaultExceptions();
          if (!Array.isArray(parsed.stockAdjustments)) parsed.stockAdjustments = [];
          if (!Array.isArray(parsed.roles) || parsed.roles.length < 12 || !parsed.roles.some((r) => r && r.name === 'god')) {
            parsed.roles = buildSeedOps().roles;
          }
          return ensureDemoScenarios(parsed);
        }
      }
    } catch (e) {}
    return buildSeedOps();
  }

  function loadRequestedChanges() {
    try {
      const saved = localStorage.getItem(REQ_CHANGES_KEY);
      if (saved !== null) return saved === 'true';
    } catch (e) {}
    return true;
  }

  function saveOps() {
    try {
      localStorage.setItem(OPS_STORAGE_KEY, JSON.stringify(state.ops));
    } catch (e) {}
  }

  const state = {
    status: 'idle',
    error: null,
    sheetId: getSheetId(),
    lastSync: null,
    requestedChangesEnabled: loadRequestedChanges(),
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
    ops: null,
    derived: {}
  };
  state.ops = loadOps();

  function resetDemoData() {
    state.ops = buildSeedOps();
    saveOps();
    notify();
  }

  // ---------- Cálculo de datos derivados (FIFO, Existencias, Componentes, Errores) ----------
  function computeDerived() {
    const ops = state.ops;

    // 1. Existencias por parte + propietario + almacén con FIFO
    const stockMap = {};
    const stockByPart = {};

    // Ordenar entradas por fecha de recepción ascendente (PEPS/FIFO)
    const sortedEntries = [...ops.entries].sort((a, b) => {
      if (a.receivedAt !== b.receivedAt) return String(a.receivedAt).localeCompare(String(b.receivedAt));
      return a.id - b.id;
    });

    const firstAzDone = {};
    const firstFullDone = {};

    sortedEntries.forEach((e) => {
      const az = num(e.stock.AZ);
      const full = num(e.stock.FULL);
      const dev = num(e.stock.DEV);
      const totalEntry = az + full + dev;
      const key = `${e.np}__${e.owner}`;
      const partObj = ops.parts.find((p) => p.np === e.np) || {};

      let isFirstAz = false;
      if (az > 0 && !firstAzDone[key]) {
        isFirstAz = true;
        firstAzDone[key] = true;
      }
      let isFirstFull = false;
      if (full > 0 && !firstFullDone[key]) {
        isFirstFull = true;
        firstFullDone[key] = true;
      }

      if (!stockMap[key]) {
        stockMap[key] = {
          np: e.np,
          desc: partObj.desc || e.np,
          cat: partObj.cat || '',
          unit: getStockUnit(e.np, ops.parts),
          owner: e.owner,
          AZ: 0,
          FULL: 0,
          DEV: 0,
          total: 0,
          entries: []
        };
      }
      stockMap[key].AZ += az;
      stockMap[key].FULL += full;
      stockMap[key].DEV += dev;
      stockMap[key].total += totalEntry;
      stockMap[key].entries.push({
        ...e,
        total: totalEntry,
        isFirstFifo: isFirstAz || isFirstFull
      });

      stockByPart[e.np] = (stockByPart[e.np] || 0) + totalEntry;
    });

    const byText = (a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
    const byDateDesc = (a, b) => byText(b.date, a.date);
    const reqOn = !!state.requestedChangesEnabled;
    const fmtRhythm = (v) => {
      if (v === '—' || v == null || v === '') return '—';
      const n = Number(v);
      if (!Number.isFinite(n)) return String(v);
      return n.toLocaleString('es-MX', { maximumFractionDigits: 2 });
    };
    const numerosDeParte = ops.parts.map((p) => {
      const r1Raw = p.r1 != null ? String(p.r1) : '0';
      const total3 = num(p.r3);
      const total6 = num(p.r6);
      const total12 = num(p.r12);
      const r3Eff = fmtRhythm(total3 / 3);
      const r6Eff = fmtRhythm(total6 / 6);
      const r12Eff = fmtRhythm(total12 / 12);
      return {
        ...p,
        cat: reqOn ? normalizeCategory(p.cat) : p.cat,
        existencia: stockByPart[p.np] || 0,
        r1Eff: fmtRhythm(r1Raw),
        r3Eff,
        r6Eff,
        r12Eff
      };
    }).sort((a, b) => byText(a.np, b.np));

    // Cambio #50 y #52: recalcular estado efectivo de OC (no CONSUMIDA si tiene releases abiertos) y detectar códigos duplicados
    const ocCounts = {};
    (ops.orders || []).forEach((o) => {
      const code = String(o.oc || '').trim().toUpperCase();
      if (code) ocCounts[code] = (ocCounts[code] || 0) + 1;
    });
    const ordenes = (ops.orders || []).map((o) => {
      const openRel = hasOpenOrderReleases(o.oc);
      const effectiveStatus = reqOn && o.status === 'CONSUMIDA' && openRel ? 'PARCIAL' : o.status;
      const code = String(o.oc || '').trim().toUpperCase();
      return {
        ...o,
        status: effectiveStatus,
        hasOpenReleases: openRel,
        isDuplicateCode: (ocCounts[code] || 0) > 1
      };
    });

    // 2. Componentes planos y errores planos para los recursos Nova
    const componentes = [];
    let compId = 1;
    ops.recipes.forEach((r) => {
      parseRecipeComponents(r).forEach((c) => {
        componentes.push({
          id: compId++,
          receta: r.ID_Omova,
          slot: c.slot,
          indice: c.indice,
          clave: c.clave,
          codigo: c.codigo,
          cantidad: c.cantidad,
          orden: c.orden,
          rawCodes: r.RECETA || extractSlotPairsFromRawRow(r).map((sp) => `${sp.code} + ${sp.qty || '1'}`).join('\n')
        });
      });
    });

    const hubErrors = [];
    let errId = 1;
    ops.hubImports.forEach((imp) => {
      (imp.issues || []).forEach((iss) => {
        hubErrors.push({
          id: errId++,
          importId: imp.id,
          sheet: 'OMOVA HUB',
          row: iss.row,
          severity: iss.severity,
          ruleCode: iss.rule,
          field: iss.field,
          message: iss.message,
          raw: iss.raw
        });
      });
    });

    // Ventas surtidas que faltan por salir de almacén
    const surtidasSinSalida = ops.sales
      .filter((s) => s.status === 'fulfilled' && !s.exited)
      .reduce((sum, s) => sum + s.items.reduce((a, it) => a + it.components.reduce((b, c) => b + c.qty, 0), 0), 0);

    state.derived = {
      numerosDeParte,
      existencias: Object.values(stockMap).sort((a, b) => byText(a.np, b.np) || byText(a.owner, b.owner)),
      surtidasSinSalida,
      ordenes,
      releases: ops.releases,
      entries: ops.entries,
      transfers: [...ops.transfers].sort((a, b) => byDateDesc(a, b) || byText(b.code, a.code)),
      stockAdjustments: ops.stockAdjustments || [],
      movimientos: [...ops.movements].sort((a, b) => byDateDesc(a, b) || num(String(b.id).slice(4)) - num(String(a.id).slice(4))),
      recetas: ops.recipes,
      componentes,
      hubImports: ops.hubImports,
      hubErrors,
      initialImports: ops.initialImports,
      sales: ops.sales,
      fiscalEntities: ops.fiscalEntities,
      suppliers: ops.suppliers,
      warehouses: [...(ops.warehouses || [])].sort((a, b) => byText(a.code, b.code)),
      importNumbers: ops.importNumbers,
      users: ops.users,
      roles: ops.roles,
      permissions: ops.permissions,
      exceptions: ops.exceptions || []
    };
  }

  // ---------- Sincronización CSV + JSONP con Google Sheets ----------
  function parseCsvMatrix(text) {
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;
    const s = String(text || '').replace(/^\uFEFF/, '');

    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQuotes) {
        if (ch === '"') {
          if (s[i + 1] === '"') {
            cur += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cur.trim());
        cur = '';
      } else if (ch === '\r') {
        if (s[i + 1] === '\n') i += 1;
        row.push(cur.trim());
        rows.push(row);
        row = [];
        cur = '';
      } else if (ch === '\n') {
        row.push(cur.trim());
        rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur.trim());
      rows.push(row);
    }
    return rows.filter((r) => r.some((c) => c !== ''));
  }

  function matrixToRows(matrix) {
    if (!matrix || !matrix.length) return [];
    let headerIdx = 0;
    if (matrix.length > 1) {
      const nonEmpty0 = matrix[0].filter(Boolean);
      const row0Numeric = nonEmpty0.length >= 5 && nonEmpty0.every((c) => /^\$?\d+(?:[.,]\d+)?$/.test(c));
      if (row0Numeric) headerIdx = 1;
    }

    const rawHeaders = matrix[headerIdx] || [];
    const maxCols = matrix.reduce((m, r) => Math.max(m, r.length), rawHeaders.length);
    const headers = [];
    const used = {};
    for (let c = 0; c < maxCols; c++) {
      const base = String(rawHeaders[c] || '').trim() || `Col_${c}`;
      if (!used[base]) {
        used[base] = 1;
        headers.push(base);
      } else {
        used[base] += 1;
        headers.push(`${base}_${used[base]}`);
      }
    }

    const out = [];
    for (let i = headerIdx + 1; i < matrix.length; i++) {
      const cells = matrix[i];
      if (!cells || !cells.some((c) => c !== '')) continue;
      const obj = {};
      Object.defineProperty(obj, '__cells', { value: cells, enumerable: false });
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = cells[c] !== undefined ? cells[c] : '';
      }
      out.push(obj);
    }
    return out;
  }

  async function fetchTabCsv(sheetId, tabName) {
    if (typeof fetch !== 'function') throw new Error('fetch no disponible');
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;
    try {
      const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
      const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!resp.ok) throw new Error(`HTTP ${resp.status} en ${tabName}`);
      const text = await resp.text();
      if (/^\s*<!doctype html/i.test(text) || /accounts\.google\.com/i.test(text)) {
        throw new Error(`Sin acceso público en ${tabName}`);
      }
      return matrixToRows(parseCsvMatrix(text));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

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
        reject(new Error(`Tiempo agotado leyendo ${tabName}`));
      }, 9000);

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
          reject(new Error(`Error en ${tabName}`));
          return;
        }
        resolve(parseGvizTable(resp.table));
      };

      script.onerror = function () {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error(`Sin acceso público en ${tabName}`));
      };

      script.src = url;
      document.head.appendChild(script);
    });
  }

  async function fetchTabRows(sheetId, tabName) {
    try {
      return await fetchTabCsv(sheetId, tabName);
    } catch (e) {
      return await fetchTabJsonp(sheetId, tabName);
    }
  }

  function parseGvizTable(table) {
    if (!table || !table.cols) return [];
    const colLabels = table.cols.map((c) => (c.label || '').trim());
    const labeledCount = colLabels.filter((h) => h && !/^[A-Z]+$/.test(h)).length;
    const matrix = [];
    if (labeledCount >= 2) {
      matrix.push(colLabels);
    }
    const rows = table.rows || [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r || !r.c) continue;
      const cells = r.c.map((cell) => (cell ? (cell.f != null ? String(cell.f) : (cell.v != null ? String(cell.v) : '')) : '').trim());
      if (cells.some((x) => x !== '')) matrix.push(cells);
    }
    return matrixToRows(matrix);
  }

  function cleanSheetVal(val) {
    const s = String(val == null ? '' : val).trim();
    if (!s || /^n\/a$/i.test(s) || s === '—') return '';
    return s;
  }

  function parseSheetDateToIso(val, fallback) {
    const s = cleanSheetVal(val);
    if (!s) return fallback || '2026-01-01';
    const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) return `${isoMatch[1]}-${pad(isoMatch[2], 2)}-${pad(isoMatch[3], 2)}`;
    const dmyMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (dmyMatch) {
      const yyyy = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
      return `${yyyy}-${pad(dmyMatch[2], 2)}-${pad(dmyMatch[1], 2)}`;
    }
    return fallback || '2026-01-01';
  }

  function normalizeRecipeRow(r, idx) {
    const cells = Array.isArray(r.__cells) ? r.__cells : null;
    const isBool = (v) => /^(true|false|verdadero|falso)$/i.test(String(v || '').trim());
    const isWide26 = Boolean(
      cells &&
      cells.length >= 25 &&
      (isBool(cells[3]) || isBool(cells[5]) || isBool(cells[7]) || isBool(cells[9]) || isBool(cells[18]))
    );

    let recObj;
    if (isWide26) {
      let recetaStr = cleanSheetVal(cells[25]);
      if (!recetaStr && cells.length > 26) {
        const slotPairs = [];
        for (let k = 32; k + 1 < cells.length; k += 2) {
          const code = cleanSheetVal(cells[k]);
          const q = cleanSheetVal(cells[k + 1]) || '1';
          if (code || q !== '1') {
            slotPairs.push(code.includes(',') || q.includes(',') ? `${code} + ${q}` : `${code}, ${q}`);
          }
        }
        recetaStr = slotPairs.join('\n');
      }
      recObj = {
        id: idx + 1,
        ID_Omova: cleanSheetVal(cells[0]),
        Entidad_Fiscal: cleanSheetVal(cells[1]) || 'MOVO9710209P9',
        '#_Publicación_ML': cleanSheetVal(cells[2]),
        '#_ASIN_AMZ': cleanSheetVal(cells[4]),
        ID_Web_AFZ: cleanSheetVal(cells[6]),
        '#_UPC_Web_AFZ': cleanSheetVal(cells[6]),
        URL_OCF: cleanSheetVal(cells[8]),
        URL_Web_OCF: cleanSheetVal(cells[8]),
        Directo: cleanSheetVal(cells[10]),
        '#_Ref_Directo': cleanSheetVal(cells[10]),
        Descripción: cleanSheetVal(cells[11]),
        Transmisión: cleanSheetVal(cells[12]),
        Clasificación_Producto: cleanSheetVal(cells[13]),
        Marca_Auto: cleanSheetVal(cells[14]),
        Modelo_Auto: cleanSheetVal(cells[15]),
        Año_Inicio: cleanSheetVal(cells[16]),
        Año_Final: cleanSheetVal(cells[17]),
        Final_Producción: cleanSheetVal(cells[18]),
        Volumen_Cilindros: cleanSheetVal(cells[19]),
        Motor_Litros: cleanSheetVal(cells[19]),
        Cantidad_Cilindros: cleanSheetVal(cells[20]),
        Detalle_Cilindros: cleanSheetVal(cells[21]),
        Marca_Aceite: cleanSheetVal(cells[22]),
        Especificación_Aceite: cleanSheetVal(cells[23]),
        Precio_lista: cleanSheetVal(cells[24]),
        RECETA: recetaStr
      };
    } else {
      const idWeb = cleanSheetVal(pick(r, ['ID_Web_AFZ', '#_UPC_Web_AFZ', 'UPC_Web_AFZ']));
      const urlOcf = cleanSheetVal(pick(r, ['URL_OCF', 'URL_Web_OCF']));
      const directo = cleanSheetVal(pick(r, ['Directo', '#_Ref_Directo', 'Ref_Directo']));
      const vol = cleanSheetVal(pick(r, ['Volumen_Cilindros', 'Motor_Litros']));
      recObj = {
        id: idx + 1,
        ID_Omova: cleanSheetVal(pick(r, ['ID_Omova'])),
        Entidad_Fiscal: cleanSheetVal(pick(r, ['Entidad_Fiscal'])) || 'MOVO9710209P9',
        '#_Publicación_ML': cleanSheetVal(pick(r, ['#_Publicación_ML', 'Publicación_ML'])),
        '#_ASIN_AMZ': cleanSheetVal(pick(r, ['#_ASIN_AMZ', 'ASIN_AMZ'])),
        ID_Web_AFZ: idWeb,
        '#_UPC_Web_AFZ': idWeb,
        URL_OCF: urlOcf,
        URL_Web_OCF: urlOcf,
        Directo: directo,
        '#_Ref_Directo': directo,
        Descripción: cleanSheetVal(pick(r, ['Descripción', 'Descripcion'])),
        Transmisión: cleanSheetVal(pick(r, ['Transmisión', 'Transmision'])),
        Clasificación_Producto: cleanSheetVal(pick(r, ['Clasificación_Producto', 'Clasificacion_Producto'])),
        Marca_Auto: cleanSheetVal(pick(r, ['Marca_Auto'])),
        Modelo_Auto: cleanSheetVal(pick(r, ['Modelo_Auto'])),
        Año_Inicio: cleanSheetVal(pick(r, ['Año_Inicio'])),
        Año_Final: cleanSheetVal(pick(r, ['Año_Final'])),
        Final_Producción: cleanSheetVal(pick(r, ['Final_Producción', 'Final_Produccion'])),
        Volumen_Cilindros: vol,
        Motor_Litros: vol,
        Cantidad_Cilindros: cleanSheetVal(pick(r, ['Cantidad_Cilindros', 'Cilindros'])),
        Detalle_Cilindros: cleanSheetVal(pick(r, ['Detalle_Cilindros', 'Conf_Motor'])),
        Marca_Aceite: cleanSheetVal(pick(r, ['Marca_Aceite'])),
        Especificación_Aceite: cleanSheetVal(pick(r, ['Especificación_Aceite', 'Especificacion_Aceite'])),
        Precio_lista: cleanSheetVal(pick(r, ['Precio_lista'])),
        RECETA: cleanSheetVal(pick(r, ['RECETA']))
      };
    }

    if (!recObj.ID_Omova || recObj.ID_Omova === 'ID_Omova' || (/^\d+$/.test(recObj.ID_Omova) && !recObj.RECETA && !recObj.Descripción)) return null;
    return recObj;
  }

  function hydrateFromSheetsIfAvailable() {
    const raw = state.raw;
    const ops = state.ops;
    const syncStamp = nowIsoFull().slice(0, 16);

    // 1. Listados_base
    if (raw.Listados_base && raw.Listados_base.length > 0) {
      const fEntities = [];
      const supps = [];
      const whs = [];
      const imps = [];

      raw.Listados_base.forEach((row, idx) => {
        const tipo = cleanSheetVal(pick(row, ['Tipo'])).toLowerCase();
        const key = cleanSheetVal(pick(row, ['Clave_RFC', 'Clave', 'RFC']));
        const name = cleanSheetVal(pick(row, ['Nombre_Razon_Social', 'Nombre']));
        const rel = cleanSheetVal(pick(row, ['Relacion_Tipo', 'Relacion']));
        const est = cleanSheetVal(pick(row, ['Estado'])).toLowerCase();
        const notas = cleanSheetVal(pick(row, ['Notas']));
        if (!key) return;
        const active = !est || est.startsWith('activ') || est.includes('curso') || est.includes('cerrad');

        if (tipo.includes('entidad')) {
          const relLow = rel.toLowerCase();
          const relationship = relLow.includes('client') ? 'customer' : relLow.includes('proveed') ? 'supplier' : 'own';
          fEntities.push({ id: idx + 1, rfc: key.toUpperCase(), name: name || key, relationship, active: !est.startsWith('inactiv') });
        } else if (tipo.includes('proveed')) {
          supps.push({
            id: idx + 1,
            taxId: key.toUpperCase(),
            name: name || key,
            origin: rel.toLowerCase().includes('intern') ? 'Internacional' : 'Nacional',
            terms: notas || 'Contado',
            active: !est.startsWith('inactiv')
          });
        } else if (tipo.includes('almac')) {
          whs.push({ id: idx + 1, code: key.toUpperCase(), name: name || key, active: !est.startsWith('inactiv') });
        } else if (tipo.includes('import')) {
          const pedMatch = (name + ' ' + notas).match(/\b(\d{10,18})\b/);
          imps.push({
            id: idx + 1,
            number: key.toUpperCase(),
            pedimento: pedMatch ? pedMatch[1] : 'N/A',
            description: name || notas || `Importación ${key}`,
            active: !est.startsWith('inactiv')
          });
        }
      });

      if (fEntities.length) ops.fiscalEntities = fEntities;
      if (supps.length) ops.suppliers = supps;
      if (whs.length) ops.warehouses = whs;
      if (imps.length) ops.importNumbers = imps;
    }

    // 2. Recetario_OMOVA_HUB
    if (raw.Recetario_OMOVA_HUB && raw.Recetario_OMOVA_HUB.length > 0) {
      const sheetRecipes = raw.Recetario_OMOVA_HUB
        .map((r, i) => normalizeRecipeRow(r, i))
        .filter(Boolean)
        .map((r, i) => ({ ...r, id: i + 1 }));
      if (sheetRecipes.length) {
        ops.recipes = sheetRecipes;
        ops.hubImports = buildHubImportsFromRecipes(sheetRecipes);
      }
    }

    // 3. Numeros_de_parte (se enriquece con Base_inicial_HUB y componentes del Recetario)
    const partsMap = new Map();
    if (raw.Numeros_de_parte && raw.Numeros_de_parte.length > 0) {
      raw.Numeros_de_parte.forEach((p) => {
        const np = cleanSheetVal(pick(p, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)']));
        if (!np || np === 'Número de parte (clave Omova) *') return;
        partsMap.set(np.toUpperCase(), {
          np,
          oem: cleanSheetVal(pick(p, ['OEM NUMBER', 'OEM'])) || 'N/A',
          desc: cleanSheetVal(pick(p, ['Descripción *', 'Descripción', 'Descripcion'])) || np,
          cat: cleanSheetVal(pick(p, ['Categoria *', 'Categoría', 'Categoria'])) || 'GENERAL',
          unit: cleanSheetVal(pick(p, ['Unidad *', 'Unidad'])) || 'PZA',
          r1: cleanSheetVal(pick(p, ['Ritmo 1M'])) || '0',
          r3: cleanSheetVal(pick(p, ['Ritmo 3M'])) || '0',
          r6: cleanSheetVal(pick(p, ['Ritmo 6M'])) || '0',
          r12: cleanSheetVal(pick(p, ['Ritmo 12M'])) || '0'
        });
      });
    }

    // 4. Base_inicial_HUB -> Órdenes, Releases, Entradas, Movimientos, Proveedores e Importaciones
    if (raw.Base_inicial_HUB && raw.Base_inicial_HUB.length > 0) {
      const supLookup = new Map();
      ops.suppliers.forEach((s) => {
        supLookup.set(s.taxId.toUpperCase(), s);
        supLookup.set(s.name.toUpperCase(), s);
      });
      const impLookup = new Map();
      ops.importNumbers.forEach((im) => {
        impLookup.set(im.number.toUpperCase(), im);
      });

      const resolveSupplier = (rawProv, rawType) => {
        const key = cleanSheetVal(rawProv) || 'SIN PROVEEDOR';
        const up = key.toUpperCase();
        if (supLookup.has(up)) return supLookup.get(up);
        const supObj = {
          id: Date.now() + ops.suppliers.length + 10,
          taxId: up,
          name: key,
          origin: String(rawType || '').toUpperCase().includes('INTER') ? 'Internacional' : 'Nacional',
          terms: 'Estándar HUB',
          active: true
        };
        ops.suppliers.push(supObj);
        supLookup.set(up, supObj);
        return supObj;
      };

      const ensureImportNumber = (rawImp, rawPed) => {
        const impNum = cleanSheetVal(rawImp).toUpperCase();
        if (!impNum) return null;
        const pedClean = cleanSheetVal(rawPed);
        if (impLookup.has(impNum)) {
          const existing = impLookup.get(impNum);
          if ((!existing.pedimento || existing.pedimento === 'N/A') && pedClean) {
            existing.pedimento = pedClean;
          }
          return existing;
        }
        const imObj = {
          id: Date.now() + ops.importNumbers.length + 100,
          number: impNum,
          pedimento: pedClean || 'N/A',
          description: `Importación ${impNum}`,
          active: true
        };
        ops.importNumbers.push(imObj);
        impLookup.set(impNum, imObj);
        return imObj;
      };

      const orderMap = new Map();
      const releaseMap = new Map();
      const sheetEntries = [];
      const sheetMovements = [];
      let rowCounter = 0;

      raw.Base_inicial_HUB.forEach((b) => {
        const np = cleanSheetVal(pick(b, ['Número de parte (clave Omova) *', 'Número de parte (clave Omova)']));
        if (!np || np === 'Número de parte (clave Omova) *') return;
        rowCounter += 1;

        const oem = cleanSheetVal(pick(b, ['OEM NUMBER', 'OEM'])) || 'N/A';
        const desc = cleanSheetVal(pick(b, ['Descripción *', 'Descripción', 'Descripcion'])) || np;
        const cat = cleanSheetVal(pick(b, ['Categoria *', 'Categoría', 'Categoria'])) || 'SIN CATEGORÍA';
        const unit = cleanSheetVal(pick(b, ['Unidad *', 'Unidad'])) || 'PZA';

        if (!partsMap.has(np.toUpperCase())) {
          partsMap.set(np.toUpperCase(), { np, oem, desc, cat, unit, r1: '0', r3: '0', r6: '0', r12: '0' });
        }

        const rawEtapa = cleanSheetVal(pick(b, ['ETAPA', 'Etapa'])).toLowerCase();
        let stage = 'complete';
        if (rawEtapa.includes('recepci') || rawEtapa.includes('recibir')) {
          stage = 'to_receive';
        } else if (rawEtapa.includes('por ingresar') || rawEtapa.includes('pendiente')) {
          stage = 'to_ingress';
        }

        const supRaw = pick(b, ['PROVEEDOR']);
        const supTypeRaw = pick(b, ['TIPO PROVEEDOR']);
        const supObj = resolveSupplier(supRaw, supTypeRaw);

        const impNum = cleanSheetVal(pick(b, ['IMPORTACION'])).toUpperCase();
        const pedRaw = cleanSheetVal(pick(b, ['PEDIMENTO']));
        if (impNum) ensureImportNumber(impNum, pedRaw);

        const ocRaw = cleanSheetVal(pick(b, ['ORDEN DE COMPRA']));
        const opRaw = cleanSheetVal(pick(b, ['ORDEN DE PAGO']));
        const owner = cleanSheetVal(pick(b, ['PROPIETARIO'])) || (ops.fiscalEntities[0] && ops.fiscalEntities[0].rfc) || 'MOVO9710209P9';
        const wh = (cleanSheetVal(pick(b, ['ALMACEN'])) || 'AZ').toUpperCase();
        const condition = cleanSheetVal(pick(b, ['Condición', 'CONDICION'])) || 'NUEVO';

        const availQty = num(pick(b, ['CANTIDAD DISPONIBLE *', 'CANTIDAD DISPONIBLE']));
        const recRaw = cleanSheetVal(pick(b, ['CANTIDAD RECIBIDA']));
        const pedQtyRaw = cleanSheetVal(pick(b, ['CANTIDAD DE PEDIDO']));
        const orderedQty = num(pedQtyRaw) || num(recRaw) || availQty || 1;
        const recQty = stage === 'complete' ? (num(recRaw) || availQty) : 0;

        const costMxn = num(pick(b, ['COSTO NETO MXN (POR PIEZA)', 'PRECIO']));
        const usdRaw = cleanSheetVal(pick(b, ['COSTO EN DOLARES USD (POR PIEZA)']));
        const costUsd = usdRaw ? num(usdRaw) : +(costMxn / 20).toFixed(2);
        const dateIso = parseSheetDateToIso(pick(b, ['FECHA RECEPCIÓN FISICA *', 'FECHA RECEPCIÓN FISICA']), '2026-01-01');

        const ocKey = ocRaw || (impNum ? `IMP-${impNum}-${supObj.taxId}` : `BASE-${supObj.taxId}`);

        // Acumular Orden
        if (!orderMap.has(ocKey)) {
          orderMap.set(ocKey, {
            id: orderMap.size + 1,
            oc: ocKey,
            op: opRaw,
            supplier: supObj.name,
            supplierOrigin: supObj.origin,
            owner,
            status: 'PREAUTORIZADA',
            notes: ocRaw ? 'Sincronizada desde Base_inicial_HUB' : `Importación ${impNum || 'Histórica'}`,
            closedReason: '',
            linesMap: new Map(),
            hasActiveStage: false,
            ingressedTotal: 0,
            latestDate: dateIso
          });
        }
        const ord = orderMap.get(ocKey);
        if (dateIso > ord.latestDate) ord.latestDate = dateIso;
        if (stage !== 'complete') ord.hasActiveStage = true;
        ord.ingressedTotal += recQty;

        if (!ord.linesMap.has(np)) {
          ord.linesMap.set(np, { np, authorized: 0, costMxn, ordered: 0, closedShort: 0 });
        }
        const oLine = ord.linesMap.get(np);
        oLine.authorized += orderedQty;
        oLine.ordered += orderedQty;
        if (!oLine.costMxn && costMxn) oLine.costMxn = costMxn;

        // Agrupar Release por etapa + orden + importación + pedimento + proveedor + fecha + propietario
        const relKey = [stage, ocKey, impNum || 'NAC', pedRaw || 'SIN-PED', supObj.name, dateIso, owner].join('||');
        if (!releaseMap.has(relKey)) {
          releaseMap.set(relKey, {
            id: releaseMap.size + 1,
            number: '',
            oc: ocKey,
            owner,
            supplier: supObj.name,
            supplierOrigin: supObj.origin,
            importNumber: impNum,
            pedimento: pedRaw,
            invoiceFolio: pedRaw || (ocRaw ? ocRaw : ''),
            confirmedAt: dateIso,
            arrivedAt: stage === 'to_receive' ? '' : dateIso,
            warehouse: wh,
            stage,
            closedWithShortage: false,
            linesMap: new Map(),
            pendingEntries: []
          });
        }
        const rel = releaseMap.get(relKey);
        if (!rel.linesMap.has(np)) {
          rel.linesMap.set(np, { np, ordered: 0, ingressed: 0, costMxn });
        }
        const rLine = rel.linesMap.get(np);
        rLine.ordered += orderedQty;
        rLine.ingressed += recQty;
        if (!rLine.costMxn && costMxn) rLine.costMxn = costMxn;

        if (stage === 'complete') {
          rel.pendingEntries.push({
            np,
            owner,
            oc: ocKey,
            supplier: supObj.name,
            pedimento: pedRaw || impNum || 'N/A',
            receivedAt: dateIso,
            condition,
            costMxn,
            costUsd,
            qtyInitial: num(recRaw) || availQty,
            wh,
            availQty,
            impNum
          });
        }
      });

      const stagePriority = { to_receive: 0, to_ingress: 1, complete: 2 };
      const sortedReleases = Array.from(releaseMap.values()).sort((a, b) => {
        const pa = stagePriority[a.stage] ?? 2;
        const pb = stagePriority[b.stage] ?? 2;
        if (pa !== pb) return pa - pb;
        return String(b.confirmedAt).localeCompare(String(a.confirmedAt));
      });

      const sheetReleases = sortedReleases.map((rel, idx) => {
        const number = pad(idx + 1 >= 251 ? idx + 2 : idx + 1, 7);
        rel.number = number;
        rel.pendingEntries.forEach((pe) => {
          const entryId = sheetEntries.length + 1;
          const entryNumber = `ENT-${pad(entryId, 7)}`;
          const stock = { AZ: 0, FULL: 0, DEV: 0 };
          stock[pe.wh] = pe.availQty;
          sheetEntries.push({
            id: entryId,
            entryNumber,
            np: pe.np,
            owner: pe.owner,
            oc: pe.oc,
            releaseNumber: number,
            supplier: pe.supplier,
            pedimento: pe.pedimento,
            receivedAt: pe.receivedAt,
            condition: pe.condition,
            costMxn: pe.costMxn,
            costUsd: pe.costUsd,
            qtyInitial: pe.qtyInitial,
            stock
          });
          if (pe.availQty > 0 || pe.qtyInitial > 0) {
            sheetMovements.push({
              id: `MOV-${pad(sheetMovements.length + 1, 4)}`,
              date: `${pe.receivedAt} 09:00`,
              type: 'CARGA INICIAL',
              np: pe.np,
              entryNumber,
              owner: pe.owner,
              wh: pe.wh,
              qty: pe.qtyInitial || pe.availQty,
              balanceBefore: 0,
              balanceAfter: pe.qtyInitial || pe.availQty,
              origin: `CI-2-${entryId}`,
              condition: pe.condition,
              supplier: pe.supplier,
              reason: pe.impNum ? `Carga inicial importación ${pe.impNum}` : `Carga inicial orden ${pe.oc}`,
              user: 'GOD'
            });
          }
        });
        return {
          id: idx + 1,
          number,
          oc: rel.oc,
          owner: rel.owner,
          supplier: rel.supplier,
          supplierOrigin: rel.supplierOrigin,
          importNumber: rel.importNumber,
          pedimento: rel.pedimento,
          invoiceFolio: rel.invoiceFolio,
          confirmedAt: rel.confirmedAt,
          arrivedAt: rel.arrivedAt,
          warehouse: rel.warehouse,
          stage: rel.stage,
          closedWithShortage: false,
          lines: Array.from(rel.linesMap.values())
        };
      });

      const sheetOrders = Array.from(orderMap.values())
        .map((o) => ({
          id: o.id,
          oc: o.oc,
          op: o.op,
          supplier: o.supplier,
          supplierOrigin: o.supplierOrigin,
          owner: o.owner,
          status: o.hasActiveStage ? (o.ingressedTotal > 0 ? 'PARCIAL' : 'PREAUTORIZADA') : 'CONSUMIDA',
          notes: o.notes,
          closedReason: '',
          latestDate: o.latestDate,
          lines: Array.from(o.linesMap.values())
        }))
        .sort((a, b) => {
          const sa = a.status === 'CONSUMIDA' ? 1 : 0;
          const sb = b.status === 'CONSUMIDA' ? 1 : 0;
          if (sa !== sb) return sa - sb;
          return String(b.latestDate).localeCompare(String(a.latestDate));
        });

      if (sheetOrders.length) ops.orders = sheetOrders;
      if (sheetReleases.length) {
        ops.releases = sheetReleases;
        ops.seq.rel = sheetReleases.length;
      }
      if (sheetEntries.length) {
        ops.entries = sheetEntries;
        ops.seq.ent = sheetEntries.length;
      }
      if (sheetMovements.length) {
        ops.movements = sheetMovements.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        ops.seq.mov = ops.movements.length;
      }
      ops.seq.oc = Math.max(ops.seq.oc, sheetOrders.length);
    }

    // Las claves que solo aparecen en recetas no se inventan como números de parte;
    // se guardan aparte para que el recetario ya confirmado no marque errores.
    const recipeOnly = new Set();
    ops.recipes.forEach((r) => {
      parseRecipeComponents(r.RECETA).forEach((c) => {
        const key = String(c.codigo || '').trim().toUpperCase();
        if (key && !partsMap.has(key)) recipeOnly.add(key);
      });
    });
    ops.recipeOnlyCodes = Array.from(recipeOnly);
    recipeOnlyCodes = ops.recipeOnlyCodes;

    if (!partsMap.has('OMAC-DRV-CVT')) {
      partsMap.set('OMAC-DRV-CVT', {
        np: 'OMAC-DRV-CVT',
        oem: 'N/A',
        desc: 'ACEITE TRANSMISIÓN CVT DRIVE',
        cat: 'ACEITE TRANSMISIÓN CVT',
        unit: 'LTS',
        r1: '0',
        r3: '0',
        r6: '0',
        r12: '0'
      });
    }

    if (partsMap.size > 0) {
      ops.parts = Array.from(partsMap.values());
    }

    if (!Array.isArray(ops.exceptions) || !ops.exceptions.length) {
      ops.exceptions = buildDefaultExceptions();
    }

    // 5. Traslados
    if (raw.Traslados && raw.Traslados.length > 0) {
      const sheetTransfers = [];
      raw.Traslados.forEach((t, idx) => {
        const code = cleanSheetVal(pick(t, ['Traslado'])).replace(/^TR-(?:\d{4}-)?(\d+)$/, (m, n) => `TRA-${pad(Number(n), 6)}`);
        if (!code) return;
        const date = cleanSheetVal(pick(t, ['Fecha'])) || syncStamp;
        const np = cleanSheetVal(pick(t, ['Numero_de_parte']));
        const from = cleanSheetVal(pick(t, ['De'])).toUpperCase() || 'AZ';
        const to = cleanSheetVal(pick(t, ['A'])).toUpperCase() || 'FULL';
        const qty = num(pick(t, ['Piezas']));
        const entriesText = cleanSheetVal(pick(t, ['Entradas'])).replace(/\bENT-(\d{1,6})\b/g, (m, n) => `ENT-${pad(Number(n), 7)}`);
        const reason = cleanSheetVal(pick(t, ['Motivo']));
        const user = cleanSheetVal(pick(t, ['Usuario'])) || 'GOD';
        const owner = (ops.fiscalEntities[0] && ops.fiscalEntities[0].rfc) || 'MOVO9710209P9';
        sheetTransfers.push({
          id: idx + 1,
          code,
          date,
          np,
          owner,
          from,
          to,
          qty,
          entriesText,
          allocations: entriesText ? [{ entryNumber: entriesText, qty }] : [],
          reason,
          user,
          cancelled: false
        });
      });
      if (sheetTransfers.length) {
        ops.transfers = sheetTransfers;
        ops.seq.tr = sheetTransfers.length;
      }
    }

    // 6. Ventas
    if (raw.Ventas && raw.Ventas.length > 0) {
      const defaultOwnerObj = ops.fiscalEntities[0] || { id: 1, rfc: 'MOVO9710209P9' };
      const sheetSales = [];
      raw.Ventas.forEach((v, idx) => {
        const rawNo = cleanSheetVal(pick(v, ['No_Venta']));
        const idOmovaPre = cleanSheetVal(pick(v, ['ID_Omova']));
        const titlePre = cleanSheetVal(pick(v, ['Titulo', 'Título']));
        if (!rawNo && !idOmovaPre && !titlePre) return;
        const number = rawNo || `VTA-${pad(idx + 1, 4)}`;
        const chRaw = cleanSheetVal(pick(v, ['Canal'])).toLowerCase();
        const channel = chRaw.includes('amazon')
          ? 'amazon'
          : chRaw.includes('web')
          ? 'pagina_web'
          : chRaw.includes('omova')
          ? 'omova_url'
          : chRaw.includes('direct')
          ? 'directo'
          : 'mercado_libre';
        const formato = cleanSheetVal(pick(v, ['Formato']));
        const isFull = formato.toLowerCase().includes('full');
        const idOmova = cleanSheetVal(pick(v, ['ID_Omova'])) || 'KFT-0001';
        const title = cleanSheetVal(pick(v, ['Titulo', 'Título'])) || idOmova;
        const recetaStr = cleanSheetVal(pick(v, ['Receta', 'RECETA']));
        const price = num(pick(v, ['Precio']));
        const estadoRaw = cleanSheetVal(pick(v, ['Estado_Surtido'])).toLowerCase();
        const detalleRaw = cleanSheetVal(pick(v, ['Surtido_Detalle']));
        const revRaw = cleanSheetVal(pick(v, ['Revision', 'Revisión'])).toLowerCase();
        const fechaCarga = cleanSheetVal(pick(v, ['Fecha_Carga'])) || syncStamp;
        const fechaEntrega = cleanSheetVal(pick(v, ['Fecha_Entrega'])) || syncStamp;

        let status = 'loaded';
        let pendingStock = false;
        let requiresReschedule = false;
        let returnedToLoad = false;
        let reportType = '';
        let reportNote = '';
        let reviewStatus = revRaw.includes('aprob') || revRaw.includes('autoriz') ? 'authorized' : 'pending';
        let exited = revRaw.includes('aprob');

        if (estadoRaw.includes('en surtido')) {
          status = 'in_fulfillment';
        } else if (estadoRaw === 'surtido' || estadoRaw.includes('surtida')) {
          status = 'fulfilled';
        } else if (estadoRaw.includes('sin stock')) {
          status = 'out_of_stock';
          pendingStock = true;
          requiresReschedule = true;
          returnedToLoad = true;
          reportType = 'out_of_stock';
          reportNote = detalleRaw || 'Sin stock físico';
        } else if (estadoRaw.includes('cancel')) {
          status = 'cancelled';
          returnedToLoad = true;
          reportType = 'cancelled';
          reportNote = detalleRaw || 'Cancelada';
        }

        const comps = parseRecipeComponents(recetaStr).map((c) => ({
          np: c.codigo,
          qty: num(c.cantidad) || 1,
          scanned: status === 'fulfilled' ? (num(c.cantidad) || 1) : 0,
          pickedNp: status === 'fulfilled' ? c.codigo : undefined,
          pickedQty: status === 'fulfilled' ? (num(c.cantidad) || 1) : undefined
        }));

        sheetSales.push({
          id: idx + 101,
          number,
          channel,
          channelLabel: cleanSheetVal(pick(v, ['Canal'])) || 'Mercado Libre',
          ownerId: defaultOwnerObj.id,
          owner: defaultOwnerObj.rfc,
          full: channel === 'mercado_libre' && isFull,
          loadedAt: fechaCarga,
          deliveryAt: fechaEntrega,
          deliveryRaw: parseSheetDateToIso(fechaEntrega, todayIso()),
          status,
          printed: status === 'in_fulfillment' || status === 'fulfilled',
          pendingStock,
          requiresReschedule,
          returnedToLoad,
          reportType,
          reportNote,
          reviewStatus,
          exited,
          exitedAt: exited ? fechaCarga : '',
          exitedWarehouse: exited ? (isFull ? 'FULL' : 'AZ') : '',
          returned: false,
          returnReason: '',
          allocations: [],
          items: [
            {
              pubCode: idOmova,
              idOmova,
              classification: idOmova.slice(0, 3) || 'KF',
              title,
              price,
              components: comps
            }
          ]
        });
      });
      if (sheetSales.length) {
        ops.sales = sheetSales;
        ops.seq.sale = sheetSales.length + 101;
      }
    }

    // 7. Usuarios y Roles_Permisos
    if (raw.Usuarios && raw.Usuarios.length > 0) {
      const sheetUsers = [];
      raw.Usuarios.forEach((u, idx) => {
        const email = cleanSheetVal(pick(u, ['Email']));
        const alias = cleanSheetVal(pick(u, ['Alias']));
        if (!email && !alias) return;
        sheetUsers.push({
          id: num(pick(u, ['ID'])) || idx + 1,
          alias: alias || email,
          email: email || '—',
          nombre: cleanSheetVal(pick(u, ['Nombre'])) || '—',
          primerApellido: cleanSheetVal(pick(u, ['Primer_Apellido'])) || '—',
          segundoApellido: cleanSheetVal(pick(u, ['Segundo_Apellido'])) || '—',
          telefono: cleanSheetVal(pick(u, ['Telefono'])) || '—',
          whatsapp: cleanSheetVal(pick(u, ['Telefono'])) || '—',
          fechaRegistro: '2026-09-01',
          descuento: '0%',
          nivel: 'Sin nivel',
          rfc: '—',
          curp: '—',
          cp: '38000',
          calle: '—',
          colonia: '—',
          ciudad: 'Celaya',
          localidad: 'Celaya',
          estado: 'Guanajuato',
          numExt: '—',
          numInt: '—',
          regimen: '—',
          usoCfdi: '—',
          formaPago: '—',
          sector: 'OMOVA',
          agente: 'Omar Montoya',
          metodoPago: '—',
          credito: '—',
          rol: cleanSheetVal(pick(u, ['Rol'])) || 'Operador',
          activo: cleanSheetVal(pick(u, ['Estado'])) || 'Activo'
        });
      });
      if (sheetUsers.length) ops.users = sheetUsers;
    }

    if (raw.Roles_Permisos && raw.Roles_Permisos.length > 0) {
      const sheetRoles = [];
      const sheetPerms = [];
      raw.Roles_Permisos.forEach((rp, idx) => {
        const tipo = cleanSheetVal(pick(rp, ['Tipo'])).toLowerCase();
        const nombre = cleanSheetVal(pick(rp, ['Nombre']));
        if (!nombre) return;
        const base = {
          id: num(pick(rp, ['ID'])) || idx + 1,
          name: nombre,
          guard: cleanSheetVal(pick(rp, ['Guardia'])) || 'web',
          createdAt: cleanSheetVal(pick(rp, ['Fecha_Creacion'])) || '2026-09-01',
          updatedAt: cleanSheetVal(pick(rp, ['Fecha_Actualizacion'])) || '2026-11-12'
        };
        if (tipo.includes('rol')) {
          sheetRoles.push({ ...base, permissionsCount: 25, description: cleanSheetVal(pick(rp, ['Asignaciones'])) });
        } else {
          sheetPerms.push({ ...base, roles: cleanSheetVal(pick(rp, ['Asignaciones'])) });
        }
      });
      if (sheetRoles.length >= 12) ops.roles = sheetRoles;
      if (sheetPerms.length) ops.permissions = sheetPerms;
    }

    // 8. Resumen real en Carga inicial
    ops.initialImports = [
      { id: 1, fileName: 'Plantilla_Numeros_de_parte.xlsx', type: 'Números de parte', status: 'CONFIRMED', rows: ops.parts.length, date: syncStamp },
      { id: 2, fileName: 'Plantilla_Base_inicial_HUB.xlsx', type: 'Releases (Hoja 6)', status: 'CONFIRMED', rows: (raw.Base_inicial_HUB || []).length, date: syncStamp },
      { id: 3, fileName: 'Plantilla_Recetario_OMOVA_HUB.xlsx', type: 'Recetario', status: 'READY_TO_CONFIRM', rows: ops.recipes.length, date: syncStamp }
    ];

    ensureDemoScenarios(ops);
    saveOps();
  }

  async function sync(customSheetId) {
    if (customSheetId) setSheetId(customSheetId);
    const sheetId = getSheetId();
    state.sheetId = sheetId;
    state.status = 'loading';
    state.error = null;
    notify();

    try {
      const settled = await Promise.allSettled(
        TABS.map((tab) => fetchTabRows(sheetId, tab).then((rows) => ({ tab, rows })))
      );
      let okCount = 0;
      const errors = [];
      settled.forEach((res, idx) => {
        const tab = TABS[idx];
        if (res.status === 'fulfilled') {
          state.raw[tab] = res.value.rows;
          okCount += 1;
        } else {
          errors.push(`${tab}: ${res.reason && res.reason.message ? res.reason.message : 'Error'}`);
        }
      });
      if (okCount === 0) {
        throw new Error(errors[0] || 'No se pudo conectar con Google Sheets');
      }
      hydrateFromSheetsIfAvailable();
      state.status = 'connected';
      state.lastSync = new Date();
      state.error = errors.length ? `Sincronización parcial (${okCount}/${TABS.length})` : null;
    } catch (err) {
      state.status = 'local';
      state.error = err.message || String(err);
    }
    notify();
    return state;
  }

  // ---------- Operaciones Mutables del HUB ----------
  function addMovement(m) {
    state.ops.seq.mov += 1;
    state.ops.movements.unshift({
      id: `MOV-${pad(state.ops.seq.mov, 4)}`,
      date: nowIsoFull(),
      user: 'GOD',
      condition: 'Nuevo',
      ...m
    });
  }

  function consumeFifo(np, owner, wh, qtyNeeded) {
    let remaining = qtyNeeded;
    const allocations = [];
    const candidates = [...state.ops.entries]
      .filter((e) => e.np === np && (!owner || e.owner === owner) && num(e.stock[wh]) > 0)
      .sort((a, b) => String(a.receivedAt).localeCompare(String(b.receivedAt)) || a.id - b.id);

    for (const e of candidates) {
      if (remaining <= 0) break;
      const avail = num(e.stock[wh]);
      const take = Math.min(avail, remaining);
      if (take > 0) {
        e.stock[wh] = avail - take;
        remaining -= take;
        allocations.push({
          entryId: e.id,
          entryNumber: e.entryNumber,
          np: e.np,
          qty: take,
          oc: e.oc,
          releaseNumber: e.releaseNumber,
          supplier: e.supplier,
          pedimento: e.pedimento,
          receivedAt: e.receivedAt,
          unitCostMxn: e.costMxn,
          balanceAfter: e.stock[wh]
        });
      }
    }
    return { ok: remaining === 0, taken: qtyNeeded - remaining, remaining, allocations };
  }

  function findRecipeByPub(pubRaw, channel) {
    const raw = String(pubRaw || '').trim();
    if (!raw) return null;
    const clean = raw.toLowerCase();
    const reqOn = !!state.requestedChangesEnabled;
    const matchAsin = (r) => {
      const asin = String(r['#_ASIN_AMZ'] || '').trim();
      if (!asin) return false;
      return reqOn ? asin.toLowerCase() === clean : asin === raw;
    };
    return state.ops.recipes.find((r) =>
      String(r['#_Publicación_ML'] || '').trim().toLowerCase() === clean ||
      matchAsin(r) ||
      String(r.ID_Web_AFZ || r['#_UPC_Web_AFZ'] || '').trim().toLowerCase() === clean ||
      String(r.URL_OCF || r.URL_Web_OCF || '').trim().toLowerCase() === clean ||
      String(r.Directo || r['#_Ref_Directo'] || '').trim().toLowerCase() === clean ||
      String(r.ID_Omova || '').trim().toLowerCase() === clean
    ) || null;
  }

  function checkCanDelete(entityType, idOrKey) {
    const ops = state.ops;
    const fmtUses = (arr) => arr.filter(Boolean).join(', ');

    if (entityType === 'fiscalEntities') {
      const it = ops.fiscalEntities.find((x) => x.id === idOrKey);
      if (!it) return { canDelete: false, label: '', reason: 'Registro no encontrado.' };
      const ocCount = ops.orders.filter((o) => o.owner === it.rfc).length;
      const relCount = ops.releases.filter((r) => r.owner === it.rfc).length;
      const entCount = ops.entries.filter((e) => e.owner === it.rfc).length;
      const trCount = ops.transfers.filter((t) => t.owner === it.rfc).length;
      const saleCount = ops.sales.filter((s) => s.owner === it.rfc).length;
      const uses = fmtUses([
        ocCount ? `${ocCount} orden(es) de compra` : '',
        relCount ? `${relCount} release(s)` : '',
        entCount ? `${entCount} entrada(s)` : '',
        trCount ? `${trCount} traslado(s)` : '',
        saleCount ? `${saleCount} venta(s)` : ''
      ]);
      if (uses) {
        return {
          canDelete: false,
          label: it.rfc,
          reason: `La entidad se usa en ${uses}. Inactívalo o elimina primero lo que depende de él.`
        };
      }
      return { canDelete: true, label: it.rfc };
    }

    if (entityType === 'suppliers') {
      const it = ops.suppliers.find((x) => x.id === idOrKey);
      if (!it) return { canDelete: false, label: '', reason: 'Registro no encontrado.' };
      const matchSup = (val) => {
        const u = String(val || '').trim().toUpperCase();
        return u && (u === String(it.name || '').trim().toUpperCase() || u === String(it.taxId || '').trim().toUpperCase());
      };
      const ocCount = ops.orders.filter((o) => matchSup(o.supplier)).length;
      const relCount = ops.releases.filter((r) => matchSup(r.supplier)).length;
      const entCount = ops.entries.filter((e) => matchSup(e.supplier)).length;
      const uses = fmtUses([
        ocCount ? `${ocCount} orden(es) de compra` : '',
        relCount ? `${relCount} release(s)` : '',
        entCount ? `${entCount} entrada(s)` : ''
      ]);
      if (uses) {
        return {
          canDelete: false,
          label: it.taxId,
          reason: `El proveedor se usa en ${uses}. Inactívalo o elimina primero lo que depende de él.`
        };
      }
      return { canDelete: true, label: it.taxId };
    }

    if (entityType === 'warehouses') {
      const it = ops.warehouses.find((x) => x.id === idOrKey);
      if (!it) return { canDelete: false, label: '', reason: 'Registro no encontrado.' };
      const relCount = ops.releases.filter((r) => r.warehouse === it.code).length;
      const entCount = ops.entries.filter((e) => e.status !== 'CANCELADA' && num(e.stock[it.code]) > 0).length;
      const trCount = ops.transfers.filter((t) => t.from === it.code || t.to === it.code).length;
      const uses = fmtUses([
        relCount ? `${relCount} release(s)` : '',
        entCount ? `${entCount} entrada(s) con existencia` : '',
        trCount ? `${trCount} traslado(s)` : ''
      ]);
      if (uses) {
        return {
          canDelete: false,
          label: it.code,
          reason: `El almacén se usa en ${uses}. Inactívalo o elimina primero lo que depende de él.`
        };
      }
      return { canDelete: true, label: it.code };
    }

    if (entityType === 'importNumbers') {
      const it = ops.importNumbers.find((x) => x.id === idOrKey);
      if (!it) return { canDelete: false, label: '', reason: 'Registro no encontrado.' };
      const relCount = ops.releases.filter((r) => r.importNumber === it.number).length;
      const entCount = ops.entries.filter((e) => e.pedimento === it.pedimento).length;
      const uses = fmtUses([
        relCount ? `${relCount} release(s)` : '',
        entCount ? `${entCount} entrada(s)` : ''
      ]);
      if (uses) {
        return {
          canDelete: false,
          label: it.number,
          reason: `El número de importación se usa en ${uses}. Inactívalo o elimina primero lo que depende de él.`
        };
      }
      return { canDelete: true, label: it.number };
    }

    if (entityType === 'parts') {
      const np = idOrKey;
      const ocCount = ops.orders.filter((o) => o.lines.some((l) => l.np === np)).length;
      const relCount = ops.releases.filter((r) => r.lines.some((l) => l.np === np)).length;
      const entCount = ops.entries.filter((e) => e.np === np).length;
      const recCount = ops.recipes.filter((r) => String(r.RECETA || '').includes(np)).length;
      const uses = fmtUses([
        ocCount ? `${ocCount} orden(es)` : '',
        relCount ? `${relCount} release(s)` : '',
        entCount ? `${entCount} entrada(s)` : '',
        recCount ? `${recCount} receta(s)` : ''
      ]);
      if (uses) {
        return {
          canDelete: false,
          label: np,
          reason: `El número de parte se usa en ${uses}. Elimina primero lo que depende de él.`
        };
      }
      return { canDelete: true, label: np };
    }

    if (entityType === 'orders') {
      const o = ops.orders.find((x) => x.id === idOrKey);
      if (!o) return { canDelete: false, label: '', reason: 'Orden no encontrada.' };
      const relCount = ops.releases.filter((r) => r.oc === o.oc).length;
      const entCount = ops.entries.filter((e) => e.oc === o.oc).length;
      const uses = fmtUses([
        relCount ? `${relCount} release(s)` : '',
        entCount ? `${entCount} entrada(s)` : ''
      ]);
      if (uses) {
        return {
          canDelete: false,
          label: `la orden ${o.oc}`,
          reason: `La orden tiene ${uses}. Elimina primero lo que depende de ella.`
        };
      }
      return { canDelete: true, label: `la orden ${o.oc}` };
    }

    if (entityType === 'releases') {
      const r = ops.releases.find((x) => x.id === idOrKey);
      if (!r) return { canDelete: false, label: '', reason: 'Release no encontrado.' };
      const entCount = ops.entries.filter((e) => e.releaseNumber === r.number).length;
      if (r.arrivedAt || entCount > 0) {
        return {
          canDelete: false,
          label: `el release ${r.number}`,
          reason: 'El release ya tiene recepción o entradas registradas. Elimina primero lo que depende de él.'
        };
      }
      return { canDelete: true, label: `el release ${r.number}` };
    }

    if (entityType === 'receptions') {
      const r = ops.releases.find((x) => x.id === idOrKey);
      if (!r) return { canDelete: false, label: '', reason: 'Release no encontrado.' };
      const entCount = ops.entries.filter((e) => e.releaseNumber === r.number && e.status !== 'CANCELADA').length;
      if (entCount > 0) {
        return {
          canDelete: false,
          label: `la recepción del release ${r.number}`,
          reason: `Ya existen ${entCount} entrada(s) en inventario para este release. Elimina primero las entradas.`
        };
      }
      return { canDelete: true, label: `la recepción del release ${r.number}` };
    }

    if (entityType === 'entries') {
      const e = ops.entries.find((x) => x.id === idOrKey);
      if (!e || e.status === 'CANCELADA') return { canDelete: false, label: '', reason: 'La entrada ya está cancelada.' };
      const usedInSales = ops.sales.some((s) => (s.allocations || []).some((a) => a.entryNumber === e.entryNumber));
      const usedInTransfers = ops.transfers.some((t) => !t.cancelled && (t.allocations || []).some((a) => a.entryNumber === e.entryNumber));
      if (usedInSales || usedInTransfers) {
        return {
          canDelete: false,
          label: `la entrada ${e.entryNumber}`,
          reason: 'La entrada ya tiene salidas por venta o traslados activos. Cancela primero los movimientos asociados.'
        };
      }
      return {
        canDelete: true,
        label: `la entrada ${e.entryNumber}`,
        extraConfirm: '\n\nSe registrará su cancelación en el kardex.'
      };
    }

    return { canDelete: true, label: String(idOrKey) };
  }

  // Cambio #39: piezas de una venta que todavía se pueden devolver
  function getReturnLines(s) {
    if (!s || !s.exited || s.returned) return [];
    const done = (s.returns || []).flatMap((r) => r.lines);
    const taken = (match) => done.filter(match).reduce((t, l) => t + l.qty, 0);
    const allocs = s.allocations || [];
    let lines;
    if (allocs.length) {
      const map = new Map();
      allocs.forEach((a) => {
        const key = `${a.np}|${a.entryNumber}`;
        const l = map.get(key) || { key, np: a.np, entryNumber: a.entryNumber, sold: 0, traced: true };
        l.sold += a.qty;
        map.set(key, l);
      });
      lines = [...map.values()].map((l) => ({
        ...l,
        pending: l.sold - taken((d) => d.np === l.np && d.sourceEntry === l.entryNumber)
      }));
    } else {
      // Venta sin registro de entradas (histórica): se toman las piezas surtidas
      const map = new Map();
      (s.items || []).forEach((it) => (it.components || []).forEach((c) => {
        const np = c.pickedNp || c.np;
        const qty = num(c.pickedQty != null ? c.pickedQty : c.qty);
        const l = map.get(np) || { key: np, np, sold: 0, traced: false };
        l.sold += qty;
        map.set(np, l);
      }));
      lines = [...map.values()].map((l) => ({
        ...l,
        options: state.ops.entries
          .filter((e) => e.np === l.np && e.owner === s.owner && e.status !== 'CANCELADA' && !e.fromReturn)
          .sort((a, b) => String(a.receivedAt).localeCompare(String(b.receivedAt)) || a.id - b.id)
          .map((e) => e.entryNumber),
        pending: l.sold - taken((d) => d.np === l.np)
      }));
    }
    return lines.filter((l) => l.pending > 0);
  }

  const actions = {
    getReturnLines(saleId) {
      return getReturnLines(state.ops.sales.find((x) => x.id === saleId));
    },
    // Cambio #39 + D20: devolver solo las piezas confirmadas; fibra (cm²) y resina/catalizador (g) se registran como merma sin regresar a inventario
    returnSaleParts(saleId, picks, reason) {
      const s = state.ops.sales.find((x) => x.id === saleId);
      const lines = getReturnLines(s);
      const done = [];
      (picks || []).forEach((p) => {
        const l = lines.find((x) => x.key === p.key);
        const qty = l ? Math.min(num(p.qty), l.pending) : 0;
        if (qty <= 0) return;
        const stockUnit = getStockUnit(l.np);
        const isMerma = stockUnit === 'CM2' || stockUnit === 'GR';
        const sourceEntry = l.traced ? l.entryNumber : (l.options.includes(p.entryNumber) ? p.entryNumber : '');
        let e = state.ops.entries.find((x) => x.entryNumber === sourceEntry);
        if (isMerma) {
          addMovement({
            type: 'MERMA', np: l.np, entryNumber: e ? e.entryNumber : (sourceEntry || 'Sin entrada'), owner: s.owner, wh: 'MERMA', qty,
            balanceBefore: 0, balanceAfter: 0, origin: s.number, supplier: e ? e.supplier : 'Merma por devolución',
            reason: `Merma por devolución (no regresa a inventario) · ${reason}`
          });
          done.push({ np: l.np, qty, entryNumber: e ? e.entryNumber : (sourceEntry || 'Sin entrada'), sourceEntry, created: false, merma: true });
          return;
        }
        let created = false;
        if (!e) {
          // Sin entrada de origen: se abre una entrada de devolución, sin pedimento ni costo
          const id = state.ops.entries.reduce((m, x) => Math.max(m, num(x.id)), 0) + 1;
          e = { id, entryNumber: `DEV-${pad(id, 6)}`, np: l.np, owner: s.owner, oc: '', releaseNumber: '', supplier: 'Sin entrada de origen', pedimento: '', receivedAt: nowIsoFull().slice(0, 10), condition: 'Nuevo', costMxn: 0, costUsd: 0, qtyInitial: qty, stock: { AZ: 0, FULL: 0, DEV: 0 }, fromReturn: true };
          state.ops.entries.push(e);
          created = true;
        }
        const before = num(e.stock.DEV);
        e.stock.DEV = before + qty;
        addMovement({
          type: 'DEVOLUCIÓN', np: l.np, entryNumber: e.entryNumber, owner: s.owner, wh: 'DEV', qty,
          balanceBefore: before, balanceAfter: e.stock.DEV, origin: s.number, supplier: e.supplier, reason
        });
        done.push({ np: l.np, qty, entryNumber: e.entryNumber, sourceEntry, created, merma: false });
      });
      if (!done.length) return false;
      s.returns = [...(s.returns || []), { at: nowIsoFull().slice(0, 16), reason, lines: done }];
      s.returnReason = reason;
      s.returned = getReturnLines(s).length === 0;
      saveOps();
      notify();
      return true;
    },

    setRequestedChanges(enabled) {
      state.requestedChangesEnabled = !!enabled;
      try { localStorage.setItem(REQ_CHANGES_KEY, String(!!enabled)); } catch (e) {}
      if (state.ops && Array.isArray(state.ops.hubImports)) {
        state.ops.hubImports.forEach((imp) => {
          const src = Array.isArray(imp.rawRecipes) && imp.rawRecipes.length ? imp.rawRecipes : state.ops.recipes;
          const built = buildHubRowsFromRecipes(src, state.ops.parts);
          imp.totalRows = built.rows.length;
          imp.validRows = built.rows.filter((x) => x.errorsCount === 0).length;
          imp.invalidRows = built.rows.filter((x) => x.errorsCount > 0).length;
          imp.withWarningRows = built.rows.filter((x) => x.warningsCount > 0).length;
          imp.errorsCount = built.issues.filter((x) => x.severity === 'error').length;
          imp.warningsCount = built.issues.filter((x) => x.severity === 'warning').length;
          imp.rows = built.rows;
          imp.issues = built.issues;
        });
      }
      notify();
    },
    // 1. Listados base
    addListing(tab, payload) {
      const ops = state.ops;
      const reqOn = !!state.requestedChangesEnabled;
      if (tab === 'Entidades fiscales') {
        ops.fiscalEntities.push({ id: Date.now(), rfc: String(payload.col1 || '').trim().toUpperCase(), name: String(payload.col2 || '').trim(), relationship: payload.col3 || 'own', active: true });
      } else if (tab === 'Proveedores') {
        const taxId = String(payload.col1 || '').replace(/\s+/g, '').toUpperCase();
        const origin = payload.col3 || 'Nacional';
        if (reqOn) {
          if (origin === 'Nacional' && !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(taxId)) {
            return { ok: false, error: 'Formato de RFC nacional inválido (se esperan 12 o 13 caracteres válidos, ej. MOVO9710209P9).' };
          }
          if (origin === 'Internacional' && !/^[A-Z0-9-]{5,25}$/.test(taxId)) {
            return { ok: false, error: 'ID fiscal internacional inválido (usa 5 a 25 caracteres alfanuméricos sin espacios).' };
          }
          const dupSup = ops.suppliers.find((s) => String(s.taxId || '').replace(/\s+/g, '').toUpperCase() === taxId);
          if (dupSup) {
            return { ok: false, error: `Ya existe un proveedor registrado con el ID fiscal ${taxId} (${dupSup.name}).` };
          }
        }
        ops.suppliers.push({ id: Date.now(), taxId, name: String(payload.col2 || '').trim(), origin, terms: String(payload.col4 || '').trim() || 'Contado', active: true });
      } else if (tab === 'Almacenes') {
        ops.warehouses.push({ id: Date.now(), code: String(payload.col1 || '').trim().toUpperCase(), name: String(payload.col2 || '').trim(), active: true });
      } else if (tab === 'Números de importación') {
        const impNum = String(payload.col1 || '').trim().toUpperCase();
        let ped = String(payload.col2 || '');
        if (reqOn) {
          const pedCheck = validatePedimento(ped, { allowFolio: false });
          if (!pedCheck.ok) return pedCheck;
          ped = pedCheck.value;
          const pedKey = ped.replace(/\s+/g, '');
          const dupImp = ops.importNumbers.find((i) => String(i.pedimento || '').replace(/\s+/g, '') === pedKey && pedKey.length > 0);
          if (dupImp) {
            return { ok: false, error: `Pedimento duplicado: ${ped} ya está registrado en la importación ${dupImp.number}.` };
          }
        }
        ops.importNumbers.push({ id: Date.now(), number: impNum, pedimento: ped, description: String(payload.col3 || '').trim(), active: true });
      }
      saveOps();
      notify();
      return { ok: true };
    },
    toggleListing(tab, id) {
      const list = tab === 'Entidades fiscales' ? state.ops.fiscalEntities : tab === 'Proveedores' ? state.ops.suppliers : tab === 'Almacenes' ? state.ops.warehouses : state.ops.importNumbers;
      const item = list.find((x) => x.id === id);
      if (item) item.active = !item.active;
      saveOps();
      notify();
    },
    updateListing(tab, id, payload) {
      const list = tab === 'Entidades fiscales' ? state.ops.fiscalEntities : tab === 'Proveedores' ? state.ops.suppliers : tab === 'Almacenes' ? state.ops.warehouses : state.ops.importNumbers;
      const item = list.find((x) => x.id === id);
      if (!item) return { ok: false, error: 'Registro no encontrado.' };
      const reqOn = !!state.requestedChangesEnabled;
      const patch = { ...payload };
      if (tab === 'Proveedores' && reqOn) {
        const taxId = String(patch.taxId != null ? patch.taxId : item.taxId).replace(/\s+/g, '').toUpperCase();
        const origin = patch.origin || item.origin || 'Nacional';
        if (origin === 'Nacional' && !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(taxId)) {
          return { ok: false, error: 'Formato de RFC nacional inválido (12 o 13 caracteres válidos).' };
        }
        if (origin === 'Internacional' && !/^[A-Z0-9-]{5,25}$/.test(taxId)) {
          return { ok: false, error: 'ID fiscal internacional inválido (5 a 25 caracteres alfanuméricos).' };
        }
        const dupSup = list.find((s) => s.id !== id && String(s.taxId || '').replace(/\s+/g, '').toUpperCase() === taxId);
        if (dupSup) {
          return { ok: false, error: `Ya existe otro proveedor con el ID fiscal ${taxId} (${dupSup.name}).` };
        }
        patch.taxId = taxId;
      }
      if (tab === 'Números de importación' && reqOn && patch.pedimento !== undefined) {
        const pedCheck = validatePedimento(patch.pedimento, { allowFolio: false });
        if (!pedCheck.ok) return pedCheck;
        patch.pedimento = pedCheck.value;
        const pedKey = patch.pedimento.replace(/\s+/g, '');
        const dupImp = list.find((i) => i.id !== id && String(i.pedimento || '').replace(/\s+/g, '') === pedKey && pedKey.length > 0);
        if (dupImp) {
          return { ok: false, error: `Pedimento duplicado: ${patch.pedimento} ya está registrado en la importación ${dupImp.number}.` };
        }
      }
      Object.assign(item, patch);
      saveOps();
      notify();
      return { ok: true };
    },
    deleteListing(tab, id) {
      const key = tab === 'Entidades fiscales' ? 'fiscalEntities' : tab === 'Proveedores' ? 'suppliers' : tab === 'Almacenes' ? 'warehouses' : 'importNumbers';
      state.ops[key] = state.ops[key].filter((x) => x.id !== id);
      saveOps();
      notify();
    },

    // 2. Números de parte
    savePart(partData, isEdit) {
      const reqOn = !!state.requestedChangesEnabled;
      const normalized = { ...partData, np: String(partData.np || '').trim().toUpperCase() };
      if (!normalized.np) {
        return { ok: false, error: 'Ingresa un número de parte válido.' };
      }
      if (!isEdit && !reqOn && /\./.test(normalized.np)) {
        return { ok: false, error: `En línea el número de parte "${normalized.np}" no admite punto decimal (activa Capa 1 para usar formatos como OMJ-002.3).` };
      }
      if (reqOn && normalized.cat) {
        normalized.cat = normalizeCategory(normalized.cat);
      }
      if (normalized.purchase_unit !== undefined) {
        const pu = String(normalized.purchase_unit || '').trim().toUpperCase();
        normalized.purchase_unit = pu === 'M2' || pu === 'KILOS' ? pu : null;
        normalized.purchase_factor = pu === 'M2' ? 10000 : pu === 'KILOS' ? 1000 : 1;
      }
      const idx = state.ops.parts.findIndex((p) => p.np === normalized.np);
      if (isEdit && idx >= 0) {
        state.ops.parts[idx] = { ...state.ops.parts[idx], ...normalized };
      } else if (idx >= 0) {
        return { ok: false, error: `Ya existe el número de parte ${normalized.np}.` };
      } else {
        state.ops.parts.unshift({ r1: '0', r3: '0', r6: '0', r12: '0', ...normalized });
      }
      saveOps();
      notify();
      return { ok: true };
    },
    deletePart(np) {
      state.ops.parts = state.ops.parts.filter((p) => p.np !== np);
      saveOps();
      notify();
    },
    importPartsRows(rows) {
      let added = 0;
      let updated = 0;
      rows.forEach((r) => {
        if (!r.np) return;
        const idx = state.ops.parts.findIndex((p) => p.np === r.np);
        if (idx >= 0) {
          state.ops.parts[idx] = { ...state.ops.parts[idx], ...r };
          updated++;
        } else {
          state.ops.parts.push({ r1: '0', r3: '0', r6: '0', r12: '0', ...r });
          added++;
        }
      });
      saveOps();
      notify();
      return { added, updated };
    },

    // 3. Órdenes y releases
    createOrder({ withOc, withOp, customCode, supplier, owner, notes, lines, confirmAtipicalCost }) {
      const reqOn = !!state.requestedChangesEnabled;
      if (!withOc && !withOp) return { ok: false, error: 'Marca al menos OC u OP.' };
      if (!lines || !lines.length) return { ok: false, error: 'Agrega al menos una partida.' };
      let oc = '';
      let op = '';
      const cleanCustom = String(customCode || '').trim().toUpperCase();
      if (cleanCustom) {
        if (reqOn && state.ops.orders.some((o) => String(o.oc || '').trim().toUpperCase() === cleanCustom)) {
          return { ok: false, error: `Ya existe una orden con el código ${cleanCustom}. Usa un folio único.` };
        }
        oc = cleanCustom;
      } else {
        if (withOc) { state.ops.seq.oc += 1; oc = `OC-${pad(state.ops.seq.oc, 6)}`; }
        if (withOp) { state.ops.seq.op += 1; op = `OP-${pad(state.ops.seq.op, 6)}`; }
      }
      const primaryCode = oc || op;
      if (reqOn && !primaryCode) {
        return { ok: false, error: 'La orden debe contar con un folio (OC u OP) válido.' };
      }
      if (reqOn && state.ops.orders.some((o) => String(o.oc || '').trim().toUpperCase() === primaryCode)) {
        return { ok: false, error: `El folio ${primaryCode} ya existe en Órdenes y releases.` };
      }
      for (const l of lines) {
        const q = Number(l.authorized);
        const cfg = getPurchaseConfig(l.np, state.ops.parts);
        const hasPu = reqOn && !!cfg.purchase_unit && cfg.purchase_factor > 1;
        if (!Number.isFinite(q) || q <= 0) {
          return { ok: false, error: `Cantidad inválida en la partida ${l.np}.` };
        }
        if (reqOn && !hasPu && !Number.isInteger(q)) {
          return { ok: false, error: `${l.np} se compra en piezas enteras; no admite decimales.` };
        }
        if (reqOn && !confirmAtipicalCost) {
          const hist = getHistoricalUnitCost(l.np);
          const cost = num(l.costMxn);
          if (hist && hist.costMxn > 0 && cost > 0 && (cost >= hist.costMxn * 1.5 || cost <= hist.costMxn * 0.5)) {
            return {
              ok: false,
              needsCostConfirm: true,
              error: `Alerta de costo en ${l.np}: $${cost.toFixed(2)} varía más de 50 % frente al histórico ($${hist.costMxn.toFixed(2)} de ${hist.source}). Marca "Confirmo costo atípico" para guardar.`
            };
          }
        }
      }
      const supObj = state.ops.suppliers.find((s) => s.name === supplier);
      state.ops.orders.unshift({
        id: Date.now(),
        oc: primaryCode,
        op: oc ? op : '',
        supplier: supplier || 'Sin proveedor previsto',
        supplierOrigin: supObj ? supObj.origin : 'Nacional',
        owner: owner || 'MOVO9710209P9',
        status: 'PREAUTORIZADA',
        notes: notes || '',
        closedReason: '',
        lines: lines.map((l) => {
          const cfg = getPurchaseConfig(l.np, state.ops.parts);
          const hasPu = reqOn && !!cfg.purchase_unit && cfg.purchase_factor > 1;
          return {
            np: l.np,
            authorized: hasPu ? +Number(l.authorized).toFixed(3) : Math.round(num(l.authorized)),
            costMxn: num(l.costMxn),
            ordered: 0,
            closedShort: 0
          };
        })
      });
      saveOps();
      notify();
      return { ok: true };
    },
    assignOrderNumber(orderId, type) {
      const o = state.ops.orders.find((x) => x.id === orderId);
      if (!o) return;
      if (type === 'oc' && String(o.oc).startsWith('OP-')) {
        // La orden solo tenía OP: conserva ese número y sus releases y entradas pasan al nuevo folio OC
        const prev = o.oc;
        state.ops.seq.oc += 1;
        o.op = prev;
        o.oc = `OC-${pad(state.ops.seq.oc, 6)}`;
        [...state.ops.releases, ...state.ops.entries].forEach((x) => { if (x.oc === prev) x.oc = o.oc; });
      }
      if (type === 'op' && !o.op) {
        state.ops.seq.op += 1;
        o.op = `OP-${pad(state.ops.seq.op, 6)}`;
      }
      saveOps();
      notify();
    },
    amendOrder(orderId, newLines) {
      const o = state.ops.orders.find((x) => x.id === orderId);
      if (!o) return;
      newLines.forEach((l) => {
        o.lines.push({ np: l.np, authorized: num(l.authorized), costMxn: num(l.costMxn), ordered: 0, closedShort: 0, amended: true });
      });
      saveOps();
      notify();
    },
    createRelease(orderId, { supplier, importNumber, confirmedAt, lineQtys }) {
      const o = state.ops.orders.find((x) => x.id === orderId);
      if (!o) return { ok: false, error: 'Orden no encontrada.' };
      const reqOn = !!state.requestedChangesEnabled;
      const supObj = state.ops.suppliers.find((s) => s.name === supplier);
      const impObj = state.ops.importNumbers.find((i) => i.number === importNumber);
      // Cambio #50: impedir desde servidor que los releases superen las piezas autorizadas de la OC (salvo + Ampliar)
      if (reqOn) {
        for (const lq of (lineQtys || [])) {
          const line = o.lines.find((x) => x.np === lq.np);
          const qty = num(lq.qty);
          if (line && qty > 0) {
            const rem = Math.max(0, +(num(line.authorized) - num(line.ordered) - num(line.closedShort)).toFixed(3));
            if (qty > rem + 1e-6) {
              return { ok: false, error: `${line.np}: la cantidad (${qty}) supera las piezas autorizadas disponibles (${rem}). Usa ＋ Ampliar para autorizar más piezas.` };
            }
          }
        }
      }
      const relLines = [];
      lineQtys.forEach((lq) => {
        const line = o.lines.find((x) => x.np === lq.np);
        const qty = num(lq.qty);
        if (line && qty > 0) {
          line.ordered = +(num(line.ordered) + qty).toFixed(3);
          relLines.push({ np: line.np, ordered: qty, ingressed: 0, costMxn: line.costMxn });
        }
      });
      if (!relLines.length) return { ok: false, error: 'Indica al menos 1 pieza para el release.' };

      state.ops.seq.rel += 1;
      state.ops.releases.unshift({
        id: Date.now(),
        number: pad(state.ops.seq.rel, 7),
        oc: o.oc,
        owner: o.owner,
        supplier,
        supplierOrigin: supObj ? supObj.origin : 'Nacional',
        importNumber: supObj && supObj.origin === 'Internacional' ? (importNumber || '') : '',
        pedimento: impObj ? impObj.pedimento : '',
        invoiceFolio: '',
        confirmedAt: confirmedAt || todayIso(),
        arrivedAt: '',
        warehouse: 'AZ',
        stage: 'to_receive',
        closedWithShortage: false,
        lines: relLines
      });

      recomputeOrderStatus(o);
      saveOps();
      notify();
      return { ok: true };
    },
    // Cambio #40: ajuste a la baja de un release (solicitud → confirmación)
    requestReleaseAdjust(releaseId, { lines, reason, by = 'GOD' }) {
      const r = state.ops.releases.find((x) => x.id === releaseId);
      if (!r || r.pendingAdjust) return { ok: false, error: 'Este release ya tiene un ajuste por confirmar.' };
      if (!by || !reason) return { ok: false, error: 'Indica quién solicita y el motivo.' };
      const valid = (lines || []).filter((l) => num(l.qty) > 0);
      if (!valid.length) return { ok: false, error: 'Indica cuántas piezas quitar.' };
      const tooMuch = valid.find((l) => {
        const rl = r.lines.find((x) => x.np === l.np);
        return !rl || num(l.qty) > rl.ordered - rl.ingressed;
      });
      if (tooMuch) return { ok: false, error: `${tooMuch.np}: no puedes quitar más de lo pendiente por ingresar.` };
      r.pendingAdjust = { lines: valid.map((l) => ({ np: l.np, qty: num(l.qty) })), reason, by, at: nowIsoFull().slice(0, 16) };
      saveOps();
      notify();
      return { ok: true };
    },
    resolveReleaseAdjust(releaseId, { approve, by }) {
      const r = state.ops.releases.find((x) => x.id === releaseId);
      const adj = r && r.pendingAdjust;
      if (!adj) return { ok: false, error: 'No hay ajuste por confirmar.' };
      if (!by) return { ok: false, error: 'Indica quién confirma.' };
      if (approve && by.trim().toLowerCase() === adj.by.trim().toLowerCase()) {
        return { ok: false, error: 'Debe confirmar una persona distinta a quien solicitó.' };
      }
      if (approve) {
        // Se revisa otra vez: pudo haber ingresos después de la solicitud
        const stale = adj.lines.find((l) => {
          const rl = r.lines.find((x) => x.np === l.np);
          return !rl || l.qty > rl.ordered - rl.ingressed;
        });
        if (stale) return { ok: false, error: `${stale.np}: ya se ingresaron piezas y el ajuste no cabe. Recházalo y solicita uno nuevo.` };
        const o = state.ops.orders.find((x) => x.oc === r.oc);
        adj.lines.forEach((l) => {
          r.lines.find((x) => x.np === l.np).ordered -= l.qty;
          const ol = o && o.lines.find((x) => x.np === l.np);
          if (ol) {
            ol.ordered = Math.max(0, ol.ordered - l.qty);
            // En una orden cerrada las piezas quitadas quedan como faltante cerrado
            if (o.status === 'CERRADA') ol.closedShort += l.qty;
          }
        });
        if (o && o.status !== 'CERRADA') {
          o.status = o.lines.every((l) => l.ordered + l.closedShort >= l.authorized)
            ? 'CONSUMIDA'
            : o.lines.some((l) => l.ordered > 0) ? 'PARCIAL' : 'PREAUTORIZADA';
        }
        if (r.stage === 'to_ingress' && r.lines.every((l) => l.ingressed >= l.ordered)) r.stage = 'complete';
      }
      r.adjustments = [...(r.adjustments || []), { ...adj, status: approve ? 'CONFIRMADO' : 'RECHAZADO', resolvedBy: by, resolvedAt: nowIsoFull().slice(0, 16) }];
      delete r.pendingAdjust;
      saveOps();
      notify();
      return { ok: true };
    },
    // Cambio #47: ajuste a la baja de existencias por diferencia (solicitud → confirmación de BIZOP; nunca hacia arriba)
    requestStockAdjust({ np, owner, warehouse, entryNumber, qty, reason, by }) {
      const code = String(np || '').trim();
      const wh = String(warehouse || 'AZ').trim().toUpperCase();
      const own = String(owner || '').trim();
      const entTarget = String(entryNumber || 'PEPS').trim();
      const q = num(qty);
      const cleanReason = String(reason || '').trim();
      const cleanBy = String(by || '').trim();
      if (!code) return { ok: false, error: 'Selecciona un número de parte.' };
      if (!['AZ', 'FULL', 'DEV'].includes(wh)) return { ok: false, error: 'Selecciona un almacén válido (AZ, FULL o DEV).' };
      if (!Number.isFinite(q) || q <= 0) return { ok: false, error: 'El ajuste es solo a la baja: indica una cantidad mayor a 0 a descontar (para subir existencias se usa release).' };
      if (!cleanReason) return { ok: false, error: 'Indica el motivo del ajuste (ej. Conteo físico, Merma, Pieza dañada).' };
      if (!cleanBy) return { ok: false, error: 'Indica el nombre de quien solicita el ajuste.' };

      if (!Array.isArray(state.ops.stockAdjustments)) state.ops.stockAdjustments = [];
      const activeEntries = (state.ops.entries || []).filter((e) =>
        e.status !== 'CANCELADA' && e.np === code && (!own || e.owner === own)
      );
      let available = 0;
      let resolvedOwner = own;
      if (entTarget && entTarget !== 'PEPS') {
        const specific = activeEntries.find((e) => e.entryNumber === entTarget);
        if (!specific) return { ok: false, error: `No se encontró la entrada ${entTarget} para ${code}.` };
        available = num(specific.stock && specific.stock[wh]);
        resolvedOwner = specific.owner || resolvedOwner;
      } else {
        available = activeEntries.reduce((acc, e) => acc + num(e.stock && e.stock[wh]), 0);
        if (!resolvedOwner && activeEntries[0]) resolvedOwner = activeEntries[0].owner;
      }
      const pendingReserved = state.ops.stockAdjustments
        .filter((a) => a.status === 'PENDIENTE' && a.np === code && a.warehouse === wh && (!resolvedOwner || a.owner === resolvedOwner) && (entTarget === 'PEPS' || a.entryNumber === 'PEPS' || a.entryNumber === entTarget))
        .reduce((acc, a) => acc + num(a.qty), 0);
      const maxAllowed = Math.max(0, available - pendingReserved);
      if (q > maxAllowed) {
        return { ok: false, error: `Solo hay ${maxAllowed.toLocaleString('es-MX')} disponible para ajustar en ${wh}${pendingReserved ? ` (${pendingReserved.toLocaleString('es-MX')} ya en otro ajuste por confirmar)` : ''}.` };
      }

      state.ops.seq.adj = num(state.ops.seq.adj) + 1;
      const adjId = Math.max(1, ...state.ops.stockAdjustments.map((x) => num(x.id))) + 1;
      state.ops.stockAdjustments.unshift({
        id: adjId,
        code: `AJ-${pad(state.ops.seq.adj, 4)}`,
        status: 'PENDIENTE',
        np: code,
        owner: resolvedOwner || ((state.ops.fiscalEntities[0] && state.ops.fiscalEntities[0].rfc) || 'MOVO9710209P9'),
        warehouse: wh,
        entryNumber: entTarget || 'PEPS',
        qty: q,
        reason: cleanReason,
        requestedBy: cleanBy,
        requestedAt: nowIsoFull().slice(0, 16),
        resolvedBy: '',
        resolvedAt: '',
        allocations: []
      });
      saveOps();
      notify();
      return { ok: true };
    },
    resolveStockAdjust(adjustId, { approve, by }) {
      const list = Array.isArray(state.ops.stockAdjustments) ? state.ops.stockAdjustments : [];
      const adj = list.find((x) => x.id === adjustId);
      if (!adj || adj.status !== 'PENDIENTE') return { ok: false, error: 'No hay un ajuste pendiente por confirmar.' };
      const cleanBy = String(by || '').trim();
      if (!cleanBy) return { ok: false, error: 'Indica el nombre de quien confirma o rechaza (BIZOP).' };
      if (approve && cleanBy.toLowerCase() === String(adj.requestedBy || '').trim().toLowerCase()) {
        return { ok: false, error: 'Debe confirmar una persona distinta a quien solicitó (BIZOP).' };
      }

      if (approve) {
        const wh = adj.warehouse;
        if (adj.entryNumber && adj.entryNumber !== 'PEPS') {
          const e = (state.ops.entries || []).find((x) => x.status !== 'CANCELADA' && x.entryNumber === adj.entryNumber && x.np === adj.np);
          const avail = e ? num(e.stock && e.stock[wh]) : 0;
          if (!e || avail < adj.qty) {
            return { ok: false, error: `La entrada ${adj.entryNumber} ya solo tiene ${avail} en ${wh}. Rechaza este ajuste y solicita uno nuevo.` };
          }
          e.stock[wh] = avail - adj.qty;
          addMovement({
            type: 'AJUSTE',
            np: adj.np,
            entryNumber: e.entryNumber,
            owner: e.owner || adj.owner,
            wh,
            qty: -adj.qty,
            balanceBefore: avail,
            balanceAfter: e.stock[wh],
            origin: adj.code,
            condition: e.condition || 'Nuevo',
            supplier: e.supplier || '—',
            user: cleanBy,
            reason: `Ajuste a la baja (solicitó ${adj.requestedBy} · confirmó BIZOP ${cleanBy}): ${adj.reason}`
          });
          adj.allocations = [{ entryNumber: e.entryNumber, qty: adj.qty }];
        } else {
          const availTotal = (state.ops.entries || [])
            .filter((e) => e.status !== 'CANCELADA' && e.np === adj.np && (!adj.owner || e.owner === adj.owner))
            .reduce((acc, e) => acc + num(e.stock && e.stock[wh]), 0);
          if (availTotal < adj.qty) {
            return { ok: false, error: `Existencia insuficiente en ${wh} (disponible ${availTotal}). Rechaza este ajuste y solicita uno nuevo.` };
          }
          const fifo = consumeFifo(adj.np, adj.owner, wh, adj.qty);
          if (!fifo.ok) {
            return { ok: false, error: `No se pudo descontar la existencia completa en ${wh}.` };
          }
          fifo.allocations.forEach((al) => {
            addMovement({
              type: 'AJUSTE',
              np: adj.np,
              entryNumber: al.entryNumber,
              owner: adj.owner,
              wh,
              qty: -al.qty,
              balanceBefore: al.balanceAfter + al.qty,
              balanceAfter: al.balanceAfter,
              origin: adj.code,
              supplier: al.supplier || '—',
              user: cleanBy,
              reason: `Ajuste a la baja (solicitó ${adj.requestedBy} · confirmó BIZOP ${cleanBy}): ${adj.reason}`
            });
          });
          adj.allocations = fifo.allocations.map((al) => ({ entryNumber: al.entryNumber, qty: al.qty }));
        }
      }

      adj.status = approve ? 'CONFIRMADO' : 'RECHAZADO';
      adj.resolvedBy = cleanBy;
      adj.resolvedAt = nowIsoFull().slice(0, 16);
      saveOps();
      notify();
      return { ok: true };
    },
    closeOrder(orderId, reason) {
      const o = state.ops.orders.find((x) => x.id === orderId);
      if (!o) return;
      o.lines.forEach((l) => {
        const pending = Math.max(0, l.authorized - l.ordered);
        l.closedShort += pending;
      });
      o.status = 'CERRADA';
      o.closedReason = reason;
      o.closedAt = `${nowIsoFull().slice(0, 16)}:00`;
      o.closedBy = (global.HubRoles && HubRoles.isEnabled() && HubRoles.activeUserName()) || 'GOD';
      saveOps();
      notify();
    },
    updateOrderCosts(orderId, costByNpMap, updatePendingReleases, updateEntries) {
      const o = state.ops.orders.find((x) => x.id === orderId);
      if (!o) return { ok: false, error: 'Orden no encontrada.' };
      o.lines.forEach((l) => {
        if (costByNpMap[l.np] !== undefined) {
          l.costMxn = Math.max(0, num(costByNpMap[l.np]));
        }
      });
      if (updatePendingReleases) {
        state.ops.releases.forEach((r) => {
          if (r.oc === o.oc && r.stage !== 'complete') {
            r.lines.forEach((rl) => {
              if (costByNpMap[rl.np] !== undefined) {
                rl.costMxn = Math.max(0, num(costByNpMap[rl.np]));
              }
            });
          }
        });
      }
      if (updateEntries) {
        state.ops.entries.forEach((e) => {
          if (e.oc === o.oc && costByNpMap[e.np] !== undefined) e.costMxn = Math.max(0, num(costByNpMap[e.np]));
        });
      }
      saveOps();
      notify();
      return { ok: true };
    },
    deleteOrder(orderId) {
      state.ops.orders = state.ops.orders.filter((o) => o.id !== orderId);
      saveOps();
      notify();
    },

    // 4. Recepción de material e Ingresos
    receiveRelease(releaseId, { warehouse, arrivedAt, pedimento, invoiceFolio, closeWithShortage }) {
      const r = state.ops.releases.find((x) => x.id === releaseId);
      if (!r) return { ok: false, error: 'Release no encontrado.' };
      const reqOn = !!state.requestedChangesEnabled;
      let cleanPed = pedimento;
      if (reqOn && pedimento !== undefined && pedimento !== null && String(pedimento).trim() !== '') {
        const pedCheck = validatePedimento(pedimento, { allowFolio: false });
        if (!pedCheck.ok) return pedCheck;
        cleanPed = pedCheck.value;
      }
      r.warehouse = warehouse || 'AZ';
      r.arrivedAt = arrivedAt || todayIso();
      if (cleanPed) r.pedimento = cleanPed;
      if (invoiceFolio) r.invoiceFolio = sanitizePedimento(invoiceFolio);
      r.closedWithShortage = !!closeWithShortage;
      r.stage = 'to_ingress';
      saveOps();
      notify();
      return { ok: true };
    },
    ingressRelease(releaseId, items, closeWithShortage) {
      const r = state.ops.releases.find((x) => x.id === releaseId);
      if (!r) return { ok: false, error: 'Release no encontrado.' };
      const reqOn = !!state.requestedChangesEnabled;
      // Cambio #50: validar min=1 (o >0 en m²/kg), max=pendiente del release, y menor solo si Cerrar con faltante
      if (reqOn) {
        const totalsByNp = {};
        for (const it of (items || [])) {
          const qVal = Number(it.qty);
          const cfg = getPurchaseConfig(it.np, state.ops.parts);
          const hasPu = !!cfg.purchase_unit && cfg.purchase_factor > 1;
          if (!Number.isFinite(qVal) || qVal <= 0) {
            return { ok: false, error: `${it.np}: la cantidad a ingresar debe ser mayor a 0 (mínimo ${hasPu ? '0.001' : '1'}).` };
          }
          if (!hasPu && !Number.isInteger(qVal)) {
            return { ok: false, error: `${it.np}: la cantidad a ingresar debe ser un número entero.` };
          }
          totalsByNp[it.np] = +((totalsByNp[it.np] || 0) + qVal).toFixed(3);
        }
        for (const line of (r.lines || [])) {
          const pendingLine = Math.max(0, +(num(line.ordered) - num(line.ingressed)).toFixed(3));
          const entering = totalsByNp[line.np] || 0;
          if (entering <= 0) {
            return { ok: false, error: `${line.np}: indica una cantidad mayor a 0 para ingresar.` };
          }
          if (entering > pendingLine + 1e-6) {
            return { ok: false, error: `${line.np}: no puedes ingresar ${entering} porque el saldo pendiente del release es ${pendingLine}.` };
          }
          if (entering < pendingLine - 1e-6 && !closeWithShortage) {
            return { ok: false, error: `${line.np}: estás ingresando ${entering} de ${pendingLine} pendientes. Para ingresar menos marca "Cerrar con faltante".` };
          }
        }
      }
      if (closeWithShortage) r.closedWithShortage = true;
      items.forEach((it) => {
        const qInput = Number(it.qty);
        if (!Number.isFinite(qInput) || qInput <= 0) return;
        const cfg = getPurchaseConfig(it.np, state.ops.parts);
        const applyConv = !!state.requestedChangesEnabled && !!cfg.purchase_unit && cfg.purchase_factor > 1;
        const qStock = it.stockQty != null ? num(it.stockQty) : (applyConv ? toStockQty(qInput, it.np, state.ops.parts) : Math.round(qInput));
        if (qStock <= 0) return;
        const line = r.lines.find((l) => l.np === it.np);
        if (line) line.ingressed = +(num(line.ingressed) + qInput).toFixed(3);
        state.ops.seq.ent += 1;
        const entryNumber = `ENT-${pad(state.ops.seq.ent, 7)}`;
        const wh = it.warehouse || r.warehouse || 'AZ';
        const stock = { AZ: 0, FULL: 0, DEV: 0 };
        stock[wh] = qStock;
        const costInput = num(it.costMxn);
        const costMxn = it.stockCostMxn != null
          ? Number(it.stockCostMxn)
          : (applyConv ? toStockUnitCost(costInput, it.np, state.ops.parts) : costInput);
        state.ops.entries.push({
          id: Date.now() + Math.floor(Math.random() * 1000),
          entryNumber,
          np: it.np,
          owner: r.owner,
          oc: r.oc,
          releaseNumber: r.number,
          supplier: r.supplier,
          pedimento: r.pedimento || r.invoiceFolio || 'N/A',
          receivedAt: r.arrivedAt || todayIso(),
          condition: it.condition || 'Nuevo',
          costMxn,
          costUsd: +(costMxn / 20).toFixed(6),
          qtyInitial: qStock,
          purchaseQty: applyConv ? qInput : null,
          purchaseUnit: applyConv ? cfg.purchase_unit : null,
          purchaseFactor: applyConv ? cfg.purchase_factor : 1,
          stock
        });
        addMovement({
          type: 'INGRESO',
          np: it.np,
          entryNumber,
          owner: r.owner,
          wh,
          qty: qStock,
          balanceBefore: 0,
          balanceAfter: qStock,
          origin: r.number,
          condition: it.condition || 'Nuevo',
          supplier: r.supplier,
          reason: applyConv
            ? `Ingreso a stock (${formatNumberSmart(qInput)} ${cfg.purchase_unit_short} × ${cfg.purchase_factor.toLocaleString('es-MX')} = ${formatNumberSmart(qStock)} ${cfg.stock_unit_short})`
            : 'Ingreso a stock desde recepción'
        });
      });
      r.stage = 'complete';
      const parentOrder = state.ops.orders.find((o) => o.oc === r.oc);
      if (parentOrder) recomputeOrderStatus(parentOrder);
      saveOps();
      notify();
      return { ok: true };
    },
    historicIngress({ owner, supplier, np, qty, qtyReceived, qtyAvailable, warehouse, condition, costMxn, pedimento, date }) {
      const reqOn = !!state.requestedChangesEnabled;
      const cfg = getPurchaseConfig(np, state.ops.parts);
      const applyConv = reqOn && !!cfg.purchase_unit && cfg.purchase_factor > 1;
      const rawRec = Number(qtyReceived != null && qtyReceived !== '' ? qtyReceived : qty);
      const rawAvail = qtyAvailable != null && qtyAvailable !== '' ? Number(qtyAvailable) : rawRec;
      if (!Number.isFinite(rawRec) || rawRec <= 0) {
        return { ok: false, error: 'La cantidad recibida debe ser mayor a 0.' };
      }
      if (!Number.isFinite(rawAvail) || rawAvail < 0 || rawAvail > rawRec + 1e-6) {
        return { ok: false, error: 'Las cantidades disponibles no pueden superar lo recibido.' };
      }
      let cleanPed = sanitizePedimento(pedimento);
      if (reqOn && cleanPed) {
        const pedCheck = validatePedimento(cleanPed, { allowFolio: true });
        if (!pedCheck.ok) return pedCheck;
        cleanPed = pedCheck.value;
      }
      const qRec = applyConv ? toStockQty(rawRec, np, state.ops.parts) : Math.max(1, Math.round(rawRec));
      const qAvail = applyConv ? Math.min(qRec, toStockQty(rawAvail, np, state.ops.parts)) : Math.max(0, Math.min(qRec, Math.round(rawAvail)));
      const costUnitStock = applyConv ? toStockUnitCost(num(costMxn), np, state.ops.parts) : num(costMxn);
      const wh = warehouse || 'AZ';
      state.ops.seq.rel += 1;
      const relNum = pad(8000 + state.ops.seq.rel, 7);
      state.ops.releases.unshift({
        id: Date.now(),
        number: relNum,
        oc: 'CARGA-HIST',
        owner,
        supplier: supplier || 'Histórico',
        supplierOrigin: 'Nacional',
        importNumber: '',
        pedimento: cleanPed || 'HISTÓRICO',
        invoiceFolio: cleanPed || 'HISTÓRICO',
        confirmedAt: date || todayIso(),
        arrivedAt: date || todayIso(),
        warehouse: wh,
        stage: 'complete',
        closedWithShortage: false,
        lines: [{ np, ordered: applyConv ? +rawRec.toFixed(3) : qRec, ingressed: applyConv ? +rawRec.toFixed(3) : qRec, costMxn: num(costMxn) }]
      });
      state.ops.seq.ent += 1;
      const entryNumber = `ENT-${pad(state.ops.seq.ent, 7)}`;
      const stock = { AZ: 0, FULL: 0, DEV: 0 };
      stock[wh] = qAvail;
      state.ops.entries.push({
        id: Date.now() + 1,
        entryNumber,
        np,
        owner,
        oc: 'CARGA-HIST',
        releaseNumber: relNum,
        supplier: supplier || 'Histórico',
        pedimento: cleanPed || 'HISTÓRICO',
        receivedAt: date || todayIso(),
        condition: condition || 'Nuevo',
        costMxn: costUnitStock,
        costUsd: +(costUnitStock / 20).toFixed(6),
        qtyInitial: qRec,
        purchaseQty: applyConv ? +rawRec.toFixed(3) : null,
        purchaseUnit: applyConv ? cfg.purchase_unit : null,
        purchaseFactor: applyConv ? cfg.purchase_factor : 1,
        stock
      });
      addMovement({
        type: 'CARGA INICIAL',
        np,
        entryNumber,
        owner,
        wh,
        qty: qAvail,
        balanceBefore: 0,
        balanceAfter: qAvail,
        origin: relNum,
        condition: condition || 'Nuevo',
        supplier: supplier || 'Histórico',
        reason: applyConv
          ? `Carga histórica (${formatNumberSmart(rawRec)} ${cfg.purchase_unit_short} × ${cfg.purchase_factor.toLocaleString('es-MX')} = ${formatNumberSmart(qRec)} ${cfg.stock_unit_short}; disp. ${formatNumberSmart(qAvail)} ${cfg.stock_unit_short})`
          : (qAvail < qRec ? `Carga histórica (${qRec} recibidas, ${qAvail} disponibles)` : 'Carga histórica directa')
      });
      saveOps();
      notify();
      return { ok: true };
    },
    updateEntry(entryId, { condition, costUsd, pedimento }) {
      const e = state.ops.entries.find((x) => x.id === entryId);
      if (!e) return { ok: false, error: 'Entrada no encontrada.' };
      if (pedimento !== undefined) {
        const pedCheck = validatePedimento(pedimento, { allowFolio: false });
        if (!pedCheck.ok) return pedCheck;
        const cleanPed = pedCheck.value;
        const prevPed = String(e.pedimento || '').trim();
        if (cleanPed !== prevPed) {
          const by = (global.HubRoles && typeof global.HubRoles.activeUserName === 'function')
            ? global.HubRoles.activeUserName()
            : 'Usuario';
          e.pedimentoHistory = [
            ...(Array.isArray(e.pedimentoHistory) ? e.pedimentoHistory : []),
            { from: prevPed, to: cleanPed, at: nowIsoFull().slice(0, 16), by }
          ];
          e.pedimento = cleanPed;
          if (e.releaseNumber) {
            const rel = state.ops.releases.find((r) => r.number === e.releaseNumber);
            if (rel && String(rel.pedimento || '').trim() === prevPed) rel.pedimento = cleanPed;
          }
        }
      }
      if (condition !== undefined) e.condition = condition;
      if (costUsd !== undefined) {
        e.costUsd = num(costUsd);
        e.costMxn = +(num(costUsd) * 20).toFixed(2);
      }
      saveOps();
      notify();
      return { ok: true };
    },
    deleteEntry(entryId) {
      const e = state.ops.entries.find((x) => x.id === entryId);
      if (!e || e.status === 'CANCELADA') return;
      const totalAvail = num(e.stock.AZ) + num(e.stock.FULL) + num(e.stock.DEV);
      if (totalAvail > 0) {
        addMovement({
          type: 'CANCELACIÓN',
          np: e.np,
          entryNumber: e.entryNumber,
          owner: e.owner,
          wh: 'AZ',
          qty: -totalAvail,
          balanceBefore: totalAvail,
          balanceAfter: 0,
          origin: e.releaseNumber,
          condition: e.condition,
          supplier: e.supplier,
          reason: `Cancelación de entrada ${e.entryNumber}`
        });
      }
      e.stock = { AZ: 0, FULL: 0, DEV: 0 };
      e.status = 'CANCELADA';
      const rel = state.ops.releases.find((r) => r.number === e.releaseNumber);
      if (rel) {
        const l = rel.lines.find((x) => x.np === e.np);
        if (l) l.ingressed = Math.max(0, l.ingressed - e.qtyInitial);
        rel.stage = 'to_ingress';
      }
      saveOps();
      notify();
    },
    purgeEntry(entryId) {
      const e = state.ops.entries.find((x) => x.id === entryId);
      if (!e) return;
      state.ops.movements = state.ops.movements.filter((m) => m.entryNumber !== e.entryNumber);
      state.ops.entries = state.ops.entries.filter((x) => x.id !== entryId);
      saveOps();
      notify();
    },
    deleteMovement(movId) {
      if (global.HubRoles && typeof global.HubRoles.isEnabled === 'function' && global.HubRoles.isEnabled()) {
        return { ok: false, error: 'El borrado de movimientos del Kardex está bloqueado para todos los perfiles (Capa 2 · Roles / D16).' };
      }
      state.ops.movements = state.ops.movements.filter((m) => m.id !== movId);
      saveOps();
      notify();
      return { ok: true };
    },
    removeReception(releaseId) {
      const r = state.ops.releases.find((x) => x.id === releaseId);
      if (!r) return;
      r.arrivedAt = '';
      r.pedimento = r.importNumber ? r.pedimento : '';
      r.invoiceFolio = '';
      r.closedWithShortage = false;
      r.stage = 'to_receive';
      saveOps();
      notify();
    },
    deleteRelease(releaseId) {
      const r = state.ops.releases.find((x) => x.id === releaseId);
      if (!r) return;
      const o = state.ops.orders.find((x) => x.oc === r.oc);
      if (o) {
        r.lines.forEach((rl) => {
          const ol = o.lines.find((x) => x.np === rl.np);
          if (ol) ol.ordered = Math.max(0, ol.ordered - rl.ordered);
        });
        const anyOrdered = o.lines.some((l) => l.ordered > 0);
        if (o.status !== 'CERRADA') o.status = anyOrdered ? 'PARCIAL' : 'PREAUTORIZADA';
      }
      state.ops.releases = state.ops.releases.filter((x) => x.id !== releaseId);
      saveOps();
      notify();
    },

    // 5. Traslados
    createTransfer({ np, from, to, qty, owner, reason }) {
      const reqOn = !!state.requestedChangesEnabled;
      const qRaw = Number(qty);
      if (from === to) return { ok: false, error: 'El almacén origen y destino no pueden ser iguales.' };
      if (!Number.isFinite(qRaw) || qRaw <= 0) return { ok: false, error: 'Cantidad inválida.' };
      if (reqOn && !Number.isInteger(qRaw)) return { ok: false, error: 'La cantidad del traslado debe ser un número entero.' };
      if (reqOn && !String(owner || '').trim()) {
        return { ok: false, error: 'Selecciona el Propietario (entidad fiscal) para evitar traslados entre entidades distintas.' };
      }
      const q = Math.round(qRaw);
      const res = consumeFifo(np, owner, from, q);
      if (!res.ok) {
        // Revertir si faltó stock
        res.allocations.forEach((a) => {
          const e = state.ops.entries.find((x) => x.id === a.entryId);
          if (e) e.stock[from] += a.qty;
        });
        return { ok: false, error: `Existencia insuficiente en ${from} para ${np}${owner ? ` (${owner})` : ''}.` };
      }
      res.allocations.forEach((a) => {
        const e = state.ops.entries.find((x) => x.id === a.entryId);
        if (e) e.stock[to] = num(e.stock[to]) + a.qty;
      });
      state.ops.seq.tr += 1;
      const code = `TRA-${pad(state.ops.seq.tr, 6)}`;
      state.ops.transfers.unshift({
        id: Date.now(),
        code,
        date: nowIsoFull().slice(0, 16),
        np,
        owner: owner || (res.allocations[0] && res.allocations[0].owner) || 'MOVO9710209P9',
        from,
        to,
        qty: q,
        entriesText: res.allocations.map((a) => `${a.entryNumber} (${a.qty})`).join(', '),
        allocations: res.allocations.map((a) => ({ entryNumber: a.entryNumber, qty: a.qty })),
        reason,
        user: 'GOD',
        cancelled: false
      });
      res.allocations.forEach((a) => {
        addMovement({
          type: 'TRASLADO',
          np,
          entryNumber: a.entryNumber,
          owner: owner || 'MOVO9710209P9',
          wh: from,
          qty: -a.qty,
          balanceBefore: a.balanceAfter + a.qty,
          balanceAfter: a.balanceAfter,
          origin: code,
          supplier: a.supplier,
          reason
        });
        const dest = state.ops.entries.find((x) => x.id === a.entryId);
        const destAfter = dest ? num(dest.stock[to]) : a.qty;
        addMovement({
          type: 'TRASLADO',
          np,
          entryNumber: a.entryNumber,
          owner: owner || 'MOVO9710209P9',
          wh: to,
          qty: a.qty,
          balanceBefore: destAfter - a.qty,
          balanceAfter: destAfter,
          origin: code,
          supplier: a.supplier,
          reason
        });
      });
      saveOps();
      notify();
      return { ok: true };
    },
    cancelTransfer(transferId) {
      const tr = state.ops.transfers.find((t) => t.id === transferId);
      if (!tr || tr.cancelled) return { ok: false, error: 'Traslado no disponible.' };
      for (const a of (tr.allocations || [])) {
        const e = state.ops.entries.find((x) => x.entryNumber === a.entryNumber);
        if (!e || num(e.stock[tr.to]) < a.qty) {
          return { ok: false, error: `No se puede cancelar ${tr.code}: parte de las piezas de ${a.entryNumber} ya salieron de ${tr.to}.` };
        }
      }
      (tr.allocations || []).forEach((a) => {
        const e = state.ops.entries.find((x) => x.entryNumber === a.entryNumber);
        if (e) {
          const before = num(e.stock[tr.to]);
          e.stock[tr.to] = Math.max(0, before - a.qty);
          e.stock[tr.from] = num(e.stock[tr.from]) + a.qty;
          [[tr.to, -a.qty], [tr.from, a.qty]].forEach(([wh, qty]) => addMovement({
            type: 'CANCELACIÓN',
            np: tr.np,
            entryNumber: a.entryNumber,
            owner: tr.owner,
            wh,
            qty,
            balanceBefore: num(e.stock[wh]) - qty,
            balanceAfter: num(e.stock[wh]),
            origin: `CAN-${tr.code}`,
            supplier: e.supplier,
            reason: `Cancelación de traslado ${tr.code}`
          }));
        }
      });
      tr.cancelled = true;
      saveOps();
      notify();
      return { ok: true };
    },
    deleteTransfer(transferId) {
      if (global.HubRoles && typeof global.HubRoles.isEnabled === 'function' && global.HubRoles.isEnabled()) {
        return { ok: false, error: 'El borrado temporal de traslados está retirado al activar Roles (Capa 2 / D16). Usa Cancelar si el traslado sigue activo.' };
      }
      const tr = state.ops.transfers.find((t) => t.id === transferId);
      if (!tr) return;
      if (!tr.cancelled) {
        (tr.allocations || []).forEach((a) => {
          const e = state.ops.entries.find((x) => x.entryNumber === a.entryNumber);
          if (e) {
            e.stock[tr.to] = Math.max(0, num(e.stock[tr.to]) - a.qty);
            e.stock[tr.from] = num(e.stock[tr.from]) + a.qty;
          }
        });
      }
      state.ops.movements = state.ops.movements.filter((m) => m.origin !== tr.code && m.origin !== `CAN-${tr.code}`);
      state.ops.transfers = state.ops.transfers.filter((t) => t.id !== transferId);
      saveOps();
      notify();
      return { ok: true };
    },

    // 6. Omova Hub imports
    uploadHubImport(fileName, rawRecipes) {
      const built = buildHubRowsFromRecipes(rawRecipes, state.ops.parts);
      state.ops.seq.imp += 1;
      const newImp = {
        id: state.ops.seq.imp,
        fileName,
        status: 'validated',
        uploadedBy: 'GOD',
        createdAt: nowIsoFull(),
        finishedAt: '',
        totalRows: built.rows.length,
        validRows: built.rows.filter((x) => x.errorsCount === 0).length,
        invalidRows: built.rows.filter((x) => x.errorsCount > 0).length,
        withWarningRows: built.rows.filter((x) => x.warningsCount > 0).length,
        errorsCount: built.issues.filter((x) => x.severity === 'error').length,
        warningsCount: built.issues.filter((x) => x.severity === 'warning').length,
        rows: built.rows,
        issues: built.issues,
        rawRecipes
      };
      state.ops.hubImports.unshift(newImp);
      saveOps();
      notify();
      return newImp;
    },
    confirmHubImport(importId) {
      const imp = state.ops.hubImports.find((i) => i.id === importId);
      if (!imp || imp.status === 'confirmed') return false;
      if (state.requestedChangesEnabled && (imp.invalidRows > 0 || imp.errorsCount > 0)) {
        return { ok: false, error: `No se puede confirmar la importación #${imp.id} mientras existan ${imp.invalidRows} fila(s) con error.` };
      }
      imp.status = 'confirmed';
      imp.finishedAt = nowIsoFull();
      if (imp.rawRecipes && imp.rawRecipes.length) {
        state.ops.recipes = imp.rawRecipes.map((r, i) => ({ id: i + 1, ...r }));
      }
      saveOps();
      notify();
      return true;
    },
    removeInitialImport(id) {
      state.ops.initialImports = state.ops.initialImports.filter((x) => x.id !== id);
      saveOps();
      notify();
    },
    addInitialImportLog(fileName, type, rows) {
      state.ops.initialImports.unshift({
        id: Date.now(),
        fileName,
        type,
        status: 'READY_TO_CONFIRM',
        rows,
        date: nowIsoFull().slice(0, 16)
      });
      saveOps();
      notify();
    },

    // 7. Ventas
    createSale({ channel, channelLabel, ownerId, number, full, deliveryDate, deliveryTime, pubs, customComponentsByIdx }) {
      const reqOn = !!state.requestedChangesEnabled;
      const ownerObj = state.ops.fiscalEntities.find((f) => f.id === Number(ownerId) && f.active);
      if (!ownerObj) return { ok: false, fiscalEntityError: 'Selecciona una entidad fiscal activa.' };

      const cleanNum = String(number || '').trim();
      if (reqOn) {
        if (!/^\d+(?:-\d+)*$/.test(cleanNum)) {
          return { ok: false, saleNumberError: 'Ingresa solo números y guiones para el # de venta (ej. 702-1234567-8901234).' };
        }
      } else if (!/^\d+$/.test(cleanNum)) {
        return { ok: false, saleNumberError: 'Ingresa solo dígitos numéricos para el # de venta.' };
      }

      const sameNumberSales = state.ops.sales.filter((s) => s.number === cleanNum);
      if (sameNumberSales.length > 0) {
        if (false) {
          return { ok: false, saleNumberError: `El número de venta #${cleanNum} ya existe (incluso si está cancelada).` };
        }
        const hasActive = sameNumberSales.some((s) => s.status !== 'cancelled');
        if (hasActive) {
          return { ok: false, saleNumberError: `Ya existe una venta activa con el número #${cleanNum}.` };
        }
      }

      const items = [];
      const seenPubs = new Set();
      const pubErrors = {};

      pubs.forEach((rawPub, idx) => {
        const cleanPub = String(rawPub || '').trim();
        if (!cleanPub) return;
        const normPub = (channel === 'amazon' && !reqOn) ? cleanPub : cleanPub.toLowerCase();
        if (seenPubs.has(normPub)) {
          pubErrors[idx] = 'Esta publicación está repetida.';
          return;
        }
        seenPubs.add(normPub);

        const match = findRecipeByPub(cleanPub, channel);
        if (!match) {
          const ciAsinMatch = channel === 'amazon' && !reqOn && state.ops.recipes.some(
            (r) => String(r['#_ASIN_AMZ'] || '').trim().toLowerCase() === cleanPub.toLowerCase()
          );
          pubErrors[idx] = ciAsinMatch
            ? `No se encontró receta en Omova Hub para "${cleanPub}" (en línea el ASIN de Amazon distingue mayúsculas/minúsculas).`
            : `No se encontró receta en Omova Hub para "${cleanPub}".`;
          return;
        }

        const baseComps = parseRecipeComponents(match.RECETA).map((c) => ({
          np: c.codigo,
          qty: num(c.cantidad) || 1,
          scanned: 0
        }));

        const customComps = customComponentsByIdx && customComponentsByIdx[idx];
        const useCustom = Array.isArray(customComps) && customComps.length > 0;
        const canonicalAsin = String(match['#_ASIN_AMZ'] || '').trim();
        const savedPubCode = (channel === 'amazon' && reqOn && canonicalAsin && canonicalAsin.toLowerCase() === cleanPub.toLowerCase())
          ? canonicalAsin.toUpperCase()
          : cleanPub;

        items.push({
          pubCode: savedPubCode,
          idOmova: match.ID_Omova,
          classification: match.Clasificación_Producto || 'KF',
          title: match.Descripción || `${match.Clasificación_Producto || ''} ${match.Marca_Auto || ''} ${match.Modelo_Auto || ''} (${match.Transmisión || ''})`.trim(),
          price: num(match.Precio_lista),
          recipeModified: useCustom,
          originalComponents: baseComps.map((c) => ({ ...c })),
          hubBase: baseComps.map((c) => ({ np: c.np, qty: c.qty })),
          components: (useCustom ? customComps : baseComps).map((c) => ({ np: c.np, qty: num(c.qty) || 1, scanned: 0 }))
        });
      });

      if (Object.keys(pubErrors).length > 0) return { ok: false, pubErrors };
      if (!items.length) return { ok: false, pubErrors: { 0: 'Agrega al menos una publicación válida.' } };

      state.ops.seq.sale += 1;
      state.ops.sales.unshift({
        id: state.ops.seq.sale,
        number: cleanNum,
        channel,
        channelLabel,
        ownerId: ownerObj.id,
        owner: ownerObj.rfc,
        full: channel === 'mercado_libre' && !!full,
        loadedAt: nowDisplay(),
        deliveryAt: `${deliveryDate.slice(5)} · ${deliveryTime}`,
        deliveryRaw: `${deliveryDate} ${deliveryTime}`,
        status: 'loaded',
        printed: false,
        pendingStock: false,
        requiresReschedule: false,
        returnedToLoad: false,
        replacedCancelled: sameNumberSales.length > 0,
        reportType: '',
        reportNote: '',
        reviewStatus: 'pending',
        exited: false,
        exitedAt: '',
        exitedWarehouse: '',
        returned: false,
        returnReason: '',
        allocations: [],
        items
      });
      saveOps();
      notify();
      return { ok: true, replacedCancelled: sameNumberSales.length > 0 };
    },
    updateSaleItemRecipe(saleId, itemIdx, newComponents) {
      const s = state.ops.sales.find((x) => x.id === saleId);
      if (!s || !s.items[itemIdx]) return { ok: false, error: 'Venta no encontrada.' };
      if (state.requestedChangesEnabled) {
        for (const c of (newComponents || [])) {
          const q = Number(c.qty);
          if (!Number.isInteger(q) || q < 1) {
            return { ok: false, error: `Cantidad inválida (${c.qty}) en ${c.np || 'componente'}: la receta solo acepta números enteros mayores o iguales a 1.` };
          }
        }
      }
      const item = s.items[itemIdx];
      if (!item.originalComponents) {
        item.originalComponents = item.components.map((c) => ({ np: c.np, qty: c.qty, scanned: 0 }));
      }
      item.components = newComponents
        .filter((c) => c.np && num(c.qty) > 0)
        .map((c) => ({ np: String(c.np).trim(), qty: Math.round(num(c.qty)), scanned: 0 }));
      item.recipeModified = true;
      saveOps();
      notify();
      return { ok: true };
    },
    resetSaleItemRecipe(saleId, itemIdx) {
      const s = state.ops.sales.find((x) => x.id === saleId);
      if (!s || !s.items[itemIdx]) return;
      const item = s.items[itemIdx];
      const match = state.ops.recipes.find((r) => r.ID_Omova === item.idOmova);
      const base = item.originalComponents
        ? item.originalComponents
        : match
        ? parseRecipeComponents(match.RECETA).map((c) => ({ np: c.codigo, qty: num(c.cantidad) || 1, scanned: 0 }))
        : item.components;
      item.components = base.map((c) => ({ np: c.np, qty: num(c.qty) || 1, scanned: 0 }));
      item.recipeModified = false;
      saveOps();
      notify();
    },
    updateSaleStatusInLoad(saleId, { deliveryDate, deliveryTime }) {
      const s = state.ops.sales.find((x) => x.id === saleId);
      if (!s || s.exited) return;
      const wasCancelledOrReturned = s.status === 'cancelled' || s.reportType === 'cancelled' || s.returnedToLoad;
      s.status = 'loaded';
      s.pendingStock = false;
      s.requiresReschedule = false;
      s.returnedToLoad = false;
      s.reportType = '';
      s.reportNote = '';
      s.reviewStatus = 'pending';
      // Cambio #38: conservar fecha del primer surtido (firstPickedAt) y registrar fecha de reactivación
      if (wasCancelledOrReturned) {
        s.reactivatedAt = `${todayIso().slice(5)} · ${nowIsoFull().slice(11, 16)}`;
        s.reactivationCount = (s.reactivationCount || 0) + 1;
      }
      if (deliveryDate && deliveryTime) {
        s.deliveryAt = `${deliveryDate.slice(5)} · ${deliveryTime}`;
        s.deliveryRaw = `${deliveryDate} ${deliveryTime}`;
      }
      s.items.forEach((it) => {
        it.components.forEach((c) => {
          c.scanned = 0;
          delete c.pickedNp;
          delete c.pickedQty;
        });
      });
      saveOps();
      notify();
    },
    sendSalesToFulfillment(ids) {
      state.ops.sales.forEach((s) => {
        if (ids.includes(s.id) && s.status === 'loaded') {
          s.status = s.full ? 'fulfilled' : 'in_fulfillment';
          if (s.full) {
            s.printed = true;
            // Cambio #17: las ventas Full de Mercado Libre llegan a Ver ventas como "Por revisar"
            // y solo se descuentan del inventario al autorizarlas y darles salida.
            s.reviewStatus = 'pending';
          }
        }
      });
      saveOps();
      notify();
    },
    cancelSales(ids, reason) {
      state.ops.sales.forEach((s) => {
        if (ids.includes(s.id)) {
          s.status = 'cancelled';
          s.reportType = 'cancelled';
          s.reportNote = reason;
        }
      });
      saveOps();
      notify();
    },
    deleteSale(id) {
      const s = state.ops.sales.find((x) => x.id === id);
      if (s && s.exited) {
        if (global.HubRoles && typeof global.HubRoles.isEnabled === 'function' && global.HubRoles.isEnabled()) {
          return { ok: false, error: 'No se pueden eliminar ventas que ya tienen salida de almacén al activar Roles (Capa 2 / D16).' };
        }
        const wh = s.exitedWarehouse || (s.full ? 'FULL' : 'AZ');
        const returnedLines = (s.returns || []).flatMap((r) => r.lines);
        returnedLines.forEach((l) => {
          const e = state.ops.entries.find((x) => x.entryNumber === l.entryNumber);
          if (e) e.stock.DEV = Math.max(0, num(e.stock.DEV) - l.qty);
          if (e && l.created && !num(e.stock.AZ) && !num(e.stock.FULL) && !num(e.stock.DEV)) {
            state.ops.entries = state.ops.entries.filter((x) => x !== e);
          }
        });
        (s.allocations || []).forEach((a) => {
          const e = state.ops.entries.find((x) => x.entryNumber === a.entryNumber);
          if (e) {
            if (s.returned && !returnedLines.length) {
              e.stock.DEV = Math.max(0, num(e.stock.DEV) - a.qty);
            }
            e.stock[wh] = num(e.stock[wh]) + a.qty;
          }
        });
        state.ops.movements = state.ops.movements.filter((m) => m.origin !== s.number);
      }
      state.ops.sales = state.ops.sales.filter((x) => x.id !== id);
      saveOps();
      notify();
      return { ok: true };
    },
    deleteSales(ids) {
      (ids || []).forEach((id) => actions.deleteSale(id));
    },
    markPrinted(ids) {
      state.ops.sales.forEach((s) => {
        if (ids.includes(s.id)) s.printed = true;
      });
      saveOps();
      notify();
    },
    savePartialScan(saleId, workItems) {
      if (true) return;
      const s = state.ops.sales.find((x) => x.id === saleId);
      if (!s) return;
      s.items = workItems;
      saveOps();
      notify();
    },
    confirmFulfillment(saleId, itemsWithScans) {
      const s = state.ops.sales.find((x) => x.id === saleId);
      if (!s) return;
      // Cambio #33: congelar snapshot de la receta al confirmar surtido
      s.items = JSON.parse(JSON.stringify(itemsWithScans || []));
      const isoNow = nowIsoFull().slice(0, 16);
      const shortStamp = `${todayIso().slice(5)} · ${isoNow.slice(11, 16)}`;
      s.recipeFrozenAt = isoNow;
      // Cambio #38: guardar fecha del primer surtido sin sobreescribirla si ya existía
      if (!s.firstPickedAt) s.firstPickedAt = shortStamp;
      s.lastPickedAt = shortStamp;
      s.status = 'fulfilled';
      s.pendingStock = false;
      s.reviewStatus = 'pending';
      saveOps();
      notify();
    },
    reportFulfillmentIssue(saleId, type, note) {
      const s = state.ops.sales.find((x) => x.id === saleId);
      if (!s) return;
      // Cambio #38: si se cancela una venta ya surtida, conservar su fecha de primer surtido
      if (type === 'cancelled' && s.status === 'fulfilled' && !s.firstPickedAt) {
        s.firstPickedAt = s.recipeFrozenAt
          ? `${s.recipeFrozenAt.slice(5, 10)} · ${s.recipeFrozenAt.slice(11, 16)}`
          : s.loadedAt;
      }
      if (true) {
        s.returnedToLoad = true;
        if (type === 'out_of_stock') {
          s.status = 'out_of_stock';
          s.pendingStock = true;
          s.requiresReschedule = true;
          s.reportType = 'out_of_stock';
          s.reportNote = note || 'Sin stock físico';
        } else {
          s.status = 'cancelled';
          s.pendingStock = false;
          s.reportType = 'cancelled';
          s.reportNote = note || 'Venta cancelada';
        }
      } else {
        if (type === 'out_of_stock') {
          s.pendingStock = true;
          s.requiresReschedule = true;
          s.reportType = 'out_of_stock';
          s.reportNote = note || 'Sin stock físico';
        } else {
          s.status = 'cancelled';
          s.reportType = 'cancelled';
          s.reportNote = note;
        }
      }
      saveOps();
      notify();
    },
    setSaleReview(ids, decision) {
      state.ops.sales.forEach((s) => {
        if (ids.includes(s.id) && !s.exited) {
          s.reviewStatus = decision;
        }
      });
      saveOps();
      notify();
    },
    exitSalesFromWarehouse(ids) {
      // Cambios #32 y #33 verificados en línea (29-dic-2026): activos en ambos modos
      const reqEnabled = true;
      const deducted = [];
      const notDeducted = [];
      const errors = [];

      const getRealDiscrepancies = (sale) => {
        const list = [];
        (sale.items || []).forEach((it) => {
          (it.components || []).forEach((c) => {
            const expectedQty = num(c.qty);
            const pickedQty = c.pickedQty != null ? num(c.pickedQty) : expectedQty;
            const pickedNp = c.pickedNp || c.np;
            const npDiff = String(pickedNp).toUpperCase() !== String(c.np || '').toUpperCase();
            if (pickedQty !== expectedQty) {
              list.push(`${c.np} · receta ${formatQtyWithUnit(expectedQty, c.np)}, surtido ${formatQtyWithUnit(pickedQty, c.np)}`);
            } else if (npDiff && !c.usedException) {
              list.push(`${c.np} → ${pickedNp} (sin excepción autorizada)`);
            }
          });
        });
        return list;
      };

      const buildSaleDemands = (sale) => {
        const demands = [];
        const byKey = {};
        (sale.items || []).forEach((it) => {
          (it.components || []).forEach((c) => {
            const byActualNp = {};
            if (Array.isArray(c.pickedDetails) && c.pickedDetails.length > 0) {
              c.pickedDetails.forEach((det) => {
                const eff = det.effectiveNp || c.np;
                byActualNp[eff] = (byActualNp[eff] || 0) + 1;
              });
            } else {
              const eff = c.pickedNp && !String(c.pickedNp).includes(',') ? c.pickedNp : c.np;
              byActualNp[eff] = c.pickedQty != null ? num(c.pickedQty) : num(c.qty);
            }
            Object.keys(byActualNp).forEach((actualNp) => {
              const qNeed = byActualNp[actualNp];
              const isEquiv = actualNp.toUpperCase() !== String(c.np || '').toUpperCase();
              const k = `${actualNp}::${c.np}`;
              if (!byKey[k]) {
                byKey[k] = { actualNp, originalNp: c.np, qty: 0, isEquiv };
                demands.push(byKey[k]);
              }
              byKey[k].qty += qNeed;
            });
          });
        });
        return demands;
      };

      const getAvailableStock = (np, owner, wh) =>
        state.ops.entries
          .filter((e) => e.np === np && (!owner || e.owner === owner))
          .reduce((acc, e) => acc + num(e.stock[wh]), 0);

      if (reqEnabled) {
        // Cambio #32 y #33: transacción independiente por venta + bloqueo por discrepancia real
        ids.forEach((id) => {
          const s = state.ops.sales.find((x) => x.id === id);
          if (!s || s.exited) return;
          const wh = s.full ? 'FULL' : 'AZ';

          if (s.reviewStatus !== 'authorized') {
            const msg = 'Venta no autorizada para salida de almacén.';
            notDeducted.push({ id: s.id, number: s.number, warehouse: wh, reason: msg, parts: [] });
            errors.push(`${s.number}: ${msg}`);
            return;
          }

          const realDisc = getRealDiscrepancies(s);
          if (realDisc.length > 0) {
            const msg = 'Discrepancia real entre receta y surtido (sin excepción autorizada).';
            notDeducted.push({ id: s.id, number: s.number, warehouse: wh, reason: msg, parts: realDisc });
            errors.push(`${s.number}: ${msg}`);
            return;
          }

          const demands = buildSaleDemands(s);
          const totalsByNp = {};
          demands.forEach((d) => { totalsByNp[d.actualNp] = (totalsByNp[d.actualNp] || 0) + d.qty; });

          const missingParts = [];
          Object.keys(totalsByNp).forEach((np) => {
            const need = totalsByNp[np];
            const avail = getAvailableStock(np, s.owner, wh);
            if (avail < need) {
              missingParts.push(`${np} · pide ${formatQtyWithUnit(need, np)}, hay ${formatQtyWithUnit(avail, np)}`);
            }
          });

          if (missingParts.length > 0) {
            const msg = `Falta de existencias en almacén ${wh}.`;
            notDeducted.push({ id: s.id, number: s.number, warehouse: wh, reason: msg, parts: missingParts });
            errors.push(`${s.number}: ${msg} ${missingParts.join(', ')}`);
            return;
          }

          const allocs = [];
          demands.forEach((d) => {
            const res = consumeFifo(d.actualNp, s.owner, wh, d.qty);
            allocs.push(...res.allocations);
            res.allocations.forEach((a) => {
              addMovement({
                type: 'VENTA',
                np: d.actualNp,
                entryNumber: a.entryNumber,
                owner: s.owner,
                wh,
                qty: -a.qty,
                balanceBefore: a.balanceAfter + a.qty,
                balanceAfter: a.balanceAfter,
                origin: s.number,
                supplier: a.supplier,
                reason: d.isEquiv
                  ? `Salida de almacén por venta ${s.number} (equivalencia de ${d.originalNp})`
                  : `Salida de almacén por venta ${s.number}`
              });
            });
          });

          s.exited = true;
          s.exitedAt = nowIsoFull().slice(0, 16);
          s.exitedWarehouse = wh;
          s.allocations = allocs;
          deducted.push({
            id: s.id,
            number: s.number,
            warehouse: wh,
            parts: demands.map((d) => ({
              np: d.actualNp,
              qty: d.qty,
              isEquiv: d.isEquiv,
              originalNp: d.originalNp
            }))
          });
        });

        if (deducted.length > 0) {
          saveOps();
          notify();
        }
        return { deducted, notDeducted, errors };
      }

      // Modo actual en línea (apagado): transacción todo-o-nada
      const candidates = ids
        .map((id) => state.ops.sales.find((x) => x.id === id))
        .filter((s) => s && !s.exited && s.reviewStatus === 'authorized');

      for (const s of candidates) {
        const wh = s.full ? 'FULL' : 'AZ';
        const demands = buildSaleDemands(s);
        const totalsByNp = {};
        demands.forEach((d) => { totalsByNp[d.actualNp] = (totalsByNp[d.actualNp] || 0) + d.qty; });
        for (const np of Object.keys(totalsByNp)) {
          const avail = getAvailableStock(np, s.owner, wh);
          if (avail < totalsByNp[np]) {
            errors.push(`Error en el lote: ${s.number} no tiene stock suficiente de ${np} en ${wh}. Se canceló la salida completa.`);
            return { deducted, notDeducted, errors };
          }
        }
      }

      candidates.forEach((s) => {
        const wh = s.full ? 'FULL' : 'AZ';
        const demands = buildSaleDemands(s);
        const allocs = [];
        demands.forEach((d) => {
          const res = consumeFifo(d.actualNp, s.owner, wh, d.qty);
          allocs.push(...res.allocations);
          res.allocations.forEach((a) => {
            addMovement({
              type: 'VENTA',
              np: d.actualNp,
              entryNumber: a.entryNumber,
              owner: s.owner,
              wh,
              qty: -a.qty,
              balanceBefore: a.balanceAfter + a.qty,
              balanceAfter: a.balanceAfter,
              origin: s.number,
              supplier: a.supplier,
              reason: d.isEquiv
                ? `Salida de almacén por venta ${s.number} (equivalencia de ${d.originalNp})`
                : `Salida de almacén por venta ${s.number}`
            });
          });
        });
        s.exited = true;
        s.exitedAt = nowIsoFull().slice(0, 16);
        s.exitedWarehouse = wh;
        s.allocations = allocs;
        deducted.push({
          id: s.id,
          number: s.number,
          warehouse: wh,
          parts: demands.map((d) => ({ np: d.actualNp, qty: d.qty, isEquiv: d.isEquiv, originalNp: d.originalNp }))
        });
      });
      saveOps();
      notify();
      return { deducted, notDeducted, errors };
    },
    returnSale(saleId, reason) {
      const s = state.ops.sales.find((x) => x.id === saleId);
      if (!s || !s.exited || s.returned) return;
      const pendingLines = (s.returns || []).length ? getReturnLines(s) : null;
      const toReturn = pendingLines
        ? pendingLines.map((l) => ({ np: l.np, qty: l.pending, entryNumber: l.entryNumber }))
        : s.allocations || [];
      toReturn.forEach((a) => {
        const e = state.ops.entries.find((x) => x.entryNumber === a.entryNumber);
        if (e) {
          const before = num(e.stock.DEV);
          e.stock.DEV = before + a.qty;
          addMovement({
            type: 'DEVOLUCIÓN',
            np: a.np,
            entryNumber: a.entryNumber,
            owner: s.owner,
            wh: 'DEV',
            qty: a.qty,
            balanceBefore: before,
            balanceAfter: e.stock.DEV,
            origin: s.number,
            supplier: e.supplier,
            reason
          });
        }
      });
      s.returned = true;
      s.returnReason = reason;
      saveOps();
      notify();
    },

    // 8. Recursos Nova (CRUD en prototipo)
    createNovaRecord(resource, payload) {
      if (resource === 'recipes') {
        state.ops.recipes.unshift({ id: Date.now(), ...payload });
      } else if (resource === 'users') {
        state.ops.users.unshift({ id: state.ops.users.length + 1, fechaRegistro: todayIso(), nivel: 'Sin nivel', descuento: '0%', ...payload });
      } else if (resource === 'roles') {
        state.ops.roles.unshift({ id: state.ops.roles.length + 1, createdAt: nowIsoFull(), updatedAt: nowIsoFull(), permissionsCount: 0, ...payload });
      } else if (resource === 'permissions') {
        state.ops.permissions.unshift({ id: state.ops.permissions.length + 1, createdAt: nowIsoFull(), updatedAt: nowIsoFull(), ...payload });
      }
      saveOps();
      notify();
    },
    deleteNovaRecord(resource, id) {
      if (resource === 'recipes') state.ops.recipes = state.ops.recipes.filter((r) => String(r.id) !== String(id));
      if (resource === 'users') state.ops.users = state.ops.users.filter((r) => String(r.id) !== String(id));
      if (resource === 'roles') state.ops.roles = state.ops.roles.filter((r) => String(r.id) !== String(id));
      if (resource === 'permissions') state.ops.permissions = state.ops.permissions.filter((r) => String(r.id) !== String(id));
      saveOps();
      notify();
    },

    // 9. Excepciones de surtido (equivalencias múltiples y UPC)
    saveException(payload, editId) {
      const requestedNp = String(payload.requestedNp || '').trim().toUpperCase();
      const ruleType = payload.ruleType === 'substitute' ? 'substitute' : 'upc_alias';
      const durationType = payload.durationType === 'temporary' ? 'temporary' : 'indefinite';
      const validFrom = durationType === 'temporary' ? String(payload.validFrom || '').trim() : '';
      const validUntil = durationType === 'temporary' ? String(payload.validUntil || '').trim() : '';
      const reason = String(payload.reason || '').trim();

      if (!requestedNp) return { ok: false, error: 'Selecciona el número de parte que pide la receta.' };

      let acceptedCodes = [];
      let acceptedCode = '';
      if (ruleType === 'substitute') {
        const rawList = Array.isArray(payload.acceptedCodes) && payload.acceptedCodes.length
          ? payload.acceptedCodes
          : String(payload.acceptedCode || '').split(',');
        acceptedCodes = [...new Set(rawList.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean))];
        if (!acceptedCodes.length) {
          return { ok: false, error: 'Selecciona al menos un número de parte equivalente en la lista.' };
        }
        if (acceptedCodes.includes(requestedNp)) {
          return { ok: false, error: `Un número de parte equivalente no puede ser igual al solicitado (${requestedNp}).` };
        }
        acceptedCode = acceptedCodes.join(', ');
      } else {
        acceptedCode = String(payload.acceptedCode || '').trim().toUpperCase();
        if (!acceptedCode) return { ok: false, error: 'Indica el código UPC / alias a admitir.' };
        acceptedCodes = [acceptedCode];
      }

      if (durationType === 'temporary') {
        if (!validFrom || !validUntil) return { ok: false, error: 'Indica fecha inicial y fecha final de vigencia.' };
        if (validUntil < validFrom) return { ok: false, error: 'La fecha final debe ser igual o posterior a la inicial.' };
      }

      if (!Array.isArray(state.ops.exceptions)) state.ops.exceptions = [];
      if (editId) {
        const idx = state.ops.exceptions.findIndex((x) => x.id === Number(editId));
        if (idx >= 0) {
          state.ops.exceptions[idx] = {
            ...state.ops.exceptions[idx],
            requestedNp,
            acceptedCodes,
            acceptedCode,
            ruleType,
            durationType,
            validFrom,
            validUntil,
            reason
          };
        }
      } else {
        state.ops.exceptions.unshift({
          id: Date.now(),
          requestedNp,
          acceptedCodes,
          acceptedCode,
          ruleType,
          durationType,
          validFrom,
          validUntil,
          reason,
          active: true,
          createdAt: todayLocalIso()
        });
      }
      saveOps();
      notify();
      return { ok: true };
    },
    toggleException(id) {
      const item = (state.ops.exceptions || []).find((x) => x.id === Number(id));
      if (!item) return;
      item.active = !item.active;
      saveOps();
      notify();
    },
    deleteException(id) {
      state.ops.exceptions = (state.ops.exceptions || []).filter((x) => x.id !== Number(id));
      saveOps();
      notify();
    }
  };

  function isExceptionCurrentlyValid(rule) {
    if (!rule || !rule.active) return false;
    if (rule.durationType !== 'temporary') return true;
    const today = todayLocalIso();
    if (rule.validFrom && today < rule.validFrom) return false;
    if (rule.validUntil && today > rule.validUntil) return false;
    return true;
  }

  function getValidExceptionsForPart(np) {
    if (false) return [];
    const target = String(np || '').trim().toUpperCase();
    if (!target) return [];
    return (state.ops.exceptions || []).filter(
      (r) => String(r.requestedNp || '').trim().toUpperCase() === target && isExceptionCurrentlyValid(r)
    );
  }

  function resolveScanCode(expectedNp, scannedRaw) {
    const exp = String(expectedNp || '').trim().toUpperCase();
    const code = String(scannedRaw || '').trim().toUpperCase();
    if (!exp || !code) return { valid: false };
    if (exp === code) {
      return { valid: true, mode: 'exact', effectiveNp: expectedNp, scannedCode: String(scannedRaw || '').trim() };
    }
    if (true) {
      const matches = (state.ops.exceptions || []).filter(
        (r) =>
          String(r.requestedNp || '').trim().toUpperCase() === exp &&
          getExceptionCodes(r).includes(code)
      );
      const validRule = matches.find((r) => isExceptionCurrentlyValid(r));
      if (validRule) {
        return {
          valid: true,
          mode: validRule.ruleType === 'substitute' ? 'substitute' : 'upc_alias',
          rule: validRule,
          effectiveNp: validRule.ruleType === 'substitute' ? code : expectedNp,
          scannedCode: String(scannedRaw || '').trim()
        };
      }
      if (matches.length) {
        return { valid: false, inactiveOrExpiredRule: matches[0] };
      }
    }
    return { valid: false };
  }

  computeDerived();

  global.HubDB = {
    DEFAULT_SHEET_ID,
    TABS,
    state,
    actions,
    checkCanDelete,
    findRecipeByPub,
    isExceptionCurrentlyValid,
    getExceptionCodes,
    getValidExceptionsForPart,
    resolveScanCode,
    getSheetId,
    setSheetId,
    getSheetUrl,
    sync,
    resetDemoData,
    subscribe,
    pick,
    num,
    parseRecipeComponents,
    sanitizePedimento,
    validatePedimento,
    normalizeCategory,
    OFFICIAL_CATEGORIES,
    getHistoricalUnitCost,
    ocf: OCF_SPEC
  };
})(window);
