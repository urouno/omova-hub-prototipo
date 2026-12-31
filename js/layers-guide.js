// Guía de cambios pendientes organizada por 3 capas acumulativas (Capa 1 → Capa 2 → Capa 3)
// + pestaña de Historial publicados (41 cambios previos + dudas confirmadas D1-D22)
// + checkboxes persistentes en localStorage para marcar los cambios que ya están listos.
(function (global) {
  'use strict';

  const DONE_STORAGE_KEY = 'omova-hub-changes-done-20261229';

  // Changes already live in Omova HUB (31 Dec 2026); they start as done.
  const LIVE_ITEMS = ['31', '36', '42', '43', '47', '48', '49', '50', '51', '52', '54', '56', '57'];

  const LAYER_1_ITEMS = [
    {
      id: '47',
      code: '#47',
      title: 'Ajuste a la baja de existencias con confirmación de BIZOP',
      summary: 'Solo hacia abajo y en unidad base entera (pza, cm², g) en AZ/FULL/DEV; no reserva stock mientras espera confirmación (revalida saldo al confirmar) y registra AJUSTE (−) en Kardex al aprobarlo otro usuario en sesión con rol BIZOP o Administrador.',
      actions: [
        { label: 'Probar en Existencias', layer: 1, route: '/inventario/existencias' },
        { label: 'Ver Kardex', layer: 1, route: '/inventario/movimientos', secondary: true }
      ]
    },
    {
      id: '42',
      code: '#42',
      title: 'Separar pza, g y cm² en Existencias, etiquetas en Recepción/Ingresos y unidad base en Números de parte',
      summary: 'Separa piezas, g y cm² en tarjetas y total de Existencias (mapeando OCF rollo/M LINEAL/M2 → cm² y chopped/resinas/KILOS/KG → g sin depender de #36); corrige "kilos · m lineal" → "g · cm²" en Recepción/Ingresos; y muestra la unidad base real en Números de parte.',
      actions: [
        { label: 'Ver tarjetas en Existencias', layer: 1, route: '/inventario/existencias' },
        { label: 'Ver Ingresos', layer: 1, route: '/inventario/ingresos', secondary: true },
        { label: 'Ver Números de parte', layer: 1, route: '/inventario/numeros-de-parte', secondary: true }
      ]
    },
    {
      id: '36',
      code: '#36',
      title: 'Activar purchase_unit (m² y kg) en catálogo/compras y aviso en Carga inicial',
      summary: 'Migra en BD las 17 claves OCF (M2 × 10,000 y KG × 1,000), deja purchase_unit y factor editables en Números de parte (alta/edición/XLSX), conserva la unidad de órdenes ya abiertas y muestra aviso en Carga inicial de que siempre entra en unidad base.',
      actions: [
        { label: 'Probar en Números de parte', layer: 1, route: '/inventario/numeros-de-parte' },
        { label: 'Ver Carga inicial', layer: 1, route: '/inventario/carga-inicial', secondary: true }
      ]
    },
    {
      id: '43',
      code: '#43',
      title: 'Bloqueo de pedimentos E+ en formularios, edición autorizada y XLSX como texto',
      summary: 'Rechaza notación científica (E+) en frontend y servidor, exporta Pedimento como texto en XLSX y habilita edición de pedimento en Ingresos para BIZOP, Finanzas y Administrador con bitácora (actualizando entrada y Kardex). [Por confirmar: 15 dígitos estrictos solo en importaciones vs. folios nacionales en Carga histórica.]',
      actions: [
        { label: 'Ver Ingresos', layer: 1, route: '/inventario/ingresos', before: () => { if (global.HubViewsInv) HubViewsInv.setReleaseStage('ingresos', ''); } },
        { label: 'Ver Importaciones', layer: 1, route: '/inventario/entidades-fiscales', secondary: true, before: () => { if (global.HubViewsInv) HubViewsInv.setListadosTab('Números de importación'); } }
      ]
    },
    {
      id: '31',
      code: '#31',
      title: 'Evitar traslape de columna REVISIÓN en Ver ventas a 1280px',
      summary: 'Compacta anchos y paddings de la tabla para que quepa en 1280px sin scroll horizontal, y en pantallas menores mantiene REVISIÓN con fondo sólido y sombra lateral.',
      actions: [{ label: 'Ver en Ver ventas', layer: 1, route: '/ventas' }]
    },
    {
      id: '48',
      code: '#48',
      title: 'Claves de número de parte con punto decimal (ej. OMJ-002.3) en todo el HUB y validador de Omova Hub',
      summary: 'Acepta A-Z, 0-9, "-" y "." (sin punto al inicio/final ni "..") en todo el HUB; valida catálogo en nuevas importaciones de Omova Hub (error bloqueante en claves inexistentes como CCF-001) y deshabilita CONFIRMAR IMPORTACIÓN hasta subir archivo corregido.',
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
      summary: 'Para cualquier venta normal o Full en authorized + warehouse_exited: false, muestra "✓ Autorizada · sin salida" con botón directo "Dar salida" y deja "Volver a revisión" (regresa a Por revisar sin tocar inventario).',
      actions: [
        { label: 'Ver caso #2000020365301480', layer: 1, route: '/ventas', before: () => { if (global.HubViewsVentas) HubViewsVentas.setField('reviewQuery', '2000020365301480'); } }
      ]
    },
    {
      id: '50',
      code: '#50',
      title: 'No cerrar OC como CONSUMIDA con releases abiertos (DC165), tope y validación en Ingresar',
      summary: 'Mantiene la OC en PARCIAL mientras tenga releases abiertos (recalcula existentes como DC165 al publicar), impide superar piezas autorizadas sin Ampliar y permite varios ingresos parciales por release (> 0 y ≤ pendiente; Cerrar con faltante solo si el resto ya no llegará).',
      actions: [
        { label: 'Ver DC165 en Órdenes', layer: 1, route: '/inventario/ordenes-de-compra', before: () => { if (global.HubViewsInv) HubViewsInv.setOrdFilter('ordQuery', 'DC165'); } },
        { label: 'Probar Ingresar', layer: 1, route: '/inventario/ingresos', secondary: true, before: () => { if (global.HubViewsInv) HubViewsInv.setReleaseStage('ingresos', 'to_ingress'); } }
      ]
    },
    {
      id: '51',
      code: '#51',
      title: 'Candados en cantidades enteras (Editar receta) y + Nuevo traslado',
      summary: 'Exige enteros ≥ 1 en CANT. al editar receta (todas las líneas); en Nuevo traslado bloquea De = A, exige enteros ≥ 1 y Propietario obligatorio, validando y descontando PEPS solo del saldo de ese propietario en origen.',
      actions: [
        { label: 'Probar en Traslados', layer: 1, route: '/inventario/traslados' },
        { label: 'Probar en Cargar ventas', layer: 1, route: '/ventas/cargar', secondary: true }
      ]
    },
    {
      id: '52',
      code: '#52',
      title: 'Candados contra duplicados y errores en Proveedores, Importaciones, Categorías y Órdenes',
      summary: 'RFC/ID fiscal único al capturar en Proveedores; bloqueo de pedimentos repetidos al crear/editar Importaciones; catálogo controlado de Categorías en Listados base (Planeación/BIZOP/Administrador); bloqueo de OC sin folio o duplicadas y advertencia confirmable si el costo varía ≥ 50% vs. último costo en la misma moneda.',
      actions: [
        { label: 'Probar en Listados base', layer: 1, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInv) HubViewsInv.setListadosTab('Números de importación'); } },
        { label: 'Ver Órdenes', layer: 1, route: '/inventario/ordenes-de-compra', secondary: true }
      ]
    },
    {
      id: '54',
      code: '#54',
      title: 'Filtro Devueltas, desglose DEV vs Merma y Descargar XLSX en Ver ventas',
      summary: 'Lleva toda venta con devolución total o parcial al filtro Devueltas (fuera de Con salida sin devolución), desglosa DEV vs Merma en Ver detalle y agrega Descargar XLSX con filtros activos y # VENTA como texto.',
      actions: [
        { label: 'Ver Devueltas y XLSX', layer: 1, route: '/ventas', before: () => { if (global.HubViewsVentas) HubViewsVentas.setField('reviewExitFilter', 'returned'); } }
      ]
    },
    {
      id: '56',
      code: '#56',
      title: 'Formato siempre real en Cargar ventas (Sin stock y Cancelada en su lugar)',
      summary: 'Formato muestra siempre Individual o Conjunta (más + Full si aplica) sin mezclarse con estatus; Sin stock y su motivo van en Fecha/hora de entrega, y Cancelada y su motivo debajo del número de venta.',
      actions: [{ label: 'Ver en Cargar ventas', layer: 1, route: '/ventas/cargar' }]
    },
    {
      id: '57',
      code: '#57',
      title: 'Validación de # Venta con guiones y ASIN sin distinguir mayúsculas/minúsculas en Amazon',
      summary: 'Acepta dígitos y guiones (0-9 y -) en # VENTA detectando duplicados sin guiones ni espacios, y valida el ASIN en Amazon sin distinguir mayúsculas/minúsculas guardándolo en MAYÚSCULAS.',
      actions: [{ label: 'Probar en Cargar ventas (Amazon)', layer: 1, route: '/ventas/cargar', before: () => { if (global.HubViewsVentas) HubViewsVentas.setChannel('amazon'); } }]
    }
  ];

  const LAYER_2_ITEMS = [
    {
      id: '46',
      code: '#46',
      title: 'Activar los 8 roles y la matriz de permisos (P-01 a P-52)',
      summary: 'Un rol por usuario (Administrador, BIZOP, Finanzas, Planeación de Materiales, Coordinador de Operaciones, Almacén Surtido, Almacén Ventas y Gestión de Plataformas) validado en menú/UI y servidor. Los permisos se editan en Recursos → Roles; /seguridad/accesos queda como Matriz de consulta y auditoría para Administrador y BIZOP.',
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
      summary: 'Retira el botón Eliminar en Movimientos (Kardex) y Traslados para todos los perfiles (incluido Administrador) y bloquea eliminar ventas que ya tienen salida de almacén; ventas sin salida siguen la matriz.',
      actions: [
        { label: 'Verificar en Movimientos', layer: 2, route: '/inventario/movimientos' },
        { label: 'Verificar en Traslados', layer: 2, route: '/inventario/traslados', secondary: true }
      ]
    },
    {
      id: 'L2-D17',
      code: 'D17',
      title: 'Panel de surtido para el Coordinador de Operaciones (consulta e impresión sin escanear)',
      summary: 'El Coordinador de Operaciones consulta prioridades e imprime comandas (individual y masiva) sin escanear ni reportar Sin stock/Cancelar desde el Panel; escanear e incidencias quedan en Almacén Surtido, BIZOP y Administrador.',
      actions: [{ label: 'Probar en Panel de surtido', layer: 2, route: '/ventas/surtido' }]
    }
  ];

  const LAYER_3_ITEMS = [
    {
      id: 'C3-01',
      code: 'C3-01',
      title: 'Bloque lateral Finanzas y Compras (5 pantallas)',
      summary: 'Agrega debajo de Ventas: Resumen financiero, Órdenes de pago y gastos, Cuentas por pagar, Precios y comparador, y Facturación y concil. (2C, solo espacio reservado informativo sin lógica ni tablas en Capa 3).',
      actions: [{ label: 'Abrir Resumen financiero', layer: 3, route: '/finanzas/resumen' }]
    },
    {
      id: 'C3-02',
      code: 'C3-02',
      title: 'Separación de funciones en compras (usando los 8 roles de Capa 2)',
      summary: 'Coordinador de Operaciones solicita, recibe e ingresa; Finanzas o BIZOP autorizan (validado en servidor: nadie autoriza su propia orden, salvo Administrador; sin tope numérico obligatorio en esta etapa, opcional por configuración); Finanzas registra facturas y pagos.',
      actions: [{ label: 'Ver Matriz de compras', layer: 3, action: 'matrix' }]
    },
    {
      id: 'C3-03',
      code: 'C3-03',
      title: 'Proveedores con ficha financiera estructurada',
      summary: 'Suma moneda por defecto (MXN/USD/EUR/CNY), condición (Contado/Crédito/Anticipo), días de crédito, fecha base de vencimiento, contacto y CLABE/SWIFT (campos opcionales en migración; los existentes heredan MXN/USD según origen y Fecha base = Factura). Precarga condiciones en nuevas órdenes.',
      actions: [{ label: 'Abrir Proveedores', layer: 3, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInvV2) HubViewsInvV2.setListadosTab('Proveedores'); } }]
    },
    {
      id: 'C3-04',
      code: 'C3-04',
      title: 'Números de importación con datos logísticos y órdenes vinculadas',
      summary: 'Agrega país de origen, Incoterm, agente aduanal, TC de referencia (solo informativo; cada entrada ENT guarda su propio TC) y concentrado de órdenes en USD y gastos en MXN sin mezclar monedas.',
      actions: [{ label: 'Abrir Importaciones', layer: 3, route: '/inventario/entidades-fiscales', before: () => { if (global.HubViewsInvV2) HubViewsInvV2.setListadosTab('Números de importación'); } }]
    },
    {
      id: 'C3-05',
      code: 'C3-05',
      title: 'Números de parte con categoría de compra, IVA y precios vigentes',
      summary: 'Suma categoría de compra, tasa de IVA, equivalencia Caja/Litros (solo compra/comparador; inventario sigue en enteros) y precio vigente solo como referencia/precarga (editable en ODC antes de autorizar).',
      actions: [{ label: 'Abrir Números de parte', layer: 3, route: '/inventario/numeros-de-parte' }]
    },
    {
      id: 'C3-06',
      code: 'C3-06',
      title: 'Flujo de aprobación (Borrador → Autorizada) y Doble Estatus',
      summary: 'Separa estatus operativo (Borrador → Solicitada → En validación → Autorizada → Enviada → Pendiente/Parcial/Recibida) del financiero (Sin compromiso → Pendiente → Pago parcial → Liquidado). Órdenes existentes abiertas migran como Autorizadas y consumidas como Recibidas; releases bloqueados hasta Autorizada.',
      actions: [{ label: 'Abrir Órdenes y releases', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      id: 'C3-07',
      code: 'C3-07',
      title: 'Botón ＋ OP con confirmación previa y homologación ODC/ODP',
      summary: 'Modal de confirmación antes de vincular un folio ODP a una ODC (evita folios accidentales) y homologación visible a ODC/ODP sin guion (ODC000001 / ODP000001) para nuevos registros y vista, sin renombrar folios históricos en BD.',
      actions: [{ label: 'Probar en Órdenes', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      id: 'C3-08',
      code: 'C3-08',
      title: 'Expediente digital unificado de 4 pestañas por orden',
      summary: 'Modal único por orden con 4 pestañas: 1. Resumen (y etapas/fecha base CXP), 2. Pagos (bloquea sobrepagos y distinta moneda), 3. Documentos (PDF/XML/JPG/PNG hasta 15 MB) y 4. Movimientos (auditoría inmutable).',
      actions: [{ label: 'Abrir Órdenes', layer: 3, route: '/inventario/ordenes-de-compra' }]
    },
    {
      id: 'C3-09',
      code: 'C3-09',
      title: 'Puente automático Almacén → Cuentas por pagar y Documentos',
      summary: 'Al confirmar la primera recepción física, fija la fecha base en CXP si la orden usa Fecha base = Recepción (ajustable por Finanzas en Expediente) y adjunta la evidencia en Documentos sin recaptura.',
      actions: [{ label: 'Abrir Recepción', layer: 3, route: '/inventario/recepcion-de-material' }]
    },
    {
      id: 'C3-10',
      code: 'C3-10',
      title: 'Ingresos PEPS con moneda original y tipo de cambio',
      summary: 'Conserva trazabilidad por entrada (ENT-XXXXXX) valuada en MXN con el TC registrado, mostrando moneda original y TC como referencia mientras CXP mantiene la deuda en moneda original.',
      actions: [{ label: 'Abrir Ingresos', layer: 3, route: '/inventario/ingresos' }]
    },
    {
      id: 'C3-11',
      code: 'C3-11',
      title: 'Resumen financiero multimoneda estricta',
      summary: 'Muestra compromisos y vencimientos filtrados por una sola moneda activa (MXN / USD / EUR / CNY) sin conversiones ni sumas entre monedas distintas.',
      actions: [{ label: 'Ver Resumen financiero', layer: 3, route: '/finanzas/resumen' }]
    },
    {
      id: 'C3-12',
      code: 'C3-12',
      title: 'Órdenes de pago y gastos (ODP / IND / EXT)',
      summary: 'Gestiona gastos que no pasan por almacén (fletes, aduanas, indirectos, extraordinarios) con su propio compromiso en CXP al autorizarse. Vincular un folio ODP a una ODC mediante ＋ OP para pagar esa mercancía es solo referencia y no duplica la deuda en CXP.',
      actions: [{ label: 'Ver Órdenes de pago', layer: 3, route: '/finanzas/ordenes-de-pago' }]
    },
    {
      id: 'C3-13',
      code: 'C3-13',
      title: 'Cuentas por pagar (CXP) con previsión de pagos clicable',
      summary: '4 tarjetas clicables (Vencido, Próximos 7 días, Este mes, Próximo mes), registro de anticipos/pagos parciales en la misma moneda sin sobrepago y ajuste de fecha base desde el Expediente.',
      actions: [{ label: 'Ver Cuentas por pagar', layer: 3, route: '/finanzas/cuentas-por-pagar' }]
    },
    {
      id: 'C3-14',
      code: 'C3-14',
      title: 'Precios y comparador de proveedores (+ espacio reservado Fase 2C)',
      summary: 'Compara cotizaciones por número de parte (incluye precio por litro en Caja/Litros), conserva historial inmutable e importa XLSX/CSV solo de claves existentes en catálogo (rechaza inexistentes).',
      actions: [
        { label: 'Ver Precios y comparador', layer: 3, route: '/finanzas/precios' },
        { label: 'Ver Facturación (2C)', layer: 3, route: '/finanzas/facturacion', secondary: true }
      ]
    },
    {
      id: 'C3-15',
      code: 'C3-15',
      title: 'Reglas de Finanzas (Perla): descarga para firma física, requisitos por etapa, sin retroceso y costo PEPS validado',
      summary: 'Permite descargar/imprimir la orden para firma física ("Orden firmada" es el estatus previo a Autorizar); para Recibida exige factura o acuse de recepción en ODC, y factura + comprobante de pago en ODP; sin retrocesos (si no tiene pagos ni releases activos se cancela y se crea nueva orden; si ya tuvo movimientos se cierra con faltante); costos se editan antes de autorizar y el ajuste real contra factura en Recibida actualiza CXP al instante y envía el cambio de costo PEPS a validación de Coordinador de Operaciones o Planeación de Materiales (actualiza ENT y releases pendientes sin recalcular ventas pasadas).',
      actions: [
        { label: 'Probar en Órdenes (ODC)', layer: 3, route: '/inventario/ordenes-de-compra' },
        { label: 'Probar en Órdenes de pago (ODP)', layer: 3, route: '/finanzas/ordenes-de-pago', secondary: true }
      ]
    }
  ];

  const ALL_LAYERS = {
    1: { label: 'Capa 1 · Ajustes', short: 'Capa 1', items: LAYER_1_ITEMS, note: `Activa únicamente la Capa 1 (${LAYER_1_ITEMS.length} ajustes). Todos ya están en línea en Omova HUB desde el 31 de diciembre de 2026. Falta un paso, desde el HUB: otro administrador debe confirmar en Existencias el ajuste de OMV2 (80, duplicada con OMUV2).` },
    2: { label: 'Capa 2 · Roles', short: 'Capa 2', items: LAYER_2_ITEMS, note: 'Suma Roles y permisos encima de Capa 1 (activa Capa 1 + Capa 2). Ya está programada y con los roles asignados en Omova HUB, pero apagada. Falta, desde el HUB: crear el usuario de Omar Montoya y decidir el rol de Ivan (sin rol perdería el acceso). Después, avisar a Luis para encenderla.' },
    3: { label: 'Capa 3 · Compras', short: 'Capa 3', items: LAYER_3_ITEMS, note: 'Suma Compras y Finanzas encima de Roles y Ajustes (activa Capa 1 + Capa 2 + Capa 3). Ya está programada en Omova HUB, pero apagada. Falta que Luis pruebe la subida de archivos de más de 4 MB y que le avisen para encenderla.' }
  };

  let activeTab = 1; // 1 | 2 | 3 | 'history'
  let actionRegistry = [];

  function getHistoryItems() {
    return (global.HubHistory && Array.isArray(global.HubHistory.historyCards)) ? global.HubHistory.historyCards : [];
  }

  function getDoneMap() {
    const base = {};
    LIVE_ITEMS.forEach((id) => { base[id] = true; });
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
      tabNote = 'Cambios anteriores (#1–#30, #32–#35, #37–#41, #44–#45) ya publicados y verificados en Omova HUB v3.32.0, junto con las dudas confirmadas D1–D35. Se conservan aquí como referencia histórica y puedes expandir o marcar cualquiera.';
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
      `Cambios por capa e historial (${remainingPendingCount()} pendientes · ${hist.length} publicados)`,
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
