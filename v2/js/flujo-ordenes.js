// Flujo por etapas de ODC / ODP: estatus, transiciones, requisitos y mensajes.
// ÚNICA fuente de verdad de los estatus: para cambiar nombres u orden se edita ETAPAS / REGLAS.
// Nombres y orden de los estatus: los del filtro "Estatus" del sistema de Perla.
// PENDIENTE: validar requisitos y roles de cada paso (no son visibles en ese filtro).
(function (global) {
  'use strict';

  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Orden del flujo. Las ODP de gasto no pasan por almacén, por eso usan menos etapas.
  const ETAPAS = {
    inventario: ['Borrador', 'Solicitada', 'En validación', 'Autorizada', 'Enviada al proveedor', 'Pendiente de recepción', 'Recepción parcial', 'Recibida'],
    gastos: ['Borrador', 'Solicitada', 'En validación', 'Autorizada', 'Recibida']
  };
  const CANCELADA = 'Cancelada';
  const ESTATUS = [...ETAPAS.inventario, CANCELADA];

  const releasesOf = (o) => (((global.HubDB && HubDB.state.derived) || {}).releases || []).filter((r) => r.oc === o.folio);
  const pendingToOrder = (o) =>
    (o.lines || []).reduce((s, l) => s + Math.max(0, Number(l.authorized || 0) - Number(l.ordered || 0) - Number(l.closedShort || 0)), 0);
  const hasSupplier = (o) => !!o.supplier && o.supplier !== 'Sin proveedor previsto';
  const hasItems = (o) => (o.source === 'inventario' ? o.lines : o.items || []).length > 0;

  const rolesText = (perm, who) => (global.HubRoles && HubRoles.isEnabled() ? HubRoles.rolesFor(perm).join(', ') : who);
  const needRole = (perm, who) => ({ label: `Rol permitido: ${rolesText(perm, who)}`, ok: () => FinStore.can(perm) });

  // Requisitos para ENTRAR a cada estatus.
  const REGLAS = {
    Solicitada: {
      accion: 'Pasar a Solicitada',
      requisitos: () => [
        needRole('submitOrder', 'Solicitante o Finanzas'),
        { label: 'Tiene al menos una partida', ok: hasItems },
        { label: 'Tiene proveedor definido', ok: hasSupplier },
        { label: 'Tiene importe mayor a 0', ok: (o) => o.total > 0 }
      ]
    },
    'En validación': {
      accion: 'Pasar a validación',
      requisitos: () => [needRole('validateOrder', 'Validador, Finanzas o Dirección')]
    },
    Autorizada: {
      accion: 'Autorizar',
      requisitos: () => [
        needRole('authorizeOrder', 'Validador, Finanzas o Dirección'),
        {
          label: `Quien solicitó no autoriza su propia orden (excepto ${global.HubRoles && HubRoles.isEnabled() ? 'Administrador' : 'Dirección'})`,
          ok: (o) => FinStore.getRole().id === 'direccion' || o.requester !== FinStore.getRole().person
        },
        { label: 'Tiene proveedor definido', ok: hasSupplier },
        { label: 'Tiene importe mayor a 0', ok: (o) => o.total > 0 }
      ]
    },
    'Enviada al proveedor': {
      accion: 'Pasar a Enviada al proveedor',
      requisitos: () => [
        needRole('submitOrder', 'Solicitante o Finanzas'),
        { label: 'Tiene proveedor definido', ok: hasSupplier }
      ]
    },
    'Pendiente de recepción': {
      accion: 'Registrar release',
      automatico: 'Cambia sola al registrar el primer release.',
      requisitos: () => [
        needRole('createRelease', 'Solicitante'),
        { label: 'Tiene un release registrado', ok: (o) => releasesOf(o).length > 0 }
      ]
    },
    'Recepción parcial': {
      accion: 'Recibir material',
      automatico: 'Cambia sola cuando Almacén confirma la recepción.',
      requisitos: () => [
        needRole('receiveIngress', 'Almacén'),
        { label: 'Almacén confirmó la recepción de un release', ok: (o) => releasesOf(o).some((r) => r.stage !== 'to_receive') }
      ]
    },
    Recibida: {
      accion: 'Marcar recibida',
      requisitos: (o) =>
        o.source === 'gastos'
          ? [needRole('registerPayment', 'Finanzas / CXP')]
          : [
              needRole('receiveIngress', 'Almacén'),
              { label: 'No quedan piezas por pedir (o se cerró el faltante)', ok: (x) => pendingToOrder(x) === 0 },
              {
                label: 'Todos los releases están ingresados a stock',
                ok: (x) => releasesOf(x).length > 0 && releasesOf(x).every((r) => r.stage === 'complete')
              }
            ]
    },
    Cancelada: {
      accion: 'Cancelar',
      requisitos: () => [
        needRole('authorizeOrder', 'Validador, Finanzas o Dirección'),
        { label: 'No tiene pagos registrados', ok: (o) => !(o.payments || []).length },
        { label: 'No tiene releases registrados', ok: (o) => o.source !== 'inventario' || !releasesOf(o).length },
        { label: 'No está Recibida', ok: (o) => o.opStatus !== 'Recibida' }
      ]
    }
  };

  function etapas(o) {
    return ETAPAS[o.source] || ETAPAS.inventario;
  }

  function siguiente(o) {
    if (o.opStatus === CANCELADA) return null;
    const list = etapas(o);
    const i = list.indexOf(o.opStatus);
    return i >= 0 && i < list.length - 1 ? list[i + 1] : null;
  }

  // Devuelve { ok, motivos[], requisitos[] } para pasar la orden al estatus indicado.
  function evaluar(o, next) {
    if (o.opStatus === CANCELADA) {
      return { ok: false, motivos: ['La orden está Cancelada: es un estatus final y no se puede modificar.'], requisitos: [] };
    }
    if (next !== CANCELADA && next !== siguiente(o)) {
      const sig = siguiente(o);
      return {
        ok: false,
        motivos: [
          sig
            ? `No se pueden saltar ni regresar etapas: de "${o.opStatus}" solo se puede avanzar a "${sig}" o cancelar.`
            : `"${o.opStatus}" es la última etapa: ya no puede cambiar de estatus.`
        ],
        requisitos: []
      };
    }
    const requisitos = REGLAS[next].requisitos(o).map((r) => ({ label: r.label, ok: !!r.ok(o) }));
    const motivos = requisitos.filter((r) => !r.ok).map((r) => r.label);
    return { ok: !motivos.length, motivos, requisitos };
  }

  function mostrarBloqueo(o, next, motivos) {
    HubViews.showModal(
      `No se puede cambiar el estatus · ${o.folio}`,
      `<p style="margin-top:0;font-size:13px;">La orden está en <strong>${esc(o.opStatus)}</strong> y no puede pasar a <strong>${esc(next)}</strong> porque falta:</p>
       <ul class="flujo-reqs">${motivos.map((m) => `<li class="is-missing">✗ ${esc(m)}</li>`).join('')}</ul>
       <p style="font-size:12px;color:#64748b;">Rol activo: ${esc(FinStore.getRole().label)}.</p>
       <div style="display:flex;justify-content:flex-end;gap:8px;">
         <button type="button" class="fin-btn" onclick="HubViewsFin.openExpediente('${esc(o.folio)}','flujo')">Ver flujo completo</button>
         <button type="button" class="fin-btn primary" onclick="document.getElementById('hub-modal-root').remove()">Entendido</button>
       </div>`
    );
  }

  // Punto de entrada de los botones de la interfaz.
  function avanzar(folio, next) {
    const o = FinStore.findUnifiedByFolio(HubDB.state, folio);
    if (!o) return;
    const res = evaluar(o, next);
    // "Registrar release" y "Recibir material" abren su captura; el estatus cambia solo.
    const rolOk = res.requisitos.length && res.requisitos[0].ok;
    if (next === 'Pendiente de recepción' && rolOk && !res.ok) return HubViewsInvV2.openNewReleaseModal(folio);
    if (next === 'Recepción parcial' && rolOk && !res.ok) {
      const rel = releasesOf(o).find((r) => r.stage === 'to_receive');
      if (rel) return HubViewsInvV2.openReceiveModal(rel.id);
    }
    if (!res.ok) return mostrarBloqueo(o, next, res.motivos);

    if (next !== CANCELADA) {
      FinStore.actions.transitionOrderStatus(folio, next);
      return;
    }
    HubViews.showModal(
      `Cancelar orden · ${o.folio}`,
      `<form onsubmit="event.preventDefault(); FinStore.actions.transitionOrderStatus('${esc(folio)}','Cancelada', this.motivo.value.trim()); document.getElementById('hub-modal-root').remove();">
         <p style="margin-top:0;font-size:13px;">Cancelada es un estatus final: la orden ya no podrá reactivarse.</p>
         <div class="fin-form-grid"><label class="full">Motivo de cancelación *<textarea name="motivo" required></textarea></label></div>
         <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
           <button type="button" class="fin-btn" onclick="document.getElementById('hub-modal-root').remove()">Volver</button>
           <button type="submit" class="fin-btn danger">Cancelar orden</button>
         </div>
       </form>`
    );
  }

  function botones(o) {
    const sig = siguiente(o);
    let html = '';
    if (sig) {
      const res = evaluar(o, sig);
      html += `<button type="button" class="fin-btn success ${res.ok ? '' : 'is-blocked'}" title="${esc(res.ok ? 'Siguiente paso: ' + sig : 'Falta: ' + res.motivos.join(' · '))}" onclick="HubViewsFlujo.avanzar('${esc(o.folio)}','${sig}')">${res.ok ? '' : '🔒 '}${esc(REGLAS[sig].accion)}</button>`;
    }
    if (o.opStatus !== CANCELADA && o.opStatus !== 'Recibida') {
      html += `<button type="button" class="fin-btn danger" onclick="HubViewsFlujo.avanzar('${esc(o.folio)}','Cancelada')">Cancelar</button>`;
    }
    return html;
  }

  // Resumen corto para las celdas de los listados.
  function resumen(o) {
    if (o.opStatus === CANCELADA) return '<small>Estatus final</small>';
    const sig = siguiente(o);
    const list = etapas(o);
    const n = list.indexOf(o.opStatus) + 1;
    return `<small>Etapa ${n} de ${list.length} · ${sig ? 'Sigue: ' + esc(sig) : 'Flujo terminado'}</small>`;
  }

  function panel(o) {
    const list = etapas(o);
    const current = list.indexOf(o.opStatus);
    const sig = siguiente(o);
    const res = sig ? evaluar(o, sig) : null;
    const pasos = list
      .map((e, i) => `<li class="${i < current ? 'is-done' : i === current ? 'is-current' : ''}"><span>${i < current ? '✓' : i + 1}</span>${esc(e)}</li>`)
      .join('');
    const reglas = [...list.slice(1), CANCELADA]
      .map((e) => `<tr><td><strong>${esc(e)}</strong></td><td>${REGLAS[e].requisitos(o).map((r) => esc(r.label)).join(' · ')}${REGLAS[e].automatico ? ` <em>${REGLAS[e].automatico}</em>` : ''}</td></tr>`)
      .join('');
    return `
      ${o.opStatus === CANCELADA ? '<p class="flujo-note is-missing">Orden Cancelada: estatus final, no puede cambiar.</p>' : `<ol class="flujo-steps">${pasos}</ol>`}
      <div class="fin-exp-summary-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
        <div class="fin-exp-kv"><span>ETAPA ACTUAL</span><strong>${esc(o.opStatus)}</strong></div>
        <div class="fin-exp-kv"><span>SIGUIENTE PASO PERMITIDO</span><strong>${esc(sig || 'Ninguno')}</strong></div>
      </div>
      ${res ? `<strong style="font-size:13px;">Requisitos para pasar a ${esc(sig)}</strong>
        <ul class="flujo-reqs">${res.requisitos.map((r) => `<li class="${r.ok ? 'is-ok' : 'is-missing'}">${r.ok ? '✓' : '✗'} ${esc(r.label)}</li>`).join('')}</ul>` : ''}
      <div class="fin-actions" style="margin-bottom:12px;">${botones(o)}</div>
      <strong style="font-size:13px;">Reglas para modificar el estatus</strong>
      <p style="font-size:12px;color:#64748b;margin:4px 0;">Solo se avanza una etapa a la vez; no se regresa. Recibida y Cancelada son finales.</p>
      <div class="table-wrap"><table style="width:100%;font-size:12px;"><thead><tr><th>PARA LLEGAR A</th><th>REQUISITOS</th></tr></thead><tbody>${reglas}</tbody></table></div>`;
  }

  global.HubViewsFlujo = { ETAPAS, ESTATUS, REGLAS, siguiente, evaluar, avanzar, botones, resumen, panel, mostrarBloqueo };
})(window);
