// Guía de cambios pendientes organizada por 3 capas acumulativas (Capa 1 → Capa 2 → Capa 3)
// + pestaña de Historial publicados (41 cambios previos + dudas confirmadas D1-D22)
// + checkboxes persistentes en localStorage para marcar los cambios que ya están listos.
(function (global) {
  'use strict';

  const DONE_STORAGE_KEY = 'omova-hub-changes-done-20261229';

  const LAYER_1_ITEMS = [
    {
      id: '47',
      code: '#47',
      title: 'Ajuste a la baja de existencias con confirmación de BIZOP',
      summary: 'Permite descontar diferencias físicas en inventario ya ingresado (solo hacia abajo), por PEPS o entrada elegida en AZ/FULL/DEV, dejando movimiento AJUSTE (−) en Kardex al confirmarlo otra persona con perfil BIZOP.',
      actions: [
        { label: 'Probar en Existencias', layer: 1, route: '/inventario/existencias' },
        { label: 'Ver Kardex', layer: 1, route: '/inventario/movimientos', secondary: true }
      ]
    },
    {
      id: '42',
      code: '#42',
      title: 'Separar pza, g y cm² en Existencias, etiquetas en Recepción/Ingresos y unidad base en Números de parte',
      summary: 'Separa piezas, gramos y cm² en las tarjetas AZ/FULL/DEV y total de Existencias; corrige "kilos · m lineal" → "g · cm²" en Recepción/Ingresos; y muestra la unidad base real junto a la existencia en Números de parte.',
      actions: [
        { label: 'Ver tarjetas en Existencias', layer: 1, route: '/inventario/existencias' },
        { label: 'Ver Ingresos', layer: 1, route: '/inventario/ingresos', secondary: true },
        { label: 'Ver Números de parte', layer: 1, route: '/inventario/numeros-de-parte', secondary: true }
      ]
    },
    {
      id: '36',
      code: '#36',
      title: 'Unidad de compra en catálogo (purchase_unit) y aviso de unidad base en Carga inicial',
      summary: 'Agrega unidad de compra (m² / kg) y factor de conversión a unidad base (cm² / g) en Números de parte, Nueva orden y Carga histórica, y aclara en Carga inicial que las existencias iniciales siempre entran en unidad base.',
      actions: [
        { label: 'Probar en Números de parte', layer: 1, route: '/inventario/numeros-de-parte' },
        { label: 'Ver Carga inicial', layer: 1, route: '/inventario/carga-inicial', secondary: true }
      ]
    },
    {
      id: '43',
      code: '#43',
      title: 'Bloqueo de pedimentos E+ en formularios, edición autorizada y exportación XLSX como texto',
      summary: 'Impide capturar o importar pedimentos en notación científica (E+), letras o espacios dobles; habilita corrección de pedimento en Ingresos (BIZOP/Finanzas, D22); y exporta la columna Pedimento como texto en XLSX.',
      actions: [
        { label: 'Ver Ingresos', layer: 1, route: '/inventario/ingresos', before: () => { if (global.HubViewsInv) HubViewsInv.setReleaseStage('ingresos', ''); } },
        { label: 'Ver Importaciones', layer: 1, route: '/inventario/entidades-fiscales', secondary: true, before: () => { if (global.HubViewsInv) HubViewsInv.setListadosTab('Números de importación'); } }
      ]
    },
    {
      id: '31',
      code: '#31',
      title: 'Ajuste visual de columna REVISIÓN en Ver ventas a 1280px',
      summary: 'Corrige el traslape menor entre botones y texto de la columna REVISIÓN en pantallas de laptop de 1280px.',
      actions: [{ label: 'Ver en Ver ventas', layer: 1, route: '/ventas' }]
    },
    {
      id: '48',
      code: '#48',
      title: 'Claves de número de parte con punto decimal (ej. OMJ-002.3) en todo el HUB y validador de Omova Hub',
      summary: 'Acepta nomenclatura con punto decimal en el número de parte (ej. OMJ-002.3, OMJ-452.05) en todo el HUB: Números de parte, Recetario/Omova Hub, Órdenes de compra, Releases, Recepción/Ingresos, Traslados y Ventas/Editar receta. Además valida catálogo en importaciones (marca error en CCF-001) y bloquea CONFIRMAR IMPORTACIÓN mientras existan filas inválidas.',
      actions: [
        { label: 'Probar importación #342', layer: 1, route: '/omova-hub', before: () => { if (global.HubViewsHub) HubViewsHub.selectImport(342); } },
        { label: 'Ver OMJ-002.3 en Números de parte', layer: 1, route: '/inventario/numeros-de-parte', secondary: true, before: () => { if (global.HubViewsInv) HubViewsInv.setPartsQuery('OMJ-002.3'); } },
        { label: 'Probar en Órdenes de compra', layer: 1, route: '/inventario/ordenes-de-compra', secondary: true }
      ]
    },
    {
      id: '49',
      code: '#49',
      title: 'Sincronizar venta autorizada sin salida en Ver ventas (caso #2000020365301480)',
      summary: 'Muestra estado "✓ Autorizada · sin salida" con botón directo "Dar salida" en fila y detalle, retirando botones contradictorios de aprobación pendiente.',
      actions: [
        { label: 'Ver caso #2000020365301480', layer: 1, route: '/ventas', before: () => { if (global.HubViewsVentas) HubViewsVentas.setField('reviewQuery', '2000020365301480'); } }
      ]
    },
    {
      id: '50',
      code: '#50',
      title: 'No cerrar OC como CONSUMIDA con releases abiertos (DC165), tope y validación en Ingresar',
      summary: 'Mantiene la orden en PARCIAL mientras tenga releases por recibir o ingresar; impide superar piezas autorizadas sin Ampliar; y valida min/max en el modal Ingresar.',
      actions: [
        { label: 'Ver DC165 en Órdenes', layer: 1, route: '/inventario/ordenes-de-compra', before: () => { if (global.HubViewsInv) HubViewsInv.setOrdFilter('ordQuery', 'DC165'); } },
        { label: 'Probar Ingresar', layer: 1, route: '/inventario/ingresos', secondary: true, before: () => { if (global.HubViewsInv) HubViewsInv.setReleaseStage('ingresos', 'to_ingress'); } }
      ]
    },
    {
      id: '51',
      code: '#51',
      title: 'Candados en cantidades enteras (Editar receta) y + Nuevo traslado (almacén, stock y entidad fiscal)',
      summary: 'Exige cantidades enteras (piezas) en Editar receta de venta —las claves de número de parte con punto como OMJ-002.3 sí se aceptan en todo el HUB (#48)—; en Nuevo traslado bloquea De = A, exige enteros, valida saldo en origen y hace obligatorio el Propietario (entidad fiscal).',
      actions: [
        { label: 'Probar en Traslados', layer: 1, route: '/inventario/traslados' },
        { label: 'Probar en Cargar ventas', layer: 1, route: '/ventas/cargar', secondary: true }
      ]
    },
    {
      id: '52',
      code: '#52',
      title: 'Candados contra duplicados y errores en Proveedores, Importaciones, Categorías y Órdenes',
      summary: 'Bloquea RFC/ID fiscal duplicado en Proveedores y pedimentos repetidos en Importaciones; normaliza Categorías; impide OC sin folio o duplicadas y alerta si el costo unitario varía ≥50 %.',
      actions: [
        { label: 'Probar en Listados base', layer: 1, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInv) HubViewsInv.setListadosTab('Números de importación'); } },
        { label: 'Ver Órdenes', layer: 1, route: '/inventario/ordenes-de-compra', secondary: true }
      ]
    },
    {
      id: '54',
      code: '#54',
      title: 'Filtro Devueltas, desglose DEV vs Merma y Descargar XLSX en Ver ventas',
      summary: 'Separa las ventas devueltas de las salidas normales, detalla en Ver detalle cuánto regresó a DEV vs Merma (fibra/resina) y agrega Descargar XLSX con ID de venta como texto.',
      actions: [
        { label: 'Ver Devueltas y XLSX', layer: 1, route: '/ventas', before: () => { if (global.HubViewsVentas) HubViewsVentas.setField('reviewExitFilter', 'returned'); } }
      ]
    },
    {
      id: '56',
      code: '#56',
      title: 'Formato siempre real en Cargar ventas (Sin stock y Cancelada en su lugar)',
      summary: 'En línea, SIN STOCK sale en la columna Formato, y no es un formato. Formato debe mostrar solo Individual, Conjunta o Individual + Full; Sin stock y su motivo van en Fecha/hora de entrega, y Cancelada y su motivo, bajo el número de venta.',
      actions: [{ label: 'Ver en Cargar ventas', layer: 1, route: '/ventas/cargar' }]
    },
    {
      id: '57',
      code: '#57',
      title: 'Validación de # Venta con guiones y ASIN sin distinguir mayúsculas/minúsculas en Amazon',
      summary: 'Permite capturar guiones en el campo # Venta (ej. 702-1234567-8901234) y en el canal Amazon valida el ASIN sin importar si se ingresa en mayúsculas o minúsculas.',
      actions: [{ label: 'Probar en Cargar ventas (Amazon)', layer: 1, route: '/ventas/cargar', before: () => { if (global.HubViewsVentas) HubViewsVentas.setChannel('amazon'); } }]
    }
  ];

  const LAYER_2_ITEMS = [
    {
      id: '46',
      code: '#46',
      title: 'Activar los 8 roles y la matriz interactiva de permisos (P-01 a P-52)',
      summary: 'Habilita el selector de usuario en la barra superior, filtra menú, buscador y acciones según rol (Administrador, BIZOP, Finanzas, Planeación de Materiales, Coordinador de Operaciones, Almacén Surtido, Almacén Ventas y Gestión de Plataformas) y permite editar permisos y asignar roles en Recursos.',
      actions: [
        { label: 'Abrir Matriz de permisos', layer: 2, route: '/seguridad/accesos' },
        { label: 'Ver Usuarios', layer: 2, route: '/resources/users', secondary: true },
        { label: 'Ver Roles', layer: 2, route: '/resources/roles', secondary: true }
      ]
    },
    {
      id: 'L2-D16',
      code: 'D16',
      title: 'Retirar borrados temporales al activar Roles',
      summary: 'Al entrar en vigor los roles, se retiran los botones temporales Eliminar en Movimientos (Kardex) y Traslados, y se bloquea eliminar ventas que ya tienen salida de almacén.',
      actions: [
        { label: 'Verificar en Movimientos', layer: 2, route: '/inventario/movimientos' },
        { label: 'Verificar en Traslados', layer: 2, route: '/inventario/traslados', secondary: true }
      ]
    },
    {
      id: 'L2-D17',
      code: 'D17',
      title: 'Panel de surtido para el Coordinador de Operaciones (consulta e impresión sin escanear)',
      summary: 'El Coordinador de Operaciones entra al Panel de surtido para revisar prioridad e imprimir comandas. Escanear y reportar incidencias es de Almacén Surtido; Administrador y BIZOP también pueden hacerlo.',
      actions: [{ label: 'Probar en Panel de surtido', layer: 2, route: '/ventas/surtido' }]
    }
  ];

  const LAYER_3_ITEMS = [
    {
      id: 'C3-01',
      code: 'C3-01',
      title: 'Bloque lateral Finanzas y Compras (5 pantallas nuevas)',
      summary: 'Agrega debajo de Ventas el menú Finanzas: Resumen financiero, Órdenes de pago y gastos, Cuentas por pagar, Precios y comparador, y Facturación y concil. (2C).',
      actions: [{ label: 'Abrir Resumen financiero', layer: 3, route: '/finanzas/resumen' }]
    },
    {
      id: 'C3-02',
      code: 'C3-02',
      title: 'Separación de 3 roles en el ciclo de compra',
      summary: 'Sincroniza el perfil activo de Capa 2 con el flujo de compras: el Coordinador de Operaciones solicita, recibe e ingresa; Finanzas o BIZOP autorizan (nadie autoriza su propia orden, salvo Administrador); Finanzas registra facturas y pagos.',
      actions: [{ label: 'Ver Matriz de compras', layer: 3, action: 'matrix' }]
    },
    {
      id: 'C3-03',
      code: 'C3-03',
      title: 'Proveedores con ficha financiera estructurada',
      summary: 'Suma moneda por defecto (MXN/USD/EUR/CNY), condición (Contado/Crédito/Anticipo), días de crédito, fecha base de vencimiento, contacto y CLABE/SWIFT; precarga condiciones en nuevas órdenes.',
      actions: [{ label: 'Abrir Proveedores', layer: 3, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInvV2) HubViewsInvV2.setListadosTab('Proveedores'); } }]
    },
    {
      id: 'C3-04',
      code: 'C3-04',
      title: 'Números de importación con datos logísticos y órdenes vinculadas',
      summary: 'Agrega país de origen, Incoterm, agente aduanal, TC de referencia y concentrado de órdenes en USD y gastos en MXN sin mezclar monedas.',
      actions: [{ label: 'Abrir Importaciones', layer: 3, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInvV2) HubViewsInvV2.setListadosTab('Números de importación'); } }]
    },
    {
      id: 'C3-05',
      code: 'C3-05',
      title: 'Números de parte con categoría de compra, IVA y precios vigentes',
      summary: 'Enriquece el catálogo con categoría de compra, tasa de IVA, presentación caja/litros y enlace directo al comparador de precios por proveedor.',
      actions: [{ label: 'Abrir Números de parte', layer: 3, route: '/inventario/numeros-de-parte' }]
    },
    {
      id: 'C3-06',
      code: 'C3-06',
      title: 'Flujo de aprobación (Borrador → Solicitada → Autorizada) y Doble Estatus',
      summary: 'Separa el estatus operativo (Borrador, Solicitada, En validación, Autorizada, Parcial, Recibida) del estatus de Cuentas por pagar (Sin factura, Por pagar, Parcial, Pagada).',
      actions: [{ label: 'Abrir Órdenes y releases', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      id: 'C3-07',
      code: 'C3-07',
      title: 'Botón ＋ OP con modal de confirmación previa y homologación ODC/ODP',
      summary: 'Evita folios accidentales al vincular órdenes de pago y homologa la terminología visible a ODC / ODP.',
      actions: [{ label: 'Probar en Órdenes', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      id: 'C3-08',
      code: 'C3-08',
      title: 'Expediente digital unificado de 4 pestañas por orden',
      summary: 'Concentra Resumen y partidas, Releases y recepciones, Documentos fiscales (cotización, factura PDF/XML, pedimento) y Pagos/CXP en una sola vista por orden.',
      actions: [{ label: 'Abrir Órdenes', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      id: 'C3-09',
      code: 'C3-09',
      title: 'Puente automático Almacén → Cuentas por pagar y Documentos',
      summary: 'Al recibir e ingresar material en Almacén, la factura y fechas se enlazan automáticamente con CXP sin recaptura.',
      actions: [{ label: 'Abrir Recepción', layer: 3, route: '/inventario/recepcion-de-material' }]
    },
    {
      id: 'C3-10',
      code: 'C3-10',
      title: 'Ingresos PEPS con moneda original y tipo de cambio',
      summary: 'Conserva la trazabilidad por entrada (ENT-XXXXXX) mostrando moneda original (USD/MXN) y tipo de cambio aplicado.',
      actions: [{ label: 'Abrir Ingresos', layer: 3, route: '/inventario/ingresos' }]
    },
    {
      id: 'C3-11',
      code: 'C3-11',
      title: 'Resumen financiero multimoneda estricta',
      summary: 'Muestra compromisos y vencimientos separados por moneda (MXN / USD / EUR / CNY) sin conversiones automáticas engañosas.',
      actions: [{ label: 'Ver Resumen financiero', layer: 3, route: '/finanzas/resumen' }]
    },
    {
      id: 'C3-12',
      code: 'C3-12',
      title: 'Órdenes de pago y gastos (ODP / IND / EXT)',
      summary: 'Gestiona compras indirectas, gastos aduanales, fletes y órdenes extraordinarias que no pasan por almacén.',
      actions: [{ label: 'Ver Órdenes de pago', layer: 3, route: '/finanzas/ordenes-de-pago' }]
    },
    {
      id: 'C3-13',
      code: 'C3-13',
      title: 'Cuentas por pagar (CXP) con previsión de pagos clicable',
      summary: 'Clasifica vencidos, próximos 7/15/30 días, registro de anticipos/pagos y ajuste de fecha base de vencimiento.',
      actions: [{ label: 'Ver Cuentas por pagar', layer: 3, route: '/finanzas/cuentas-por-pagar' }]
    },
    {
      id: 'C3-14',
      code: 'C3-14',
      title: 'Precios y comparador de proveedores (+ espacio reservado Fase 2C)',
      summary: 'Compara cotizaciones históricas y vigentes entre proveedores por número de parte, y deja preparada la pestaña de Facturación y conciliación (2C).',
      actions: [
        { label: 'Ver Precios y comparador', layer: 3, route: '/finanzas/precios' },
        { label: 'Ver Facturación (2C)', layer: 3, route: '/finanzas/facturacion', secondary: true }
      ]
    },
    {
      id: 'C3-15',
      code: 'C3-15',
      title: 'Reglas de Finanzas confirmadas por Perla: documentos por etapa, sin retroceso y costo PEPS validado',
      summary: 'Exige orden firmada (física o virtual) para Autorizar, factura/acuse de recepción y comprobante de pago para Recibida; bloquea retrocesos (si no se cumple, se cancela y se genera nueva orden); valida cantidad y costo real contra factura en Recibida; y actualiza el costo en inventario (PEPS) sujeto a validación de Coordinador de Operaciones o Planeación de Materiales.',
      actions: [
        { label: 'Probar en Órdenes (ODC)', layer: 3, route: '/inventario/ordenes-de-compra' },
        { label: 'Probar en Órdenes de pago (ODP)', layer: 3, route: '/finanzas/ordenes-de-pago', secondary: true }
      ]
    }
  ];

  const ALL_LAYERS = {
    1: { label: 'Capa 1 · Ajustes', short: 'Capa 1', items: LAYER_1_ITEMS, note: `Activa únicamente la Capa 1 (${LAYER_1_ITEMS.length} ajustes menores pendientes sobre el HUB en línea v3.32.0).` },
    2: { label: 'Capa 2 · Roles', short: 'Capa 2', items: LAYER_2_ITEMS, note: 'Suma Roles y permisos encima de Capa 1 (activa Capa 1 + Capa 2).' },
    3: { label: 'Capa 3 · Compras', short: 'Capa 3', items: LAYER_3_ITEMS, note: 'Suma Compras y Finanzas encima de Roles y Ajustes (activa Capa 1 + Capa 2 + Capa 3).' }
  };

  let activeTab = 1; // 1 | 2 | 3 | 'history'
  let actionRegistry = [];

  function getHistoryItems() {
    return (global.HubHistory && Array.isArray(global.HubHistory.historyCards)) ? global.HubHistory.historyCards : [];
  }

  function getDoneMap() {
    const base = {};
    getHistoryItems().forEach((h) => { base[String(h.num)] = true; });
    try {
      const saved = JSON.parse(localStorage.getItem(DONE_STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        Object.keys(saved).forEach((k) => {
          if (saved[k]) base[k] = true;
          else delete base[k];
        });
      }
    } catch (e) {}
    return base;
  }

  function setDone(id, checked) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(DONE_STORAGE_KEY) || '{}') || {}; } catch (e) {}
    saved[String(id)] = !!checked;
    try { localStorage.setItem(DONE_STORAGE_KEY, JSON.stringify(saved)); } catch (e) {}

    const card = document.querySelector(`[data-layer-card="${CSS.escape(String(id))}"]`);
    if (card) {
      card.classList.toggle('is-done', !!checked);
      const badge = card.querySelector('.hub-done-badge');
      if (badge) badge.textContent = checked ? '✓ Listo' : 'Pendiente';
    }
    refreshCounters();
  }

  function pendingItemsAll() {
    return [...LAYER_1_ITEMS, ...LAYER_2_ITEMS, ...LAYER_3_ITEMS];
  }

  function remainingPendingCount() {
    const done = getDoneMap();
    return pendingItemsAll().filter((it) => !done[String(it.id)]).length;
  }

  function totalPendingCount() {
    return pendingItemsAll().length;
  }

  function refreshCounters() {
    const done = getDoneMap();
    const l1Done = LAYER_1_ITEMS.filter((i) => done[i.id]).length;
    const l2Done = LAYER_2_ITEMS.filter((i) => done[i.id]).length;
    const l3Done = LAYER_3_ITEMS.filter((i) => done[i.id]).length;
    const hist = getHistoryItems();
    const hDone = hist.filter((i) => done[String(i.num)]).length;
    const pendDone = l1Done + l2Done + l3Done;
    const pendTotal = totalPendingCount();
    const rem = pendTotal - pendDone;

    const topBtn = document.getElementById('layers-info-btn');
    if (topBtn) {
      topBtn.textContent = `ⓘ (${rem})`;
      topBtn.title = `${rem} cambios pendientes por marcar (${pendDone}/${pendTotal} marcados) · ${hDone}/${hist.length} en historial publicados`;
    }
    const tab1 = document.getElementById('hub-tab-count-1');
    if (tab1) tab1.textContent = `${l1Done}/${LAYER_1_ITEMS.length}`;
    const tab2 = document.getElementById('hub-tab-count-2');
    if (tab2) tab2.textContent = `${l2Done}/${LAYER_2_ITEMS.length}`;
    const tab3 = document.getElementById('hub-tab-count-3');
    if (tab3) tab3.textContent = `${l3Done}/${LAYER_3_ITEMS.length}`;
    const tabH = document.getElementById('hub-tab-count-history');
    if (tabH) tabH.textContent = `${hDone}/${hist.length}`;

    const summaryEl = document.getElementById('hub-layers-progress');
    if (summaryEl) {
      summaryEl.innerHTML = `Pendientes marcados: <strong>${pendDone} de ${pendTotal}</strong> (${rem} por hacer) · Historial publicado: <strong>${hDone} de ${hist.length}</strong>`;
    }
  }

  function toggleAll(expand) {
    document.querySelectorAll('#hub-modal-root details.hub-check-card').forEach((el) => {
      el.open = !!expand;
    });
  }

  function copyProgress(btn) {
    const done = getDoneMap();
    const lines = ['Avance de cambios · Omova HUB (por capas)'];
    [1, 2, 3].forEach((n) => {
      const cfg = ALL_LAYERS[n];
      const cDone = cfg.items.filter((i) => done[i.id]).length;
      lines.push('', `${cfg.label} (${cDone}/${cfg.items.length} listos):`);
      cfg.items.forEach((it) => {
        lines.push(`  [${done[it.id] ? 'x' : ' '}] ${it.code} · ${it.title}`);
      });
    });
    const hist = getHistoryItems();
    const hDone = hist.filter((i) => done[String(i.num)]).length;
    lines.push('', `Historial publicados en línea v3.32.0: ${hDone}/${hist.length} listos`);
    const text = lines.join('\n');
    const ok = () => {
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = '✓ Avance copiado';
        setTimeout(() => { btn.textContent = orig; }, 2200);
      }
    };
    const fallback = () => {
      const t = document.createElement('textarea');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); } catch (e) {}
      t.remove();
      ok();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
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

  function renderCheckCard({ id, code, title, titleHtml, bodyHtml, layerClass, isDone, defaultOpen }) {
    const esc = HubViews.esc;
    const safeId = String(id);
    return `<details class="hub-check-card ${layerClass}${isDone ? ' is-done' : ''}" data-layer-card="${esc(safeId)}"${defaultOpen ? ' open' : ''}>
      <summary class="hub-check-summary">
        <input type="checkbox" class="hub-check-input" ${isDone ? 'checked' : ''}
          aria-label="Marcar ${esc(code)} como listo"
          onclick="event.stopPropagation();"
          onchange="HubLayersGuide.setDone('${esc(safeId)}', this.checked)">
        <span class="hub-check-chevron" aria-hidden="true">▶</span>
        <span class="hub-check-title"><strong>${esc(code)}.</strong> ${titleHtml || esc(title)}</span>
        <span class="hub-done-badge">${isDone ? '✓ Listo' : 'Pendiente'}</span>
      </summary>
      <div class="hub-check-body">${bodyHtml}</div>
    </details>`;
  }

  function open(tab) {
    const cur = global.HubApp ? HubApp.getLayerLevel() : 0;
    if (tab === 1 || tab === 2 || tab === 3 || tab === 'history') {
      activeTab = tab;
    } else if (activeTab !== 'history') {
      activeTab = cur >= 1 ? cur : 1;
    }

    const esc = HubViews.esc;
    const done = getDoneMap();
    const hist = getHistoryItems();
    const richL1 = (global.HubHistory && global.HubHistory.layer1RichCards) || {};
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
        return `<button type="button" class="hub-layer-step-btn ${cls}" onclick="HubApp.setLayerLevel(${s.lvl}); HubLayersGuide.open(${activeTab === 'history' ? "'history'" : (s.lvl || 1)});">
          <strong>${esc(s.title)}</strong>
          <small>${esc(s.sub)}</small>
        </button>`;
      }).join('')}
    </div>`;

    const l1Done = LAYER_1_ITEMS.filter((i) => done[i.id]).length;
    const l2Done = LAYER_2_ITEMS.filter((i) => done[i.id]).length;
    const l3Done = LAYER_3_ITEMS.filter((i) => done[i.id]).length;
    const hDone = hist.filter((i) => done[String(i.num)]).length;

    const tabsHtml = `<div class="hub-layer-tabs" role="tablist">
      ${[1, 2, 3].map((n) => {
        const cfg = ALL_LAYERS[n];
        const isActive = activeTab === n;
        const cnt = n === 1 ? `${l1Done}/${LAYER_1_ITEMS.length}` : n === 2 ? `${l2Done}/${LAYER_2_ITEMS.length}` : `${l3Done}/${LAYER_3_ITEMS.length}`;
        const onTag = cur >= n ? ' ●' : '';
        return `<button type="button" role="tab" aria-selected="${isActive ? 'true' : 'false'}" class="hub-layer-tab ${isActive ? 'is-active' : ''}" onclick="HubLayersGuide.open(${n})">${esc(cfg.label)} <span class="hub-tab-pill" id="hub-tab-count-${n}">${cnt}</span>${onTag}</button>`;
      }).join('')}
      <button type="button" role="tab" aria-selected="${activeTab === 'history' ? 'true' : 'false'}" class="hub-layer-tab hub-layer-tab-history ${activeTab === 'history' ? 'is-active' : ''}" onclick="HubLayersGuide.open('history')">Historial publicados <span class="hub-tab-pill" id="hub-tab-count-history">${hDone}/${hist.length}</span></button>
    </div>`;

    let tabNote = '';
    let contentHtml = '';

    if (activeTab === 'history') {
      tabNote = 'Cambios anteriores (#1–#30, #32–#35, #37–#41, #44–#45) ya publicados y verificados en Omova HUB v3.32.0, junto con las dudas confirmadas D1–D22. Se conservan aquí como referencia histórica y puedes expandir o marcar cualquiera.';
      const questionsHtml = (global.HubHistory && typeof global.HubHistory.renderClientQuestions === 'function')
        ? `<div style="margin-bottom:10px;">${global.HubHistory.renderClientQuestions()}</div>`
        : '';
      const cardsHtml = hist.map((h) => {
        const isDone = !!done[String(h.num)];
        return renderCheckCard({
          id: h.num,
          code: `#${h.num}`,
          title: h.title,
          titleHtml: h.titleHtml,
          bodyHtml: h.bodyHtml,
          layerClass: 'layer-history',
          isDone,
          defaultOpen: !isDone
        });
      }).join('');
      contentHtml = questionsHtml + cardsHtml;
    } else {
      const activeCfg = ALL_LAYERS[activeTab];
      tabNote = activeCfg.note;
      contentHtml = activeCfg.items.map((item) => {
        const isDone = !!done[String(item.id)];
        const rich = activeTab === 1 ? richL1[String(item.id)] : null;
        const btns = (item.actions || []).map((a) => {
          const idx = actionRegistry.push(a) - 1;
          return `<button type="button" class="hub-btn-sm ${a.secondary ? '' : 'primary'}" onclick="HubLayersGuide.runAction(${idx})">${esc(a.label)}</button>`;
        }).join('');
        let bodyHtml = '';
        if (rich && rich.bodyHtml) {
          bodyHtml = rich.bodyHtml;
        } else {
          bodyHtml = `<p style="margin:0;font-size:12.5px;color:#475569;line-height:1.45;">${esc(item.summary)}</p>${btns ? `<div class="hub-pending-card-actions">${btns}</div>` : ''}`;
        }
        return renderCheckCard({
          id: item.id,
          code: item.code,
          title: item.title,
          titleHtml: rich && rich.titleHtml ? rich.titleHtml : null,
          bodyHtml,
          layerClass: `layer-${activeTab}`,
          isDone,
          defaultOpen: false
        });
      }).join('');
    }

    const pendDone = l1Done + l2Done + l3Done;
    const pendTotal = totalPendingCount();
    const rem = pendTotal - pendDone;

    const statusLine = cur === 0
      ? 'Estado: <strong>En línea v3.32.0 (apagado)</strong>.'
      : cur === 1
      ? 'Estado: <strong>Capa 1 activa</strong>.'
      : cur === 2
      ? 'Estado: <strong>Capas 1 + 2 activas</strong>.'
      : 'Estado: <strong>Capas 1 + 2 + 3 activas</strong>.';

    HubViews.showModal(
      `Cambios por capa e historial (${pendTotal} pendientes · ${hist.length} publicados)`,
      `<p style="margin:0 0 8px;font-size:12.5px;color:#475569;">
        Las capas se suman en orden (<strong>1 → 1</strong>, <strong>2 → 1+2</strong>, <strong>3 → 1+2+3</strong>). Marca con la casilla cada cambio que ya quede listo en línea; el historial de los ${hist.length} cambios anteriores sigue disponible en su pestaña.
      </p>
      ${stepperHtml}
      ${tabsHtml}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px;">
        <span id="hub-layers-progress" style="font-size:12px;color:#334155;">Pendientes marcados: <strong>${pendDone} de ${pendTotal}</strong> (${rem} por hacer) · Historial publicado: <strong>${hDone} de ${hist.length}</strong></span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="hub-btn-sm" onclick="HubLayersGuide.toggleAll(true)">Expandir todos</button>
          <button type="button" class="hub-btn-sm" onclick="HubLayersGuide.toggleAll(false)">Contraer todos</button>
          <button type="button" class="hub-btn-sm" onclick="HubLayersGuide.copyProgress(this)">📋 Copiar avance</button>
        </div>
      </div>
      <p style="margin:0 0 8px;font-size:12px;color:#475569;">${esc(tabNote)}</p>
      <div style="display:grid;gap:7px;max-height:min(340px, 37vh);overflow-y:auto;padding-right:4px;">
        ${contentHtml}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid #e2e8f0;">
        <span style="font-size:12.5px;color:#475569;">${statusLine}</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${cur > 0 ? `<button type="button" class="hub-btn-sm" onclick="HubApp.setLayerLevel(0); document.getElementById('hub-modal-root')?.remove();">Ver HUB en línea (Apagar todo)</button>` : ''}
          ${typeof activeTab === 'number' && cur < activeTab ? `<button type="button" class="hub-btn-sm primary" onclick="HubApp.setLayerLevel(${activeTab}); HubLayersGuide.open(${activeTab});">Activar hasta ${esc(ALL_LAYERS[activeTab].short)}</button>` : ''}
        </div>
      </div>`,
      'fin-modal-wide'
    );
  }

  global.HubLayersGuide = {
    open,
    runAction,
    setDone,
    toggleAll,
    copyProgress,
    refreshCounters,
    remainingPendingCount,
    totalPendingCount,
    counts: { 1: LAYER_1_ITEMS.length, 2: LAYER_2_ITEMS.length, 3: LAYER_3_ITEMS.length }
  };
})(window);
