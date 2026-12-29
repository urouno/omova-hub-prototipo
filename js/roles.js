(function (global) {
  'use strict';

  const roles = {
    admin: 'Superadministrador',
    coord: 'Coordinación',
    finance: 'Finanzas',
    planning: 'Planeación',
    ops: 'Operaciones',
    receiving: 'Almacén Recepción',
    picking: 'Almacén Surtido',
    recipes: 'Recetario',
    read: 'Consulta'
  };
  const office = 'coord finance planning ops';
  const ops = 'coord ops';
  const permissionGroups = [
    ['Listados base', [
      ['01', 'fiscal', 'Gestionar entidades fiscales', 'finance'],
      ['02', 'suppliers', 'Gestionar proveedores', 'finance planning'],
      ['03', 'warehouses', 'Gestionar almacenes', ops],
      ['04', 'imports', 'Gestionar números de importación', 'finance planning'],
      ['05', 'listingDelete', 'Eliminar registros de listados sin uso', 'coord finance']
    ]],
    ['Números de parte y carga inicial', [
      ['06', 'partEdit', 'Dar de alta y editar números de parte', 'planning'],
      ['07', 'partUpload', 'Cargar números de parte desde Excel', 'planning'],
      ['08', 'partDelete', 'Eliminar números de parte sin historial', 'planning'],
      ['09', 'partRead', 'Consultar detalle, existencias y ritmos de venta', '*'],
      ['09', 'partExport', 'Descargar Excel de números de parte', office],
      ['10', 'initialValidate', 'Subir y validar el Excel de carga inicial', 'ops coord finance'],
      ['11', 'initialConfirm', 'Confirmar carga inicial o eliminar lote en vista previa', ops, 'El prototipo 1 solo valida y muestra la vista previa.']
    ]],
    ['Órdenes de compra y releases', [
      ['12', 'orderCreate', 'Crear orden de compra o de pago', 'planning'],
      ['13', 'orderOp', 'Vincular orden de pago a una orden de compra', 'finance planning'],
      ['14', 'orderAmend', 'Ampliar orden de compra', 'planning'],
      ['15', 'orderCost', 'Modificar costos unitarios de compra', 'finance'],
      ['16', 'releaseCreate', 'Emitir release y solicitar ajuste a la baja', 'planning'],
      ['16', 'releaseAdjustConfirm', 'Confirmar o rechazar ajuste a la baja de release', 'coord'],
      ['17', 'orderClose', 'Cerrar orden abierta', 'planning coord'],
      ['18', 'orderDelete', 'Eliminar orden o release sin uso', 'planning'],
      ['18', 'orderRead', 'Consultar órdenes y releases', office],
      ['18', 'orderExport', 'Descargar Excel de órdenes y releases', office]
    ]],
    ['Recepción e ingresos', [
      ['19', 'receive', 'Confirmar recepción física', 'receiving'],
      ['19', 'receiveRead', 'Consultar y supervisar la recepción', 'receiving ops coord'],
      ['20', 'receiveRemove', 'Quitar recepción aún no ingresada', ops],
      ['21', 'ingress', 'Ingresar a stock', ops],
      ['22', 'historic', 'Capturar carga histórica', ops],
      ['23', 'entryCondition', 'Editar condición de la entrada', 'ops'],
      ['23', 'entryCost', 'Editar costo USD de la entrada', 'finance'],
      ['23', 'entryPedimento', 'Corregir pedimento de la entrada', 'coord finance'],
      ['24', 'entryCancel', 'Cancelar entrada intacta', ops],
      ['24', 'entryExport', 'Descargar Excel de ingresos', office]
    ]],
    ['Existencias, traslados y movimientos', [
      ['25', 'stockRead', 'Consultar existencias, PEPS y trazabilidad', '*'],
      ['25', 'stockExport', 'Descargar Excel de existencias', office],
      ['25', 'stockAdjustRequest', 'Solicitar ajuste a la baja de existencia', 'coord planning ops receiving picking'],
      ['25', 'stockAdjustConfirm', 'Confirmar o rechazar ajuste a la baja de existencia (Coordinación / BIZOP)', 'coord'],
      ['26', 'transferCreate', 'Ejecutar traslado', ops],
      ['27', 'transferCancel', 'Cancelar traslado y descargar Excel', ops],
      ['28', 'movementRead', 'Consultar, rastrear y descargar el Kardex', office + ' read'],
      ['29', 'movementDelete', 'Borrar movimientos del Kardex', '', 'Bloqueado para todos los perfiles.']
    ]],
    ['Recetario', [
      ['30', 'recipeUpload', 'Validar recetario y descargar incidencias', 'recipes coord'],
      ['31', 'recipeConfirm', 'Confirmar lote de recetas válidas', 'recipes coord'],
      ['32', 'recipeEdit', 'Gestionar recetas y componentes puntualmente', 'recipes', 'El prototipo 1 permite alta y baja de recetas. La edición y la gestión de componentes figuran como referencia.'],
      ['33', 'recipeRead', 'Consultar recetas, historial e incidencias', office + ' recipes']
    ]],
    ['Ventas y surtido', [
      ['34', 'saleCreate', 'Cargar venta diaria', ops],
      ['35', 'saleRecipe', 'Editar receta para una venta puntual', ops],
      ['36', 'saleDispatch', 'Enviar a surtir, cancelar y eliminar canceladas', ops],
      ['37', 'saleEnable', 'Reactivar venta detenida sin stock', ops],
      ['38', 'print', 'Consultar Panel de surtido e imprimir comandas', 'picking receiving ops coord'],
      ['39', 'scan', 'Escanear y confirmar surtido', 'picking'],
      ['40', 'scanReport', 'Reportar incidencias desde surtido', 'picking'],
      ['41', 'saleReview', 'Auditar receta y aprobar o rechazar venta', ops],
      ['42', 'saleExit', 'Registrar salida de almacén', ops],
      ['43', 'saleTrace', 'Consultar trazabilidad y costo de la venta', 'finance ops coord'],
      ['43', 'saleReturn', 'Registrar devolución a DEV', ops],
      ['44', 'exceptions', 'Gestionar excepciones del escáner', ops]
    ]],
    ['Seguridad y accesos', [
      ['45', 'accessEdit', 'Administrar usuarios y permisos', ''],
      ['45', 'accessRead', 'Auditar usuarios y permisos', 'coord']
    ]]
  ];

  const permissions = new Map(permissionGroups.flatMap(([, rows]) => rows.map(
    ([code, key, label, allowed, note]) => [key, { code, label, allowed: allowed === '*' ? Object.keys(roles) : allowed.split(' ').filter(Boolean), note }]
  )));
  const mandatory = new Set(['partRead', 'stockRead', 'accessRead']);
  const baseAllows = (role, key) => key !== 'movementDelete' && permissions.has(key) &&
    (role === 'admin' || permissions.get(key).allowed.includes(role));

  const storageKey = 'omova-hub-p1-roles';
  const seedUsers = Object.keys(roles).map((role) => ({
    id: role,
    name: role === 'admin' ? 'Cuenta de soporte' : 'Demo · ' + roles[role],
    role,
    active: true
  }));
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  const config = {
    enabled: saved?.enabled === true,
    selected: saved?.selected || 'admin',
    users: Array.isArray(saved?.users) ? saved.users : seedUsers.map((user) => ({ ...user })),
    disabled: saved?.disabled || {}
  };
  let generation = 0;

  const activeUser = () => config.users.find((user) => user.id === config.selected && user.active) || seedUsers[0];
  const effective = (role, key) => baseAllows(role, key) &&
    (role === 'admin' || mandatory.has(key) || !config.disabled[role]?.includes(key));
  const allows = (key) => !config.enabled || (Array.isArray(key) ? key.some(allows) : effective(activeUser().role, key));
  const isSupport = () => !config.enabled || activeUser().role === 'admin';
  const supportOnly = () => config.enabled && activeUser().role === 'admin';
  const persist = () => localStorage.setItem(storageKey, JSON.stringify(config));
  const denied = (reason) => ({ ok: false, error: reason || 'Esta acción no está disponible para el perfil activo.' });

  const matrixRoute = '/seguridad/accesos';
  const securityResource = /^\/resources\/(users|roles|permissions)(?:\/|$)/;
  const recipesRoute = /^\/resources\/omova-hub-(recipes|recipe-components|imports|import-errors)(\/|$)/;
  const routePermissions = {
    '/inventario/entidades-fiscales': ['fiscal', 'suppliers', 'warehouses', 'imports', 'listingDelete'],
    '/inventario/numeros-de-parte': ['partRead', 'partEdit', 'partUpload', 'partDelete', 'partExport'],
    '/inventario/movimientos': ['movementRead'],
    '/inventario/carga-inicial': ['initialValidate', 'initialConfirm'],
    '/inventario/ordenes-de-compra': ['orderRead', 'orderCreate', 'orderOp', 'orderAmend', 'orderCost', 'releaseCreate', 'orderClose', 'orderDelete', 'orderExport'],
    '/inventario/recepcion-de-material': ['receive', 'receiveRead', 'receiveRemove'],
    '/inventario/ingresos': ['ingress', 'historic', 'entryCondition', 'entryCost', 'entryPedimento', 'entryCancel', 'entryExport'],
    '/inventario/existencias': ['stockRead', 'stockExport', 'stockAdjustRequest', 'stockAdjustConfirm'],
    '/inventario/traslados': ['transferCreate', 'transferCancel'],
    '/omova-hub': ['recipeRead', 'recipeUpload', 'recipeConfirm'],
    '/ventas/cargar': ['saleCreate', 'saleRecipe', 'saleDispatch', 'saleEnable'],
    '/ventas/surtido': ['print', 'scan', 'scanReport'],
    '/ventas': ['saleReview', 'saleExit', 'saleTrace', 'saleReturn'],
    '/ventas/excepciones': ['exceptions'],
    '/finanzas/resumen': ['fiscal', 'orderCost', 'accessRead'],
    '/finanzas/ordenes-de-pago': ['orderCreate', 'orderOp', 'orderCost', 'orderRead'],
    '/finanzas/cuentas-por-pagar': ['fiscal', 'orderCost', 'accessRead'],
    '/finanzas/precios': ['orderCreate', 'orderCost', 'orderRead'],
    '/finanzas/facturacion': ['fiscal', 'orderCost', 'accessRead']
  };

  function canVisit(path) {
    if (!config.enabled) return true;
    const clean = path.split('?')[0];
    if (clean === '/dashboards/main') return true;
    if (clean === matrixRoute) return allows('accessRead');
    if (securityResource.test(clean)) {
      return allows(clean.endsWith('/new') || clean.endsWith('/edit') ? 'accessEdit' : 'accessRead');
    }
    if (recipesRoute.test(clean)) {
      if (clean.endsWith('/new')) return clean === '/resources/omova-hub-recipes/new' && allows('recipeEdit');
      return allows(['recipeRead', 'recipeEdit']);
    }
    if (routePermissions[clean]) return allows(routePermissions[clean]);
    return isSupport() && clean.startsWith('/ref/');
  }

  const listings = {
    'Entidades fiscales': 'fiscal',
    Proveedores: 'suppliers',
    Almacenes: 'warehouses',
    'Números de importación': 'imports'
  };
  const listingEntities = {
    'Entidades fiscales': 'fiscalEntities',
    Proveedores: 'suppliers',
    Almacenes: 'warehouses',
    'Números de importación': 'importNumbers'
  };
  const removals = {
    fiscalEntities: 'listingDelete', suppliers: 'listingDelete', warehouses: 'listingDelete', importNumbers: 'listingDelete',
    parts: 'partDelete', orders: 'orderDelete', releases: 'orderDelete', receptions: 'receiveRemove', entries: 'entryCancel'
  };

  function canDeleteSale(sale) {
    return !config.enabled || !!sale && !sale.exited &&
      (sale.status === 'cancelled' || sale.reportType === 'cancelled');
  }

  const deletionChecks = {
    deleteListing: (tab, id) => HubDB.checkCanDelete(listingEntities[tab], id),
    deletePart: (id) => HubDB.checkCanDelete('parts', id),
    deleteOrder: (id) => HubDB.checkCanDelete('orders', id),
    deleteRelease: (id) => HubDB.checkCanDelete('releases', id),
    removeReception: (id) => HubDB.checkCanDelete('receptions', id),
    deleteEntry: (id) => HubDB.checkCanDelete('entries', id),
    deleteSale: (id) => ({
      canDelete: canDeleteSale(HubDB.state.ops.sales.find((sale) => sale.id === id)),
      reason: 'Solo se pueden eliminar ventas canceladas sin salida de almacén.'
    })
  };

  const stockChecks = {
    receiveRelease(id, form) {
      const release = HubDB.state.ops.releases.find((row) => row.id === id);
      if (release?.stage !== 'to_receive' || release.arrivedAt) return 'El release debe estar pendiente de recepción.';
      if (release.supplierOrigin === 'Internacional' || release.importNumber) {
        if (!String(form.pedimento || '').trim()) return 'Captura el pedimento de la recepción.';
      } else if (!String(form.invoiceFolio || '').trim()) {
        return 'Captura el folio de la factura o remisión.';
      }
      return '';
    },
    ingressRelease(id, items) {
      const release = HubDB.state.ops.releases.find((row) => row.id === id);
      if (release?.stage !== 'to_ingress' || !release.arrivedAt) return 'Confirma primero la recepción física del release.';
      const totals = new Map();
      for (const { np, qty } of items) {
        const quantity = Number(qty);
        if (!Number.isFinite(quantity) || quantity < 0) return 'Captura cantidades válidas para el ingreso.';
        if (quantity > 0) totals.set(np, (totals.get(np) || 0) + quantity);
      }
      if (!totals.size) return 'Captura al menos una cantidad para ingresar.';
      for (const [np, quantity] of totals) {
        const line = release.lines.find((row) => row.np === np);
        if (!line || quantity > line.ordered - line.ingressed + 0.000001) {
          return `La cantidad de ${np} supera lo pendiente del release.`;
        }
      }
      return '';
    }
  };

  // También se comprueban las operaciones en la base local, incluidos los callbacks asíncronos.
  const actionPermissions = {
    addListing: (tab) => listings[tab], toggleListing: (tab) => listings[tab], updateListing: (tab) => listings[tab],
    deleteListing: 'listingDelete',
    savePart: 'partEdit', importPartsRows: 'partUpload', deletePart: 'partDelete',
    addInitialImportLog: 'initialValidate',
    createOrder: 'orderCreate', assignOrderNumber: (_, type) => type === 'op' ? 'orderOp' : 'orderCreate',
    amendOrder: 'orderAmend', updateOrderCosts: 'orderCost', createRelease: 'releaseCreate',
    requestReleaseAdjust: 'releaseCreate', resolveReleaseAdjust: 'releaseAdjustConfirm',
    requestStockAdjust: 'stockAdjustRequest', resolveStockAdjust: 'stockAdjustConfirm',
    closeOrder: 'orderClose', deleteOrder: 'orderDelete', deleteRelease: 'orderDelete',
    receiveRelease: 'receive', removeReception: 'receiveRemove', ingressRelease: 'ingress', historicIngress: 'historic',
    updateEntry: (_, patch) => [
      ...(patch.condition !== undefined ? ['entryCondition'] : []),
      ...(patch.costUsd !== undefined ? ['entryCost'] : []),
      ...(patch.pedimento !== undefined ? ['entryPedimento'] : [])
    ],
    deleteEntry: 'entryCancel', purgeEntry: 'movementDelete', deleteMovement: 'movementDelete',
    createTransfer: 'transferCreate', cancelTransfer: 'transferCancel', deleteTransfer: 'movementDelete',
    uploadHubImport: 'recipeUpload', confirmHubImport: 'recipeConfirm',
    createNovaRecord: (resource) => resource === 'recipes' ? 'recipeEdit' : null,
    deleteNovaRecord: (resource) => resource === 'recipes' ? 'recipeEdit' : null,
    createSale: 'saleCreate', updateSaleItemRecipe: 'saleRecipe', resetSaleItemRecipe: 'saleRecipe',
    updateSaleStatusInLoad: 'saleEnable', sendSalesToFulfillment: 'saleDispatch',
    cancelSales: 'saleDispatch', deleteSale: 'saleDispatch', deleteSales: 'saleDispatch',
    markPrinted: 'print', savePartialScan: 'scan', confirmFulfillment: 'scan',
    reportFulfillmentIssue: (_, type, note, fromReview) => fromReview ? 'saleReview' : 'scanReport',
    setSaleReview: 'saleReview', exitSalesFromWarehouse: 'saleExit',
    returnSale: 'saleReturn', returnSaleParts: 'saleReturn',
    saveException: 'exceptions', toggleException: 'exceptions', deleteException: 'exceptions'
  };

  const inventoryControls = {
    confirmRemove: (type) => removals[type],
    cancelTransfer: 'transferCancel', deleteMovement: 'movementDelete', deleteTransfer: 'movementDelete', purgeEntry: 'movementDelete',
    openPartModal: 'partEdit', submitPartForm: 'partEdit', openPartDetail: 'partRead', uploadPartsFile: 'partUpload',
    confirmPartsImport: 'partUpload', exportParts: 'partExport',
    openMovDetail: 'movementRead', exportMovements: 'movementRead',
    validateInitialFile: 'initialValidate', changeInitialSheet: 'initialValidate',
    openNewOrderModal: 'orderCreate', submitNewOrder: 'orderCreate',
    openAmendModal: 'orderAmend', submitAmendOrder: 'orderAmend',
    openEditOrderCostsModal: 'orderCost', submitEditOrderCosts: 'orderCost',
    openNewReleaseModal: 'releaseCreate', submitNewRelease: 'releaseCreate',
    openAdjustModal: 'releaseCreate', submitAdjust: 'releaseCreate',
    openResolveAdjustModal: 'releaseAdjustConfirm', submitResolveAdjust: 'releaseAdjustConfirm',
    openReleaseAdjustModal: (_, type) => type === 'resolve_adjust' ? 'releaseAdjustConfirm' : 'releaseCreate',
    openCloseOrderModal: 'orderClose', submitCloseOrder: 'orderClose',
    openReceiveModal: 'receive', submitReceive: 'receive',
    openIngressModal: 'ingress', submitIngress: 'ingress',
    openHistoricIngressModal: 'historic', submitHistoricIngress: 'historic',
    openEditEntryModal: ['entryCondition', 'entryCost', 'entryPedimento'], submitEditEntry: ['entryCondition', 'entryCost', 'entryPedimento'],
    exportIngress: 'entryExport', exportOrders: 'orderExport', exportTransfers: 'transferCancel', exportStock: 'stockExport',
    openStockAdjustModal: 'stockAdjustRequest', submitStockAdjust: 'stockAdjustRequest',
    openResolveStockAdjustModal: 'stockAdjustConfirm', submitResolveStockAdjust: 'stockAdjustConfirm',
    openTransferModal: 'transferCreate', submitTransfer: 'transferCreate'
  };

  const salesControls = {
    submitSale: 'saleCreate',
    openDraftRecipeEditor: 'saleRecipe', openEditSaleRecipe: 'saleRecipe', saveRecipeEditor: 'saleRecipe',
    openEnableSaleModal: 'saleEnable', submitEnableSale: 'saleEnable',
    sendToFulfillment: 'saleDispatch', openDeleteSale: 'saleDispatch', openDeleteCancelled: 'saleDispatch',
    confirmDeleteCancelled: 'saleDispatch', openCancelLoaded: 'saleDispatch', submitCancelLoaded: 'saleDispatch',
    printOrder: 'print', previewComanda: 'print', printAllPending: 'print', testPrint: 'print',
    openScanModal: 'scan', handleScanSubmit: 'scan', quickScan: 'scan', confirmFulfillment: 'scan',
    openReportFromScan: 'scanReport', submitReport: 'scanReport',
    openReportSingle: 'saleReview', submitReviewReport: 'saleReview', openDrawer: 'saleReview',
    toggleReview: ['saleReview', 'saleExit'], authorizeSelected: 'saleReview', markWarehouseExit: 'saleExit', exitSingleSale: 'saleExit',
    exportSales: 'saleTrace',
    openSaleTrace: 'saleTrace', openReturnModal: 'saleReturn', submitReturn: 'saleReturn', submitReturnParts: 'saleReturn',
    openExceptionModal: 'exceptions', submitExceptionForm: 'exceptions', deleteException: 'exceptions'
  };

  const recipeControls = {
    handleUpload: 'recipeUpload', downloadIssuesCsv: 'recipeUpload',
    confirmImport: 'recipeConfirm', deleteNova: actionPermissions.deleteNovaRecord
  };

  const controlGroups = [
    ['HubViewsInv', inventoryControls], ['HubViewsVentas', salesControls],
    ['HubViewsHub', recipeControls], ['HubDB.actions', actionPermissions]
  ];
  const getPermission = (rule, args) => typeof rule === 'function' ? rule(...args) : rule;

  function install() {
    for (const [namespace, rules] of controlGroups) {
      const target = namespace === 'HubDB.actions' ? HubDB.actions : global[namespace];
      for (const [method, rule] of Object.entries(rules)) {
        const original = target[method];
        if (typeof original !== 'function') continue;
        target[method] = function (...args) {
          if (!config.enabled) return original.apply(this, args);
          const permission = getPermission(rule, args);
          // La edición de una entrada comprueba todos los campos enviados.
          const isEntryUpdate = namespace === 'HubDB.actions' && method === 'updateEntry';
          const authorized = isEntryUpdate ? permission.length && permission.every(allows) : allows(permission);
          if (!authorized) return denied();
          const deletion = namespace === 'HubDB.actions' && deletionChecks[method]?.(...args);
          if (deletion && !deletion.canDelete) return denied(deletion.reason);
          const stockError = namespace === 'HubDB.actions' && stockChecks[method]?.(...args);
          if (stockError) return denied(stockError);
          return original.apply(this, args);
        };
      }
    }
    const reset = HubDB.resetDemoData;
    HubDB.resetDemoData = () => { if (!config.enabled) reset(); };
  }

  const actionPattern = /\b(HubViewsInv|HubViewsVentas|HubViewsHub|HubDB\.actions)\.(\w+)\(/;
  const goPattern = /\bHubApp\.go\('([^']+)'\)/;
  const rulesByNamespace = Object.fromEntries(controlGroups);

  function applyControls(container) {
    if (!config.enabled) return;
    const selectors = '[data-hub-permission], [onclick], [onsubmit], [onchange], a[href^="#/"]';
    for (const element of container.querySelectorAll(selectors)) {
      const handler = element.getAttribute('onclick') || element.getAttribute('onsubmit') || element.getAttribute('onchange') || '';
      const href = element.getAttribute('href');
      const destination = href?.startsWith('#/') ? href.slice(1) : handler.match(goPattern)?.[1];
      const declared = element.dataset.hubPermission;
      const action = handler.match(actionPattern);
      const rule = action && rulesByNamespace[action[1]][action[2]];
      if ((destination && !canVisit(destination)) ||
          (declared && !allows(declared.split(' '))) ||
          (!declared && rule && typeof rule !== 'function' && !allows(rule))) {
        (element.matches('input[type=file]') ? element.closest('label') || element : element).hidden = true;
      }
    }
  }

  function syncFinStoreRole() {
    if (!global.FinStore || typeof global.FinStore.setRole !== 'function') return;
    if (!config.enabled) return;
    const roleMap = {
      admin: 'direccion',
      coord: 'autorizador',
      finance: 'finanzas',
      planning: 'solicitante',
      ops: 'solicitante',
      receiving: 'almacen',
      picking: 'almacen',
      recipes: 'almacen',
      read: 'almacen'
    };
    const mapped = roleMap[activeUser().role] || 'direccion';
    if (global.FinStore.getRole().id !== mapped) {
      global.FinStore.setRole(mapped);
    }
  }

  function refreshShell() {
    document.body.classList.toggle('hub-roles-active', config.enabled);
    const oldToggle = document.getElementById('roles-visibility-toggle');
    if (oldToggle) oldToggle.checked = config.enabled;
    const oldStatus = document.getElementById('roles-visibility-status');
    if (oldStatus) oldStatus.textContent = config.enabled ? 'Encendida' : 'Apagada';
    const guideLink = document.getElementById('roles-guide-link');
    if (guideLink) guideLink.hidden = !canVisit(matrixRoute);
    const matrixNav = document.getElementById('roles-matrix-nav');
    if (matrixNav) matrixNav.hidden = config.enabled ? !canVisit(matrixRoute) : false;
    const profileBox = document.getElementById('roles-profile');
    if (profileBox) profileBox.hidden = !config.enabled;
    const userNameEl = document.getElementById('roles-user-name');
    if (userNameEl) userNameEl.textContent = config.enabled ? activeUser().name : 'GOD';

    const selector = document.getElementById('roles-user-select');
    if (config.enabled && selector) {
      const esc = HubViews.esc;
      const options = config.users.filter((user) => user.active).map((user) => {
        const sample = seedUsers.find((seed) => seed.id === user.id && seed.name === user.name && seed.role === user.role);
        const label = sample ? roles[user.role] : user.name + ' · ' + roles[user.role];
        return `<option value="${esc(user.id)}">${esc(label)}</option>`;
      }).join('');
      if (selector.dataset.options !== options) {
        selector.innerHTML = options;
        selector.dataset.options = options;
      }
      selector.value = activeUser().id;
    }

    syncFinStoreRole();

    const comprasOn = !!(global.HubApp && typeof global.HubApp.getLayerLevel === 'function' && global.HubApp.getLayerLevel() >= 3);
    for (const link of document.querySelectorAll('#hub-sidebar [data-route]')) {
      const rt = link.dataset.route || '';
      if (rt.startsWith('/finanzas/') && !comprasOn) {
        link.hidden = true;
      } else {
        link.hidden = !canVisit(rt);
      }
    }
    for (const group of document.querySelectorAll('#hub-sidebar details')) {
      if (group.id === 'v2-finance-nav') {
        group.hidden = !comprasOn || (config.enabled && !group.querySelector('[data-route]:not([hidden])'));
      } else {
        group.hidden = config.enabled && !group.querySelector('[data-route]:not([hidden])');
      }
    }
    const resTitle = document.getElementById('roles-resources-title');
    if (resTitle) {
      resTitle.hidden = config.enabled && !document.querySelector('#hub-sidebar .nova-resource-group:not([hidden])');
    }
    const baseMenu = document.getElementById('roles-base-menu');
    if (baseMenu) baseMenu.hidden = !isSupport();
    const resetMenu = document.getElementById('roles-reset-menu');
    if (resetMenu) resetMenu.hidden = config.enabled;
    const cartEl = document.getElementById('roles-cart');
    if (cartEl) cartEl.hidden = !isSupport();
  }

  function switchContext(destination) {
    generation += 1;
    HubViewsInv.clearRoleSession();
    HubViewsVentas.clearRoleSession();
    document.getElementById('hub-modal-root')?.remove();
    document.getElementById('global-hub-search').value = '';
    document.getElementById('global-search-dropdown').replaceChildren();
    document.getElementById('global-search-dropdown').style.display = 'none';
    global.__hubGlobalHits = [];
    HubApp.closeUserMenu();
    persist();
    HubApp.go(destination);
  }

  function setEnabled(enabled, opts) {
    const next = !!enabled;
    if (config.enabled === next) return;
    config.enabled = next;
    syncFinStoreRole();
    if (opts && opts.silent) {
      persist();
      return;
    }
    const path = location.hash.slice(1) || '/omova-hub';
    const resource = path.match(securityResource);
    if (!next && resource) {
      switchContext('/resources/' + resource[1]);
    } else if (canVisit(path)) {
      switchContext(path);
    } else {
      switchContext('/dashboards/main');
    }
  }

  function selectUser(id) {
    if (!config.enabled || !config.users.some((user) => user.id === id && user.active)) return;
    config.selected = id;
    const previous = location.hash.slice(1);
    switchContext(previous && canVisit(previous) ? previous : '/dashboards/main');
  }

  function roleOptions(selected) {
    return Object.entries(roles).map(([key, name]) =>
      `<option value="${key}" ${selected === key ? 'selected' : ''}>${name}</option>`
    ).join('');
  }

  function accessPage(title, description, body, action = '') {
    return `<main class="inventory-page hub-access-page">
      <header class="catalog-header"><div><h1>${title}</h1><p>${description}</p></div>${action}</header>
      ${body}
    </main>`;
  }

  function resourceTable(headers, rows) {
    return `<div class="hub-access-scroll"><table>
      <thead><tr>${headers.map((header) => `<th scope="col">${header}</th>`).join('')}</tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table></div>`;
  }

  function canEditUser(user) {
    return supportOnly() && user.id !== 'admin' && user.id !== activeUser().id;
  }

  function renderUsers(id, edit) {
    const esc = HubViews.esc;
    const usersPath = '#/resources/users';
    const user = config.users.find((item) => item.id === id);

    if (id === 'new' || (user && edit && canEditUser(user))) {
      return accessPage(user ? 'Actualizar Usuario' : 'Crear Usuario', 'Cuenta de prueba del prototipo.',
        `<section class="catalog-card hub-access-card">
          <form class="hub-access-tools" onsubmit="event.preventDefault(); HubRoles.saveUser(this)">
            <input type="hidden" name="id" value="${esc(user?.id || '')}">
            <label>Nombre de prueba<input name="name" required maxlength="60" value="${esc(user?.name || '')}"></label>
            ${user ? '' : `<label>Rol<select name="role">${roleOptions('read')}</select></label>`}
            <button class="hub-btn-sm primary" type="submit">${user ? 'Guardar cambios' : 'Crear Usuario'}</button>
            <a class="hub-btn-sm" href="${usersPath}">Cancelar</a>
          </form>
        </section>`);
    }

    if (user) {
      return accessPage('Detalles de Usuario', esc(user.name) + ' · ' + (user.active ? 'Activo' : 'Inactivo'),
        `<section class="catalog-card hub-access-card">
          <h2>Roles</h2>
          <p><a href="#/resources/roles/${user.role}">${roles[user.role]}</a></p>
          ${canEditUser(user) ? `<details class="hub-access-guide">
            <summary>Adjuntar Rol</summary>
            <form class="hub-access-tools" onsubmit="event.preventDefault(); HubRoles.assignRole(this)">
              <input type="hidden" name="id" value="${esc(user.id)}">
              <label>Rol<select name="role">${roleOptions(user.role)}</select></label>
              <button class="hub-btn-sm primary" type="submit">Guardar rol</button>
            </form>
          </details>` : ''}
        </section>`,
        `<a class="hub-btn-sm" href="${usersPath}">Volver a Usuarios</a>`);
    }

    const editable = supportOnly();
    const rows = config.users.map((item, i) => {
      const detail = `${usersPath}/${esc(item.id)}`;
      return `<tr>
        <th scope="row"><a href="${detail}">${esc(item.name)}</a></th>
        <td><a href="#/resources/roles/${item.role}">${roles[item.role]}</a></td>
        <td>${item.active ? 'Activo' : 'Inactivo'}</td>
        <td><a class="hub-btn-sm" href="${detail}">Ver</a>
          ${canEditUser(item) ? `<a class="hub-btn-sm" href="${detail}/edit">Editar</a>
            <button class="hub-btn-sm" type="button" onclick="HubRoles.toggleUser(${i})">${item.active ? 'Inactivar' : 'Activar'}</button>` : ''}
        </td>
      </tr>`;
    });
    return accessPage('Usuarios', 'Usuarios de prueba. Abre la ficha de un usuario para ver su rol.',
      `<section class="catalog-card hub-access-card">${resourceTable(['Usuario', 'Rol', 'Estado', 'Acciones'], rows)}</section>`,
      editable ? `<a class="hub-btn-sm primary" href="${usersPath}/new">Crear Usuario</a>` : '');
  }

  function permissionCell(role, key, editable) {
    const { code, label, note } = permissions.get(key);
    const allowed = effective(role, key);
    const changeable = editable && role !== 'admin' && !mandatory.has(key) && baseAllows(role, key) && !note;
    return changeable
      ? `<input id="permission-${key}-${role}" type="checkbox" aria-label="P-${code} ${label} · ${roles[role]}" ${allowed ? 'checked' : ''} onchange="HubRoles.setPermission('${role}', '${key}', this.checked)">`
      : allowed ? '✓' : '—';
  }

  function renderRoles(role, edit) {
    const esc = HubViews.esc;
    const rolesPath = '#/resources/roles';
    if (!Object.hasOwn(roles, role)) {
      const rows = Object.entries(roles).map(([key, name]) => {
        const count = [...permissions.keys()].filter((permission) => effective(key, permission)).length;
        return `<tr><th scope="row"><a href="${rolesPath}/${key}">${name}</a></th>
          <td>${count}</td><td><a class="hub-btn-sm" href="${rolesPath}/${key}">Ver</a>
          ${supportOnly() ? `<a class="hub-btn-sm" href="${rolesPath}/${key}/edit">Editar</a>` : ''}</td></tr>`;
      });
      return accessPage('Roles', 'Perfiles del HUB y permisos asignados a cada rol.',
        `<section class="catalog-card hub-access-card">${resourceTable(['Nombre', 'Permisos', 'Acciones'], rows)}</section>`);
    }

    if (edit) {
      const rows = [...permissions].filter(([key]) => baseAllows(role, key)).map(([key, permission]) =>
        `<tr><th scope="row">P-${permission.code} · ${permission.label}</th><td>${permissionCell(role, key, true)}</td></tr>`
      );
      return accessPage('Actualizar Rol', roles[role] + ' · Los cambios de la simulación se guardan al marcar o desmarcar.',
        `<section class="catalog-card hub-access-card"><h2>Permisos</h2>${resourceTable(['Proceso', 'Acceso'], rows)}</section>`,
        `<a class="hub-btn-sm" href="${rolesPath}/${role}">Volver al rol</a>`);
    }

    const users = config.users.filter((user) => user.role === role);
    const usersLinks = users.length
      ? `<ul class="hub-access-steps">${users.map((user) => `<li><a href="#/resources/users/${esc(user.id)}">${esc(user.name)}</a> · ${user.active ? 'Activo' : 'Inactivo'}</li>`).join('')}</ul>`
      : '<p>Sin usuarios de prueba con este rol.</p>';
    return accessPage('Detalles de Rol', roles[role],
      `<section class="catalog-card hub-access-card"><h2>Usuarios</h2>${usersLinks}
        ${supportOnly() ? renderAttachUser(role) : ''}</section>`,
      supportOnly() ? `<a class="hub-btn-sm primary" href="${rolesPath}/${role}/edit">Editar permisos</a>` : '');
  }

  function renderAttachUser(role) {
    const esc = HubViews.esc;
    const candidates = config.users.filter((user) => user.active && user.role !== role && canEditUser(user));
    if (!candidates.length) return '';
    return `<details class="hub-access-guide">
      <summary>Adjuntar Usuario</summary>
      <form class="hub-access-tools" onsubmit="event.preventDefault(); HubRoles.assignRole(this)">
        <input type="hidden" name="role" value="${role}">
        <label>Usuario de prueba<select name="id" required>
          <option value="">Elegir usuario</option>
          ${candidates.map((user) => `<option value="${esc(user.id)}">${esc(user.name)} · ${roles[user.role]}</option>`).join('')}
        </select></label>
        <button class="hub-btn-sm primary" type="submit">Guardar rol</button>
      </form>
    </details>`;
  }

  function renderPermissions() {
    const rows = [...permissions].map(([key, { code, label, note }]) => {
      const assigned = Object.entries(roles).filter(([role]) => effective(role, key))
        .map(([role, name]) => `<a href="#/resources/roles/${role}">${name}</a>`).join(', ');
      return `<tr><td>P-${code}</td><th scope="row">${label}${note ? `<small>${note}</small>` : ''}</th><td>${assigned || '—'}</td></tr>`;
    });
    return accessPage('Permisos', 'Permisos de la propuesta y roles que los tienen asignados.',
      `<section class="catalog-card hub-access-card">${resourceTable(['Proceso', 'Permiso', 'Roles'], rows)}</section>`,
      `<a class="hub-btn-sm" href="#${matrixRoute}">Ver matriz</a>`);
  }

  function renderMatrix() {
    const editable = supportOnly();
    return `<section class="catalog-card hub-access-card">
      <h2>Matriz de permisos</h2>
      ${editable ? '<p>Puedes desactivar y volver a activar los permisos previstos para cada perfil.</p>' : ''}
      <p>✓ Con acceso · — Sin acceso</p>
      <div class="hub-access-scroll" tabindex="0" aria-label="Matriz de permisos">
        <table class="hub-access-matrix">
          <thead><tr><th scope="col">Proceso</th>${Object.values(roles).map((name) => `<th scope="col">${name}</th>`).join('')}</tr></thead>
          ${permissionGroups.map(([module, rows]) => `<tbody>
            <tr class="hub-access-group"><th colspan="10" scope="rowgroup">${module}</th></tr>
            ${rows.map(([code, key, label, , note]) => `<tr>
              <th scope="row"><span class="hub-access-code">P-${code}</span> ${label}${note ? `<small>${note}</small>` : ''}</th>
              ${Object.keys(roles).map((role) => `<td>${permissionCell(role, key, editable)}</td>`).join('')}
            </tr>`).join('')}
          </tbody>`).join('')}
        </table>
      </div>
    </section>`;
  }

  // Roles apagados: la matriz base tal como está en línea (los ajustes de existencia #47 siguen pendientes)
  function renderBaseMatrix() {
    const names = Object.entries(roles);
    const pendingKeys = new Set(['stockAdjustRequest', 'stockAdjustConfirm']);
    const groups = permissionGroups.map(([module, rows]) =>
      [module, rows.filter(([, key]) => HubDB.state.requestedChangesEnabled || !pendingKeys.has(key))]);
    return `<div class="hub-access">
      <h1>Matriz de permisos</h1>
      <p class="hub-access-intro">Qué puede hacer cada rol en Omova HUB. Es de consulta: los permisos se marcan en Roles y el rol se asigna desde Usuarios.</p>
      <p class="hub-access-note is-warning">Los roles están <strong>apagados</strong>: hoy siguen aplicando los permisos anteriores. Los roles aún no se han creado; se muestra la matriz base.</p>
      <div class="hub-access-roles">${names.map(([key, name]) => `<div><strong>${name}</strong><span>${key === 'admin' ? 'GOD' : 'Sin usuarios'}</span></div>`).join('')}</div>
      <div class="hub-access-table" tabindex="0"><table>
        <thead><tr><th scope="col">Permiso</th>${names.map(([, name]) => `<th scope="col">${name}</th>`).join('')}</tr></thead>
        <tbody>${groups.map(([module, rows]) => `
          <tr class="hub-access-group"><th scope="rowgroup" colspan="${names.length + 1}">${module}</th></tr>
          ${rows.map(([code, key, label]) => `<tr>
            <td><small>${code}</small> ${label}${key === 'movementDelete' ? '<em>Bloqueado para todos los perfiles</em>' : ''}</td>
            ${names.map(([role]) => `<td class="hub-access-mark">${key !== 'movementDelete' && baseAllows(role, key) ? '<b>✓</b>' : '<span>·</span>'}</td>`).join('')}
          </tr>`).join('')}`).join('')}
        </tbody>
      </table></div>
    </div>`;
  }

  function renderGuide() {
    if (!config.enabled) return renderBaseMatrix();
    return accessPage('Matriz de permisos', 'Capa 2 · Roles y permisos activos (Cambio #46)',
      `<section class="catalog-card hub-access-card">
        <h2>Simulación de roles activa</h2>
        <p style="margin:0 0 8px;">Cambia de perfil en el selector <strong>Usuario</strong> de la barra superior. <strong>Superadministrador</strong> puede editar permisos; <strong>Coordinación</strong> audita en solo lectura. Apaga <strong>Capa 2 · Roles</strong> para volver a la vista sin roles.</p>
      </section>
      ${renderMatrix()}
      <section class="catalog-card hub-access-card">
        <details class="hub-access-guide">
          <summary>Integración en el HUB para Luis</summary>
          <ul>
            <li><strong>Recursos → Other → Usuarios.</strong> En <em>Detalles de Usuario → Roles → Adjuntar Rol</em> se asigna el rol operativo en la ficha existente.</li>
            <li><strong>Recursos → Roles &amp; Permisos → Roles.</strong> En <em>Actualizar Rol → Permisos</em> se marcan los permisos del rol. Desde la ficha de Rol también se pueden revisar los usuarios vinculados y usar <em>Adjuntar Usuario</em>.</li>
            <li><strong>Recursos → Roles &amp; Permisos → Permisos.</strong> Aquí se consultan los permisos y los roles asociados. La propuesta usa <strong>Matriz de permisos</strong> en ese mismo grupo para auditar los procesos P-01 a P-45.</li>
            <li>Al activar roles se retiran los borrados temporales (D16) y Operaciones/Coordinación consultan e imprimen comandas en el Panel de surtido sin escanear (D17). El borrado del Kardex queda bloqueado para todos los roles.</li>
          </ul>
        </details>
      </section>`);
  }

  function render(path, container) {
    if (!canVisit(path)) return renderDenied(container);
    if (path === matrixRoute) {
      container.innerHTML = renderGuide();
      return true;
    }
    if (!config.enabled || !securityResource.test(path)) return false;

    const [, , resource, id, mode] = path.split('/');
    if (resource === 'users') container.innerHTML = renderUsers(id, mode === 'edit');
    else if (resource === 'roles') container.innerHTML = renderRoles(id, mode === 'edit');
    else container.innerHTML = renderPermissions();
    return true;
  }

  function renderDenied(container) {
    container.innerHTML = `<main class="inventory-page"><section class="catalog-card hub-access-card">
      <h1>Acceso restringido</h1><p>Esta pantalla no está disponible para el perfil ${roles[activeUser().role]}.</p>
      <a class="hub-btn-sm" href="#/dashboards/main">Ir al Panel de Control</a>
    </section></main>`;
    return true;
  }

  function saveUser(form) {
    if (!supportOnly()) return;
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim().slice(0, 60);
    const id = data.get('id');
    const role = data.get('role');
    if (!name) return;
    if (id) {
      const user = config.users.find((item) => item.id === id);
      if (!user || !canEditUser(user)) return;
      user.name = name;
    } else {
      if (!Object.hasOwn(roles, role)) return;
      config.users.push({ id: global.crypto.randomUUID(), name, role, active: true });
    }
    persist();
    HubApp.go('/resources/users');
  }

  function assignRole(form) {
    const data = new FormData(form);
    const user = config.users.find((item) => item.id === data.get('id'));
    const role = data.get('role');
    if (!user || !canEditUser(user) || !Object.hasOwn(roles, role)) return;
    user.role = role;
    persist();
    HubApp.render();
  }

  function toggleUser(index) {
    if (!supportOnly()) return;
    const user = config.users[index];
    if (!user || user.id === 'admin' || user.id === activeUser().id) return;
    user.active = !user.active;
    persist();
    HubApp.render();
  }

  function setPermission(role, key, checked) {
    if (!supportOnly() || role === 'admin' || mandatory.has(key) ||
        !baseAllows(role, key) || permissions.get(key).note) return;
    const disabled = new Set(config.disabled[role] || []);
    if (checked) disabled.delete(key);
    else disabled.add(key);
    config.disabled[role] = [...disabled];
    persist();
    HubApp.render();
  }

  global.HubRoles = {
    allows, canVisit, install, refreshShell, applyControls, render, setEnabled, selectUser, saveUser, assignRole, toggleUser,
    setPermission, isSupport, canDeleteSale, activeUserName: () => activeUser().name, activeRole: () => activeUser().role,
    isEnabled: () => config.enabled, simulating: () => config.enabled, generation: () => generation, syncFinStoreRole
  };
})(window);
