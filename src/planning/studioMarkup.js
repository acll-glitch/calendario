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
  if (raiz) raiz.dataset.id = `isur-calendario-v2-${document.body.dataset.studioPage || 'pagina'}-${rol}`;
  // Ronda 23: en un diseño ya guardado, el panel Categorías entra como pestaña junto al Almanaque.
  // Sin esto, AppStudio le abre un grupo propio y parte en dos la columna derecha.
  if (raiz && document.querySelector('[data-as="app-studio-panel"][data-id="categorias"]')) {
    const clave = `appstudio.v4.${raiz.dataset.id}`;
    try {
      const diseno = JSON.parse(window.localStorage.getItem(clave) || 'null');
      const grupos = Object.values(diseno?.groups || {}).filter((g) => Array.isArray(g?.panels));
      if (grupos.length && !grupos.some((g) => g.panels.includes('categorias'))) {
        const vecino = grupos.find((g) => g.panels.includes('almanaque')) || grupos.find((g) => g.panels.includes('historial'));
        if (vecino) {
          const despues = vecino.panels.indexOf('almanaque');
          vecino.panels.splice(despues >= 0 ? despues + 1 : vecino.panels.length, 0, 'categorias');
          window.localStorage.setItem(clave, JSON.stringify(diseno));
        }
      }
    } catch { /* sin almacenamiento o diseño ilegible: decide AppStudio */ }
  }
  let tema = null;
  try { tema = window.localStorage.getItem('isur:calendario:tema'); } catch { /* sin almacenamiento */ }
  document.documentElement.setAttribute('data-bs-theme', tema === 'dark' ? 'dark' : 'light');
  let menu = null;
  try { menu = window.localStorage.getItem('isur:calendario:menu-lateral'); } catch { /* sin almacenamiento */ }
  document.body.dataset.menuLateral = menu === 'oculto' ? 'oculto' : 'visible';
})();
