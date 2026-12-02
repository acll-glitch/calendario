import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPerspectiveControl,PERSPECTIVE_KEY} from '../src/planning/perspectiveControl.js';
import {syncClearHighlights} from '../src/planning/highlightControls.js';
import {iconDescriptor} from '../src/planning/iconControls.js';
import {planningReducer,planningActions,planningInitialState} from '../src/planning/state.js';
import {createReferencePlanning} from '../src/planning/domain.js';

function fixture(role='administrativo',saved){
 const values=new Map(saved===undefined?[]:[[PERSPECTIVE_KEY,saved]]);
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const node=()=>({hidden:false,attrs:{},setAttribute(key,value){this.attrs[key]=value;}});
 const tabs=node(),toggle=node(),badge=node();let focused=false;
 tabs.querySelector=()=>({focus(){focused=true;}});
 const element={querySelector:selector=>selector.includes('view-tabs')?tabs:selector.includes('toggle')?toggle:badge};
 return {tabs,toggle,badge,storage,element,values,focused:()=>focused,control:createPerspectiveControl({element,storage,role})};
}

test('Perspectiva oculta por defecto; el ojo muestra y oculta sin cambiar la consulta',()=>{
 const f=fixture();f.control.render('all');
 assert.equal(f.tabs.hidden,true);assert.equal(f.badge.hidden,true);assert.equal(f.toggle.hidden,false);
 assert.equal(f.toggle.attrs['aria-pressed'],'false');assert.equal(f.toggle.title,'Mostrar perspectiva');assert.match(f.toggle.innerHTML,/bi-eye"/);
 f.control.toggle();assert.equal(f.tabs.hidden,false);assert.equal(f.toggle.attrs['aria-pressed'],'true');assert.equal(f.toggle.title,'Ocultar perspectiva');assert.match(f.toggle.innerHTML,/bi-eye-slash/);
 f.control.toggle();assert.equal(f.tabs.hidden,true);assert.equal(f.values.get(PERSPECTIVE_KEY),'false');
});

test('La insignia identifica ambas perspectivas ocultas y permite mostrar las pestañas',()=>{
 for(const [scope,name] of [['academic','Académica'],['administrative','Administrativa']]){
  const f=fixture();f.control.render(scope);assert.equal(f.badge.hidden,false);assert.equal(f.badge.textContent,name);
  f.control.show();assert.equal(f.tabs.hidden,false);assert.equal(f.badge.hidden,true);assert.equal(f.focused(),true);
 }
});

test('El ojo recuerda ambas elecciones al reconstruir el control y tolera almacenamiento bloqueado',()=>{
 for(const saved of ['true','false']){
  const f=fixture('administrativo',saved);f.control.render();assert.equal(f.tabs.hidden,saved!=='true');
  f.control.toggle();const next=createPerspectiveControl({element:f.element,storage:f.storage,role:'administrativo'});next.render();assert.equal(f.tabs.hidden,saved==='true');
 }
 const f=fixture(),storage={getItem(){throw Error('Bloqueado');},setItem(){throw Error('Bloqueado');}};
 const control=createPerspectiveControl({element:f.element,storage,role:'administrativo'});control.render();assert.equal(f.tabs.hidden,true);control.toggle();assert.equal(f.tabs.hidden,false);
});

test('Alumno y público conservan sus permisos incluso con la preferencia visible guardada',()=>{
 for(const role of ['alumno','publico']){
  const f=fixture(role,'true');f.control.render('academic');f.control.toggle();f.control.show();
  assert.equal(f.tabs.hidden,true);assert.equal(f.toggle.hidden,true);assert.equal(f.badge.hidden,true);
 }
});

test('Quitar resaltados cuenta actividades únicas, desaparece al limpiar y conserva la selección y búsqueda',()=>{
 const label={},button={querySelector:()=>label};syncClearHighlights(button);assert.equal(button.hidden,true);
 let state=planningReducer(structuredClone(planningInitialState),planningActions.hydrate(createReferencePlanning()));
 state=planningReducer(state,planningActions.ui({highlightedActivityIds:['a','b','a'],activityNameFilters:['actividad'],search:'consulta'}));
 syncClearHighlights(button,state.ui.highlightedActivityIds);assert.equal(button.hidden,false);assert.equal(label.textContent,'Quitar resaltados (2)');
 state=planningReducer(state,planningActions.ui({highlightedActivityIds:[]}));syncClearHighlights(button,state.ui.highlightedActivityIds);
 assert.equal(button.hidden,true);assert.deepEqual(state.ui.activityNameFilters,['actividad']);assert.equal(state.ui.search,'consulta');
 assert.equal(iconDescriptor({matches:selector=>selector==='[data-clear-selection]',getAttribute:()=>null}),null);
});

test('Ambas páginas tienen un solo botón de limpieza y las variantes de logo con caja estable por tema',()=>{
 for(const page of ['administracion','publico']){
  const html=readFileSync(new URL(`../${page}.html`,import.meta.url),'utf8');
  assert.equal((html.match(/data-clear-selection/g)||[]).length,1);
  assert.match(html,/<button[^>]+data-clear-selection[^>]+hidden><i[^>]*><\/i> <span data-clear-label>Quitar resaltados \(0\)/);
  assert.match(html,/isur-logo-normal[^>]+isur-logo-2026.png/);
  for(const part of ['icon','text'])assert.match(html,new RegExp(`assets/images/logo-light-${part}\\.svg`));
  assert.match(html,/data-perspective-badge/);assert.match(html,/data-perspective-toggle[^>]+aria-pressed="false"/);
 }
 const css=readFileSync(new URL('../assets/css/appstudio-shell.css',import.meta.url),'utf8');
 assert.match(css,/\.isur-portal-logo \{[^}]*width: 100px; height: 40px/);
 assert.match(css,/\[data-bs-theme="dark"\] \.isur-logo-normal \{ visibility: hidden/);
 assert.match(css,/\[data-bs-theme="dark"\] \.isur-logo-claro \{ display: flex/);
});
