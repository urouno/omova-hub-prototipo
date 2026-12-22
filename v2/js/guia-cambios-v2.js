// Switch "HUB actual (hoy) vs. Cambios Etapa 2 (Finanzas)" + Guía visual detallada para Luis Eric
(function (global) {
  'use strict';

  const TOGGLE_KEY = 'omova_hub_v2_etapa2_enabled_v1';
  const DONE_KEY = 'omova_hub_v2_changes_done_v1';

  let enabled = true;
  let activeCat = 'Todos';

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
        'El último enlace lleva etiqueta discreta "2C" porque su alcance funcional queda reservado para Fase 2C.',
        'Visibilidad por rol: Solicitante y Almacén no ven Resumen financiero ni Cuentas por pagar.'
      ],
      cta: 'Ver bloque Finanzas ↗'
    },
    {
      id: 'E2-02',
      cat: 'Menú y Roles',
      kind: 'Permisos',
      title: 'Matriz de 5 roles y separación estricta de funciones (regla de 3 roles)',
      route: '/finanzas/resumen',
      action: 'matrix',
      before: 'Roles actuales en Nova sin separación entre quien pide una orden, quien la autoriza y quien registra pagos en CXP.',
      after: '5 roles operativos claros: Solicitante (Armando/Chaires), Validador/Autorizador, Almacén (Operador), Finanzas/CXP (Perla) y Dirección (Omar).',
      specs: [
        'Regla dura: quien crea un Borrador/Solicitada NO puede autorizar su propia orden.',
        'Solo Almacén registra Recepción de material e Ingresos PEPS.',
        'Solo Finanzas/CXP sube facturas, registra anticipos/pagos y cierra saldos en Cuentas por pagar.',
        'Usa el selector "Rol:" en la barra superior de este prototipo para ver cómo se habilitan/deshabilitan botones en tiempo real.'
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
        'Sin romper los registros existentes: los proveedores previos heredan MXN + condiciones actuales hasta editarse.'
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
        'Regla multimoneda: en el concentrado de una importación, las OC de mercancía en USD y las ODP de aduana/flete en MXN se muestran en su moneda original, nunca sumadas entre sí.'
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
      after: 'Conserva exactamente todas las columnas actuales y suma: Categoría de compra (Material directo / indirecto / Importación), IVA aplicable (16%/8%/0%), bandera "Caja / Litros" (litros por caja para aceites) y columna "PRECIO VIGENTE" (solo lectura).',
      specs: [
        'En el modal "Detalle" del número de parte se conserva existencia por almacén, ritmos y recetas, y se añade la tabla de precios vigentes por proveedor con botón "Comparar en Precios ↗".',
        'No se quita ni se mueve ninguna columna operativa actual de Armando.'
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
      after: 'Toda orden nueva nace en Borrador → Solicitada → En validación → Autorizada → Enviada → Recepción parcial → Recibida. En la tabla se muestran 2 columnas separadas: OPERATIVO y FINANCIERO (CXP).',
      specs: [
        'Regla crítica #1: Mientras esté en Borrador, Solicitada o En validación, el estatus financiero es "Sin compromiso" (NO aparece en Cuentas por pagar) y el botón "Release" permanece BLOQUEADO.',
        'Regla crítica #2: Al pasar a Autorizada, se habilita "Release" y la orden entra automáticamente como compromiso en Cuentas por pagar.',
        'Conserva intactas todas las acciones actuales de producción: Detalle (subtabla expandida), ＋ Ampliar, ✎ Costos, Release, Cerrar orden y Eliminar.'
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
      after: 'Al hacer clic en "＋ OP" se abre un modal de confirmación donde se revisa o captura el folio OP-XXXXXX a vincular y se puede ir directo a la pestaña Pagos del Expediente.',
      specs: [
        'Evita saltos de folios consecutivos por clics accidentales y deja registro en la bitácora de movimientos del Expediente.'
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
      after: 'Botón "Expediente" en Órdenes, CXP, Recepción e Ingresos que abre un modal ancho con 4 pestañas: 1. Resumen · 2. Pagos · 3. Documentos · 4. Movimientos.',
      specs: [
        '1. Resumen: proveedor, RFC propietario, moneda, condición, fecha base, vencimiento calculado, total, pagado y saldo.',
        '2. Pagos: historial de anticipos/parciales/liquidación + botón "＋ Registrar pago / anticipo" (actualiza saldo y estatus CXP al instante).',
        '3. Documentos: carga y consulta de Factura PDF/XML, Comprobante de pago y Evidencia de recepción (si sube Factura y no había fecha de factura, se guarda automáticamente).',
        '4. Movimientos: bitácora inmutable con fecha, hora, usuario y acción.'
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
      after: 'Con el mismo clic de "Confirmar recepción" (sin pasos extra para almacén), el sistema: (1) pasa el release a "Por ingresar", (2) si la OC tiene Fecha base = Recepción, recalcula su fecha límite en CXP al instante, y (3) adjunta la evidencia/remisión en la pestaña Documentos del Expediente.',
      specs: [
        'En la tabla de Recepción se muestra la regla CXP de la OC (ej. "Recepción + 30d · Pendiente") y acceso al Expediente.',
        'El modal "Recibir material" conserva Release, Almacén, Fecha de llegada y Folio, y añade campo opcional de archivo de evidencia.'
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
        'No altera la lógica PEPS de descuentos ni las existencias por almacén (AZ / FULL / DEV).'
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
      after: 'Nueva vista con barra de filtros transversal (buscador, RFC propietario, selector de moneda MXN/USD/EUR/CNY sin conversión, fechas y filtros avanzados), 4 KPIs, compromisos vencidos/próximos, gráfica de compras por categoría y exportación XLSX.',
      specs: [
        'Regla multimoneda: los totales y gráficas SIEMPRE corresponden a una sola moneda activa; nunca se suman USD con MXN.',
        'Incluye botón "Imprimir / PDF" limpio (@media print oculta sidebar y filtros).'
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
      after: 'Nueva vista con pestañas por tipo (Todas, Órdenes de pago ODP, Material indirecto IND, Compras extraordinarias EXT), flujo de aprobación idéntico al de OC, vínculo opcional a Importación u OC, y el mismo Expediente de 4 pestañas.',
      specs: [
        'Al autorizarse, caen automáticamente en Cuentas por pagar junto con las OC de inventario.'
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
      after: 'Muestra exclusivamente órdenes Autorizadas (OC + ODP + IND + EXT) con 4 tarjetas KPI clicables que filtran la tabla: Vencido, Próximos 7 días, Este mes y Próximo mes.',
      specs: [
        'Botón directo "＋ Pago / anticipo" en cada fila que actualiza saldo y pasa a Pago parcial o Liquidado.',
        'Calcula fecha límite con: Fecha base (Emisión / Factura / Recepción) + Días de crédito. Si falta la fecha base, marca "Sin vencimiento".'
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
      after: 'Comparador lado a lado por número de parte con cantidad, envío y otros gastos; marca el mejor precio por moneda, calcula precio por litro en Caja/Litros, calcula ahorro, permite "＋ Crear OC con este proveedor" en 1 clic, mantiene historial inmutable de vigencias e importa listas XLSX/CSV.',
      specs: [
        'Nunca sobreescribe precios anteriores: cada actualización crea una nueva vigencia con fecha.',
        'Se incluye también la pantalla informativa "Facturación y conciliación (Fase 2C)" para dejar reservada la ruta.'
      ],
      cta: 'Probar Comparador ↗'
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
      openGuideModal();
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

  function setCategory(cat) {
    activeCat = cat;
    openGuideModal();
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

  function copyChecklist(btn) {
    const done = getDoneMap();
    const lines = [
      'GUÍA DE CAMBIOS ETAPA 2 (FINANZAS) — OMOVA HUB',
      'Prototipo de referencia: https://urouno.github.io/omova-hub-prototipo/v2/',
      '',
      ...CHANGES.map((c) => `[${done[c.id] ? 'x' : ' '}] ${c.id} (${c.kind}) — ${c.title}\n    Hoy: ${c.before}\n    Nuevo: ${c.after}`)
    ];
    const text = lines.join('\n');
    const finish = () => {
      if (btn) {
        const prev = btn.textContent;
        btn.textContent = '✓ Copiado al portapapeles';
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

  function openGuideModal() {
    const done = getDoneMap();
    const doneCount = Object.keys(done).filter((k) => CHANGES.some((c) => c.id === k)).length;
    const cats = ['Todos', 'Menú y Roles', 'Inventario', 'Finanzas'];
    const list = activeCat === 'Todos' ? CHANGES : CHANGES.filter((c) => c.cat === activeCat);
    const esc = HubViews.esc;

    HubViews.showModal(
      `Guía de cambios Etapa 2 para Luis Eric (${CHANGES.length} cambios)`,
      `<p style="margin-top:0;font-size:13px;color:#334155;line-height:1.5;">
        Usa el switch <strong>Cambios Etapa 2</strong> de la barra superior para comparar el <strong>HUB actual en producción (apagado)</strong> contra la <strong>propuesta de Etapa 2 Finanzas (encendido)</strong>. Cada tarjeta explica visualmente el antes/después y tiene un botón para ir directo a verlo funcionando.
      </p>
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
      </div>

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
    isEnabled,
    setEnabled,
    toggleDone,
    setCategory,
    goToExample,
    copyChecklist,
    openGuideModal
  };
})(window);
