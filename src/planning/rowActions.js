import {escapeHtml as esc} from '../utils/dom.js';

/** En paneles estrechos la acción secundaria pasa al menú de la fila. */
export function secondaryRowAction({attribute,id,label,icon}){
 const attrs=`${attribute}="${esc(id)}" aria-label="${esc(label)}"`;
 return `<span class="planning-row-secondary"><button type="button" class="btn btn-sm btn-link text-body-secondary p-0" ${attrs}><i class="bi bi-${icon}" aria-hidden="true"></i></button></span><span class="dropdown planning-row-more"><button type="button" class="btn btn-sm btn-link text-body-secondary p-0" data-row-more="${esc(id)}" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}' aria-expanded="false" aria-label="Más acciones"><i class="bi bi-three-dots" aria-hidden="true"></i></button><span class="dropdown-menu dropdown-menu-end"><button type="button" class="dropdown-item d-flex align-items-center gap-2" data-row-menu-action ${attrs}><i class="bi bi-${icon}" aria-hidden="true"></i>${esc(label)}</button></span></span>`;
}
