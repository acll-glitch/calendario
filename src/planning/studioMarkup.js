/* Se ejecuta ANTES de AppStudio (script clásico): ajusta el maquetado según el rol.
 * - Quita lo que el rol no debe ver (data-roles="administrativo alumno …").
 * - Guarda la distribución por página y rol (data-id distinto en cada caso).
 * - Aplica el tema y el menú lateral guardados antes de pintar, para evitar un parpadeo.
 * El rol de la URL (?rol=) es solo para pruebas locales, igual que en access.js. */
(() => {
  'use strict';
  const pedido = new URLSearchParams(window.location.search).get('rol');
  const rol = ['administrativo', 'alumno'].includes(pedido) ? pedido : 'publico';
  // Sin perspectivas ni contador, los roles de consulta no necesitan esta cabecera.
  document.querySelectorAll('.planning-view-header').forEach((header) => { header.hidden = rol !== 'administrativo'; });
  document.querySelectorAll('[data-roles]').forEach((el) => {
    if (!el.dataset.roles.split(/\s+/).includes(rol)) el.remove();
  });
  const raiz = document.querySelector('[data-as="app-studio"]');
  if (raiz) raiz.dataset.id = `isur-calendario-v3-${document.body.dataset.studioPage || 'pagina'}-${rol}`;
  // R43.3: cada entrada empieza con todos los paneles cerrados. Se recuerda dónde y de qué tamaño
  // estaba cada uno (AppStudio lo guarda); solo se marca cerrado antes de que AppStudio lo lea.
  if (raiz) {
    try {
      const clave = `appstudio.v4.${raiz.dataset.id}`, guardado = JSON.parse(window.localStorage.getItem(clave) || 'null');
      if (guardado?.panels && typeof guardado.panels === 'object') {
        for (const panel of Object.values(guardado.panels)) if (panel && typeof panel === 'object') panel.closed = true;
        window.localStorage.setItem(clave, JSON.stringify(guardado));
      }
    } catch { /* sin almacenamiento o dato dañado: AppStudio usa el maquetado, que ya está cerrado */ }
  }
  // R39: nuevo diseño por rol; no se migra la distribución v2.
  let tema = null;
  try { tema = window.localStorage.getItem('isur:calendario:tema'); } catch { /* sin almacenamiento */ }
  document.documentElement.setAttribute('data-bs-theme', tema === 'dark' ? 'dark' : 'light');
  let menu = null;
  try { menu = window.localStorage.getItem('isur:calendario:menu-lateral'); } catch { /* sin almacenamiento */ }
  document.body.dataset.menuLateral = menu === 'oculto' ? 'oculto' : 'visible';
})();
