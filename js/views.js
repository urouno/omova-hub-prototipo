// Orquestador de vistas del prototipo Omova HUB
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
      HubViewsInv.setPartsQuery(q);
      if (global.HubViewsInvV2 && typeof global.HubViewsInvV2.setPartsFilter === 'function') {
        global.HubViewsInvV2.setPartsFilter('partsQuery', q);
      }
    },

    render(route, db, container) {
      if (global.HubPartPicker) HubPartPicker.close();
      const cleanRoute = (route || '/omova-hub').split('?')[0];
      const comprasOn = !!(global.HubApp && typeof global.HubApp.getLayerLevel === 'function' && global.HubApp.getLayerLevel() >= 3);
      let out = null;

      if (cleanRoute === '/dashboards/main') {
        out = HubViewsHub.renderDashboard(db);
      } else if (cleanRoute === '/omova-hub') {
        out = HubViewsHub.renderOmovaHubTool(db);
      } else if (cleanRoute.startsWith('/ref/')) {
        out = HubViewsHub.renderReferenceView(cleanRoute);
      } else if (cleanRoute.startsWith('/resources/')) {
        out = HubViewsHub.renderNovaResourceRoute(cleanRoute, db);
      } else if (comprasOn && cleanRoute === '/finanzas/resumen' && global.HubViewsFin) {
        out = HubViewsFin.renderResumen(db);
      } else if (comprasOn && cleanRoute === '/finanzas/ordenes-de-pago' && global.HubViewsFin) {
        out = HubViewsFin.renderOrdenesDePago(db);
      } else if (comprasOn && cleanRoute === '/finanzas/cuentas-por-pagar' && global.HubViewsFin) {
        out = HubViewsFin.renderCuentasPorPagar(db);
      } else if (comprasOn && cleanRoute === '/finanzas/precios' && global.HubViewsFin) {
        out = HubViewsFin.renderPrecios(db);
      } else if (comprasOn && cleanRoute === '/finanzas/facturacion' && global.HubViewsFin) {
        out = HubViewsFin.renderFacturacion(db);
      } else if (cleanRoute.startsWith('/finanzas/')) {
        out = HubViewsInv.renderOrdenes(db);
      } else if (cleanRoute === '/inventario/entidades-fiscales') {
        out = (comprasOn && global.HubViewsInvV2) ? HubViewsInvV2.renderListadosBase(db) : HubViewsInv.renderListadosBase(db);
      } else if (cleanRoute === '/inventario/numeros-de-parte') {
        out = (comprasOn && global.HubViewsInvV2) ? HubViewsInvV2.renderNumerosDeParte(db) : HubViewsInv.renderNumerosDeParte(db);
      } else if (cleanRoute === '/inventario/movimientos') {
        out = HubViewsInv.renderMovimientos(db);
      } else if (cleanRoute === '/inventario/carga-inicial') {
        out = HubViewsInv.renderCargaInicial(db);
      } else if (cleanRoute === '/inventario/ordenes-de-compra') {
        out = (comprasOn && global.HubViewsInvV2) ? HubViewsInvV2.renderOrdenes(db) : HubViewsInv.renderOrdenes(db);
      } else if (cleanRoute === '/inventario/recepcion-de-material') {
        out = (comprasOn && global.HubViewsInvV2) ? HubViewsInvV2.renderRecepcion(db) : HubViewsInv.renderReleasesScreen(db, 'recepcion');
      } else if (cleanRoute === '/inventario/ingresos') {
        out = (comprasOn && global.HubViewsInvV2) ? HubViewsInvV2.renderIngresos(db) : HubViewsInv.renderReleasesScreen(db, 'ingresos');
      } else if (cleanRoute === '/inventario/existencias') {
        out = HubViewsInv.renderExistencias(db);
      } else if (cleanRoute === '/inventario/traslados') {
        out = HubViewsInv.renderTraslados(db);
      } else if (cleanRoute === '/ventas/cargar') {
        out = HubViewsVentas.renderCargarVentas(db);
      } else if (cleanRoute === '/ventas/surtido') {
        out = HubViewsVentas.renderPanelSurtido(db);
      } else if (cleanRoute === '/ventas/excepciones') {
        out = HubViewsVentas.renderExcepciones(db);
      } else if (cleanRoute === '/ventas') {
        out = HubViewsVentas.renderVerVentas(db);
      } else {
        out = HubViewsHub.renderOmovaHubTool(db);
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
