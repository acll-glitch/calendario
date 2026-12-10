import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calendarControls} from '../../src/planning/queryControls.js';
import {calendarGroups} from '../../src/planning/calendarSelection.js';
import {trashIconMarkup,trashButtonMarkup} from '../../src/planning/calendarTrashView.js';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
function fixture(){
 const calendar=(id,name,parentId)=>({id,name,parentId,group:'Regulares',type:'academic',status:'publicado',start:'2027-01-01',end:'2027-12-31'});
 return {calendars:[calendar('principal','Principal'),calendar('child','Hijo', 'principal'),calendar('grand','Nieto único','child'),calendar('solo','Sin hijos')]};
}
const ui={role:'administrativo',calendarIds:['grand']};
const render=(p=fixture(),closed=new Set(),search='')=>calendarControls(p,ui,new Set(['Regulares']),search,null,closed);

test('R48: caret solo con hijos visibles; las hojas reservan espacio sin foco',()=>{
 const html=render();
 assert.match(html,/data-calendar-children-toggle="principal" aria-expanded="true" aria-controls="planning-calendar-children-0-0" aria-label="Ocultar calendarios de Principal"/);
 assert.match(html,/data-calendar-children-toggle="child"/);
 assert.doesNotMatch(html,/data-calendar-children-toggle="(?:grand|solo)"/);
 assert.match(html,/<span class="btn btn-link btn-sm p-0 flex-shrink-0 invisible" aria-hidden="true"><i class="bi bi-chevron-right"><\/i><\/span><label[^>]*><input[^>]*value="solo"/);
});
test('R48: empieza abierto y plegar un principal oculta todos sus descendientes',()=>{
 assert.match(render(),/<div id="planning-calendar-children-0-0" >/);
 const html=render(fixture(),new Set(['principal']));
 assert.match(html,/data-calendar-children-toggle="principal" aria-expanded="false"[^>]*aria-label="Mostrar calendarios de Principal"/);
 assert.match(html,/<div id="planning-calendar-children-0-0" hidden>.*value="child".*value="grand"/);
});
test('R48: cada principal conserva su propio plegado al volver a desplegar el superior',()=>{
 const closed=new Set(['principal','child']);
 assert.match(render(fixture(),closed),/<div id="planning-calendar-children-0-1" hidden>/);
 closed.delete('principal');
 const html=render(fixture(),closed);
 assert.match(html,/<div id="planning-calendar-children-0-0" >/);
 assert.match(html,/<div id="planning-calendar-children-0-1" hidden>/);
});
test('R48: buscar un descendiente incluye sus principales y los despliega sin perder la memoria',()=>{
 const p=fixture(),closed=new Set(['principal','child']),html=render(p,closed,'NIETO UNICO');
 assert.deepEqual(calendarGroups(p,'administrativo','NIETO UNICO')[0].calendars.map(c=>c.id),['principal','child','grand']);
 assert.doesNotMatch(html,/aria-expanded="false"|value="solo"|id="planning-calendar-children-[^"]+" hidden/);
 assert.deepEqual([...closed],['principal','child']);
 assert.match(render(p,closed),/data-calendar-children-toggle="principal" aria-expanded="false"/);
});
test('R48: plegar conserva la selección y no modifica los datos ni los filtros',()=>{
 const p=fixture(),before=structuredClone({p,ui});
 const html=render(p,new Set(['principal']));
 assert.match(html,/data-calendar-choice value="grand" checked/);
 assert.deepEqual({p,ui},before);
});
test('R48: retirar el único hijo quita el caret en el siguiente render',()=>{
 const p=fixture();p.calendars=p.calendars.filter(c=>c.id!=='grand');
 assert.match(render(p),/data-calendar-children-toggle="principal"/);
 p.calendars.find(c=>c.id==='child').deletedAt='2026-12-10T12:00:00Z';
 assert.doesNotMatch(render(p),/data-calendar-children-toggle="principal"/);
});
test('R48: cambiar de principal actualiza ambos carets',()=>{
 const p=fixture();p.calendars.find(c=>c.id==='child').parentId='solo';
 const html=render(p);
 assert.doesNotMatch(html,/data-calendar-children-toggle="principal"/);
 assert.match(html,/data-calendar-children-toggle="solo"/);
});
test('R48: un hijo no consultable no provoca caret en la página pública ni del alumno',()=>{
 const p=fixture();p.calendars.find(c=>c.id==='child').status='borrador';
 for(const role of ['publico','alumno']){
  const html=calendarControls(p,{role,calendarIds:[]},new Set(['Regulares']));
  assert.doesNotMatch(html,/data-calendar-children-toggle="principal"|value="child"|value="grand"/);
 }
});
test('R50: reciclaje Bootstrap ampliado, estados estables, badge y marcado inicial idéntico',()=>{
 for(const [full,state] of [[false,'vacio'],[true,'lleno']]){
  const icon=trashIconMarkup(full);
  assert.match(icon,/aria-hidden="true"/);
  assert.match(icon,/bi bi-recycle position-absolute top-50 start-50 translate-middle fs-4 lh-1/);
  assert.ok(icon.includes(`data-trash-state="${state}"`));
  assert.doesNotMatch(icon,/start-100|bi-trash3|<svg|style=/);
 }
 const admin=read('administracion.html');
 assert.ok(admin.includes(trashIconMarkup(false)));
 assert.match(admin,/data-calendar-trash[^>]*title="Papelera" aria-label="Papelera \(0 calendarios retirados\)"/);
 assert.match(trashButtonMarkup(2),/badge bg-danger rounded-pill ms-1">2<\/span>/);
 assert.doesNotMatch(trashButtonMarkup(0),/badge/);
});
test('R48: editar calendario no añade la nota; crear conserva la casilla de existentes',()=>{
 const app=read('src/planning/app.js');
 assert.doesNotMatch(app,/Las asignaciones de actividades se conservan\./);
 assert.match(app,/name="withExisting"[^>]*><label[^>]*>Agregar las actividades existentes de estas fechas/);
});
