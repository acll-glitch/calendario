import {escapeHtml as esc} from '../utils/dom.js';

export const filterSheetTitles={calendars:'Por calendario',organization:'Por organización',activities:'Por actividad'};
export function filterHomeMarkup(admin){
 const row=(id,label,host,icon)=>`<button type="button" class="planning-filter-row" data-filter-open="${id}" aria-haspopup="dialog" aria-expanded="false" aria-controls="planning-filter-${id}"><span class="planning-filter-label"><i class="bi bi-${icon}" aria-hidden="true"></i>${label}</span><span class="planning-filter-summary" data-planning-host="${host}-summary"></span><i class="bi bi-chevron-right" aria-hidden="true"></i></button>`;
 return `<div class="planning-filter-content" data-planning-host="filter-main"><div class="planning-my-calendar" data-planning-host="student-calendar-filter"></div><section class="planning-panel planning-time-panel"><h3>Por tiempo</h3><div data-planning-host="scope"></div></section><section class="planning-other-filters" aria-label="Otros filtros"><h3>Otros filtros</h3>${row('calendars','Por calendario','calendar','calendar2-week')}${admin?row('organization','Por organización','organization','diagram-3')+row('activities','Por actividad','activities','list-task'):''}</section></div>`;
}
export function filterSheetContent(kind,admin){
 if(kind==='activities')return `${admin?'<div class="mb-2"><button type="button" class="btn btn-primary w-100" data-planning-command="activity"><i class="bi bi-plus-lg" aria-hidden="true"></i> Actividad</button></div><div data-planning-host="tools"></div>':''}`;
 const label=kind==='calendars'?'Buscar calendarios':'Buscar direcciones o áreas';
 return `${kind==='calendars'&&admin?'<div class="mb-2"><button type="button" class="btn btn-primary w-100" data-planning-command="calendar"><i class="bi bi-plus-lg" aria-hidden="true"></i> Calendario</button></div>':''}<label class="planning-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-filter-search="${kind}" aria-label="${label}" placeholder="${label}"></label><label class="planning-filter-all"><input type="checkbox" data-filter-all="${kind}"> Todos</label><div data-planning-host="${kind}-choices"></div>`;
}
/** Ronda 7: cabecera Bootstrap; reemplaza el aspecto AppStudio de la ronda 2, punto 7. */
export function filterLayerHeader(title,id){
 return `<header class="offcanvas-header planning-layer-header border-bottom"><button type="button" class="btn btn-sm btn-link text-body p-0 me-2" data-filter-layer-back aria-label="Volver"><i class="bi bi-arrow-left" aria-hidden="true"></i></button><h2 class="offcanvas-title fw-semibold m-0 flex-grow-1" id="${esc(id)}-title">${esc(title)}</h2><button type="button" class="btn-close ms-2" data-filter-layer-close aria-label="Cerrar"></button></header>`;
}
export const LAYER_BODY_CLASS="offcanvas-body planning-layer-body";
