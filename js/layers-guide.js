// Guía de cambios pendientes organizada por 3 capas acumulativas (Capa 1 → Capa 2 → Capa 3)
// Con todo apagado (Nivel 0), el prototipo replica 1:1 Omova HUB v3.32.0 en línea.
(function (global) {
  'use strict';

  const LAYER_1_ITEMS = [
    {
      code: '#55',
      title: 'Quitar el color de los estatus en Listados base',
      summary: 'Muestra ACTIVO e INACTIVO con el mismo color de texto de la tabla, sin fondo ni borde de color, en las cuatro pestañas.',
      actions: [
        { label: 'Ver en Listados base', layer: 1, route: '/inventario/entidades-fiscales' }
      ]
    },
    {
      code: '#47',
      title: 'Ajuste a la baja de existencias con confirmación de Coordinación (BIZOP)',
      summary: 'Permite descontar diferencias físicas en inventario ya ingresado (solo hacia abajo, nunca hacia arriba), por PEPS o entrada elegida en AZ/FULL/DEV, dejando movimiento AJUSTE (−) en Kardex al confirmarlo otra persona con perfil Coordinación.',
      actions: [
        { label: 'Probar en Existencias', layer: 1, route: '/inventario/existencias' },
        { label: 'Ver Kardex', layer: 1, route: '/inventario/movimientos', secondary: true }
      ]
    },
    {
      code: '#42',
      title: 'Separar pza, g y cm² en Existencias y corregir etiquetas en Recepción/Ingresos y Números de parte',
      summary: 'Separa piezas, gramos y cm² en las tarjetas AZ/FULL/DEV y total de Existencias; corrige la sublínea "kilos · m lineal" → "g · cm²" en Recepción e Ingresos; y muestra la unidad base real junto a la existencia en Números de parte.',
      actions: [
        { label: 'Ver tarjetas en Existencias', layer: 1, route: '/inventario/existencias' },
        { label: 'Ver Ingresos', layer: 1, route: '/inventario/ingresos', secondary: true },
        { label: 'Ver Números de parte', layer: 1, route: '/inventario/numeros-de-parte', secondary: true }
      ]
    },
    {
      code: '#36',
      title: 'Unidad de compra en catálogo (purchase_unit) y aviso de unidad base en Carga inicial',
      summary: 'Agrega unidad de compra (m² / kg) y factor de conversión a unidad base (cm² / g) en Números de parte, Nueva orden y Carga histórica, y aclara en Carga inicial que las existencias iniciales siempre entran en unidad base.',
      actions: [
        { label: 'Probar en Números de parte', layer: 1, route: '/inventario/numeros-de-parte' },
        { label: 'Ver Carga inicial', layer: 1, route: '/inventario/carga-inicial', secondary: true }
      ]
    },
    {
      code: '#43',
      title: 'Bloqueo de pedimentos E+ en formularios, edición autorizada y exportación XLSX como texto',
      summary: 'Impide capturar o importar pedimentos en notación científica (E+), letras o espacios dobles; habilita corrección de pedimento en Ingresos (Coordinación/Finanzas, D22); y exporta la columna Pedimento como texto en XLSX.',
      actions: [
        { label: 'Ver Ingresos', layer: 1, route: '/inventario/ingresos', before: () => { if (global.HubViewsInv) HubViewsInv.setReleaseStage('ingresos', ''); } },
        { label: 'Ver Importaciones', layer: 1, route: '/inventario/entidades-fiscales', secondary: true, before: () => { if (global.HubViewsInv) HubViewsInv.setListadosTab('Números de importación'); } }
      ]
    },
    {
      code: '#31',
      title: 'Ajuste visual de columna REVISIÓN en Ver ventas a 1280px',
      summary: 'Corrige el traslape menor entre botones y texto de la columna REVISIÓN cuando se trabaja en pantallas de laptop de 1280px.',
      actions: [
        { label: 'Ver en Ver ventas', layer: 1, route: '/ventas' }
      ]
    },
    {
      code: '#48',
      title: 'Validador de Omova Hub: claves con punto, catálogo y bloqueo con errores',
      summary: 'Acepta claves válidas con punto (OMJ-452.05), valida contra Números de parte que todos los códigos existan (marca error en CCF-001) y bloquea CONFIRMAR IMPORTACIÓN mientras existan filas inválidas.',
      actions: [
        { label: 'Probar importación #342', layer: 1, route: '/omova-hub', before: () => { if (global.HubViewsHub) HubViewsHub.selectImport(342); } }
      ]
    },
    {
      code: '#49',
      title: 'Sincronizar venta autorizada sin salida en Ver ventas (caso #2000020365301480)',
      summary: 'Muestra estado "✓ Autorizada · sin salida" con botón directo "Dar salida" en fila y detalle, retirando botones contradictorios de aprobación pendiente.',
      actions: [
        { label: 'Ver caso #2000020365301480', layer: 1, route: '/ventas', before: () => { if (global.HubViewsVentas) HubViewsVentas.setField('reviewQuery', '2000020365301480'); } }
      ]
    },
    {
      code: '#50',
      title: 'No cerrar OC como CONSUMIDA con releases abiertos (DC165), tope y validación en Ingresar',
      summary: 'Mantiene la orden en PARCIAL mientras tenga releases por recibir o ingresar; impide superar piezas autorizadas sin Ampliar; y valida min/max en el modal Ingresar.',
      actions: [
        { label: 'Ver DC165 en Órdenes', layer: 1, route: '/inventario/ordenes-de-compra', before: () => { if (global.HubViewsInv) HubViewsInv.setOrdFilter('ordQuery', 'DC165'); } },
        { label: 'Probar Ingresar', layer: 1, route: '/inventario/ingresos', secondary: true, before: () => { if (global.HubViewsInv) HubViewsInv.setReleaseStage('ingresos', 'to_ingress'); } }
      ]
    },
    {
      code: '#51',
      title: 'Candados en Editar receta (enteros) y + Nuevo traslado (almacén, stock y entidad fiscal)',
      summary: 'Exige cantidades enteras en Editar receta de venta; en Nuevo traslado bloquea De = A, exige enteros, valida saldo en origen y hace obligatorio el Propietario (entidad fiscal).',
      actions: [
        { label: 'Probar en Traslados', layer: 1, route: '/inventario/traslados' },
        { label: 'Probar en Cargar ventas', layer: 1, route: '/ventas/cargar', secondary: true }
      ]
    },
    {
      code: '#52',
      title: 'Candados contra duplicados y errores en Proveedores, Importaciones, Categorías y Órdenes',
      summary: 'Bloquea RFC/ID fiscal duplicado en Proveedores y pedimentos repetidos en Importaciones; normaliza Categorías; impide OC sin folio o duplicadas y alerta si el costo unitario varía ≥50 %.',
      actions: [
        { label: 'Probar en Listados base', layer: 1, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInv) HubViewsInv.setListadosTab('Números de importación'); } },
        { label: 'Ver Órdenes', layer: 1, route: '/inventario/ordenes-de-compra', secondary: true }
      ]
    },
    {
      code: '#53',
      title: 'Ritmos de venta (3M, 6M, 12M) con meses reales de historial',
      summary: 'Divide entre los meses reales de historial en periodos en curso y muestra "—" hasta completar 6M y 12M, actualizando la nota del detalle.',
      actions: [
        { label: 'Ver en Números de parte', layer: 1, route: '/inventario/numeros-de-parte' }
      ]
    },
    {
      code: '#54',
      title: 'Filtro Devueltas, desglose DEV vs Merma y Descargar XLSX en Ver ventas',
      summary: 'Separa las ventas devueltas de las salidas normales, detalla en Ver detalle cuánto regresó a DEV vs Merma (fibra/resina) y agrega Descargar XLSX con ID de venta como texto.',
      actions: [
        { label: 'Ver Devueltas y XLSX', layer: 1, route: '/ventas', before: () => { if (global.HubViewsVentas) HubViewsVentas.setField('reviewExitFilter', 'returned'); } }
      ]
    }
  ];

  const LAYER_2_ITEMS = [
    {
      code: '#46',
      title: 'Activar los 9 perfiles operativos y matriz interactiva de permisos (P-01 a P-45)',
      summary: 'Habilita el selector de usuario en la barra superior, filtra menú, buscador y acciones según rol (Superadministrador, Coordinación, Finanzas, Planeación, Operaciones, Almacén Recepción, Almacén Surtido, Recetario y Consulta) y permite editar permisos y asignar roles en Recursos.',
      actions: [
        { label: 'Abrir Matriz de permisos', layer: 2, route: '/seguridad/accesos' },
        { label: 'Ver Usuarios', layer: 2, route: '/resources/users', secondary: true },
        { label: 'Ver Roles', layer: 2, route: '/resources/roles', secondary: true }
      ]
    },
    {
      code: 'D16',
      title: 'Retirar borrados temporales al activar Roles',
      summary: 'Al entrar en vigor los roles, se retiran los botones temporales Eliminar en Movimientos (Kardex) y Traslados, y se bloquea eliminar ventas que ya tienen salida de almacén.',
      actions: [
        { label: 'Verificar en Movimientos', layer: 2, route: '/inventario/movimientos' },
        { label: 'Verificar en Traslados', layer: 2, route: '/inventario/traslados', secondary: true }
      ]
    },
    {
      code: 'D17',
      title: 'Panel de surtido para Operaciones y Coordinación (consulta e impresión sin escanear)',
      summary: 'Operaciones y Coordinación pueden entrar al Panel de surtido para revisar prioridad e imprimir comandas, mientras que Escanear y reportar incidencias queda reservado a Almacén Surtido.',
      actions: [
        { label: 'Probar en Panel de surtido', layer: 2, route: '/ventas/surtido' }
      ]
    }
  ];

  const LAYER_3_ITEMS = [
    {
      code: 'C3-01',
      title: 'Bloque lateral Finanzas y Compras (5 pantallas nuevas)',
      summary: 'Agrega debajo de Ventas el menú Finanzas: Resumen financiero, Órdenes de pago y gastos, Cuentas por pagar, Precios y comparador, y Facturación y concil. (2C).',
      actions: [{ label: 'Abrir Resumen financiero', layer: 3, route: '/finanzas/resumen' }]
    },
    {
      code: 'C3-02',
      title: 'Separación de 3 roles en el ciclo de compra',
      summary: 'Sincroniza el perfil activo de Capa 2 con el flujo de compras: quien solicita una orden no puede autorizar su propia orden; Almacén recibe e ingresa; Finanzas/CXP registra facturas y pagos.',
      actions: [{ label: 'Ver Matriz de compras', layer: 3, action: 'matrix' }]
    },
    {
      code: 'C3-03',
      title: 'Proveedores con ficha financiera estructurada',
      summary: 'Suma moneda por defecto (MXN/USD/EUR/CNY), condición (Contado/Crédito/Anticipo), días de crédito, fecha base de vencimiento, contacto y CLABE/SWIFT; precarga condiciones en nuevas órdenes.',
      actions: [{ label: 'Abrir Proveedores', layer: 3, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInvV2) HubViewsInvV2.setListadosTab('Proveedores'); } }]
    },
    {
      code: 'C3-04',
      title: 'Números de importación con datos logísticos y órdenes vinculadas',
      summary: 'Agrega país de origen, Incoterm, agente aduanal, TC de referencia y concentrado de órdenes en USD y gastos en MXN sin mezclar monedas.',
      actions: [{ label: 'Abrir Importaciones', layer: 3, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInvV2) HubViewsInvV2.setListadosTab('Números de importación'); } }]
    },
    {
      code: 'C3-05',
      title: 'Números de parte con categoría de compra, IVA y precios vigentes',
      summary: 'Enriquece el catálogo con categoría de compra, tasa de IVA, presentación caja/litros y enlace directo al comparador de precios por proveedor.',
      actions: [{ label: 'Abrir Números de parte', layer: 3, route: '/inventario/numeros-de-parte' }]
    },
    {
      code: 'C3-06',
      title: 'Flujo de aprobación (Borrador → Solicitada → Autorizada) y Doble Estatus',
      summary: 'Separa el estatus operativo (Borrador, Solicitada, En validación, Autorizada, Parcial, Recibida) del estatus de Cuentas por pagar (Sin factura, Por pagar, Parcial, Pagada).',
      actions: [{ label: 'Abrir Órdenes y releases', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      code: 'C3-07',
      title: 'Botón ＋ OP con modal de confirmación previa y homologación ODC/ODP',
      summary: 'Evita folios accidentales al vincular órdenes de pago y homologa la terminología visible a ODC / ODP.',
      actions: [{ label: 'Probar en Órdenes', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      code: 'C3-08',
      title: 'Expediente digital unificado de 4 pestañas por orden',
      summary: 'Concentra Resumen y partidas, Releases y recepciones, Documentos fiscales (cotización, factura PDF/XML, pedimento) y Pagos/CXP en una sola vista por orden.',
      actions: [{ label: 'Abrir Órdenes', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      code: 'C3-09',
      title: 'Puente automático Almacén → Cuentas por pagar y Documentos',
      summary: 'Al recibir e ingresar material en Almacén, la factura y fechas se enlazan automáticamente con CXP sin recaptura.',
      actions: [{ label: 'Abrir Recepción', layer: 3, route: '/inventario/recepcion-de-material' }]
    },
    {
      code: 'C3-10',
      title: 'Ingresos PEPS con moneda original y tipo de cambio',
      summary: 'Conserva la trazabilidad por entrada (ENT-XXXXXX) mostrando moneda original (USD/MXN) y tipo de cambio aplicado.',
      actions: [{ label: 'Abrir Ingresos', layer: 3, route: '/inventario/ingresos' }]
    },
    {
      code: 'C3-11',
      title: 'Resumen financiero multimoneda estricta',
      summary: 'Muestra compromisos y vencimientos separados por moneda (MXN / USD / EUR / CNY) sin conversiones automáticas engañosas.',
      actions: [{ label: 'Ver Resumen financiero', layer: 3, route: '/finanzas/resumen' }]
    },
    {
      code: 'C3-12',
      title: 'Órdenes de pago y gastos (ODP / IND / EXT)',
      summary: 'Gestiona compras indirectas, gastos aduanales, fletes y órdenes extraordinarias que no pasan por almacén.',
      actions: [{ label: 'Ver Órdenes de pago', layer: 3, route: '/finanzas/ordenes-de-pago' }]
    },
    {
      code: 'C3-13',
      title: 'Cuentas por pagar (CXP) con previsión de pagos clicable',
      summary: 'Clasifica vencidos, próximos 7/15/30 días, registro de anticipos/pagos y ajuste de fecha base de vencimiento.',
      actions: [{ label: 'Ver Cuentas por pagar', layer: 3, route: '/finanzas/cuentas-por-pagar' }]
    },
    {
      code: 'C3-14',
      title: 'Precios y comparador de proveedores (+ espacio reservado Fase 2C)',
      summary: 'Compara cotizaciones históricas y vigentes entre proveedores por número de parte, y deja preparada la pestaña de Facturación y conciliación (2C).',
      actions: [
        { label: 'Ver Precios y comparador', layer: 3, route: '/finanzas/precios' },
        { label: 'Ver Facturación (2C)', layer: 3, route: '/finanzas/facturacion', secondary: true }
      ]
    }
  ];

  const ALL_LAYERS = {
    1: { label: 'Capa 1 · Ajustes menores', short: 'Capa 1', items: LAYER_1_ITEMS, note: `Activa únicamente la Capa 1 (${LAYER_1_ITEMS.length} ajustes menores sobre el HUB en línea v3.32.0).` },
    2: { label: 'Capa 2 · Roles', short: 'Capa 2', items: LAYER_2_ITEMS, note: 'Suma Roles y permisos encima de Capa 1 (activa Capa 1 + Capa 2).' },
    3: { label: 'Capa 3 · Compras', short: 'Capa 3', items: LAYER_3_ITEMS, note: 'Suma Compras y Finanzas encima de Roles y Ajustes (activa Capa 1 + Capa 2 + Capa 3).' }
  };

  let activeTab = 1;
  let actionRegistry = [];

  function totalPendingCount() {
    return LAYER_1_ITEMS.length + LAYER_2_ITEMS.length + LAYER_3_ITEMS.length;
  }

  function runAction(idx) {
    const act = actionRegistry[idx];
    if (!act) return;
    document.getElementById('hub-modal-root')?.remove();
    const cur = global.HubApp ? HubApp.getLayerLevel() : 0;
    if (act.layer && cur < act.layer && global.HubApp) {
      HubApp.setLayerLevel(act.layer);
    }
    if (act.action === 'matrix' && global.HubAppV2 && HubAppV2.openRoleMatrix) {
      HubAppV2.openRoleMatrix();
      return;
    }
    if (typeof act.before === 'function') act.before();
    if (act.route && global.HubApp) HubApp.go(act.route);
  }

  function open(tabNum) {
    const cur = global.HubApp ? HubApp.getLayerLevel() : 0;
    if (tabNum === 1 || tabNum === 2 || tabNum === 3) {
      activeTab = tabNum;
    } else {
      activeTab = cur >= 1 ? cur : 1;
    }

    const esc = HubViews.esc;
    actionRegistry = [];

    const steps = [
      { lvl: 0, title: 'En línea (Base)', sub: 'v3.32.0 idéntico' },
      { lvl: 1, title: 'Capa 1 · Ajustes', sub: `Activa 1 (${LAYER_1_ITEMS.length})` },
      { lvl: 2, title: 'Capa 2 · Roles', sub: 'Activa 1 + 2' },
      { lvl: 3, title: 'Capa 3 · Compras', sub: 'Activa 1 + 2 + 3' }
    ];

    const stepperHtml = `<div class="hub-layers-stepper">
      ${steps.map((s) => {
        const cls = s.lvl === cur ? 'is-current' : (s.lvl > 0 && s.lvl < cur ? 'is-included' : '');
        return `<button type="button" class="hub-layer-step-btn ${cls}" onclick="HubApp.setLayerLevel(${s.lvl}); HubLayersGuide.open(${s.lvl || 1});">
          <strong>${esc(s.title)}</strong>
          <small>${esc(s.sub)}</small>
        </button>`;
      }).join('')}
    </div>`;

    const tabsHtml = `<div class="hub-layer-tabs" role="tablist">
      ${[1, 2, 3].map((n) => {
        const cfg = ALL_LAYERS[n];
        const isActive = activeTab === n;
        const onTag = cur >= n ? ' · Activa' : '';
        return `<button type="button" role="tab" aria-selected="${isActive ? 'true' : 'false'}" class="hub-layer-tab ${isActive ? 'is-active' : ''}" onclick="HubLayersGuide.open(${n})">${esc(cfg.label)} (${cfg.items.length})${onTag}</button>`;
      }).join('')}
    </div>`;

    const activeCfg = ALL_LAYERS[activeTab];
    const cardsHtml = activeCfg.items.map((item) => {
      const btns = (item.actions || []).map((a) => {
        const idx = actionRegistry.push(a) - 1;
        return `<button type="button" class="hub-btn-sm ${a.secondary ? '' : 'primary'}" onclick="HubLayersGuide.runAction(${idx})">${esc(a.label)}</button>`;
      }).join('');
      return `<article class="hub-pending-card layer-${activeTab}">
        <div class="hub-pending-card-title">${esc(item.code)} · ${esc(item.title)}</div>
        <p>${esc(item.summary)}</p>
        ${btns ? `<div class="hub-pending-card-actions">${btns}</div>` : ''}
      </article>`;
    }).join('');

    const statusLine = cur === 0
      ? 'Estado actual: <strong>Modo en línea v3.32.0 (todas las capas apagadas)</strong>.'
      : cur === 1
      ? 'Estado actual: <strong>Capa 1 activa</strong> (solo ajustes menores).'
      : cur === 2
      ? 'Estado actual: <strong>Capas 1 + 2 activas</strong> (ajustes menores + roles).'
      : 'Estado actual: <strong>Capas 1 + 2 + 3 activas</strong> (ajustes menores + roles + compras).';

    HubViews.showModal(
      `Cambios pendientes por capa (${totalPendingCount()})`,
      `<p style="margin:0 0 10px;font-size:12.5px;color:#475569;">
        Solo se muestran los <strong>cambios pendientes</strong> sobre el HUB en línea actual (<code>v3.32.0</code>; los 41 cambios previos ya están publicados en la base). Las capas son acumulativas: <strong>1 → 1</strong>, <strong>2 → 1+2</strong>, <strong>3 → 1+2+3</strong>.
      </p>
      ${stepperHtml}
      ${tabsHtml}
      <p style="margin:0 0 10px;font-size:12.5px;color:#334155;">${esc(activeCfg.note)}</p>
      <div style="display:grid;gap:9px;max-height:min(360px, 40vh);overflow-y:auto;padding-right:4px;">
        ${cardsHtml}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;">
        <span style="font-size:12.5px;color:#475569;">${statusLine}</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${cur > 0 ? `<button type="button" class="hub-btn-sm" onclick="HubApp.setLayerLevel(0); document.getElementById('hub-modal-root')?.remove();">Ver HUB en línea (Apagar todo)</button>` : ''}
          ${cur < activeTab ? `<button type="button" class="hub-btn-sm primary" onclick="HubApp.setLayerLevel(${activeTab}); HubLayersGuide.open(${activeTab});">Activar hasta ${esc(activeCfg.short)}</button>` : ''}
        </div>
      </div>`,
      'fin-modal-wide'
    );
  }

  global.HubLayersGuide = {
    open,
    runAction,
    totalPendingCount,
    counts: { 1: LAYER_1_ITEMS.length, 2: LAYER_2_ITEMS.length, 3: LAYER_3_ITEMS.length }
  };
})(window);
