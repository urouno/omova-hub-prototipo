// Homologación de terminología ODC / ODP (solo con "Cambios Etapa 2" encendido).
// Los folios internos (OC-, OP-) no cambian para no romper los datos del HUB:
// se traducen al mostrarse, al buscarse, en mensajes y en las descargas.
(function (global) {
  'use strict';

  const RULES = [
    // Folios como en el sistema de Perla: sin guion (ODC000001, ODP000001).
    [/\b(?:OC|ODC)-(?=\d|X)/g, 'ODC'],
    [/\b(?:OP|ODP)-(?=\d|X)/g, 'ODP'],
    [/\bOC-(?=OCF)/g, 'ODC-'],
    [/\bOCs\b/g, 'ODC'],
    [/\bOPs\b/g, 'ODP'],
    [/\bOC\b/g, 'ODC'],
    [/\bOP\b/g, 'ODP']
  ];
  const ATTRS = ['placeholder', 'title', 'aria-label'];

  function enabled() {
    return !global.HubGuideV2 || HubGuideV2.isEnabled();
  }

  function t(value) {
    if (typeof value !== 'string' || !enabled()) return value;
    return RULES.reduce((s, [re, to]) => s.replace(re, to), value);
  }

  function translateNode(node) {
    if (node.nodeType === 3) {
      const next = t(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.tagName === 'STYLE' || node.tagName === 'TEXTAREA') return;
    ATTRS.forEach((a) => {
      const v = node.getAttribute(a);
      if (v) {
        const next = t(v);
        if (next !== v) node.setAttribute(a, next);
      }
    });
    node.childNodes.forEach(translateNode);
  }

  function install() {
    translateNode(document.body);
    new MutationObserver((muts) => {
      muts.forEach((m) => {
        if (m.type === 'characterData') translateNode(m.target);
        else m.addedNodes.forEach(translateNode);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });

    ['alert', 'confirm'].forEach((name) => {
      const native = global[name].bind(global);
      global[name] = (msg) => native(t(String(msg)));
    });

    if (global.XLSX) {
      const aoa = XLSX.utils.aoa_to_sheet;
      XLSX.utils.aoa_to_sheet = (rows, o) => aoa(rows.map((r) => r.map(t)), o);
      const json = XLSX.utils.json_to_sheet;
      XLSX.utils.json_to_sheet = (rows, o) =>
        json(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [t(k), t(v)]))), o);
    }
  }

  global.Terminologia = { t, install };
})(window);
