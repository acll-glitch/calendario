import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readTimeRange,timeRangeLabel} from '../src/planning/timeDropdown.js';
import {panelsMenuModel,newMenuModel} from '../src/planning/studioBar.js';
import {mountLayerActions} from '../src/planning/layerActions.js';

test('Tiempo admite rango, día único y vacío; rechaza fechas imposibles e invertidas',()=>{
 assert.deepEqual(readTimeRange('01/04/2026','10/04/2026'),['2026-04-01','2026-04-10']);
 assert.deepEqual(readTimeRange('','5/4/26'),['2026-04-05','2026-04-05']);
 assert.deepEqual(readTimeRange('5/4/26',''),['2026-04-05','2026-04-05']);
 assert.deepEqual(readTimeRange('  ',' '),['','']);
 for(const pair of [['31/04/2026',''],['1/4/2026','31/04/2026'],['mañana','hoy']])assert.throws(()=>readTimeRange(...pair),/Fecha no válida/);
 assert.throws(()=>readTimeRange('10/04/2026','01/04/2026'),/Revisa el rango/);
 assert.equal(timeRangeLabel('2026-04-01','2026-04-10'),'01/04/2026 al 10/04/2026'); // ronda 11: el botón muestra lo aplicado
 assert.equal(timeRangeLabel('','',2026),'2026');assert.equal(timeRangeLabel('',''),String(new Date().getFullYear()));
});

test('Dos barras separan la identidad del portal de las herramientas internas',()=>{
 for(const name of ['administracion','publico']){
  const html=readFileSync(new URL(`../${name}.html`,import.meta.url),'utf8');
  const portal=html.match(/<nav class="planning-portal-bar[\s\S]*?<\/nav>/)?.[0];
  const calendar=html.match(/<nav class="planning-studio-bar[\s\S]*?<\/nav>/)?.[0];
  assert.ok(portal&&calendar);assert.ok(html.indexOf(portal)<html.indexOf(calendar));
  for(const control of ['data-portal-menu','Calendario Institucional','data-role-link','data-studio-theme','data-studio-fullscreen','Notificaciones','WhatsApp'])assert.ok(portal.includes(control),control);
  for(const control of ['data-view-heading','data-studio-panels','data-time-toggle','data-planning-view'])assert.ok(calendar.includes(control),control);
  assert.doesNotMatch(portal,/data-studio-panels|data-time-toggle|data-planning-view/);
  assert.doesNotMatch(calendar,/data-studio-theme|data-studio-fullscreen|<h1/);
  assert.match(portal,/<h1 class="fs-5 fw-semibold/);
  assert.doesNotMatch(html,/data-id="tiempo"/);
  for(const attr of ['data-date-range','data-range-from','data-range-to','data-range-clear','data-time-tab'])assert.ok(calendar.includes(attr),attr);
  assert.match(calendar,/data-bs-auto-close="outside"/);
 }
});

test('Tiempo no se ofrece como panel ni creación, incluso en distribuciones guardadas antiguas',()=>{
 const panels=['tiempo','calendario','organizacion','actividades','historial','almanaque','mi-calendario','colisiones'].map(id=>({id,titulo:id,abierto:true,zona:'left'}));
 for(const role of ['administrativo','alumno','publico']){
  assert.ok(panelsMenuModel(panels,role).flatMap(g=>g.items).every(i=>i.id!=='tiempo'));
  assert.ok(newMenuModel(role).flatMap(g=>g.items).every(i=>i.attrs['data-create-panel']!=='tiempo'));
 }
});

// DOM pequeño con movimientos reales de nodos: comprueba asociación al form,
// orden de acciones y que el mosaico anidado no termine en el área desplazable.
class Node{
 constructor(tag='div',classes='',attrs={}){this.tagName=tag;this.classes=new Set(classes.split(' ').filter(Boolean));this.attrs=attrs;this.childNodes=[];this.dataset={};this.nodeType=1;this.ownerDocument=doc;this.classList={add:v=>this.classes.add(v),remove:v=>this.classes.delete(v)};}
 get children(){return this.childNodes;}
 get parentElement(){return this.parent;}
 get form(){let n=this.parent;while(n&&n.tagName!=='form')n=n.parent;return n||null;}
 set className(value){this.classes=new Set(value.split(' '));}
 matches(selector){return selector.split(',').some(s=>{const tag=s.match(/^[a-z]+/)?.[0],cls=s.match(/\.([\w-]+)/)?.[1],attr=s.match(/\[([^=\]]+)(?:="([^"]*)")?\]/);return (!tag||tag===this.tagName)&&(!cls||this.classes.has(cls))&&(!attr||attr[1]in this.attrs&&(attr[2]===undefined||this.attrs[attr[1]]===attr[2]));});}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 querySelectorAll(selector){if(selector.startsWith(':scope > '))return this.children.filter(n=>n.matches(selector.replaceAll(':scope > ','')));return this.children.flatMap(n=>[...(n.matches(selector)?[n]:[]),...n.querySelectorAll(selector)]);}
 remove(){if(this.parent)this.parent.childNodes.splice(this.parent.childNodes.indexOf(this),1);}
 append(...nodes){for(const n of nodes){n.remove();n.parent=this;this.childNodes.push(n);}}
 prepend(...nodes){for(const n of nodes.reverse()){n.remove();n.parent=this;this.childNodes.unshift(n);}}
 after(n){const parent=this.parent;n.remove();n.parent=parent;parent.childNodes.splice(parent.childNodes.indexOf(this)+1,0,n);}
 contains(n){return n===this||this.childNodes.some(child=>child.contains(n));}
 focus(){doc.activeElement=this;}
}
const doc={activeElement:null,createElement:tag=>new Node(tag)};
function fixture(){
 const layer=new Node('section'),header=new Node('header','offcanvas-header'),body=new Node('div','offcanvas-body'),form=new Node('form','',{'data-planning-form':''}),field=new Node('input'),save=new Node('button','btn btn-primary',{type:'submit'}),group=new Node('div','planning-form-actions'),cancel=new Node('button'),nested=new Node('section','offcanvas');
 const error=new Node('div','alert',{'data-dialog-error':''});
 group.append(cancel);form.append(field,save,group,error,nested);body.append(form);layer.append(header,body);
 return {layer,header,body,form,field,save,cancel,nested,error};
}
test('Acciones arriba conservan formulario, valores, orden, foco y mosaicos apilados',()=>{
 const f=fixture();f.field.value='Borrador';f.field.focus();const bar=mountLayerActions(f.layer);
 assert.equal(f.form.children[0],bar);
 assert.ok(f.form.children[1].classes.has('planning-form-content'));
 assert.equal(f.form.children[2],f.nested);
 assert.equal(f.save.form,f.form);assert.equal(f.cancel.form,f.form);assert.equal(f.field.value,'Borrador');
 assert.equal(bar.children[0],f.save);assert.equal(bar.children[1].children[0],f.cancel);
 assert.equal(bar.children[2],f.error);assert.ok(f.error.classes.has('w-100'));
 assert.equal(doc.activeElement,f.field);assert.ok(f.body.classes.has('planning-layer-body-fixed'));
});
test('Personas y mosaicos llevan sus acciones justo después de la cabecera',()=>{
 for(const footer of [false,true]){
  const layer=new Node('section'),header=new Node('header','offcanvas-header'),body=new Node('div','offcanvas-body'),button=new Node('button','btn',{'data-people-done':''});
  layer.append(header,body);
  if(footer){const foot=new Node('footer');foot.append(button);layer.append(foot);}else body.append(button);
  const bar=mountLayerActions(layer);assert.equal(layer.children[1],bar);assert.ok(bar.contains(button));assert.equal(layer.children[2],body);
 }
});
