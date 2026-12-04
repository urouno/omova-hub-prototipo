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

  function showModal(title, bodyHtml) {
    const existing = document.getElementById('hub-modal-root');
    if (existing) existing.remove();
    const wrap = document.createElement('div');
    wrap.id = 'hub-modal-root';
    wrap.className = 'hub-modal-backdrop';
    wrap.innerHTML = `
      <div class="hub-modal-card" role="dialog" aria-modal="true">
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
    setPartsQuery(q) { HubViewsInv.setPartsQuery(q); },

    render(route, db, container) {
      if (global.HubPartPicker) HubPartPicker.close();
      const cleanRoute = (route || '/omova-hub').split('?')[0];
      let out = null;

      if (cleanRoute === '/dashboards/main') {
        out = HubViewsHub.renderDashboard(db);
      } else if (cleanRoute === '/omova-hub') {
        out = HubViewsHub.renderOmovaHubTool(db);
      } else if (cleanRoute.startsWith('/ref/')) {
        out = HubViewsHub.renderReferenceView(cleanRoute);
      } else if (cleanRoute.startsWith('/resources/')) {
        out = HubViewsHub.renderNovaResourceRoute(cleanRoute, db);
      } else if (cleanRoute === '/inventario/entidades-fiscales') {
        out = HubViewsInv.renderListadosBase(db);
      } else if (cleanRoute === '/inventario/numeros-de-parte') {
        out = HubViewsInv.renderNumerosDeParte(db);
      } else if (cleanRoute === '/inventario/movimientos') {
        out = HubViewsInv.renderMovimientos(db);
      } else if (cleanRoute === '/inventario/carga-inicial') {
        out = HubViewsInv.renderCargaInicial(db);
      } else if (cleanRoute === '/inventario/ordenes-de-compra') {
        out = HubViewsInv.renderOrdenes(db);
      } else if (cleanRoute === '/inventario/recepcion-de-material') {
        out = HubViewsInv.renderReleasesScreen(db, 'recepcion');
      } else if (cleanRoute === '/inventario/ingresos') {
        out = HubViewsInv.renderReleasesScreen(db, 'ingresos');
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
