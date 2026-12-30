// Switch "HUB actual (hoy) vs. Cambios Etapa 2 (Finanzas)" + Guía visual detallada + 14 Dudas técnicas resueltas (F-D1..F-D14) para Luis Eric
(function (global) {
  'use strict';

  const TOGGLE_KEY = 'omova_hub_v2_etapa2_enabled_v1';
  const DONE_KEY = 'omova_hub_v2_changes_done_v1';
  const DOUBTS_KEY = 'omova_hub_v2_doubts_answers_v1';

  let enabled = true;
  let activeCat = 'Todos';
  let activeModalTab = 'changes'; // 'changes' | 'doubts'

  try {
    const saved = localStorage.getItem(TOGGLE_KEY);
    if (saved === '0') enabled = false;
  } catch (e) {}

  function getDoneMap() {
    try { return JSON.parse(localStorage.getItem(DONE_KEY) || '{}'); } catch (e) { return {}; }
  }

  function saveDoneMap(map) {
    try { localStorage.setItem(DONE_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function getDoubtsMap() {
    try { return JSON.parse(localStorage.getItem(DOUBTS_KEY) || '{}'); } catch (e) { return {}; }
  }

  function saveDoubtsMap(map) {
    try { localStorage.setItem(DOUBTS_KEY, JSON.stringify(map)); } catch (e) {}
  }

  const CHANGES = [
    {
      id: 'E2-01',
      cat: 'Menú y Roles',
      kind: 'Menú lateral',
      title: 'Nuevo bloque "Finanzas" en el sidebar (hermano de Inventario y Ventas)',
      route: '/finanzas/resumen',
      before: 'El sidebar termina en Ventas (Cargar ventas, Panel de surtido, Ver ventas, Excepciones) y luego Carrito de Compra.',
      after: 'Se agrega <details open class="finance-navigation"> debajo de Ventas con 5 pantallas: Resumen financiero, Órdenes de pago y gastos, Cuentas por pagar, Precios y comparador, y Facturación y concil. (2C).',
      specs: [
        'Reusar exactamente la estructura CSS de .inventory-navigation / .sales-navigation (summary en mayúsculas, chevron SVG, punto indicador y fondo activo hsla(0,0%,100%,.15)).',
        'El último enlace ("Facturación y concil. 2C") es solo espacio reservado informativo sin lógica ni tablas en BD en esta etapa.',
        'Visibilidad por rol según los 8 perfiles de Capa 2 (Almacén Surtido, Almacén Ventas, Planeación de Materiales y Gestión de Plataformas no ven Resumen financiero ni Cuentas por pagar).'
      ],
      cta: 'Ver bloque Finanzas ↗'
    },
    {
      id: 'E2-02',
      cat: 'Menú y Roles',
      kind: 'Permisos',
      title: 'Separación de funciones en compras (usando los 8 roles de Capa 2)',
      route: '/finanzas/resumen',
      action: 'matrix',
      before: 'Roles actuales en Nova sin separación entre quien pide una orden, quien la autoriza y quien registra pagos en CXP.',
      after: 'Se integran los 8 roles vigentes de Capa 2 al ciclo de compras: Coordinador de Operaciones solicita, recibe e ingresa; Finanzas o BIZOP autorizan; Finanzas registra facturas y pagos; Administrador tiene acceso total.',
      specs: [
        'Regla dura (validada en servidor): quien crea un Borrador/Solicitada NO puede autorizar su propia orden (salvo Administrador).',
        'Solo Coordinador de Operaciones (más BIZOP/Administrador) registra Recepción de material e Ingresos PEPS.',
        'Solo Finanzas (más BIZOP/Administrador) sube facturas, registra anticipos/pagos y ajusta fechas base en Cuentas por pagar.'
      ],
      cta: 'Abrir Matriz de permisos ↗'
    },
    {
      id: 'E2-03',
      cat: 'Inventario',
      kind: 'Listados base',
      title: 'Proveedores: ficha financiera estructurada (precarga condiciones en OC)',
      route: '/inventario/entidades-fiscales',
      action: 'tab:Proveedores',
      before: 'En Listados base → Proveedores solo hay texto libre en "Condiciones" (ej. "Crédito 30 días"), sin moneda ni fecha base.',
      after: 'Se mantiene el alta rápida inline y se suma ficha estructurada: Nombre comercial, Razón social, Moneda por defecto (MXN/USD/EUR/CNY), Condición (Contado/Crédito/Anticipo + saldo/Tarjeta), Días de crédito, % Anticipo, Fecha base de vencimiento (Emisión/Factura/Recepción/Otra), Contacto, Correo de pagos y CLABE/SWIFT.',
      specs: [
        'Al elegir un proveedor en "Nueva orden de compra", el sistema precarga automáticamente moneda, condición, días de crédito y fecha base.',
        'Migración (F-D14): los proveedores existentes en producción heredan MXN/USD según origen + Fecha base = Factura y conservan su texto actual en Notas; CLABE/SWIFT y correo son opcionales.'
      ],
      cta: 'Ir a Proveedores ↗'
    },
    {
      id: 'E2-04',
      cat: 'Inventario',
      kind: 'Listados base',
      title: 'Números de importación: datos logísticos + resumen de órdenes y pagos vinculados',
      route: '/inventario/entidades-fiscales',
      action: 'tab:Números de importación',
      before: 'Solo guarda Número de importación, Pedimento y Descripción.',
      after: 'Se suman País de origen, Incoterm, Agente aduanal, TC MXN de referencia y Gastos aduanales estimados, más el botón "Órdenes (N)" que abre el concentrado de mercancía (USD) y gastos/fletes (MXN) vinculados.',
      specs: [
        'Regla multimoneda: las ODC de mercancía en USD y las ODP de aduana/flete en MXN se muestran en su moneda original, nunca sumadas entre sí.',
        'El TC de referencia de la importación es solo informativo; cada entrada PEPS (ENT) guarda su propio TC aplicado al ingresar.'
      ],
      cta: 'Ir a Importaciones ↗'
    },
    {
      id: 'E2-05',
      cat: 'Inventario',
      kind: 'Números de parte',
      title: 'Números de parte: Categoría de compra, IVA, Caja/Litros y Precios vigentes',
      route: '/inventario/numeros-de-parte',
      before: 'Muestra clave, OEM, descripción, categoría, unidad, existencia total y ritmos 1M/3M/6M/12M.',
      after: 'Conserva exactamente todas las columnas actuales y suma: Categoría de compra (Material directo / indirecto / Importación), IVA aplicable (16%/8%/0%), bandera "Caja / Litros" (litros por caja para aceites) y columna "PRECIO VIGENTE" (solo referencia/precarga, editable en ODC antes de autorizar).',
      specs: [
        'En el modal "Detalle" se conserva existencia por almacén, ritmos y recetas, y se añade la tabla de precios vigentes por proveedor con botón "Comparar en Precios ↗".',
        'Definición Caja/Litros (F-D9): el inventario vive siempre en litros/piezas enteros; Caja/Litros es solo equivalencia de compra y comparador.'
      ],
      cta: 'Ir a Números de parte ↗'
    },
    {
      id: 'E2-06',
      cat: 'Inventario',
      kind: 'Órdenes y releases',
      title: 'Flujo de aprobación (Borrador → Autorizada) y Doble Estatus (Operativo + CXP)',
      route: '/inventario/ordenes-de-compra',
      before: 'Una orden nace directo como PREAUTORIZADA y ya permite generar releases desde el segundo uno, sin visibilidad de pagos.',
      after: 'Toda orden nueva nace en Borrador → Solicitada → En validación → Autorizada → Enviada al proveedor → Pendiente de recepción → Recepción parcial → Recibida. En la tabla se muestran 2 columnas separadas: OPERATIVO y FINANCIERO (CXP).',
      specs: [
        'Regla crítica #1: Mientras esté en Borrador, Solicitada o En validación, el estatus financiero es "Sin compromiso" (NO aparece en CXP) y el botón "Release" permanece BLOQUEADO.',
        'Regla crítica #2: Al pasar a Autorizada, se habilita "Release" y la orden entra automáticamente como compromiso en Cuentas por pagar.',
        'Cierre con faltante (F-D12): si se cierra una orden con piezas faltantes (closedShort), el saldo en CXP descuenta automáticamente las piezas canceladas.'
      ],
      cta: 'Ir a Órdenes y releases ↗'
    },
    {
      id: 'E2-07',
      cat: 'Inventario',
      kind: 'Órdenes y releases',
      title: 'Botón "＋ OP" con modal de confirmación previa (evitar folios accidentales)',
      route: '/inventario/ordenes-de-compra',
      action: 'linkOp',
      before: 'Hoy en producción al hacer clic en "＋ OP" se genera e inserta un folio consecutivo OP-XXXXXX al instante sin preguntar.',
      after: 'Al hacer clic en "＋ OP" se abre un modal de confirmación donde se revisa o captura el folio ODP a vincular y se puede ir directo a la pestaña Pagos del Expediente.',
      specs: [
        'Convención de series (F-D10 / E2-15): las órdenes de pago usan un solo consecutivo ODP sin guion (ODP000001). Vincular un folio ODP a una ODC mediante ＋ OP es solo referencia y NO duplica la deuda en CXP.'
      ],
      cta: 'Probar modal ＋ OP ↗'
    },
    {
      id: 'E2-08',
      cat: 'Inventario',
      kind: 'Expediente digital',
      title: 'Expediente digital de 4 pestañas unificado en toda orden',
      route: '/inventario/ordenes-de-compra',
      action: 'expediente',
      before: 'No existe un lugar centralizado para ver facturas, anticipos, pagos parciales, comprobantes y auditoría de una orden.',
      after: 'Botón "Expediente" en Órdenes, CXP, Recepción e Ingresos que abre un modal ancho con 4 pestañas: 1. Resumen (y etapas/ajuste de fecha base CXP) · 2. Pagos (bloqueo de sobrepago) · 3. Documentos · 4. Movimientos.',
      specs: [
        '1. Resumen: proveedor, RFC, condición, etapas y fecha límite CXP (Finanzas puede ajustar manualmente la fecha base cuando hay múltiples facturas o Fecha base = Otra).',
        '2. Pagos: bloquea montos ≤ 0 o mayores al saldo pendiente (F-D7) y siempre registra en la misma moneda de la orden.',
        '3. Documentos: Factura PDF/XML, Comprobante de pago y Evidencia de recepción (PDF/XML/JPG/PNG hasta 15 MB).',
        '4. Movimientos: bitácora inmutable de auditoría.'
      ],
      cta: 'Abrir Expediente ejemplo ↗'
    },
    {
      id: 'E2-09',
      cat: 'Inventario',
      kind: 'Recepción de material',
      title: 'Puente automático Almacén → Cuentas por pagar y Documentos (cero recaptura)',
      route: '/inventario/recepcion-de-material',
      before: 'Al confirmar llegada en Recepción de material solo cambia la etapa del release a "Por ingresar".',
      after: 'Con el mismo clic de "Confirmar recepción", el sistema: (1) pasa el release a "Por ingresar", (2) si la ODC tiene Fecha base = Recepción, fija/recalcula la fecha límite en CXP, y (3) adjunta la evidencia en Documentos del Expediente.',
      specs: [
        'Múltiples recepciones (F-D4): la primera recepción física activa la fecha base de la orden (si se requiere ajustar por recepción final, Finanzas puede editar la fecha base en el Expediente).'
      ],
      cta: 'Ir a Recepción de material ↗'
    },
    {
      id: 'E2-10',
      cat: 'Inventario',
      kind: 'Ingresos PEPS',
      title: 'Ingresos (ENT-XXXXXX): conservar árbol PEPS + mostrar moneda original y TC',
      route: '/inventario/ingresos',
      before: 'Muestra releases con subfilas árbol Recepción y ENT-XXXXXX (almacén, condición, costo MXN, Disponible N).',
      after: 'Conserva 100 % el árbol PEPS, Editar entrada, Carga histórica e Ingresar a stock; añade visibilidad de moneda original y tipo de cambio aplicado en lotes extranjeros + botón "Expediente".',
      specs: [
        'Regla PEPS vs CXP (F-D8): CXP lleva la deuda en moneda original (USD/EUR/CNY sin conversión); Ingresos PEPS convierte el costo unitario sin IVA a MXN usando el TC registrado para valuar el inventario.'
      ],
      cta: 'Ir a Ingresos ↗'
    },
    {
      id: 'E2-11',
      cat: 'Finanzas',
      kind: 'Pantalla nueva',
      title: 'Resumen financiero (multimoneda estricta sin conversión automática)',
      route: '/finanzas/resumen',
      before: 'No existe tablero financiero consolidado en el HUB.',
      after: 'Nueva vista con barra de filtros transversal (buscador, RFC propietario, selector de moneda MXN/USD/EUR/CNY sin conversión, fechas y filtros avanzados), 4 KPIs, compromisos vencidos/próximos, compras por categoría y exportación XLSX.',
      specs: [
        'Regla multimoneda: los totales y gráficas SIEMPRE corresponden a una sola moneda activa; nunca se suman USD con MXN.'
      ],
      cta: 'Ir a Resumen financiero ↗'
    },
    {
      id: 'E2-12',
      cat: 'Finanzas',
      kind: 'Pantalla nueva',
      title: 'Órdenes de pago y gastos (ODP / IND / EXT) que no pasan por almacén',
      route: '/finanzas/ordenes-de-pago',
      before: 'Servicios, fletes, agentes aduanales, papelería y compras extraordinarias se llevan fuera del HUB.',
      after: 'Nueva vista con pestañas por tipo (Todas, Órdenes de pago ODP, Material indirecto IND, Compras extraordinarias EXT), flujo de aprobación idéntico al de ODC, vínculo opcional a Importación u ODC, y el mismo Expediente de 4 pestañas.',
      specs: [
        'Las ODP/IND/EXT de gastos independientes (fletes, aduanas, servicios) generan su propio compromiso en CXP al autorizarse.',
        'Vincular un folio ODP a una ODC mediante ＋ OP para pagar esa mercancía es solo referencia y NO duplica la deuda en CXP.'
      ],
      cta: 'Ir a Órdenes de pago ↗'
    },
    {
      id: 'E2-13',
      cat: 'Finanzas',
      kind: 'Pantalla nueva',
      title: 'Cuentas por pagar (CXP) con previsión de pagos clicable',
      route: '/finanzas/cuentas-por-pagar',
      before: 'No existe control de vencimientos ni saldos por pagar en el HUB.',
      after: 'Muestra exclusivamente órdenes Autorizadas (ODC + ODP + IND + EXT) con 4 tarjetas KPI clicables que filtran la tabla: Vencido, Próximos 7 días, Este mes y Próximo mes.',
      specs: [
        'Botón directo "＋ Pago / anticipo" en cada fila que actualiza saldo y pasa a Pago parcial o Liquidado.',
        'Calcula fecha límite con: Fecha base + Días de crédito. Si falta fecha base, marca "Sin vencimiento" y permite fijarla desde el Expediente.'
      ],
      cta: 'Ir a Cuentas por pagar ↗'
    },
    {
      id: 'E2-14',
      cat: 'Finanzas',
      kind: 'Pantalla nueva',
      title: 'Precios y comparador de proveedores (+ espacio reservado Fase 2C)',
      route: '/finanzas/precios',
      before: 'Las cotizaciones de proveedores se comparan manualmente en Excel (cajas vs. litros, monedas distintas).',
      after: 'Comparador lado a lado por número de parte con cantidad, envío y otros gastos; marca el mejor precio por moneda, calcula precio por litro en Caja/Litros, calcula ahorro, permite "＋ Crear ODC con este proveedor" en 1 clic, mantiene historial inmutable e importa listas XLSX/CSV.',
      specs: [
        'Nunca sobreescribe precios anteriores: cada actualización crea una nueva vigencia con fecha.',
        'La importación XLSX/CSV solo actualiza números de parte ya existentes en catálogo (rechaza claves inexistentes).',
        'Incluye espacio reservado informativo "Facturación y conciliación (Fase 2C)" sin lógica en esta etapa.'
      ],
      cta: 'Probar Comparador ↗'
    },
    {"id": "E2-15", "cat": "Inventario", "kind": "Órdenes", "title": "Terminología homologada: ODC y ODP", "route": "/inventario/ordenes-de-compra", "before": "Las órdenes de compra se llaman OC y las de pago OP u ODP.", "after": "Todo se muestra como ODC (orden de compra) y ODP (orden de pago), con folio sin guion como en el sistema de Perla: pantallas, filtros, mensajes y descargas.", "specs": ["Las ODP ligadas a una ODC y las independientes comparten un solo consecutivo ODP sin guion (reemplaza F-D10).", "Los folios históricos ya guardados en BD (OC-, OP-) NO se renombran en base de datos; solo se muestran sin guion en vista y los nuevos nacen como ODC000001 / ODP000001."], "cta": "Ir a Órdenes ↗"},
    {"id": "E2-16", "cat": "Inventario", "kind": "Órdenes", "title": "Listados ordenados por fecha de emisión", "route": "/inventario/ordenes-de-compra", "before": "Las órdenes salen en el orden en que están en la base.", "after": "Por defecto primero las más recientes; el encabezado FECHA / EMISIÓN cambia el orden.", "specs": ["Aplica en Órdenes y releases, Órdenes de pago y gastos, Cuentas por pagar y Resumen."], "cta": "Ir a Órdenes ↗"},
    {"id": "E2-17", "cat": "Inventario", "kind": "Órdenes", "title": "Filtros combinables con \"Limpiar filtros\"", "route": "/inventario/ordenes-de-compra", "before": "Solo búsqueda general y algunos selectores.", "after": "Filtros por rango de fechas, tipo, número ODC/ODP, proveedor, estatus, financiero, propietario y moneda.", "specs": ["La descarga XLSX respeta los filtros y el orden."], "cta": "Ir a Órdenes ↗"},
    {"id": "E2-18", "cat": "Inventario", "kind": "Órdenes", "title": "Descarga para firma física, requisitos por etapa y sin retroceso (Perla)", "route": "/inventario/ordenes-de-compra", "before": "Los botones aparecen o se deshabilitan sin explicar por qué ni validar documentos obligatorios.", "after": "El HUB permite descargar/imprimir la orden para firmarla en físico (\"Orden firmada\" es el estatus previo a Autorizar). Para pasar a Recibida exige: factura o acuse de recepción en ODC, y factura/respaldo + comprobante de pago en ODP.", "specs": ["Solo se avanza una etapa a la vez; nunca se regresa a un estatus anterior.", "Si una orden no se cumple y NO tiene pagos ni releases activos, se marca Cancelada (estatus final) y se genera una nueva orden; si ya tuvo pagos o entregas parciales, se usa Cerrar con faltante (F-D3)."], "cta": "Ir a Órdenes ↗"},
    {"id": "E2-19", "cat": "Inventario", "kind": "Órdenes", "title": "Ajuste real vs. factura y validación de costo en inventario (Perla)", "route": "/inventario/ordenes-de-compra", "before": "Cambiar costo o cantidad sobrescribía el valor original y solo impactaba Cuentas por pagar.", "after": "Antes de autorizar se pueden editar costos; al llegar la factura / en Recibida, «✎ Ajustar real» valida qué se recibió y cuánto costó, actualiza CXP al instante y envía el cambio de costo en inventario (PEPS) a validación.", "specs": ["No permite cantidad menor a lo ya pedido ni total menor a lo ya pagado (para faltantes de entrega usar Cerrar con faltante).", "Cuentas por pagar usa el total real de inmediato.", "El cambio de costo en inventario (releases pendientes y entradas PEPS) queda pendiente de validación por Coordinador de Operaciones o Planeación de Materiales (o Administrador); al aprobarse actualiza ENT y releases pendientes SIN recalcular ventas históricas ya cerradas."], "cta": "Ir a Órdenes ↗"}
  ];

  // 14 Dudas técnicas y casos borde anticipados al estilo Luis Eric (ya resueltos con regla recomendada)
  const DOUBTS = [
    {
      id: 'F-D1',
      ref: 'E2-06',
      title: 'Órdenes que YA existen en producción hoy (PREAUTORIZADA / PARCIAL / CONSUMIDA), ¿cómo se migran al nuevo flujo?',
      context: 'Al publicar Etapa 2 habrá órdenes creadas en Etapa 1 sin estatus de aprobación ni pagos registrados.',
      options: [
        'Migrar las existentes como Autorizada (si están abiertas/parciales) o Recibida (si están consumidas), y el flujo Borrador → Autorizada aplica solo a órdenes nuevas.',
        'Dejar las existentes fuera de CXP (solo consulta histórica) y que CXP arranque desde cero con órdenes nuevas.'
      ],
      recommended: 0,
      resolution: 'Las órdenes abiertas existentes pasan como Autorizadas (sin detener releases en curso) y las consumidas como Recibidas; el flujo Borrador → Solicitada → En validación → Autorizada aplica a toda orden nueva desde la publicación.'
    },
    {
      id: 'F-D2',
      ref: 'E2-06 / E2-19',
      title: 'Si una orden YA está Autorizada, ¿cómo se manejan "＋ Ampliar" y los cambios de costo contra factura?',
      context: 'Los costos unitarios se editan antes de autorizar (E2-19); después pueden ocurrir ampliaciones de piezas o diferencias de costo en la factura final.',
      options: [
        '＋ Ampliar actualiza el saldo en CXP con traza en Movimientos; las diferencias de costo contra factura se capturan en Recibida con "✎ Ajustar real" (actualiza CXP y envía el costo PEPS a validación).',
        'Regresar la orden a "En validación" y bloquear releases hasta que se vuelva a autorizar.'
      ],
      recommended: 0,
      resolution: 'Regla alineada con E2-19: los costos se editan libremente solo antes de autorizar; ya autorizada, ＋ Ampliar actualiza CXP con auditoría, y el ajuste real contra factura se hace en Recibida con "✎ Ajustar real" (CXP al instante + validación de costo PEPS por Coordinador de Operaciones o Planeación de Materiales, sin recalcular ventas pasadas).'
    },
    {
      id: 'F-D3',
      ref: 'E2-06 / E2-18',
      title: '¿Se puede cancelar o eliminar una orden que ya tiene pagos registrados o releases activos?',
      context: 'E2-18 indica que no hay retrocesos (si no se cumple, se cancela y se crea nueva orden), pero si ya salió dinero o hubo entregas parciales no se puede perder la trazabilidad.',
      options: [
        'Bloquear eliminación y cancelación si existen pagos registrados > 0 o releases activos (usar "Cerrar con faltante"); solo se cancela cuando no tiene pagos ni releases activos.',
        'Permitir cancelar con motivo y dejar el pago como saldo a favor del proveedor.'
      ],
      recommended: 0,
      resolution: 'Regla alineada con E2-18: si la orden no se cumple y NO tiene pagos ni releases activos, se marca Cancelada (estatus final) y se genera nueva orden. Si ya tiene pagos o entregas parciales, nunca se cancela ni elimina: se usa "Cerrar con faltante".'
    },
    {
      id: 'F-D4',
      ref: 'E2-09',
      title: 'Si una orden tiene 2 o más releases y Fecha base = Recepción, ¿cuál recepción fija el vencimiento en CXP?',
      context: 'Una OC puede recibirse en 2 entregas separadas por semanas.',
      options: [
        'La primera recepción física activa la fecha base de la orden (y Finanzas puede ajustarla manualmente en el Expediente si el proveedor factura al final).',
        'Crear un vencimiento independiente en CXP por cada release recibido.'
      ],
      recommended: 0,
      resolution: 'Para mantener CXP simple en Fase 2A/2B (1 orden = 1 saldo), la primera recepción fija automáticamente la fecha base y Finanzas cuenta con el botón "Fijar" en el Expediente → Resumen para ajustarla si aplica.'
    },
    {
      id: 'F-D5',
      ref: 'E2-03 / E2-13',
      title: 'En proveedores con "Anticipo + saldo" (ej. 30% + 15 días), ¿cómo se reflejan el anticipo y el saldo en CXP?',
      context: 'El 30% se paga al autorizar la orden y el 70% restante a los 15 días de factura o recepción.',
      options: [
        'La orden entra a CXP por el 100%; el 30% se registra como pago tipo "Anticipo" (pasa a Pago parcial) y la fecha límite controla el 70% restante.',
        'Dividir automáticamente la orden en 2 cuentas por pagar separadas (una por el anticipo y otra por el saldo).'
      ],
      recommended: 0,
      resolution: 'Una sola fila en CXP por orden: al pagar el 30% con tipo "Anticipo" el saldo baja al 70% y el estatus pasa a "Pago parcial", manteniendo la fecha límite del saldo según Fecha base + días de crédito.'
    },
    {
      id: 'F-D6',
      ref: 'E2-06 / E2-08',
      title: 'Fórmula exacta del total de una OC: ¿el costo por partida es sin IVA y el sistema suma IVA + envío + otros?',
      context: 'Hoy en producción la OC guarda "Costo neto MXN" por partida sin IVA ni fletes. CXP debe reflejar lo que realmente se paga al proveedor.',
      options: [
        'Sí: Costo unitario en partidas = sin IVA; Total CXP = (Subtotal − Descuento) + IVA + Envío + Otros gastos.',
        'Capturar el costo unitario ya con IVA incluido.'
      ],
      recommended: 0,
      resolution: 'Las partidas siempre se capturan sin IVA (igual que en facturas y comparador). El total en CXP y Expediente suma: (Subtotal − Descuento) + IVA aplicable (16%/8%/0%) + Envío + Otros gastos.'
    },
    {
      id: 'F-D7',
      ref: 'E2-08 / E2-13',
      title: '¿Se permite registrar un pago mayor al saldo pendiente (sobrepago) o en una moneda distinta a la orden?',
      context: 'Un error de dedo al capturar pagos parciales podría dejar saldos negativos o mezclar USD con MXN.',
      options: [
        'Bloquear sobrepagos (monto > saldo pendiente) y exigir siempre la misma moneda de la orden.',
        'Permitir sobrepago con advertencia y permitir pagos en otra moneda con tipo de cambio.'
      ],
      recommended: 0,
      resolution: 'Regla implementada en el prototipo: se bloquean montos ≤ 0 y pagos mayores al saldo pendiente, y el pago siempre se captura en la moneda original de la orden (MXN/USD/EUR/CNY).'
    },
    {
      id: 'F-D8',
      ref: 'E2-10 / E2-11',
      title: 'En una OC en USD, ¿cómo conviven "sin conversión en CXP" y "costo MXN en Ingresos PEPS"?',
      context: 'Finanzas exige no mezclar monedas en CXP/Resumen, pero Inventario (PEPS) valúa las entradas en MXN.',
      options: [
        'CXP y Resumen financiero mantienen la deuda 100% en USD sin convertir; Ingresos PEPS multiplica el costo unitario sin IVA × TC de referencia para valuar el lote en MXN.',
        'Guardar también las entradas PEPS en moneda extranjera.'
      ],
      recommended: 0,
      resolution: 'Separación limpia: CXP y Resumen trabajan en la moneda original sin conversión; Ingresos PEPS conserva su costeo en MXN usando el TC registrado (mostrando además la moneda original y el TC aplicado como referencia).'
    },
    {
      id: 'F-D9',
      ref: 'E2-05 / E2-14',
      title: 'En aceites con "Caja / Litros" (ej. 12 L/caja), ¿en qué unidad vive el inventario y cómo se compra?',
      context: 'Las cotizaciones de proveedores vienen por caja (12 L) o por litro, pero las ventas y recetas descuentan piezas/litros enteros.',
      options: [
        'Inventario y Existencias siguen en enteros (litros/piezas); Caja/Litros es metadata para el comparador (precio/litro) y ayuda visual en OC.',
        'Cambiar el inventario de aceites a manejar cajas con decimales.'
      ],
      recommended: 0,
      resolution: 'Misma filosofía que Fibra/Resina: el inventario nunca usa cajas decimales; Caja/Litros vive en la configuración de compra del número de parte para calcular automáticamente precio por litro en el comparador.'
    },
    {
      id: 'F-D10',
      ref: 'E2-07 / E2-12 / E2-15',
      title: '¿Las órdenes de pago ligadas a una ODC y las independientes llevan series distintas?',
      context: 'Se pidió homologar la terminología a ODP y ODC.',
      options: [
        'Una sola serie ODP- para todas las órdenes de pago.',
        'Series separadas según estén o no ligadas a una ODC.'
      ],
      recommended: 0,
      resolution: 'Una sola serie ODP-. ODC- identifica compras de inventario; IND- y EXT- se mantienen para material indirecto y compras extraordinarias.'
    },
    {
      id: 'F-D11',
      ref: 'E2-02 / E2-06',
      title: '¿Finanzas y BIZOP pueden autorizar cualquier monto, o existe un tope a partir del cual solo autoriza Administrador?',
      context: 'En el flujo de compras se puede requerir un tope por moneda a futuro, pero en el arranque conviene no frenar operación si no hay montos definidos.',
      options: [
        'Sin tope numérico obligatorio en esta etapa (parámetro opcional por moneda desactivado por defecto en ajustes), manteniendo siempre que nadie autoriza su propia orden salvo Administrador.',
        'Activar tope fijo desde el arranque (definir monto por moneda).'
      ],
      recommended: 0,
      resolution: 'Arrancar sin tope numérico obligatorio (dejando el tope como parámetro opcional desactivado por defecto) y mantener la regla dura en servidor de que nadie puede autorizar su propia orden, salvo Administrador.'
    },
    {
      id: 'F-D12',
      ref: 'E2-06',
      title: 'Si una orden autorizada se cierra con faltante ("Cerrar orden"), ¿qué pasa con el saldo en CXP?',
      context: 'Ej. Se autorizaron 100 pzas ($10,000), solo llegaron 80 ($8,000) y se cierra con 20 de faltante cerrado.',
      options: [
        'Recalcular automáticamente el compromiso en CXP descontando las piezas cerradas con faltante (debe $8,000, no $10,000) y mantener la orden en CXP si tiene saldo por pagar.',
        'Dejar el compromiso original de $10,000 y ajustar manualmente.'
      ],
      recommended: 0,
      resolution: 'Regla implementada en el prototipo: al cerrar con faltante, CXP descuenta automáticamente las piezas canceladas (closedShort) y si ya hubo piezas pedidas/recibidas la orden permanece activa en CXP por lo realmente surtido (no pasa a Cancelada).'
    },
    {
      id: 'F-D13',
      ref: 'E2-08 / E2-13',
      title: 'Si una orden recibe múltiples facturas o tiene Fecha base = "Otra", ¿cómo se fija su fecha de vencimiento?',
      context: 'En importaciones o entregas parciales puede haber 2 facturas con fechas distintas, o un acuerdo de fecha fija.',
      options: [
        'La primera factura cargada en Documentos fija la fecha base automáticamente, y Finanzas puede editar la fecha base manualmente en el Expediente → Resumen (dejando registro en Movimientos).',
        'Pedir obligatoriamente la fecha de vencimiento al crear la orden.'
      ],
      recommended: 0,
      resolution: 'Regla implementada en el prototipo: la primera factura PDF/XML fija la fecha automáticamente, y Finanzas/CXP tiene el control "Fijar" en Expediente → Resumen para corregirla o capturar fecha acordada.'
    },
    {
      id: 'F-D14',
      ref: 'E2-03',
      title: 'Al publicar Etapa 2, ¿qué pasa con los proveedores que ya existen en Listados base con texto libre en "Condiciones"?',
      context: 'Hoy en producción todos los proveedores tienen un solo campo de texto libre (ej. "Contado", "Crédito 15 días").',
      options: [
        'Migrar todos con valores seguros por defecto (Moneda = MXN para Nacional / USD para Internacional, Fecha base = Factura) conservando su texto actual en Notas para que Finanzas los afine poco a poco.',
        'Hacer obligatorios los nuevos campos al guardar cualquier orden hasta completar todos los proveedores.'
      ],
      recommended: 0,
      resolution: 'Cero fricción al arrancar: se conservan los proveedores actuales con valores seguros por defecto (MXN/USD según origen, Fecha base = Factura y su texto previo en Notas) y Finanzas va completando CLABE/SWIFT y condiciones exactas.'
    }
  ];

  function isEnabled() {
    return enabled;
  }

  function setEnabled(val, opts) {
    const next = !!val;
    const wasOff = !enabled && next;
    enabled = next;
    try { localStorage.setItem(TOGGLE_KEY, enabled ? '1' : '0'); } catch (e) {}

    if (!enabled) {
      const hash = window.location.hash.replace(/^#/, '');
      if (hash.startsWith('/finanzas/')) {
        window.location.hash = '#/inventario/ordenes-de-compra';
      }
    }
    if (global.HubAppV2) HubAppV2.render();
    if (wasOff && (!opts || opts.openGuide !== false)) {
      openGuideModal('changes');
    }
  }

  function toggleDone(id, checked) {
    const map = getDoneMap();
    if (checked) map[id] = true;
    else delete map[id];
    saveDoneMap(map);
    const cnt = Object.keys(map).filter((k) => CHANGES.some((c) => c.id === k)).length;
    const el = document.getElementById('v2-guide-done-count');
    if (el) el.textContent = `${cnt} de ${CHANGES.length} marcados como listos`;
  }

  function setDoubtAnswer(id, optIdx) {
    const map = getDoubtsMap();
    map[id] = { ...(map[id] || {}), choice: Number(optIdx) };
    saveDoubtsMap(map);
  }

  function setDoubtComment(id, text) {
    const map = getDoubtsMap();
    map[id] = { ...(map[id] || {}), comment: text };
    saveDoubtsMap(map);
  }

  function setCategory(cat) {
    activeCat = cat;
    openGuideModal('changes');
  }

  function setModalTab(tab) {
    activeModalTab = tab;
    openGuideModal(tab);
  }

  function goToExample(changeId) {
    const ch = CHANGES.find((c) => c.id === changeId);
    if (!ch) return;
    if (!enabled) setEnabled(true, { openGuide: false });
    const modal = document.getElementById('hub-modal-root');
    if (modal) modal.remove();

    if (ch.action === 'matrix') {
      HubAppV2.go(ch.route);
      setTimeout(() => HubAppV2.openRoleMatrix(), 50);
      return;
    }
    if (ch.action && ch.action.startsWith('tab:')) {
      const tabName = ch.action.slice(4);
      HubAppV2.go(ch.route);
      setTimeout(() => {
        if (global.HubViewsInvV2) HubViewsInvV2.setListadosTab(tabName);
      }, 50);
      return;
    }
    if (ch.action === 'expediente') {
      HubAppV2.go(ch.route);
      setTimeout(() => {
        const first = FinStore.getAllInvOrders(HubDB.state)[0];
        if (first && global.HubViewsFin) HubViewsFin.openExpediente(first.folio);
      }, 60);
      return;
    }
    if (ch.action === 'linkOp') {
      HubAppV2.go(ch.route);
      setTimeout(() => {
        const first = FinStore.getAllInvOrders(HubDB.state).find((o) => !o.linkedOp) || FinStore.getAllInvOrders(HubDB.state)[0];
        if (first && global.HubViewsFin) HubViewsFin.openLinkOpModal(first.folio);
      }, 60);
      return;
    }
    HubAppV2.go(ch.route);
  }

  function copyText(text, btn, okLabel) {
    const finish = () => {
      if (btn) {
        const prev = btn.textContent;
        btn.textContent = okLabel || '✓ Copiado al portapapeles';
        setTimeout(() => { btn.textContent = prev; }, 2200);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(finish, finish);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
      finish();
    }
  }

  function copyChecklist(btn) {
    const done = getDoneMap();
    const lines = [
      'GUÍA DE CAMBIOS ETAPA 2 (FINANZAS) — OMOVA HUB',
      'Prototipo de referencia: https://urouno.github.io/omova-hub-prototipo/v2/',
      '',
      ...CHANGES.map((c) => `[${done[c.id] ? 'x' : ' '}] ${c.id} (${c.kind}) — ${c.title}\n    Hoy: ${c.before}\n    Nuevo: ${c.after}`)
    ];
    copyText(lines.join('\n'), btn, '✓ Checklist copiado');
  }

  function copyDoubts(btn) {
    const ans = getDoubtsMap();
    const lines = [
      'DEFINICIONES TÉCNICAS RESUELTAS ETAPA 2 (F-D1 a F-D14) — OMOVA HUB',
      'Prototipo: https://urouno.github.io/omova-hub-prototipo/v2/',
      '',
      ...DOUBTS.map((d) => {
        const saved = ans[d.id] || {};
        const idx = saved.choice !== undefined ? saved.choice : d.recommended;
        const chosen = d.options[idx] || d.options[0];
        const extra = saved.comment ? `\n    Nota: ${saved.comment}` : '';
        return `${d.id} (${d.ref}) · ${d.title}\n    Decisión: ${chosen}\n    Regla: ${d.resolution}${extra}`;
      })
    ];
    copyText(lines.join('\n'), btn, '✓ Respuestas copiadas');
  }

  function openGuideModal(tabOverride) {
    if (tabOverride) activeModalTab = tabOverride;
    const done = getDoneMap();
    const doneCount = Object.keys(done).filter((k) => CHANGES.some((c) => c.id === k)).length;
    const ans = getDoubtsMap();
    const cats = ['Todos', 'Menú y Roles', 'Inventario', 'Finanzas'];
    const list = activeCat === 'Todos' ? CHANGES : CHANGES.filter((c) => c.cat === activeCat);
    const esc = HubViews.esc;

    let bodyHtml = '';

    if (activeModalTab === 'changes') {
      bodyHtml = `
        <div class="v2-guide-toolbar">
          <div class="v2-guide-cats">
            ${cats.map((cat) => {
              const n = cat === 'Todos' ? CHANGES.length : CHANGES.filter((c) => c.cat === cat).length;
              return `<button type="button" class="fin-subtab ${activeCat === cat ? 'is-active' : ''}" style="padding:5px 11px;font-size:12px;" onclick="HubGuideV2.setCategory('${cat}')">${cat} <span class="count">${n}</span></button>`;
            }).join('')}
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span id="v2-guide-done-count" style="font-size:12px;font-weight:700;color:#13954d;">${doneCount} de ${CHANGES.length} marcados como listos</span>
            <button type="button" class="fin-btn" onclick="HubGuideV2.copyChecklist(this)">📋 Copiar checklist</button>
          </div>
        </div>
        <div class="v2-guide-list">
          ${list.map((c, idx) => `
            <details class="v2-guide-card" ${idx < 2 ? 'open' : ''}>
              <summary class="v2-guide-summary">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">
                  <span class="v2-guide-id">${esc(c.id)}</span>
                  <span class="fin-type-pill">${esc(c.kind)}</span>
                  <strong style="font-size:13.5px;color:#172b4d;">${esc(c.title)}</strong>
                </div>
                <label class="v2-guide-check" onclick="event.stopPropagation();">
                  <input type="checkbox" ${done[c.id] ? 'checked' : ''} onchange="HubGuideV2.toggleDone('${c.id}', this.checked)">
                  Listo
                </label>
              </summary>
              <div class="v2-guide-body">
                <div class="v2-guide-diff">
                  <div class="v2-diff-box is-before">
                    <span class="v2-diff-label">HOY EN PRODUCCIÓN (Switch APAGADO)</span>
                    <p>${esc(c.before)}</p>
                  </div>
                  <div class="v2-diff-box is-after">
                    <span class="v2-diff-label">NUEVO EN ETAPA 2 (Switch ENCENDIDO)</span>
                    <p>${esc(c.after)}</p>
                  </div>
                </div>
                <ul class="v2-guide-specs">
                  ${c.specs.map((s) => `<li>${esc(s)}</li>`).join('')}
                </ul>
                <div style="display:flex;justify-content:flex-end;margin-top:8px;">
                  <button type="button" class="fin-btn primary" onclick="HubGuideV2.goToExample('${c.id}')">${esc(c.cta)}</button>
                </div>
              </div>
            </details>
          `).join('')}
        </div>`;
    } else {
      bodyHtml = `
        <div class="v2-guide-toolbar">
          <span style="font-size:12.5px;color:#334155;"><strong>14 casos borde anticipados</strong> (migración, sobrepagos, cierres con faltante, múltiples recepciones/facturas, series de folios y PEPS). Todas ya tienen decisión recomendada y aplicada en el prototipo.</span>
          <button type="button" class="fin-btn primary" onclick="HubGuideV2.copyDoubts(this)">📋 Copiar respuestas para Luis</button>
        </div>
        <div class="v2-guide-list">
          ${DOUBTS.map((d, idx) => {
            const saved = ans[d.id] || {};
            const chosen = saved.choice !== undefined ? saved.choice : d.recommended;
            const comment = saved.comment || '';
            return `
              <details class="v2-guide-card" ${idx < 3 ? 'open' : ''}>
                <summary class="v2-guide-summary">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">
                    <span class="v2-guide-id" style="background:#2864c7;">${esc(d.id)}</span>
                    <span class="fin-type-pill">${esc(d.ref)}</span>
                    <strong style="font-size:13px;color:#172b4d;">${esc(d.title)}</strong>
                  </div>
                  <span class="fin-badge op-autorizada">Resuelta</span>
                </summary>
                <div class="v2-guide-body">
                  <p style="margin:0 0 8px;font-size:12px;color:#60718a;">${esc(d.context)}</p>
                  <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px;">
                    ${d.options.map((opt, i) => `
                      <label style="display:flex;align-items:flex-start;gap:8px;padding:7px 9px;border-radius:7px;border:1px solid ${chosen === i ? '#86efac' : '#e2e8f0'};background:${chosen === i ? '#f0fdf4' : '#ffffff'};font-size:12px;color:#172b4d;cursor:pointer;">
                        <input type="radio" name="doubt_${esc(d.id)}" ${chosen === i ? 'checked' : ''} onchange="HubGuideV2.setDoubtAnswer('${esc(d.id)}', ${i}); HubGuideV2.openGuideModal('doubts');" style="margin-top:2px;">
                        <span>${i === d.recommended ? '<strong>(Recomendada)</strong> ' : ''}${esc(opt)}</span>
                      </label>
                    `).join('')}
                  </div>
                  <div style="background:#eef6ff;border:1px solid #bfdbfe;border-radius:7px;padding:7px 10px;font-size:12px;color:#1e3a8a;margin-bottom:8px;">
                    <strong>Regla aplicada en v2:</strong> ${esc(d.resolution)}
                  </div>
                  <input type="text" placeholder="Comentario opcional de Arturo para Luis…" value="${esc(comment)}" onchange="HubGuideV2.setDoubtComment('${esc(d.id)}', this.value)" style="width:100%;padding:6px 9px;border:1px solid #d7e0eb;border-radius:6px;font-size:12px;">
                </div>
              </details>`;
          }).join('')}
        </div>`;
    }

    HubViews.showModal(
      `Guía de cambios Etapa 2 para Luis Eric`,
      `<p style="margin-top:0;font-size:12.5px;color:#334155;line-height:1.45;">
        Usa el switch <strong>Cambios Etapa 2</strong> del topbar para comparar el <strong>HUB actual en producción (apagado)</strong> contra <strong>Etapa 2 Finanzas (encendido)</strong>.
      </p>
      <div class="fin-exp-tabs" style="margin-bottom:10px;">
        <button type="button" class="fin-exp-tab ${activeModalTab === 'changes' ? 'is-active' : ''}" onclick="HubGuideV2.setModalTab('changes')">1. Lista de cambios (${CHANGES.length})</button>
        <button type="button" class="fin-exp-tab ${activeModalTab === 'doubts' ? 'is-active' : ''}" onclick="HubGuideV2.setModalTab('doubts')">2. Dudas técnicas resueltas (F-D1 a F-D${DOUBTS.length})</button>
      </div>
      ${bodyHtml}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid #e5eaf0;">
        <span style="font-size:12.5px;color:#52657d;">
          Modo actual: <strong style="color:${enabled ? '#13954d' : '#c53b3b'};">${enabled ? 'Cambios Etapa 2 ENCENDIDO' : 'HUB actual en línea (APAGADO)'}</strong>
        </span>
        <div style="display:flex;gap:8px;">
          <button type="button" class="fin-btn" onclick="HubGuideV2.setEnabled(${!enabled}, {openGuide:false}); document.getElementById('hub-modal-root').remove();">
            ${enabled ? 'Ver HUB actual (apagar switch)' : 'Activar cambios Etapa 2'}
          </button>
          <button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove()">Cerrar guía</button>
        </div>
      </div>`,
      'fin-modal-wide'
    );
  }

  global.HubGuideV2 = {
    CHANGES,
    DOUBTS,
    isEnabled,
    setEnabled,
    toggleDone,
    setDoubtAnswer,
    setDoubtComment,
    setCategory,
    setModalTab,
    goToExample,
    copyChecklist,
    copyDoubts,
    openGuideModal
  };
})(window);
