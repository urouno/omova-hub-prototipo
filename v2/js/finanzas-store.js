// Almacén de datos, roles y lógica de negocio para Omova HUB v2 (Etapa 2 — Finanzas)
// Persistido en localStorage independiente para no alterar nunca el prototipo Etapa 1.
(function (global) {
  'use strict';

  const STORAGE_KEY = 'omova_hub_v2_finanzas_state_v1';
  const ROLE_KEY = 'omova_hub_v2_active_role';

  const ROLES = {
    finanzas: {
      id: 'finanzas',
      label: 'Finanzas / CXP',
      person: 'Perla Morales',
      badge: 'Perla · Finanzas / CXP',
      summary: 'Valida, autoriza según tope, sube facturas PDF/XML, registra anticipos/pagos en CXP y gestiona proveedores y precios.',
      perms: {
        createDraft: true,
        submitOrder: true,
        validateOrder: true,
        authorizeOrder: true,
        createRelease: false,
        adjustReal: true,
        validateInvCost: false,
        receiveIngress: false,
        registerPayment: true,
        uploadFiscalDoc: true,
        editSuppliersFin: true,
        editPrices: true,
        viewSummary: true,
        exportReports: true
      }
    },
    direccion: {
      id: 'direccion',
      label: 'Dirección',
      person: 'Omar Montoya',
      badge: 'Omar · Dirección',
      summary: 'Autoriza órdenes (incluyendo extraordinarias y montos altos), consulta KPIs en Resumen financiero y exporta reportes.',
      perms: {
        createDraft: false,
        submitOrder: false,
        validateOrder: true,
        authorizeOrder: true,
        createRelease: false,
        adjustReal: true,
        validateInvCost: true,
        receiveIngress: false,
        registerPayment: false,
        uploadFiscalDoc: false,
        editSuppliersFin: false,
        editPrices: false,
        viewSummary: true,
        exportReports: true
      }
    },
    autorizador: {
      id: 'autorizador',
      label: 'Validador / Autorizador',
      person: 'Perla / Omar',
      badge: 'Validador / Autorizador',
      summary: 'Pasa solicitudes a En validación y Autorizada, gestiona catálogos financieros y consulta Resumen financiero.',
      perms: {
        createDraft: true,
        submitOrder: true,
        validateOrder: true,
        authorizeOrder: true,
        createRelease: false,
        adjustReal: true,
        validateInvCost: false,
        receiveIngress: false,
        registerPayment: false,
        uploadFiscalDoc: false,
        editSuppliersFin: true,
        editPrices: true,
        viewSummary: true,
        exportReports: true
      }
    },
    solicitante: {
      id: 'solicitante',
      label: 'Solicitante',
      person: 'Armando Lara / Arturo Chaires',
      badge: 'Armando / Chaires · Solicitante',
      summary: 'Crea borradores y los envía a Solicitada, crea releases de órdenes autorizadas y gestiona catálogos de su tipo.',
      perms: {
        createDraft: true,
        submitOrder: true,
        validateOrder: false,
        authorizeOrder: false,
        createRelease: true,
        adjustReal: false,
        validateInvCost: true,
        receiveIngress: false,
        registerPayment: false,
        uploadFiscalDoc: false,
        editSuppliersFin: true,
        editPrices: true,
        viewSummary: false,
        exportReports: false
      }
    },
    almacen: {
      id: 'almacen',
      label: 'Almacén',
      person: 'Operador Inventario',
      badge: 'Almacén · Operador',
      summary: 'Registra Recepción de material (dispara vencimientos automáticos en CXP) e Ingresos PEPS. Solo lectura en órdenes.',
      perms: {
        createDraft: false,
        submitOrder: false,
        validateOrder: false,
        authorizeOrder: false,
        createRelease: false,
        adjustReal: false,
        validateInvCost: false,
        receiveIngress: true,
        registerPayment: false,
        uploadFiscalDoc: false,
        editSuppliersFin: false,
        editPrices: false,
        viewSummary: false,
        exportReports: false
      }
    }
  };

  function isoOffset(days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function addDays(isoStr, days) {
    if (!isoStr) return '';
    const d = new Date(isoStr + 'T12:00:00');
    if (isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + Number(days || 0));
    return d.toISOString().slice(0, 10);
  }

  function diffDaysFromToday(isoStr) {
    if (!isoStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(isoStr + 'T00:00:00');
    if (isNaN(target.getTime())) return null;
    return Math.round((target - today) / 86400000);
  }

  function nowStamp() {
    const d = new Date();
    return d.toISOString().slice(0, 10) + ' ' + d.toTimeString().slice(0, 5);
  }

  function moneyFmt(amount, currency) {
    const cur = currency || 'MXN';
    const sym = cur === 'EUR' ? '€' : cur === 'CNY' ? '¥' : '$';
    const val = Number(amount || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return `${sym}${val}`;
  }

  function buildSeedState() {
    return {
      // Enriquecimiento de proveedores (por nombre o taxId)
      supplierMeta: {
        'LIYUN TRANSMISSION PARTS': {
          commercialName: 'Liyun Transmission',
          legalName: 'LIYUN TRANSMISSION PARTS CO., LTD.',
          defaultCurrency: 'USD',
          paymentCondition: 'Anticipo + saldo',
          creditDays: 30,
          advancePct: 30,
          dueBase: 'Recepción',
          contact: 'Kevin Zhou',
          phone: '+86 574 8812 9041',
          paymentEmail: 'ar@liyun-parts.cn',
          address: 'Ningbo Free Trade Zone, Zhejiang, China',
          bankClabe: 'SWIFT: BKCHCNBJ92A · Acct 3890-4410-982',
          notes: '30% anticipo contra proforma, 70% a 30 días de recepción.'
        },
        'STUNT MÉXICO S.A.': {
          commercialName: 'Stunt México',
          legalName: 'STUNT MÉXICO LUBRICANTES S.A. DE C.V.',
          defaultCurrency: 'MXN',
          paymentCondition: 'Crédito',
          creditDays: 15,
          advancePct: 0,
          dueBase: 'Factura',
          contact: 'Mariana Gómez',
          phone: '33 3612 8840',
          paymentEmail: 'cobranza@stuntmexico.mx',
          address: 'Av. Lázaro Cárdenas 2410, Guadalajara, Jal.',
          bankClabe: 'BBVA · CLABE 012320001948271645',
          notes: 'Crédito 15 días fecha factura.'
        },
        'POWERSTAR AUTO': {
          commercialName: 'Powerstar Auto',
          legalName: 'POWERSTAR AUTOMOTIVE INDUSTRIAL LTD.',
          defaultCurrency: 'USD',
          paymentCondition: 'Anticipo + saldo',
          creditDays: 0,
          advancePct: 50,
          dueBase: 'Emisión',
          contact: 'Linda Chen',
          phone: '+86 20 8754 2219',
          paymentEmail: 'finance@powerstar-auto.com',
          address: 'Guangzhou Baiyun District, China',
          bankClabe: 'SWIFT: ICBKCNBJGDG · Acct 4401-8892-110',
          notes: '50% anticipo T/T al emitir OC, 50% antes de embarque.'
        },
        'AGENCIA ADUANAL DEL PACÍFICO': {
          commercialName: 'Aduanal Pacífico',
          legalName: 'SERVICIOS ADUANALES DEL PACÍFICO S.C.',
          defaultCurrency: 'MXN',
          paymentCondition: 'Crédito',
          creditDays: 10,
          advancePct: 0,
          dueBase: 'Factura',
          contact: 'Lic. Roberto Salinas',
          phone: '314 332 4510',
          paymentEmail: 'cuentas@aduanalpacifico.mx',
          address: 'Manzanillo, Colima',
          bankClabe: 'Banorte · CLABE 072090004512389012',
          notes: 'Honorarios y cuenta de gastos aduanales Manzanillo.'
        },
        'PAQUETEXPRESS LOGÍSTICA': {
          commercialName: 'Paquetexpress',
          legalName: 'PAQUETERÍA Y MENSAJERÍA EN MOVIMIENTO S.A. DE C.V.',
          defaultCurrency: 'MXN',
          paymentCondition: 'Crédito',
          creditDays: 30,
          advancePct: 0,
          dueBase: 'Factura',
          contact: 'Ejecutivo Cuenta Corporativa',
          phone: '800 821 0208',
          paymentEmail: 'facturacion@paquetexpress.com.mx',
          address: 'Guadalajara, Jalisco',
          bankClabe: 'Santander · CLABE 014320655012948371',
          notes: 'Fletes nacionales consolidados.'
        },
        'OFFICE DEPOT MÉXICO': {
          commercialName: 'Office Depot',
          legalName: 'OFFICE DEPOT DE MÉXICO S.A. DE C.V.',
          defaultCurrency: 'MXN',
          paymentCondition: 'Tarjeta',
          creditDays: 0,
          advancePct: 0,
          dueBase: 'Emisión',
          contact: 'Ventas Empresas',
          phone: '33 3880 1200',
          paymentEmail: 'empresas@officedepot.com.mx',
          address: 'Zapopan, Jalisco',
          bankClabe: 'Tarjeta Corporativa OMOVA *4821',
          notes: 'Papelería, etiquetas térmicas y consumibles de almacén.'
        }
      },

      // Proveedores adicionales propios del módulo Finanzas (indirectos / servicios)
      extraSuppliers: [
        { id: 901, taxId: 'SAP081120K91', name: 'AGENCIA ADUANAL DEL PACÍFICO', origin: 'Nacional', terms: 'Crédito 10 días', active: true },
        { id: 902, taxId: 'PMM980512R44', name: 'PAQUETEXPRESS LOGÍSTICA', origin: 'Nacional', terms: 'Crédito 30 días', active: true },
        { id: 903, taxId: 'ODM950324V2A', name: 'OFFICE DEPOT MÉXICO', origin: 'Nacional', terms: 'Tarjeta', active: true }
      ],

      // Enriquecimiento de Números de importación
      importMeta: {
        '6TH': {
          originCountry: 'China',
          incoterm: 'FOB Ningbo',
          customsBroker: 'AGENCIA ADUANAL DEL PACÍFICO',
          exchangeRateMxn: 19.85,
          estimatedCustomsMxn: 48500,
          transportDetail: 'Contenedor 20ft vía Manzanillo · ETA confirmada · Despacho verde.'
        },
        '3RD': {
          originCountry: 'China',
          incoterm: 'CIF Manzanillo',
          customsBroker: 'AGENCIA ADUANAL DEL PACÍFICO',
          exchangeRateMxn: 19.60,
          estimatedCustomsMxn: 32000,
          transportDetail: 'Carga consolidada LCL · Revisión previa completada.'
        }
      },

      // Enriquecimiento de Números de parte
      partMeta: {
        'OMF-006': { purchaseCategory: 'Importación', ivaRate: 0, hasBoxLiters: false, litersPerBox: null },
        'OMJ-011': { purchaseCategory: 'Importación', ivaRate: 0, hasBoxLiters: false, litersPerBox: null },
        'OMC-004': { purchaseCategory: 'Importación', ivaRate: 0, hasBoxLiters: false, litersPerBox: null },
        'OMA-001': { purchaseCategory: 'Material directo', ivaRate: 16, hasBoxLiters: true, litersPerBox: 12 },
        'OMAC-DRV-CVT': { purchaseCategory: 'Material directo', ivaRate: 16, hasBoxLiters: true, litersPerBox: 12 },
        'OMOR-002': { purchaseCategory: 'Importación', ivaRate: 0, hasBoxLiters: false, litersPerBox: null },
        'OMSL-001': { purchaseCategory: 'Material directo', ivaRate: 16, hasBoxLiters: false, litersPerBox: null },
        'OMSTK-01': { purchaseCategory: 'Material indirecto', ivaRate: 16, hasBoxLiters: false, litersPerBox: null }
      },

      // Enriquecimiento financiero de Órdenes de Compra (Inventario) por folio OC
      orderMeta: {
        'OC-000001': {
          orderType: 'Importación',
          area: 'Compras / Importaciones',
          requester: 'Armando Lara',
          currency: 'USD',
          exchangeRateMxn: 19.85,
          issueDate: isoOffset(-38),
          invoiceDate: isoOffset(-32),
          receivedDate: isoOffset(-24),
          etaDate: isoOffset(-25),
          paymentCondition: 'Anticipo + saldo',
          creditDays: 30,
          advancePct: 30,
          dueBase: 'Recepción',
          discountPct: 0,
          ivaRate: 0,
          shippingCost: 420,
          otherCosts: 110,
          importNumber: '6TH',
          incoterm: 'FOB Ningbo',
          opStatus: 'Recibida',
          linkedOp: 'OP-000001',
          payments: [
            { id: 'PAY-101', date: isoOffset(-37), amount: 850.00, method: 'Transferencia USD', reference: 'WIRE-LIYUN-30P', type: 'Anticipo', proof: 'comprobante_wire_850.pdf', by: 'Perla Morales' },
            { id: 'PAY-102', date: isoOffset(-5), amount: 1150.00, method: 'Transferencia USD', reference: 'WIRE-LIYUN-SALDO', type: 'Parcial', proof: 'comprobante_wire_1150.pdf', by: 'Perla Morales' }
          ],
          documents: [
            { id: 'DOC-101', name: 'OC-000001_firmada.pdf', tag: 'Orden firmada', date: isoOffset(-38), by: 'Omar Montoya', size: '420 KB' },
            { id: 'DOC-102', name: 'PROFORMA_LIYUN_6TH.pdf', tag: 'Proforma', date: isoOffset(-37), by: 'Armando Lara', size: '612 KB' },
            { id: 'DOC-103', name: 'PEDIMENTO_261618616003697.pdf', tag: 'Pedimento', date: isoOffset(-25), by: 'Perla Morales', size: '1.8 MB' }
          ],
          logs: [
            { date: isoOffset(-38) + ' 09:15', user: 'Armando Lara', action: 'Creó orden OC-000001 (Importación · 6TH) en Borrador y envió a Solicitada.' },
            { date: isoOffset(-38) + ' 11:40', user: 'Perla Morales', action: 'Validó condiciones de pago (30% anticipo + 30 días recepción).' },
            { date: isoOffset(-37) + ' 10:05', user: 'Omar Montoya', action: 'Autorizó OC-000001. Nace compromiso en Cuentas por pagar.' },
            { date: isoOffset(-37) + ' 13:20', user: 'Perla Morales', action: 'Registró anticipo de $850.00 USD (WIRE-LIYUN-30P).' },
            { date: isoOffset(-24) + ' 16:10', user: 'Almacén', action: 'Confirmó recepción de material (REL-000001). Fecha base actualizada → vencimiento recalculado.' }
          ]
        },
        'OC-000002': {
          orderType: 'Material directo',
          area: 'Compras / Inventario',
          requester: 'Armando Lara',
          currency: 'MXN',
          exchangeRateMxn: 1,
          issueDate: isoOffset(-18),
          invoiceDate: isoOffset(-12),
          receivedDate: isoOffset(-10),
          etaDate: isoOffset(-10),
          paymentCondition: 'Crédito',
          creditDays: 15,
          advancePct: 0,
          dueBase: 'Factura',
          discountPct: 2,
          ivaRate: 16,
          shippingCost: 0,
          otherCosts: 0,
          importNumber: '',
          incoterm: '',
          opStatus: 'Recepción parcial',
          linkedOp: 'OP-000002',
          payments: [
            { id: 'PAY-201', date: isoOffset(-4), amount: 25000.00, method: 'SPEI BBVA', reference: 'SPEI-882910', type: 'Parcial', proof: 'spei_stunt_25000.pdf', by: 'Perla Morales' }
          ],
          documents: [
            { id: 'DOC-201', name: 'F-STUNT-44102.pdf', tag: 'Factura PDF/XML', date: isoOffset(-12), by: 'Perla Morales', size: '310 KB' },
            { id: 'DOC-202', name: 'F-STUNT-44102.xml', tag: 'Factura PDF/XML', date: isoOffset(-12), by: 'Perla Morales', size: '24 KB' }
          ],
          logs: [
            { date: isoOffset(-18) + ' 10:12', user: 'Armando Lara', action: 'Creó orden OC-000002 (Material directo · STUNT MÉXICO).' },
            { date: isoOffset(-17) + ' 12:30', user: 'Perla Morales', action: 'Autorizó orden OC-000002. Compromiso activo en CXP.' },
            { date: isoOffset(-4) + ' 15:45', user: 'Perla Morales', action: 'Registró pago parcial de $25,000.00 MXN (SPEI-882910).' }
          ]
        }
      },

      // Órdenes de inventario extra propias del prototipo v2 (para ver todo el ciclo: Borrador, Solicitada, En validación, Autorizada, Vencida)
      extraInvOrders: [
        {
          id: 9101,
          oc: 'OC-000054',
          op: '',
          supplier: 'STUNT MÉXICO S.A.',
          supplierOrigin: 'Nacional',
          owner: 'MOVO9710209P9',
          status: 'PREAUTORIZADA',
          notes: 'Reposición mensual aceite CVT NS-2/NS-3 (20 cajas x 12L)',
          closedReason: '',
          lines: [
            { np: 'OMA-001', authorized: 240, costMxn: 132.0, ordered: 0, closedShort: 0, boxCount: 20, litersPerBox: 12 }
          ],
          meta: {
            orderType: 'Material directo',
            area: 'Compras / Inventario',
            requester: 'Armando Lara',
            currency: 'MXN',
            exchangeRateMxn: 1,
            issueDate: isoOffset(-2),
            invoiceDate: '',
            receivedDate: '',
            etaDate: isoOffset(5),
            paymentCondition: 'Crédito',
            creditDays: 15,
            advancePct: 0,
            dueBase: 'Factura',
            discountPct: 0,
            ivaRate: 16,
            shippingCost: 450,
            otherCosts: 0,
            importNumber: '',
            incoterm: '',
            opStatus: 'En validación',
            linkedOp: '',
            payments: [],
            documents: [
              { id: 'DOC-5401', name: 'COT-STUNT-2026-88.pdf', tag: 'Cotización', date: isoOffset(-2), by: 'Armando Lara', size: '215 KB' }
            ],
            logs: [
              { date: isoOffset(-2) + ' 11:05', user: 'Armando Lara', action: 'Creó borrador OC-000054 y lo envió a Solicitada.' },
              { date: isoOffset(-1) + ' 09:40', user: 'Perla Morales', action: 'Pasó OC-000054 a En validación.' }
            ]
          }
        },
        {
          id: 9102,
          oc: 'OC-000055',
          op: '',
          supplier: 'POWERSTAR AUTO',
          supplierOrigin: 'Internacional',
          owner: 'MOVO9710209P9',
          status: 'PREAUTORIZADA',
          notes: 'Importación filtros y solenoides JF011E (7TH preliminar)',
          closedReason: '',
          lines: [
            { np: 'OMF-006', authorized: 150, costMxn: 3.35, ordered: 0, closedShort: 0 },
            { np: 'OMSL-001', authorized: 40, costMxn: 31.5, ordered: 0, closedShort: 0 }
          ],
          meta: {
            orderType: 'Importación',
            area: 'Compras / Importaciones',
            requester: 'Armando Lara',
            currency: 'USD',
            exchangeRateMxn: 19.90,
            issueDate: isoOffset(-1),
            invoiceDate: '',
            receivedDate: '',
            etaDate: isoOffset(35),
            paymentCondition: 'Anticipo + saldo',
            creditDays: 0,
            advancePct: 50,
            dueBase: 'Emisión',
            discountPct: 0,
            ivaRate: 0,
            shippingCost: 280,
            otherCosts: 95,
            importNumber: '3RD',
            incoterm: 'CIF Manzanillo',
            opStatus: 'Solicitada',
            linkedOp: '',
            payments: [],
            documents: [
              { id: 'DOC-5501', name: 'PI-POWERSTAR-9921.pdf', tag: 'Proforma', date: isoOffset(-1), by: 'Armando Lara', size: '510 KB' }
            ],
            logs: [
              { date: isoOffset(-1) + ' 16:20', user: 'Armando Lara', action: 'Creó solicitud OC-000055 (USD) y la pasó a Solicitada.' }
            ]
          }
        },
        {
          id: 9103,
          oc: 'OC-000056',
          op: '',
          supplier: 'STUNT MÉXICO S.A.',
          supplierOrigin: 'Nacional',
          owner: 'MOVO9710209P9',
          status: 'PREAUTORIZADA',
          notes: 'Borrador de prueba Afinazone (sin compromiso financiero aún)',
          closedReason: '',
          lines: [
            { np: 'OMAC-DRV-CVT', authorized: 120, costMxn: 118.0, ordered: 0, closedShort: 0, boxCount: 10, litersPerBox: 12 }
          ],
          meta: {
            orderType: 'Material directo',
            area: 'Compras / Afinazone',
            requester: 'Armando Lara',
            currency: 'MXN',
            exchangeRateMxn: 1,
            issueDate: isoOffset(0),
            invoiceDate: '',
            receivedDate: '',
            etaDate: isoOffset(12),
            paymentCondition: 'Crédito',
            creditDays: 15,
            advancePct: 0,
            dueBase: 'Factura',
            discountPct: 0,
            ivaRate: 16,
            shippingCost: 0,
            otherCosts: 0,
            importNumber: '',
            incoterm: '',
            opStatus: 'Borrador',
            linkedOp: '',
            payments: [],
            documents: [],
            logs: [
              { date: isoOffset(0) + ' 08:30', user: 'Armando Lara', action: 'Creó borrador OC-000056.' }
            ]
          }
        }
      ],

      // Órdenes de pago y gastos (Material indirecto, Órdenes de pago, Compras extraordinarias)
      expenseOrders: [
        {
          id: 'EXP-1',
          folio: 'ODP-000012',
          category: 'Órdenes de pago',
          supplier: 'AGENCIA ADUANAL DEL PACÍFICO',
          owner: 'MOVO9710209P9',
          area: 'Importaciones',
          requester: 'Perla Morales',
          currency: 'MXN',
          exchangeRateMxn: 1,
          issueDate: isoOffset(-15),
          invoiceDate: isoOffset(-14),
          receivedDate: isoOffset(-14),
          paymentCondition: 'Crédito',
          creditDays: 10,
          advancePct: 0,
          dueBase: 'Factura',
          linkedImport: '6TH',
          linkedOc: 'OC-000001',
          opStatus: 'Autorizada',
          notes: 'Cuenta de gastos aduanales, maniobras y honorarios despacho 6TH',
          items: [
            { concept: 'Honorarios despacho aduanal pedimento 261618616003697', qty: 1, unitPrice: 18500, ivaRate: 16 },
            { concept: 'Maniobras puerto Manzanillo y almacenaje', qty: 1, unitPrice: 24200, ivaRate: 16 }
          ],
          payments: [],
          documents: [
            { id: 'DOC-E1', name: 'CTA-GASTOS-6TH.pdf', tag: 'Factura PDF/XML', date: isoOffset(-14), by: 'Perla Morales', size: '780 KB' }
          ],
          logs: [
            { date: isoOffset(-15) + ' 12:00', user: 'Perla Morales', action: 'Creó ODP-000012 vinculada a importación 6TH.' },
            { date: isoOffset(-14) + ' 14:15', user: 'Omar Montoya', action: 'Autorizó ODP-000012. Compromiso en CXP.' }
          ]
        },
        {
          id: 'EXP-2',
          folio: 'ODP-000013',
          category: 'Órdenes de pago',
          supplier: 'PAQUETEXPRESS LOGÍSTICA',
          owner: 'MOVO9710209P9',
          area: 'Logística / Almacén',
          requester: 'Arturo Chaires',
          currency: 'MXN',
          exchangeRateMxn: 1,
          issueDate: isoOffset(-25),
          invoiceDate: isoOffset(-24),
          receivedDate: isoOffset(-24),
          paymentCondition: 'Crédito',
          creditDays: 30,
          advancePct: 0,
          dueBase: 'Factura',
          linkedImport: '',
          linkedOc: '',
          opStatus: 'Autorizada',
          notes: 'Fletes nacionales quincena anterior (envíos a Full y clientes)',
          items: [
            { concept: 'Guías y fletes consolidados Guadalajara - CDMX', qty: 1, unitPrice: 14800, ivaRate: 16 }
          ],
          payments: [],
          documents: [
            { id: 'DOC-E2', name: 'FAC-PAQ-99210.pdf', tag: 'Factura PDF/XML', date: isoOffset(-24), by: 'Perla Morales', size: '245 KB' }
          ],
          logs: [
            { date: isoOffset(-25) + ' 10:00', user: 'Arturo Chaires', action: 'Solicitó ODP-000013.' },
            { date: isoOffset(-24) + ' 11:30', user: 'Perla Morales', action: 'Autorizó ODP-000013.' }
          ]
        },
        {
          id: 'EXP-3',
          folio: 'IND-000008',
          category: 'Material indirecto',
          supplier: 'OFFICE DEPOT MÉXICO',
          owner: 'MOVO9710209P9',
          area: 'Almacén / Empaque',
          requester: 'Arturo Chaires',
          currency: 'MXN',
          exchangeRateMxn: 1,
          issueDate: isoOffset(-8),
          invoiceDate: isoOffset(-8),
          receivedDate: isoOffset(-7),
          paymentCondition: 'Tarjeta',
          creditDays: 0,
          advancePct: 0,
          dueBase: 'Emisión',
          linkedImport: '',
          linkedOc: '',
          opStatus: 'Recibida',
          notes: 'Etiquetas térmicas 4x6, cinta canela y rollos de burbuja',
          items: [
            { concept: 'Rollos etiqueta térmica 4x6 (caja 12)', qty: 4, unitPrice: 890, ivaRate: 16 },
            { concept: 'Cinta empaque transparente (paquete 36)', qty: 3, unitPrice: 640, ivaRate: 16 }
          ],
          payments: [
            { id: 'PAY-E3', date: isoOffset(-8), amount: 6356.80, method: 'Tarjeta Corporativa *4821', reference: 'AUTH-99104', type: 'Liquidación', proof: 'ticket_od_99104.jpg', by: 'Perla Morales' }
          ],
          documents: [
            { id: 'DOC-E3', name: 'FAC-OD-55812.pdf', tag: 'Factura PDF/XML', date: isoOffset(-8), by: 'Perla Morales', size: '190 KB' }
          ],
          logs: [
            { date: isoOffset(-8) + ' 09:20', user: 'Arturo Chaires', action: 'Creó solicitud IND-000008 (Material indirecto).' },
            { date: isoOffset(-8) + ' 10:00', user: 'Perla Morales', action: 'Autorizó y liquidó con tarjeta corporativa.' }
          ]
        },
        {
          id: 'EXP-4',
          folio: 'EXT-000004',
          category: 'Compras extraordinarias',
          supplier: 'OFFICE DEPOT MÉXICO',
          owner: 'MOVO9710209P9',
          area: 'Operaciones',
          requester: 'Arturo Chaires',
          currency: 'MXN',
          exchangeRateMxn: 1,
          issueDate: isoOffset(-3),
          invoiceDate: isoOffset(-2),
          receivedDate: '',
          paymentCondition: 'Crédito',
          creditDays: 35,
          advancePct: 0,
          dueBase: 'Factura',
          linkedImport: '',
          linkedOc: '',
          opStatus: 'Autorizada',
          notes: 'Estación de cómputo e impresora Zebra para nueva mesa de surtido',
          items: [
            { concept: 'Impresora térmica Zebra ZD220', qty: 2, unitPrice: 5400, ivaRate: 16 },
            { concept: 'Escáner código de barras inalámbrico 2D', qty: 2, unitPrice: 2850, ivaRate: 16 }
          ],
          payments: [],
          documents: [
            { id: 'DOC-E4', name: 'COT-ZEBRA-2026.pdf', tag: 'Cotización', date: isoOffset(-3), by: 'Arturo Chaires', size: '410 KB' }
          ],
          logs: [
            { date: isoOffset(-3) + ' 13:10', user: 'Arturo Chaires', action: 'Creó compra extraordinaria EXT-000004.' },
            { date: isoOffset(-2) + ' 17:05', user: 'Omar Montoya', action: 'Autorizó EXT-000004.' }
          ]
        },
        {
          id: 'EXP-5',
          folio: 'IND-000009',
          category: 'Material indirecto',
          supplier: 'PAQUETEXPRESS LOGÍSTICA',
          owner: 'MOVO9710209P9',
          area: 'Almacén / Empaque',
          requester: 'Arturo Chaires',
          currency: 'MXN',
          exchangeRateMxn: 1,
          issueDate: isoOffset(0),
          invoiceDate: '',
          receivedDate: '',
          paymentCondition: 'Crédito',
          creditDays: 30,
          advancePct: 0,
          dueBase: 'Factura',
          linkedImport: '',
          linkedOc: '',
          opStatus: 'Solicitada',
          notes: 'Cajas corrugadas doble pared para kits OCF (pendiente validación)',
          items: [
            { concept: 'Caja corrugada 40x30x25 doble pared (paq. 100)', qty: 5, unitPrice: 1450, ivaRate: 16 }
          ],
          payments: [],
          documents: [],
          logs: [
            { date: isoOffset(0) + ' 09:00', user: 'Arturo Chaires', action: 'Creó IND-000009 y la envió a Solicitada.' }
          ]
        }
      ],

      // Historial de vigencias de precios (nunca se sobreescribe)
      priceHistory: [
        { id: 'PR-1', np: 'OMA-001', supplierPart: 'ST-CVT-946', supplier: 'STUNT MÉXICO S.A.', priceExVat: 135.00, currency: 'MXN', presentation: 'Caja (12 L)', litersPerBox: 12, validFrom: isoOffset(-90), registeredBy: 'Armando Lara' },
        { id: 'PR-2', np: 'OMA-001', supplierPart: 'ST-CVT-946', supplier: 'STUNT MÉXICO S.A.', priceExVat: 132.00, currency: 'MXN', presentation: 'Caja (12 L)', litersPerBox: 12, validFrom: isoOffset(-12), registeredBy: 'Perla Morales' },
        { id: 'PR-3', np: 'OMA-001', supplierPart: 'LY-CVT-1L', supplier: 'LIYUN TRANSMISSION PARTS', priceExVat: 141.50, currency: 'MXN', presentation: 'Caja (12 L)', litersPerBox: 12, validFrom: isoOffset(-20), registeredBy: 'Armando Lara' },
        { id: 'PR-4', np: 'OMF-006', supplierPart: 'LY-31726-1XF', supplier: 'LIYUN TRANSMISSION PARTS', priceExVat: 3.45, currency: 'USD', presentation: 'Pieza', litersPerBox: null, validFrom: isoOffset(-45), registeredBy: 'Armando Lara' },
        { id: 'PR-5', np: 'OMF-006', supplierPart: 'PS-JF011-FLT', supplier: 'POWERSTAR AUTO', priceExVat: 3.35, currency: 'USD', presentation: 'Pieza', litersPerBox: null, validFrom: isoOffset(-10), registeredBy: 'Armando Lara' },
        { id: 'PR-6', np: 'OMJ-011', supplierPart: 'LY-31397-1XF', supplier: 'LIYUN TRANSMISSION PARTS', priceExVat: 2.48, currency: 'USD', presentation: 'Pieza', litersPerBox: null, validFrom: isoOffset(-40), registeredBy: 'Armando Lara' },
        { id: 'PR-7', np: 'OMJ-011', supplierPart: 'PS-JF011-GSK', supplier: 'POWERSTAR AUTO', priceExVat: 2.60, currency: 'USD', presentation: 'Pieza', litersPerBox: null, validFrom: isoOffset(-15), registeredBy: 'Perla Morales' },
        { id: 'PR-8', np: 'OMSL-001', supplierPart: 'ST-SOL-JF011', supplier: 'STUNT MÉXICO S.A.', priceExVat: 690.00, currency: 'MXN', presentation: 'Kit', litersPerBox: null, validFrom: isoOffset(-30), registeredBy: 'Armando Lara' },
        { id: 'PR-9', np: 'OMSL-001', supplierPart: 'PS-SOL-01', supplier: 'POWERSTAR AUTO', priceExVat: 31.50, currency: 'USD', presentation: 'Kit', litersPerBox: null, validFrom: isoOffset(-14), registeredBy: 'Armando Lara' },
        { id: 'PR-10', np: 'OMC-004', supplierPart: 'LY-31728-1XF', supplier: 'LIYUN TRANSMISSION PARTS', priceExVat: 5.65, currency: 'USD', presentation: 'Pieza', litersPerBox: null, validFrom: isoOffset(-35), registeredBy: 'Armando Lara' }
      ],

      // Contadores de folios
      seq: { oc: 57, op: 12, odp: 14, ind: 10, ext: 5, pay: 300, doc: 600, pr: 20 }
    };
  }

  let state = null;
  let activeRole = 'finanzas';
  const listeners = [];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // Lo guardado antes usaba otro nombre de estado y una empresa que no existe en línea
      const saved = raw && raw.split('"ABIERTA"').join('"PREAUTORIZADA"').split('AAU190722QM4').join('MOVO9710209P9').split('AFZ210415ABC').join('MOVO9710209P9');
      state = saved ? JSON.parse(saved) : buildSeedState();
    } catch (e) {
      state = buildSeedState();
    }
    [...(state.extraInvOrders || []).map((o) => o.meta), ...Object.values(state.orderMeta || {}), ...(state.expenseOrders || [])]
      .forEach((m) => { if (m && m.opStatus === 'Enviada') m.opStatus = 'Enviada al proveedor'; });
    try {
      const r = localStorage.getItem(ROLE_KEY);
      if (r && ROLES[r]) activeRole = r;
    } catch (e) {}
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
    listeners.forEach((fn) => {
      try { fn(state); } catch (e) {}
    });
  }

  function subscribe(fn) {
    listeners.push(fn);
  }

  function resetAll() {
    state = buildSeedState();
    saveState();
  }

  function getRole() {
    const base = ROLES[activeRole] || ROLES.finanzas;
    // En el prototipo principal manda el rol activo de Capa 2
    const hub = global.HubRoles && HubRoles.purchaseProfile && HubRoles.purchaseProfile();
    return hub ? { ...base, ...hub } : base;
  }

  function setRole(roleId) {
    if (!ROLES[roleId]) return;
    activeRole = roleId;
    try { localStorage.setItem(ROLE_KEY, roleId); } catch (e) {}
    listeners.forEach((fn) => {
      try { fn(state); } catch (e) {}
    });
  }

  function can(permKey) {
    const r = getRole();
    return !!(r && r.perms && r.perms[permKey]);
  }

  // Obtener lista combinada de proveedores (HubDB + extraSuppliers)
  function getAllSuppliers(db) {
    const base = (db && db.derived && db.derived.suppliers) || [];
    const seen = new Set(base.map((s) => s.name));
    const extras = (state.extraSuppliers || []).filter((s) => !seen.has(s.name));
    return [...base, ...extras].map((s) => ({
      ...s,
      fin: state.supplierMeta[s.name] || {
        commercialName: s.name,
        legalName: s.name,
        defaultCurrency: s.origin === 'Internacional' ? 'USD' : 'MXN',
        paymentCondition: /contado/i.test(s.terms || '') ? 'Contado' : 'Crédito',
        creditDays: /30/.test(s.terms || '') ? 30 : /15/.test(s.terms || '') ? 15 : 0,
        advancePct: /anticipo/i.test(s.terms || '') ? 30 : 0,
        dueBase: 'Factura',
        contact: '',
        phone: '',
        paymentEmail: '',
        address: '',
        bankClabe: '',
        notes: s.terms || ''
      }
    }));
  }

  function getImportMeta(number) {
    return (
      state.importMeta[number] || {
        originCountry: 'China',
        incoterm: 'FOB',
        customsBroker: 'AGENCIA ADUANAL DEL PACÍFICO',
        exchangeRateMxn: 19.85,
        estimatedCustomsMxn: 0,
        transportDetail: ''
      }
    );
  }

  function getPartMeta(np) {
    return (
      state.partMeta[np] || {
        purchaseCategory: 'Material directo',
        ivaRate: 16,
        hasBoxLiters: false,
        litersPerBox: null
      }
    );
  }

  // Precio vigente más reciente por (np, supplier)
  function getLatestPrice(np, supplier) {
    const matches = (state.priceHistory || []).filter(
      (p) => p.np === np && (!supplier || p.supplier === supplier)
    );
    if (!matches.length) return null;
    matches.sort((a, b) => String(b.validFrom).localeCompare(String(a.validFrom)));
    return matches[0];
  }

  function getLatestPricesByPart(np) {
    const bySup = {};
    (state.priceHistory || [])
      .filter((p) => p.np === np)
      .forEach((p) => {
        if (!bySup[p.supplier] || String(p.validFrom) >= String(bySup[p.supplier].validFrom)) {
          bySup[p.supplier] = p;
        }
      });
    return Object.values(bySup);
  }

  // Calcular totales y estatus financiero de una orden unificada
  function computeOrderFinancials(rec) {
    const committedStatuses = ['Autorizada', 'Enviada al proveedor', 'Pendiente de recepción', 'Recepción parcial', 'Recibida'];
    const isCommitted = committedStatuses.includes(rec.opStatus);
    const paid = (rec.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);
    const total = Number(rec.total || 0);
    const balance = Math.max(0, +(total - paid).toFixed(2));

    // Fecha base para vencimiento
    let baseDate = '';
    if (rec.dueBase === 'Emisión') baseDate = rec.issueDate;
    else if (rec.dueBase === 'Factura') baseDate = rec.invoiceDate;
    else if (rec.dueBase === 'Recepción') baseDate = rec.receivedDate;
    else baseDate = rec.otherBaseDate || rec.issueDate;

    const dueDate = baseDate ? addDays(baseDate, rec.creditDays || 0) : '';
    const daysLeft = dueDate ? diffDaysFromToday(dueDate) : null;

    let finStatus = 'Sin compromiso';
    let finClass = 'cxp-sin';
    if (!isCommitted) {
      finStatus = 'Sin compromiso';
      finClass = 'cxp-sin';
    } else if (balance <= 0.01 && total > 0) {
      finStatus = 'Liquidado';
      finClass = 'cxp-liquidado';
    } else if (!dueDate) {
      finStatus = paid > 0 ? 'Pago parcial' : 'Sin vencimiento';
      finClass = paid > 0 ? 'cxp-parcial' : 'cxp-sin-venc';
    } else if (daysLeft < 0) {
      finStatus = 'Vencido';
      finClass = 'cxp-vencido';
    } else if (daysLeft <= 7) {
      finStatus = 'Próximo a vencer';
      finClass = 'cxp-proximo';
    } else if (paid > 0) {
      finStatus = 'Pago parcial';
      finClass = 'cxp-parcial';
    } else {
      finStatus = 'Pendiente de pago';
      finClass = 'cxp-pendiente';
    }

    // Bucket de previsión para CXP (solo compromisos con saldo pendiente)
    let bucket = null;
    if (isCommitted && balance > 0.01 && dueDate) {
      const today = new Date();
      const dTarget = new Date(dueDate + 'T12:00:00');
      if (daysLeft < 0) bucket = 'vencido';
      else if (daysLeft <= 7) bucket = 'proximos_7';
      else if (dTarget.getFullYear() === today.getFullYear() && dTarget.getMonth() === today.getMonth()) bucket = 'este_mes';
      else bucket = 'proximo_mes';
    }

    return { isCommitted, paid, total, balance, baseDate, dueDate, daysLeft, finStatus, finClass, bucket };
  }

  // --- Planeado vs. real ---
  // El planeado se congela antes del primer cambio a una orden autorizada; el real es el último ajuste.
  function getAdjust(folio) {
    return (state.adjustments || {})[folio] || null;
  }

  function computeTotals(lines, meta, extras) {
    const subtotalRaw = lines.reduce((s, l) => s + l.lineSubtotal, 0);
    const discountAmt = +(subtotalRaw * (Number(meta.discountPct || 0) / 100)).toFixed(2);
    const afterDiscount = +(subtotalRaw - discountAmt).toFixed(2);
    const ivaAmt = +(afterDiscount * (Number(meta.ivaRate || 0) / 100)).toFixed(2);
    return { subtotalRaw, discountAmt, ivaAmt, total: +(afterDiscount + ivaAmt + extras).toFixed(2) };
  }

  // Demo: fechas de emisión de las órdenes base que no traen fecha.
  const DEMO_ISSUE_OFFSETS = { 'OC-000003': -33, 'OC-000004': -21, 'OC-000005': -52, 'OC-000006': -6 };

  // Normalizar una orden de inventario (de HubDB o extraInvOrders) al formato unificado
  function normalizeInvOrder(o) {
    const hasOrdered = (o.lines || []).some((l) => Number(l.ordered || 0) > 0);
    const meta = o.meta || state.orderMeta[o.oc] || {
      orderType: o.supplierOrigin === 'Internacional' ? 'Importación' : 'Material directo',
      area: 'Compras / Inventario',
      requester: 'Armando Lara',
      currency: o.supplierOrigin === 'Internacional' ? 'USD' : 'MXN',
      exchangeRateMxn: o.supplierOrigin === 'Internacional' ? 19.85 : 1,
      issueDate: o.createdAt || o.latestDate || isoOffset(DEMO_ISSUE_OFFSETS[o.oc] || -10),
      invoiceDate: isoOffset(-8),
      receivedDate: '',
      etaDate: isoOffset(10),
      paymentCondition: 'Crédito',
      creditDays: 30,
      advancePct: 0,
      dueBase: 'Factura',
      discountPct: 0,
      ivaRate: o.supplierOrigin === 'Internacional' ? 0 : 16,
      shippingCost: 0,
      otherCosts: 0,
      importNumber: '',
      incoterm: '',
      opStatus: o.status === 'CONSUMIDA' ? 'Recibida' : o.status === 'CERRADA' ? (hasOrdered ? 'Recibida' : 'Cancelada') : 'Autorizada',
      linkedOp: o.op || '',
      payments: [],
      documents: [],
      logs: []
    };

    // Calcular importes (descontando faltante cerrado closedShort para no cobrar piezas canceladas en CXP)
    const isSeedUsdConversion = o.oc === 'OC-000001' && meta.currency === 'USD';
    const tc = Number(meta.exchangeRateMxn || 19.85);
    const adj = getAdjust(o.oc);
    const last = adj && adj.history[0];
    const lines = (o.lines || []).map((l, i) => {
      const currentCost = isSeedUsdConversion ? +(Number(l.costMxn || 0) / tc).toFixed(2) : Number(l.costMxn || 0);
      const real = last && last.lines[i];
      const planned = adj ? adj.planned.lines[i] : null;
      const authorized = real ? real.qty : Number(l.authorized || 0);
      const unitCost = real ? real.unitCost : currentCost;
      const effectiveQty = Math.max(0, authorized - Number(l.closedShort || 0));
      return {
        ...l,
        authorized,
        effectiveQty,
        unitCost,
        plannedQty: adj ? (planned ? planned.qty : 0) : authorized,
        plannedUnitCost: adj ? (planned ? planned.unitCost : 0) : unitCost,
        lineSubtotal: +(effectiveQty * unitCost).toFixed(2)
      };
    });
    const extras = last ? last.extras : Number(meta.shippingCost || 0) + Number(meta.otherCosts || 0);
    const { subtotalRaw, discountAmt, ivaAmt, total } = computeTotals(lines, meta, extras);

    const unified = {
      source: 'inventario',
      id: o.id,
      folio: o.oc,
      linkedOp: meta.linkedOp || o.op || '',
      category: meta.orderType || 'Material directo',
      supplier: o.supplier,
      supplierOrigin: o.supplierOrigin,
      owner: o.owner,
      area: meta.area || 'Compras',
      requester: meta.requester || 'Armando Lara',
      currency: meta.currency || 'MXN',
      exchangeRateMxn: meta.exchangeRateMxn || 1,
      issueDate: meta.issueDate || isoOffset(-10),
      invoiceDate: meta.invoiceDate || '',
      receivedDate: meta.receivedDate || '',
      etaDate: meta.etaDate || '',
      paymentCondition: meta.paymentCondition || 'Crédito',
      creditDays: Number(meta.creditDays || 0),
      advancePct: Number(meta.advancePct || 0),
      dueBase: meta.dueBase || 'Factura',
      discountPct: Number(meta.discountPct || 0),
      ivaRate: Number(meta.ivaRate || 0),
      shippingCost: last ? extras : Number(meta.shippingCost || 0),
      otherCosts: last ? 0 : Number(meta.otherCosts || 0),
      plannedTotal: adj ? adj.planned.total : total,
      adjustments: adj ? adj.history : [],
      importNumber: meta.importNumber || '',
      incoterm: meta.incoterm || '',
      opStatus: meta.opStatus || 'Autorizada',
      notes: o.notes || '',
      subtotalRaw,
      discountAmt,
      ivaAmt,
      total,
      lines,
      payments: meta.payments || [],
      documents: meta.documents || [],
      logs: meta.logs || [],
      rawOrder: o
    };
    return { ...unified, fin: computeOrderFinancials(unified) };
  }

  function normalizeExpenseOrder(e) {
    const adj = getAdjust(e.folio);
    const last = adj && adj.history[0];
    const items = (e.items || []).map((it, i) => {
      const real = last && last.lines[i];
      const planned = adj ? adj.planned.lines[i] : null;
      const qty = real ? real.qty : Number(it.qty || 1);
      const unitPrice = real ? real.unitCost : Number(it.unitPrice || 0);
      return {
        ...it,
        qty,
        unitPrice,
        plannedQty: adj ? (planned ? planned.qty : 0) : qty,
        plannedUnitCost: adj ? (planned ? planned.unitCost : 0) : unitPrice
      };
    });
    const extras = last ? last.extras : 0;
    const subtotalRaw = items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    const ivaAmt = items.reduce((s, it) => s + it.qty * it.unitPrice * (Number(it.ivaRate || 0) / 100), 0);
    const total = +(subtotalRaw + ivaAmt + extras).toFixed(2);
    const unified = {
      source: 'gastos',
      id: e.id,
      folio: e.folio,
      linkedOp: e.folio.startsWith('ODP-') ? e.folio : '',
      category: e.category,
      supplier: e.supplier,
      owner: e.owner,
      area: e.area || 'Operaciones',
      requester: e.requester || 'Arturo Chaires',
      currency: e.currency || 'MXN',
      exchangeRateMxn: e.exchangeRateMxn || 1,
      issueDate: e.issueDate || isoOffset(0),
      invoiceDate: e.invoiceDate || '',
      receivedDate: e.receivedDate || '',
      etaDate: '',
      paymentCondition: e.paymentCondition || 'Crédito',
      creditDays: Number(e.creditDays || 0),
      advancePct: Number(e.advancePct || 0),
      dueBase: e.dueBase || 'Factura',
      discountPct: 0,
      ivaRate: 16,
      shippingCost: extras,
      otherCosts: 0,
      plannedTotal: adj ? adj.planned.total : total,
      adjustments: adj ? adj.history : [],
      importNumber: e.linkedImport || '',
      linkedOc: e.linkedOc || '',
      incoterm: '',
      opStatus: e.opStatus || 'Borrador',
      notes: e.notes || '',
      subtotalRaw: +subtotalRaw.toFixed(2),
      discountAmt: 0,
      ivaAmt: +ivaAmt.toFixed(2),
      total,
      items,
      payments: e.payments || [],
      documents: e.documents || [],
      logs: e.logs || [],
      rawExpense: e
    };
    return { ...unified, fin: computeOrderFinancials(unified) };
  }

  function getAllInvOrders(db) {
    const base = (db && db.derived && db.derived.ordenes) || [];
    const seen = new Set(base.map((o) => o.oc));
    const extras = (state.extraInvOrders || []).filter((o) => !seen.has(o.oc));
    return [...base, ...extras].map(normalizeInvOrder);
  }

  function getAllExpenseOrders() {
    return (state.expenseOrders || []).map(normalizeExpenseOrder);
  }

  function getAllUnifiedOrders(db) {
    return [...getAllInvOrders(db), ...getAllExpenseOrders()];
  }

  function findUnifiedByFolio(db, folio) {
    return getAllUnifiedOrders(db).find((x) => x.folio === folio) || null;
  }

  // Asegurar que existe un objeto mutable de meta para cualquier folio
  function getMutableTarget(folio) {
    const exp = (state.expenseOrders || []).find((e) => e.folio === folio);
    if (exp) return { kind: 'expense', obj: exp, meta: exp };
    const extInv = (state.extraInvOrders || []).find((o) => o.oc === folio);
    if (extInv) return { kind: 'extraInv', obj: extInv, meta: extInv.meta };
    if (!state.orderMeta[folio]) {
      state.orderMeta[folio] = {
        orderType: 'Material directo',
        area: 'Compras / Inventario',
        requester: 'Armando Lara',
        currency: 'MXN',
        exchangeRateMxn: 1,
        issueDate: isoOffset(0),
        invoiceDate: '',
        receivedDate: '',
        etaDate: '',
        paymentCondition: 'Crédito',
        creditDays: 30,
        advancePct: 0,
        dueBase: 'Factura',
        discountPct: 0,
        ivaRate: 16,
        shippingCost: 0,
        otherCosts: 0,
        importNumber: '',
        incoterm: '',
        opStatus: 'Autorizada',
        linkedOp: '',
        payments: [],
        documents: [],
        logs: []
      };
    }
    return { kind: 'baseInv', obj: null, meta: state.orderMeta[folio] };
  }

  // Acciones de negocio
  const actions = {
    saveSupplierMeta(name, data) {
      state.supplierMeta[name] = { ...(state.supplierMeta[name] || {}), ...data };
      saveState();
    },
    addExtraSupplier(sup, finData) {
      const id = 900 + (state.extraSuppliers || []).length + 1;
      state.extraSuppliers.push({ id, ...sup, active: true });
      state.supplierMeta[sup.name] = finData;
      saveState();
    },
    saveImportMeta(number, data) {
      state.importMeta[number] = { ...(state.importMeta[number] || {}), ...data };
      saveState();
    },
    savePartMeta(np, data) {
      state.partMeta[np] = { ...(state.partMeta[np] || {}), ...data };
      saveState();
    },
    transitionOrderStatus(folio, nextStatus, note) {
      const o = findUnifiedByFolio(global.HubDB.state, folio);
      if (!o) return false;
      const res = global.HubViewsFlujo.evaluar(o, nextStatus);
      if (!res.ok) {
        global.HubViewsFlujo.mostrarBloqueo(o, nextStatus, res.motivos, res.requisitos);
        return false;
      }
      const t = getMutableTarget(folio);
      t.meta.opStatus = nextStatus;
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Cambió estatus operativo de ${o.opStatus} → ${nextStatus}${note ? ` (${note})` : ''}.`
      });
      saveState();
      return true;
    },
    signOrderVirtually(folio, note) {
      const o = findUnifiedByFolio(global.HubDB.state, folio);
      if (!o) return { ok: false, error: 'Orden no encontrada.' };
      const t = getMutableTarget(folio);
      t.meta.documents = t.meta.documents || [];
      const role = getRole();
      const stamp = nowStamp();
      const fileName = `${folio}_firma_virtual_${isoOffset(0)}.pdf`;
      t.meta.documents.push({
        id: 'DOC-' + (++state.seq.doc),
        name: fileName,
        tag: 'Orden firmada',
        date: isoOffset(0),
        by: `${role.person} (firma virtual)`,
        size: 'Firma virtual'
      });
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: stamp,
        user: role.person,
        action: `Registró firma virtual en la orden (${fileName})${note ? ` · ${note}` : ''}.`
      });
      saveState();
      return { ok: true };
    },
    // Congela el planeado antes del primer cambio posterior a la autorización.
    freezePlanned(folio) {
      const o = findUnifiedByFolio(global.HubDB.state, folio);
      if (!o || !o.fin.isCommitted) return;
      state.adjustments = state.adjustments || {};
      if (state.adjustments[folio]) return;
      const src = o.source === 'inventario' ? o.lines : o.items;
      state.adjustments[folio] = {
        planned: {
          total: o.total,
          extras: o.shippingCost + o.otherCosts,
          lines: src.map((l) => ({
            qty: o.source === 'inventario' ? l.authorized : l.qty,
            unitCost: o.source === 'inventario' ? l.unitCost : l.unitPrice
          }))
        },
        history: []
      };
    },
    adjustReal(folio, { lines, extras, reason, invoiceRef }) {
      const before = findUnifiedByFolio(global.HubDB.state, folio);
      if (!before) return { ok: false, error: 'Orden no encontrada.' };
      if (!can('adjustReal')) return { ok: false, error: 'Tu rol no puede ajustar la información real.' };
      if (!before.fin.isCommitted) return { ok: false, error: `Solo se ajusta lo real en órdenes autorizadas. Esta está en "${before.opStatus}".` };
      if (!String(reason || '').trim()) return { ok: false, error: 'El motivo del cambio es obligatorio.' };
      if (lines.some((l) => !(l.qty >= 0) || !(l.unitCost >= 0)) || !(extras >= 0)) return { ok: false, error: 'Cantidades y montos deben ser números de 0 en adelante.' };
      const src = before.source === 'inventario' ? before.lines : before.items;
      if (before.source === 'inventario') {
        const low = src.findIndex((l, i) => lines[i].qty < Number(l.ordered || 0) + Number(l.closedShort || 0));
        if (low >= 0) return { ok: false, error: `${src[low].np}: la cantidad real no puede ser menor a lo ya pedido o cerrado (${Number(src[low].ordered || 0) + Number(src[low].closedShort || 0)}).` };
      }
      const changed =
        extras !== before.shippingCost + before.otherCosts ||
        src.some((l, i) => lines[i].qty !== (before.source === 'inventario' ? l.authorized : l.qty) || lines[i].unitCost !== (before.source === 'inventario' ? l.unitCost : l.unitPrice));
      if (!changed) return { ok: false, error: 'No hay ningún cambio que registrar.' };

      const costChanged = before.source === 'inventario' && src.some((l, i) => Number(lines[i].unitCost) !== Number(l.unitCost));
      const fx = Number(before.exchangeRateMxn || 1) || 1;
      const costMapMxn = {};
      if (costChanged) {
        src.forEach((l, i) => {
          costMapMxn[l.np] = +(Number(lines[i].unitCost || 0) * (before.currency === 'MXN' ? 1 : fx)).toFixed(4);
        });
      }

      const had = !!getAdjust(folio);
      actions.freezePlanned(folio);
      const entry = {
        date: nowStamp(),
        user: getRole().person,
        reason: String(reason).trim(),
        invoiceRef: String(invoiceRef || '').trim(),
        lines,
        extras,
        totalBefore: before.total,
        invCostStatus: costChanged ? 'pending_validation' : 'not_applicable',
        costMapMxn: costChanged ? costMapMxn : null,
        invCostValidatedBy: null,
        invCostValidatedRole: null,
        invCostValidatedAt: null,
        invCostNote: ''
      };
      state.adjustments[folio].history.unshift(entry);
      const after = findUnifiedByFolio(global.HubDB.state, folio);
      if (after.total + 0.01 < after.fin.paid) {
        state.adjustments[folio].history.shift();
        if (!had) delete state.adjustments[folio];
        return { ok: false, error: `El total real no puede quedar por debajo de lo ya pagado (${moneyFmt(before.fin.paid, before.currency)} ${before.currency}).` };
      }
      entry.totalAfter = after.total;
      const t = getMutableTarget(folio);
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: entry.date,
        user: entry.user,
        action: `Ajustó información real${entry.invoiceRef ? ` (Factura: ${entry.invoiceRef})` : ''}: ${moneyFmt(before.total, before.currency)} → ${moneyFmt(after.total, after.currency)} ${after.currency}. Motivo: ${entry.reason}.${costChanged ? ' Cambio de costo en inventario pendiente de validación por Coordinador de Operaciones o Planeación de Materiales.' : ''}`
      });
      saveState();
      return { ok: true, pendingInvCostValidation: costChanged };
    },
    approveInventoryCostAdjustment(folio, adjIndex, note) {
      if (!can('validateInvCost')) {
        return { ok: false, error: 'Solo Coordinador de Operaciones, Planeación de Materiales o Administrador puede validar el cambio de costo en inventario.' };
      }
      const adj = getAdjust(folio);
      const entry = adj && adj.history && adj.history[adjIndex];
      if (!entry || entry.invCostStatus !== 'pending_validation') {
        return { ok: false, error: 'Este ajuste no está pendiente de validación de costo en inventario.' };
      }
      const o = findUnifiedByFolio(global.HubDB.state, folio);
      if (!o || o.source !== 'inventario') {
        return { ok: false, error: 'La orden no corresponde a inventario.' };
      }
      const costMap = entry.costMapMxn || {};
      if (o.rawOrder && global.HubDB && HubDB.actions && HubDB.actions.updateOrderCosts) {
        HubDB.actions.updateOrderCosts(o.rawOrder.id, costMap, true, true);
      } else {
        const extra = (state.extraInvOrders || []).find((x) => x.oc === folio);
        if (extra) {
          (extra.lines || []).forEach((l) => {
            if (costMap[l.np] !== undefined) l.costMxn = costMap[l.np];
          });
        }
      }
      const role = getRole();
      entry.invCostStatus = 'approved';
      entry.invCostValidatedBy = role.person;
      entry.invCostValidatedRole = role.label;
      entry.invCostValidatedAt = nowStamp();
      entry.invCostNote = String(note || '').trim();
      const t = getMutableTarget(folio);
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: entry.invCostValidatedAt,
        user: role.person,
        action: `Validó (${role.label}) y aplicó el costo real al inventario (releases pendientes y entradas PEPS de ${folio})${entry.invCostNote ? ` · ${entry.invCostNote}` : ''}.`
      });
      saveState();
      return { ok: true };
    },
    rejectInventoryCostAdjustment(folio, adjIndex, note) {
      if (!can('validateInvCost')) {
        return { ok: false, error: 'Solo Coordinador de Operaciones, Planeación de Materiales o Administrador puede resolver esta validación.' };
      }
      const adj = getAdjust(folio);
      const entry = adj && adj.history && adj.history[adjIndex];
      if (!entry || entry.invCostStatus !== 'pending_validation') {
        return { ok: false, error: 'Este ajuste no está pendiente de validación de costo en inventario.' };
      }
      const role = getRole();
      entry.invCostStatus = 'rejected';
      entry.invCostValidatedBy = role.person;
      entry.invCostValidatedRole = role.label;
      entry.invCostValidatedAt = nowStamp();
      entry.invCostNote = String(note || '').trim() || 'Mantiene costo previo en inventario; solo aplica a CXP.';
      const t = getMutableTarget(folio);
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: entry.invCostValidatedAt,
        user: role.person,
        action: `Rechazó (${role.label}) aplicar el ajuste de costo al inventario PEPS (se mantiene solo en CXP) · ${entry.invCostNote}.`
      });
      saveState();
      return { ok: true };
    },
    // Una orden creada en v2 pasa a la base del HUB al registrar su primer release,
    // para que Recepción e Ingresos puedan trabajarla.
    promoteToBase(folio) {
      const i = (state.extraInvOrders || []).findIndex((o) => o.oc === folio);
      if (i < 0) return;
      const [ord] = state.extraInvOrders.splice(i, 1);
      const { meta, ...base } = ord;
      state.orderMeta[folio] = meta;
      global.HubDB.state.ops.orders.unshift(base);
      saveState();
    },
    setBaseDate(folio, dateStr, reason) {
      const t = getMutableTarget(folio);
      if (!dateStr) return;
      if (t.meta.dueBase === 'Factura') t.meta.invoiceDate = dateStr;
      else if (t.meta.dueBase === 'Recepción') t.meta.receivedDate = dateStr;
      else t.meta.otherBaseDate = dateStr;
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Actualizó fecha base (${t.meta.dueBase}) a ${dateStr}${reason ? ` · ${reason}` : ''}. Vencimiento CXP recalculado.`
      });
      saveState();
    },
    registerPayment(folio, payData) {
      const t = getMutableTarget(folio);
      t.meta.payments = t.meta.payments || [];
      const id = 'PAY-' + (++state.seq.pay);
      t.meta.payments.push({
        id,
        date: payData.date || isoOffset(0),
        amount: Number(payData.amount || 0),
        method: payData.method || 'SPEI',
        reference: payData.reference || '',
        type: payData.type || 'Parcial',
        proof: payData.proof || '',
        by: getRole().person
      });
      if (payData.proof) {
        t.meta.documents = t.meta.documents || [];
        t.meta.documents.push({
          id: 'DOC-' + (++state.seq.doc),
          name: payData.proof,
          tag: 'Comprobante de pago',
          date: payData.date || isoOffset(0),
          by: getRole().person,
          size: '280 KB'
        });
      }
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Registró pago (${payData.type}) por ${moneyFmt(payData.amount, t.meta.currency)} ${t.meta.currency || 'MXN'} · Ref: ${payData.reference || 'N/A'}.`
      });
      saveState();
    },
    addDocument(folio, docData) {
      const t = getMutableTarget(folio);
      t.meta.documents = t.meta.documents || [];
      t.meta.documents.push({
        id: 'DOC-' + (++state.seq.doc),
        name: docData.name || 'documento.pdf',
        tag: docData.tag || 'Factura PDF/XML',
        date: docData.date || isoOffset(0),
        by: getRole().person,
        size: docData.size || '320 KB'
      });
      if (docData.tag === 'Factura PDF/XML' && !t.meta.invoiceDate) {
        t.meta.invoiceDate = docData.date || isoOffset(0);
      }
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Adjuntó documento [${docData.tag}]: ${docData.name}.`
      });
      saveState();
    },
    linkOpToOrder(folio, opFolio) {
      const t = getMutableTarget(folio);
      t.meta.linkedOp = opFolio;
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Vinculó folio de Orden de pago ${opFolio} (con confirmación).`
      });
      saveState();
    },
    createInvOrder(orderPayload) {
      const withOc = orderPayload.withOc !== false;
      const withOp = !!orderPayload.withOp;
      const oc = withOc
        ? 'OC-' + String(state.seq.oc++).padStart(6, '0')
        : 'ODP-' + String(state.seq.odp++).padStart(6, '0');
      const linkedOp = withOc && withOp ? 'ODP-' + String(state.seq.odp++).padStart(6, '0') : '';
      const id = 9200 + state.seq.oc + state.seq.odp;
      state.extraInvOrders.unshift({
        id,
        oc,
        op: linkedOp,
        supplier: orderPayload.supplier || 'Sin proveedor previsto',
        supplierOrigin: orderPayload.orderType === 'Importación' ? 'Internacional' : 'Nacional',
        owner: orderPayload.owner,
        status: 'PREAUTORIZADA',
        notes: orderPayload.notes || '',
        closedReason: '',
        amended: false,
        lines: orderPayload.lines || [],
        meta: {
          orderType: orderPayload.orderType || 'Material directo',
          area: orderPayload.area || 'Compras / Inventario',
          requester: getRole().person,
          currency: orderPayload.currency || 'MXN',
          exchangeRateMxn: Number(orderPayload.exchangeRateMxn || 1),
          issueDate: isoOffset(0),
          invoiceDate: '',
          receivedDate: '',
          etaDate: orderPayload.etaDate || '',
          paymentCondition: orderPayload.paymentCondition || 'Crédito',
          creditDays: Number(orderPayload.creditDays || 0),
          advancePct: Number(orderPayload.advancePct || 0),
          dueBase: orderPayload.dueBase || 'Factura',
          discountPct: Number(orderPayload.discountPct || 0),
          ivaRate: Number(orderPayload.ivaRate != null ? orderPayload.ivaRate : 16),
          shippingCost: Number(orderPayload.shippingCost || 0),
          otherCosts: Number(orderPayload.otherCosts || 0),
          importNumber: orderPayload.importNumber || '',
          incoterm: orderPayload.incoterm || '',
          opStatus: 'Borrador',
          linkedOp,
          payments: [],
          documents: [],
          logs: [
            {
              date: nowStamp(),
              user: getRole().person,
              action: `Creó orden ${oc}${linkedOp ? ` (+ ${linkedOp})` : ''} (${orderPayload.orderType}) en Borrador (sin compromiso financiero).`
            }
          ]
        }
      });
      saveState();
      return oc;
    },
    amendExtraOrder(folio, newLines) {
      actions.freezePlanned(folio);
      const ext = (state.extraInvOrders || []).find((o) => o.oc === folio);
      if (!ext) return false;
      (newLines || []).forEach((l) => {
        ext.lines.push({
          np: l.np,
          authorized: Number(l.authorized || 0),
          costMxn: Number(l.costMxn || 0),
          ordered: 0,
          closedShort: 0
        });
      });
      ext.amended = true;
      ext.meta.logs = ext.meta.logs || [];
      ext.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Amplió orden con ${(newLines || []).length} partida(s) nueva(s).`
      });
      saveState();
      return true;
    },
    updateExtraOrderCosts(folio, costByNp) {
      const ext = (state.extraInvOrders || []).find((o) => o.oc === folio);
      if (!ext) return false;
      (ext.lines || []).forEach((l) => {
        if (costByNp[l.np] !== undefined) l.costMxn = Math.max(0, Number(costByNp[l.np] || 0));
      });
      ext.meta.logs = ext.meta.logs || [];
      ext.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Actualizó costos unitarios de partidas.`
      });
      saveState();
      return true;
    },
    closeExtraOrder(folio, reason) {
      const ext = (state.extraInvOrders || []).find((o) => o.oc === folio);
      if (!ext) return false;
      (ext.lines || []).forEach((l) => {
        const pending = Math.max(0, Number(l.authorized || 0) - Number(l.ordered || 0));
        l.closedShort = Number(l.closedShort || 0) + pending;
      });
      ext.status = 'CERRADA';
      ext.closedReason = reason || '';
      ext.meta.logs = ext.meta.logs || [];
      ext.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Cerró orden con faltante (${reason || 'sin motivo especificado'}).`
      });
      saveState();
      return true;
    },
    deleteExtraOrder(folio) {
      const ext = (state.extraInvOrders || []).find((o) => o.oc === folio);
      if (ext && ext.meta && (ext.meta.payments || []).length > 0) {
        return { ok: false, error: 'No se puede eliminar una orden que ya tiene pagos registrados en CXP.' };
      }
      const prevLen = (state.extraInvOrders || []).length;
      state.extraInvOrders = (state.extraInvOrders || []).filter((o) => o.oc !== folio);
      if (state.extraInvOrders.length !== prevLen) {
        saveState();
        return { ok: true };
      }
      return { ok: false, error: 'Orden no encontrada.' };
    },
    createExpenseOrder(payload) {
      const prefix =
        payload.category === 'Material indirecto'
          ? 'IND'
          : payload.category === 'Compras extraordinarias'
          ? 'EXT'
          : 'ODP';
      const seqKey = prefix.toLowerCase();
      const folio = `${prefix}-${String(state.seq[seqKey]++).padStart(6, '0')}`;
      state.expenseOrders.unshift({
        id: 'EXP-' + Date.now(),
        folio,
        category: payload.category,
        supplier: payload.supplier,
        owner: payload.owner,
        area: payload.area || 'Operaciones',
        requester: getRole().person,
        currency: payload.currency || 'MXN',
        exchangeRateMxn: Number(payload.exchangeRateMxn || 1),
        issueDate: isoOffset(0),
        invoiceDate: '',
        receivedDate: '',
        paymentCondition: payload.paymentCondition || 'Crédito',
        creditDays: Number(payload.creditDays || 0),
        advancePct: Number(payload.advancePct || 0),
        dueBase: payload.dueBase || 'Factura',
        linkedImport: payload.linkedImport || '',
        linkedOc: payload.linkedOc || '',
        opStatus: 'Borrador',
        notes: payload.notes || '',
        items: payload.items || [],
        payments: [],
        documents: [],
        logs: [
          {
            date: nowStamp(),
            user: getRole().person,
            action: `Creó solicitud ${folio} (${payload.category}) en Borrador.`
          }
        ]
      });
      saveState();
      return folio;
    },
    addPriceValidity(payload) {
      state.priceHistory.unshift({
        id: 'PR-' + (++state.seq.pr),
        np: payload.np,
        supplierPart: payload.supplierPart || '',
        supplier: payload.supplier,
        priceExVat: Number(payload.priceExVat || 0),
        currency: payload.currency || 'MXN',
        presentation: payload.presentation || 'Pieza',
        litersPerBox: payload.litersPerBox ? Number(payload.litersPerBox) : null,
        validFrom: payload.validFrom || isoOffset(0),
        registeredBy: getRole().person
      });
      saveState();
    },
    onMaterialReceived(oc, arrivalDate, evidenceName) {
      const t = getMutableTarget(oc);
      t.meta.receivedDate = arrivalDate || isoOffset(0);
      if (['Autorizada', 'Enviada al proveedor', 'Pendiente de recepción'].includes(t.meta.opStatus)) {
        t.meta.opStatus = 'Recepción parcial';
      }
      if (evidenceName) {
        t.meta.documents = t.meta.documents || [];
        t.meta.documents.push({
          id: 'DOC-' + (++state.seq.doc),
          name: evidenceName,
          tag: 'Evidencia de recepción',
          date: arrivalDate || isoOffset(0),
          by: getRole().person,
          size: '410 KB'
        });
      }
      t.meta.logs = t.meta.logs || [];
      t.meta.logs.unshift({
        date: nowStamp(),
        user: getRole().person,
        action: `Confirmó recepción de material (${arrivalDate || isoOffset(0)}).${t.meta.dueBase === 'Recepción' ? ' Fecha límite en CXP recalculada automáticamente.' : ''}`
      });
      saveState();
    }
  };

  loadState();

  global.FinStore = {
    ROLES,
    get state() { return state; },
    subscribe,
    saveState,
    resetAll,
    getRole,
    setRole,
    can,
    moneyFmt,
    isoOffset,
    addDays,
    diffDaysFromToday,
    getAllSuppliers,
    getImportMeta,
    getPartMeta,
    getLatestPrice,
    getLatestPricesByPart,
    getAllInvOrders,
    getAllExpenseOrders,
    getAllUnifiedOrders,
    findUnifiedByFolio,
    actions
  };
})(window);
