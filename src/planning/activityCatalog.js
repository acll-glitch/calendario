import {assertEditableActivities} from './permissions.js';
import {categoryForNewActivity} from './categoryManagement.js';
import {parseDate,addDays} from '../utils/dates.js';
import {activityCategories} from '../domain/activityCategories.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {activityNameKey} from './domain.js';

export const activityDuration=activity=>Math.round((parseDate(activity.end)-parseDate(activity.start))/86400000)+1;
export function makeActivityTemplate(activity,id){
 if(!activity||activity.deletedAt)throw Error('Actividad no disponible.');
 const duration=activityDuration(activity);
 if(!Number.isInteger(duration)||duration<1)throw Error('Duración inválida.');
 return {id,title:activity.title,category:activity.category,duration,responsibleAreaId:activity.responsibleAreaId||null,responsiblePersonId:activity.responsiblePersonId||null,collaboratorAreaIds:[...(activity.collaboratorAreaIds||[])],collaboratorPersonIds:[...(activity.collaboratorPersonIds||[])]};
}
export function validateActivityTemplates(planning){
 const templates=planning.activityTemplates;if(templates===undefined)return true;
 if(!Array.isArray(templates)||templates.length>15000)throw Error('Catálogo de actividades inválido.');
 const ids=new Set();
 for(const t of templates){
  if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.title!=='string'||!t.title.trim()||t.title.length>120||(t.category!==null&&typeof t.category!=='string')||!Number.isSafeInteger(t.duration)||t.duration<1||t.duration>36600||!Array.isArray(t.collaboratorAreaIds)||!Array.isArray(t.collaboratorPersonIds)||[...t.collaboratorAreaIds,...t.collaboratorPersonIds].some(id=>typeof id!=='string')||[t.responsibleAreaId,t.responsiblePersonId].some(id=>id!==null&&typeof id!=='string'))throw Error('Plantilla de actividad inválida.');
  ids.add(t.id);
 }
 return true;
}
export function templateDraft(template,planning,start,calendarIds=[]){
 const area=id=>planning.areas.some(a=>a.id===id&&!a.deletedAt&&a.active!==false);
 const person=id=>(planning.people||[]).find(p=>p.id===id&&area(p.areaId)&&!p.deletedAt&&p.active!==false);
 const responsibleAreaId=area(template.responsibleAreaId)?template.responsibleAreaId:null;
 const responsiblePersonId=person(template.responsiblePersonId)?.areaId===responsibleAreaId?template.responsiblePersonId:null;
 const category=categoryForNewActivity(planning,template.category);
 return {title:template.title,category,start,end:addDays(start,template.duration-1),templateDuration:template.duration,responsibleAreaId,responsiblePersonId,collaboratorAreaIds:[...new Set(template.collaboratorAreaIds)].filter(id=>id!==responsibleAreaId&&area(id)),collaboratorPersonIds:[...new Set(template.collaboratorPersonIds)].filter(id=>id!==responsiblePersonId&&person(id)),calendarIds:[...calendarIds]};
}
// El catálogo consulta las actividades reales; no requiere guardar una plantilla.
export function catalogActivityDraft(planning,activityId,start,calendarIds=[],user=null){
 const activity=planning.activities.find(a=>a.id===activityId&&!a.deletedAt);
 if(user)assertEditableActivities(planning,user,[activity]);
 return templateDraft(makeActivityTemplate(activity,activityId),planning,start,calendarIds);
}
export function catalogMarkup(planning,{canUse=()=>true}={}){
 const categories={...activityCategories,...Object.fromEntries((planning.categories||[]).map(c=>[c.id,c]))};
 const byName=new Map();
 for(const activity of planning.activities){
  if(activity.deletedAt)continue;
  const key=activityNameKey(activity.title),latest=byName.get(key);
  if(!latest||activity.start>latest.start)byName.set(key,activity);
 }
 const activities=[...byName.values()].sort((a,b)=>a.title.localeCompare(b.title,'es'));
 return `<div class="planning-catalog-toolbar sticky-top bg-body pb-1"><label class="planning-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-catalog-search placeholder="Buscar actividad" aria-label="Buscar en catálogo"></label></div><div class="planning-catalog-list list-group gap-1 mt-2">${activities.map(a=>`<label class="planning-catalog-item list-group-item d-flex align-items-center gap-2 rounded" data-catalog-name="${esc(a.title)}"><input type="radio" class="form-check-input flex-shrink-0" name="catalogSourceActivity" value="${esc(a.id)}" ${canUse(a)?'':'disabled'} aria-label="Seleccionar ${esc(a.title)}"><span class="planning-catalog-use d-flex flex-column flex-grow-1 text-start p-0"><strong>${esc(a.title)}</strong><small>${esc(categories[a.category]?.label||'Sin clasificar')}</small></span></label>`).join('')||'<p class="text-body-secondary small mb-0">Sin actividades.</p>'}</div><p data-catalog-error class="small text-danger" role="alert" hidden></p>`;
}
