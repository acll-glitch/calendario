import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities} from '../../src/planning/domain.js';
import {visibleCalendars,canViewCalendar} from '../../src/planning/access.js';
import {calendarGroups} from '../../src/planning/calendarSelection.js';
import {calendarControls} from '../../src/planning/queryControls.js';

// R46 (10/12/2026) · Calendario principal: hijos indentados, ocultos bajo un principal en borrador, y nombre nuevo.
const withChild=(status='publicado',childPatch={})=>{
 const p=createReferencePlanning(),reg=p.calendars.find(c=>c.id==='reg-2027');
 const parent={...structuredClone(reg),id:'principal',name:'Calendario principal 2027',group:'Regulares',status,sourceCalendarId:undefined};
 const child={...structuredClone(p.calendars.find(c=>c.id==='ing-abril-2027')),parentId:'principal',...childPatch};
 return {...p,calendars:[...p.calendars.filter(c=>c.id!=='ing-abril-2027'),parent,child]};
};

test('R46: el hijo va justo debajo de su principal, en el grupo del principal, con depth 1',()=>{
 const p=withChild(),groups=calendarGroups(p,'administrativo'),reg=groups.find(g=>g.name==='Regulares');
 const ids=reg.calendars.map(c=>c.id),i=ids.indexOf('principal');
 assert.equal(ids[i+1],'ing-abril-2027');assert.equal(reg.depth.get('ing-abril-2027'),1);assert.equal(reg.depth.get('principal'),0);
 assert.ok(!groups.find(g=>g.name==='Ingresantes').calendars.some(c=>c.id==='ing-abril-2027'),'no se repite en su grupo propio');
 const html=calendarControls(p,{role:'administrativo',calendarIds:[]},new Set(['Regulares']));
 assert.match(html,/class="d-flex align-items-center gap-2 ps-3" data-calendar-depth="1">.*?<label class="planning-calendar-option flex-grow-1"><input type="checkbox" data-calendar-choice value="ing-abril-2027"/);
});
test('R46: con el principal en borrador, el público y el alumno no ven al hijo ni sus actividades; administración sí',()=>{
 const p=withChild('borrador');
 for(const role of ['publico','alumno']){
  assert.ok(!visibleCalendars(p,role).some(c=>c.id==='ing-abril-2027'));assert.equal(canViewCalendar(p.calendars.find(c=>c.id==='ing-abril-2027'),role,p),false);
  const only=p.activities.filter(a=>a.audience==='public'&&a.calendarIds.length===1&&a.calendarIds[0]==='ing-abril-2027');assert.ok(only.length);
  const seen=visibleActivities(p,{role,scope:'year',year:2027}).map(a=>a.id);assert.ok(only.every(a=>!seen.includes(a.id)));
 }
 assert.ok(visibleCalendars(p,'administrativo').some(c=>c.id==='ing-abril-2027'));
 const published=withChild('publicado');assert.ok(visibleCalendars(published,'publico').some(c=>c.id==='ing-abril-2027'),'al publicar el principal, el hijo vuelve');
});
test('R46: un principal retirado no oculta al hijo, que queda suelto en su grupo',()=>{
 const p=withChild('borrador');p.calendars.find(c=>c.id==='principal').deletedAt='2027-01-01T00:00:00.000Z';
 assert.ok(visibleCalendars(p,'publico').some(c=>c.id==='ing-abril-2027'));
 assert.ok(calendarGroups(p,'administrativo').find(g=>g.name==='Ingresantes').calendars.some(c=>c.id==='ing-abril-2027'));
});
test('R46: un ciclo de datos no cuelga la lista ni la visibilidad',()=>{
 const p=withChild();p.calendars.find(c=>c.id==='principal').parentId='ing-abril-2027';
 const shown=calendarGroups(p,'administrativo').flatMap(g=>g.calendars.map(c=>c.id));assert.ok(shown.includes('principal')&&shown.includes('ing-abril-2027'),'no se pierden');assert.doesNotThrow(()=>visibleCalendars(p,'publico'));
});

test('R46: sin principal elegido, el resumen dice «Ninguno» en calendarios y «Ninguna» en actividades',async()=>{
 const {parentChoiceField}=await import('../../src/planning/activityFormContext.js');
 assert.match(parentChoiceField({noun:'calendario',options:[]}),/data-parent-current>Ninguno</);
 assert.match(parentChoiceField({noun:'actividad',options:[]}),/data-parent-current>Ninguna</);
});
