// Orquestador de vistas para Omova HUB v2 (Etapa 2 — Finanzas integrada con Inventario y Ventas)
(function (global) {
  'use strict';

  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function stampScope(rootEl, attr) {
    if (!rootEl || !attr) return;
    rootEl.setAttribute(attr, '');
    rootEl.querySelectorAll('*').forEach((el) => el.setAttribute(attr, ''));
  }

  function showModal(title, bodyHtml, extraCardClass) {
    const existing = document.getElementById('hub-modal-root');
    if (existing) existing.remove();
    const wrap = document.createElement('div');
    wrap.id = 'hub-modal-root';
    wrap.className = 'hub-modal-backdrop';
    wrap.innerHTML = `
      <div class="hub-modal-card ${extraCardClass ? esc(extraCardClass) : ''}" role="dialog" aria-modal="true">
        <div class="hub-modal-header">
          <h3>${esc(title)}</h3>
          <button type="button" class="hub-modal-close" id="hub-modal-close-btn">Cerrar ✕</button>
        </div>
        <div>${bodyHtml}</div>
      </div>`;
    wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
    document.body.appendChild(wrap);
    document.getElementById('hub-modal-close-btn').onclick = () => wrap.remove();
  }

  const HubViews = {
    esc,
    showModal,
    setPartsQuery(q) {
      if (global.HubViewsInvV2) HubViewsInvV2.setPartsFilter('partsQuery', q);
    },

    render(route, db, container) {
      if (global.HubPartPicker) HubPartPicker.close();
      const etapa2On = !global.HubGuideV2 || HubGuideV2.isEnabled();
      const cleanRoute = (route || (etapa2On ? '/finanzas/resumen' : '/inventario/ordenes-de-compra')).split('?')[0];
      let out = null;

      // Si el switch Etapa 2 está APAGADO: mostrar HUB actual 1:1 con producción
      if (!etapa2On) {
        if (cleanRoute.startsWith('/finanzas/')) {
          out = HubViewsInv.renderOrdenes(db);
        } else if (cleanRoute === '/inventario/entidades-fiscales') {
          out = HubViewsInv.renderListadosBase(db);
        } else if (cleanRoute === '/inventario/numeros-de-parte') {
          out = HubViewsInv.renderNumerosDeParte(db);
        } else if (cleanRoute === '/inventario/ordenes-de-compra') {
          out = HubViewsInv.renderOrdenes(db);
        } else if (cleanRoute === '/inventario/recepcion-de-material') {
          out = HubViewsInv.renderRecepcion(db);
        } else if (cleanRoute === '/inventario/ingresos') {
          out = HubViewsInv.renderIngresos(db);
        } else if (cleanRoute === '/inventario/movimientos') {
          out = HubViewsInv.renderMovimientos(db);
        } else if (cleanRoute === '/inventario/carga-inicial') {
          out = HubViewsInv.renderCargaInicial(db);
        } else if (cleanRoute === '/inventario/existencias') {
          out = HubViewsInv.renderExistencias(db);
        } else if (cleanRoute === '/inventario/traslados') {
          out = HubViewsInv.renderTraslados(db);
        } else if (cleanRoute === '/dashboards/main') {
          out = HubViewsHub.renderDashboard(db);
        } else if (cleanRoute === '/omova-hub') {
          out = HubViewsHub.renderOmovaHubTool(db);
        } else if (cleanRoute.startsWith('/ref/')) {
          out = HubViewsHub.renderReferenceView(cleanRoute);
        } else if (cleanRoute.startsWith('/resources/')) {
          out = HubViewsHub.renderNovaResourceRoute(cleanRoute, db);
        } else if (cleanRoute === '/ventas/cargar') {
          out = HubViewsVentas.renderCargarVentas(db);
        } else if (cleanRoute === '/ventas/surtido') {
          out = HubViewsVentas.renderPanelSurtido(db);
        } else if (cleanRoute === '/ventas/excepciones') {
          out = HubViewsVentas.renderExcepciones(db);
        } else if (cleanRoute === '/ventas') {
          out = HubViewsVentas.renderVerVentas(db);
        } else {
          out = HubViewsInv.renderOrdenes(db);
        }
      // Bloque Finanzas (Etapa 2 ENCENDIDO)
      } else if (cleanRoute === '/finanzas/resumen') {
        out = HubViewsFin.renderResumen(db);
      } else if (cleanRoute === '/finanzas/ordenes-de-pago') {
        out = HubViewsFin.renderOrdenesDePago(db);
      } else if (cleanRoute === '/finanzas/cuentas-por-pagar') {
        out = HubViewsFin.renderCuentasPorPagar(db);
      } else if (cleanRoute === '/finanzas/precios') {
        out = HubViewsFin.renderPrecios(db);
      } else if (cleanRoute === '/finanzas/facturacion') {
        out = HubViewsFin.renderFacturacion(db);
      // 5 pantallas de Inventario evolucionadas en Etapa 2
      } else if (cleanRoute === '/inventario/entidades-fiscales') {
        out = HubViewsInvV2.renderListadosBase(db);
      } else if (cleanRoute === '/inventario/numeros-de-parte') {
        out = HubViewsInvV2.renderNumerosDeParte(db);
      } else if (cleanRoute === '/inventario/ordenes-de-compra') {
        out = HubViewsInvV2.renderOrdenes(db);
      } else if (cleanRoute === '/inventario/recepcion-de-material') {
        out = HubViewsInvV2.renderRecepcion(db);
      } else if (cleanRoute === '/inventario/ingresos') {
        out = HubViewsInvV2.renderIngresos(db);
      // Pantallas restantes delegadas 1:1 al prototipo base
      } else if (cleanRoute === '/inventario/movimientos') {
        out = HubViewsInv.renderMovimientos(db);
      } else if (cleanRoute === '/inventario/carga-inicial') {
        out = HubViewsInv.renderCargaInicial(db);
      } else if (cleanRoute === '/inventario/existencias') {
        out = HubViewsInv.renderExistencias(db);
      } else if (cleanRoute === '/inventario/traslados') {
        out = HubViewsInv.renderTraslados(db);
      } else if (cleanRoute === '/dashboards/main') {
        out = HubViewsHub.renderDashboard(db);
      } else if (cleanRoute === '/omova-hub') {
        out = HubViewsHub.renderOmovaHubTool(db);
      } else if (cleanRoute.startsWith('/ref/')) {
        out = HubViewsHub.renderReferenceView(cleanRoute);
      } else if (cleanRoute.startsWith('/resources/')) {
        out = HubViewsHub.renderNovaResourceRoute(cleanRoute, db);
      } else if (cleanRoute === '/ventas/cargar') {
        out = HubViewsVentas.renderCargarVentas(db);
      } else if (cleanRoute === '/ventas/surtido') {
        out = HubViewsVentas.renderPanelSurtido(db);
      } else if (cleanRoute === '/ventas/excepciones') {
        out = HubViewsVentas.renderExcepciones(db);
      } else if (cleanRoute === '/ventas') {
        out = HubViewsVentas.renderVerVentas(db);
      } else {
        out = HubViewsFin.renderResumen(db);
      }

      if (typeof out === 'object' && out && out.html) {
        container.innerHTML = out.html;
        if (container.firstElementChild && out.scope) {
          stampScope(container.firstElementChild, out.scope);
        }
      } else {
        container.innerHTML = out || '';
      }
    }
  };

  global.HubViews = HubViews;
})(window);
