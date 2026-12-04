import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {maskDate,parseDisplayDate,isoFromDate,dateFromIso} from '../src/planning/datePickers.js';
import {newMenuModel,panelsMenuModel} from '../src/planning/studioBar.js';

test('Fechas: las "/" se ponen solas y un dígito que no puede seguir se completa con 0',()=>{
 for(const [typed,expected] of [['5','05/'],['1','1'],['12','12/'],['1/','01/'],['3','3'],['4','04/'],['05/3','05/03/'],['05/1','05/1'],['05/12','05/12/'],['0512','05/12/'],['05122026','05/12/2026'],['051220261','05/12/2026'],['5-3-26','05/03/26'],['5.3.2026','05/03/2026'],['ab1x2','12/'],['','']])assert.equal(maskDate(typed),expected,typed);
});
test('Fechas: se lee dd/mm/aa y dd/mm/aaaa; una fecha imposible no vale',()=>{
 assert.equal(parseDisplayDate('05/03/2026'),'2026-03-05');
 assert.equal(parseDisplayDate('5/3/26'),'2026-03-05');
 assert.equal(parseDisplayDate(' 29/02/2028 '),'2028-02-29');
 for(const bad of ['29/02/2026','31/04/2026','00/01/2026','12/13/2026','05/03','05/03/202','hoy'])assert.equal(parseDisplayDate(bad),null,bad);
 assert.equal(isoFromDate(dateFromIso('2026-12-01')),'2026-12-01');assert.equal(dateFromIso(''),undefined);
});
test('＋ Nuevo solo crea y solo para administración',()=>{
 assert.deepEqual(newMenuModel('alumno'),[]);assert.deepEqual(newMenuModel('publico'),[]);
 const [group]=newMenuModel('administrativo');
 assert.equal(group.title,'Crear');assert.deepEqual(group.items.map(item=>item.label),['Actividad','Calendario','Marca','Nota','Día no laborable']);
 assert.deepEqual(group.items.map(item=>item.attrs['data-create-panel']),['actividades','calendario',undefined,undefined,'almanaque']);
});
const panel=(id,titulo,extra={})=>({id,titulo,icono:'',abierto:true,zona:'left',autoOcultar:false,activo:true,...extra});
const all=[panel('tiempo','Tiempo'),panel('calendario','Calendario'),panel('organizacion','Organización'),panel('colisiones','Colisiones · 4',{zona:'bottom',autoOcultar:true}),panel('actividades','Actividades',{zona:'right'}),panel('historial','Historial',{zona:'right',abierto:false}),panel('almanaque','Almanaque',{zona:'floating'}),panel('mi-calendario','Mi calendario',{zona:'right'})];
test('Paneles se agrupa por función y respeta el rol',()=>{
 const admin=panelsMenuModel(all,'administrativo');
 assert.deepEqual(admin.map(group=>[group.title,group.items.map(item=>item.id)]),[['Consulta',['calendario','organizacion']],['Actividades',['actividades','colisiones']],['Administración',['almanaque','historial']]]);
 const zones=Object.fromEntries(admin.flatMap(group=>group.items).map(item=>[item.id,[item.open,item.zone]]));
 assert.deepEqual(zones.colisiones,[true,'Oculto']);assert.deepEqual(zones.almanaque,[true,'Flotante']);assert.deepEqual(zones.historial,[false,'']);assert.deepEqual(zones.calendario,[true,'Izquierda']);
 // Las páginas ya quitan los paneles que el rol no ve; aun así el menú no los ofrece.
 assert.deepEqual(panelsMenuModel(all,'alumno').map(group=>[group.title,group.items.map(item=>item.id)]),[['Consulta',['calendario']],['Actividades',['actividades','mi-calendario']]]);
 assert.deepEqual(panelsMenuModel(all,'publico').map(group=>[group.title,group.items.map(item=>item.id)]),[['Consulta',['calendario']],['Actividades',['actividades']]]);
});
test('Maquetado ronda 2: dos barras, Tiempo desplegable, Colisiones oculto y librerías locales',()=>{
 for(const name of ['administracion','publico']){
  const page=readFileSync(new URL(`../${name}.html`,import.meta.url),'utf8');
  assert.equal((page.match(/<nav class="planning-(?:portal|studio)-bar/g)||[]).length,2);assert.doesNotMatch(page,/bi-infinity|Off-canvas|Calendario institucional · prototipo|>\s*Guardar/);
  assert.doesNotMatch(page,/data-id="tiempo"/);assert.match(page,/data-time-menu/);assert.doesNotMatch(page,/Cuadro de herramientas/);
  assert.match(page,/data-id="colisiones"[^>]*data-auto-ocultar="true"/);
  assert.match(page,/data-ancho-izquierda="240" data-ancho-derecha="270"/);
  for(const label of ['Ver como administración','Ver como alumno','Ver como público'])assert.match(page,new RegExp(`aria-label="${label}"`));
  assert.ok(page.indexOf('vanillajs-datepicker/js/datepicker-full.min.js')<page.indexOf('vanillajs-datepicker/js/locales/es.js'));
  assert.match(page,/<div class="nav nav-tabs card-header-tabs planning-view-tabs" data-planning-host="view-tabs"/);
  assert.match(page,/data-almanac-add/);assert.doesNotMatch(page.slice(page.indexOf('data-id="almanaque"')),/^[\s\S]*?data-holiday-type-tile[\s\S]*?<\/section>/);
 }
});
