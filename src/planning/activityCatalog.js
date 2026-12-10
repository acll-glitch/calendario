import {assertEditableActivities} from './permissions.js';
import {categoryForNewActivity} from './categoryManagement.js';
import {parseDate,addDays} from '../utils/dates.js';
import {activityCategories} from '../domain/activityCategories.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {activityNameKey,belongsToCalendar} from './domain.js';
import {canViewActivity,visibleCalendars} from './access.js';
import {activeChildren} from './activityParents.js';
import {formatDate} from '../utils/dates.js';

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
 return {...templateDraft(makeActivityTemplate(activity,activityId),planning,start,calendarIds),audience:activity.audience};
}
/** Una fila por id; las hijas conservan el padre aunque cambien de área. */
export function catalogGroups(planning,{role='administrativo',search=''}={}){
 const activities=planning.activities.filter(a=>canViewActivity(a,planning,role)),ids=new Set(activities.map(a=>a.id)),query=activityNameKey(search),groups=new Map();
 const matches=a=>!query||activityNameKey(a.title+' '+a.start+' '+a.end).includes(query);
 for(const a of activities.filter(a=>!ids.has(a.parentId))){
  const children=activeChildren({activities},a.id),area=planning.areas.find(area=>area.id===a.responsibleAreaId),areaMatch=query&&activityNameKey(area?.name).includes(query);
  const filtered=children.filter(child=>areaMatch||matches(a)||matches(child));
  if(!areaMatch&&!matches(a)&&!filtered.length)continue;
  const id=area?.id||'unassigned';if(!groups.has(id))groups.set(id,{id,name:area?.name||'Sin área',entries:[]});
  groups.get(id).entries.push({activity:a,children:filtered});
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'es')).map(group=>({...group,entries:group.entries.sort((a,b)=>a.activity.title.localeCompare(b.activity.title,'es')||a.activity.start.localeCompare(b.activity.start))}));
}
export function catalogMarkup(planning,{canUse=()=>true,canAdd=canUse,role='administrativo',areaId=null,calendarId='',search='',user=null}={}){
 // R46.11 (10/12/2026): con un calendario elegido se ocultan las actividades que ya están en él; sin calendario, todas.
 // Reemplaza la marca «Esta actividad ya está incluida». Las hijas de una principal oculta suben al primer nivel.
 const pool=calendarId?{...planning,activities:planning.activities.filter(a=>!belongsToCalendar(a,calendarId,planning))}:planning;
 const groups=catalogGroups(pool,{role,search}),calendars=visibleCalendars(planning,role,user)/* R49 */;
 const row=a=>{
  return `<label class="d-flex align-items-start gap-2 py-2" data-catalog-name="${esc(a.title)}"><input type="checkbox" class="form-check-input flex-shrink-0" name="catalogSourceActivity" value="${esc(a.id)}" ${canUse(a)||canAdd(a)?'':'disabled'} aria-label="Seleccionar ${esc(a.title)}"><span class="d-flex flex-column"><strong>${esc(a.title)}</strong><small>${esc(formatDate(a.start))} – ${esc(formatDate(a.end))} · ${esc(planning.areas.find(area=>area.id===a.responsibleAreaId)?.name||'Sin área')}</small></span></label>`;
 };
 return `<div class="sticky-top bg-body pb-2"><label class="planning-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-catalog-search value="${esc(search)}" placeholder="Buscar actividad" aria-label="Buscar en catálogo"></label><label class="d-block small mt-2">Calendario<select class="form-select form-select-sm" data-catalog-calendar><option value="">Elige un calendario</option>${calendars.map(c=>`<option value="${esc(c.id)}" ${c.id===calendarId?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label></div><div class="list-group gap-1 mt-2" data-catalog-tree>${groups.map(group=>`<details class="border rounded p-2" ${search||group.id===areaId?'open':''}><summary class="d-flex align-items-center gap-2"><i class="bi bi-chevron-right" aria-hidden="true"></i><i class="bi bi-diagram-3" aria-hidden="true"></i>${esc(group.name)}</summary><ul class="list-unstyled ms-3 mb-0">${group.entries.map(({activity,children})=>`<li>${children.length?`<details ${search?'open':''}><summary class="d-flex align-items-center gap-2"><i class="bi bi-chevron-right" aria-hidden="true"></i><i class="bi bi-list-task" aria-hidden="true"></i>${esc(activity.title)}</summary>${row(activity)}<ul class="list-unstyled ms-4">${children.map(child=>`<li>${row(child)}</li>`).join('')}</ul></details>`:row(activity)}</li>`).join('')}</ul></details>`).join('')||`<p class="text-body-secondary small mb-0">${calendarId&&!search?'Todas las actividades ya están en este calendario.':'Sin actividades.'}</p>`}</div><p data-catalog-error class="small text-danger" role="alert" hidden></p>`;
}
