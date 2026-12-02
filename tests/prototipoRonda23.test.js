// Ronda 23: panel Categorías propio, menú "⋯" pegado a su botón y Por categoría con más aire.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {categoryManagementMarkup,categoryActivityCounts} from '../src/planning/categoryManagement.js';
import {panelsMenuModel,studioPanelIcons} from '../src/planning/studioBar.js';
import {activityTreeMarkup} from '../src/planning/activityTree.js';

const read=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const pages=['administracion.html','publico.html'].map(read);

test('Categorías tiene panel propio, solo para administración; Actividades ya no tiene la tuerca',()=>{
 for(const html of pages){
  assert.match(html,/data-id="categorias" data-title="Categorías"[^>]*data-dock="right"[^>]*data-roles="administrativo"/);
  assert.match(html,/data-planning-host="categories-panel"[\s\S]*data-category-search[\s\S]*data-category-state-filter="inactive"[\s\S]*data-category-list/);
  assert.doesNotMatch(html,/Cantidades totales/);
  assert.doesNotMatch(html,/data-category-manage|planning-category-manage-button|bi-gear/);
  // Sin subtítulo: el panel ya se llama Categorías. Filas como tarjetas sueltas, sin marco común.
  const start=html.indexOf('data-id="categorias"'),section=html.slice(start,html.indexOf('</section>',start));
  assert.doesNotMatch(section,/<h2|list-group/);
  assert.match(section,/class="d-flex flex-column gap-2 flex-grow-1 overflow-auto" data-category-list/);
  // Barra de Actividades con más aire arriba y abajo de sus botones.
  assert.match(html,/planning-studio-fill pt-3" data-planning-host="tools">\s*<div class="planning-tool-content gap-3">\s*<div class="planning-list-topline d-flex align-items-center justify-content-between column-gap-2 row-gap-3">/);
 }
 const panel=id=>({id,titulo:id,icono:'',abierto:true,zona:'right',autoOcultar:false,activo:true});
 const panels=['calendario','organizacion','actividades','colisiones','almanaque','categorias','historial'].map(panel);
 assert.deepEqual(panelsMenuModel(panels,'administrativo').find(g=>g.title==='Administración').items.map(i=>i.id),['almanaque','categorias','historial']);
 for(const role of ['publico','alumno'])assert.ok(!panelsMenuModel(panels,role).flatMap(g=>g.items).some(i=>i.id==='categorias'));
 assert.equal(studioPanelIcons.categorias,'tags');
});

test('El panel cuenta las actividades vigentes sin filtros; Sin clasificar va al final y no se desactiva',()=>{
 const planning={categories:[{id:'pago',label:'Pagos',color:'#806000',active:false}],activities:[
  {id:'1',category:'clases'},{id:'2',category:'clases',deletedAt:'2026-01-02'},{id:'3',category:'sin_clasificar'},{id:'4',category:'sin_clasificar'},{id:'5',category:'pago'}]};
 assert.equal(categoryActivityCounts(planning).get('clases'),1);
 const active=categoryManagementMarkup(planning,{filter:'active'});
 assert.match(active,/data-category-record="clases"[\s\S]*?>1 actividad<\/small>/);
 assert.match(active,/data-category-record="sin_clasificar"[\s\S]*?>2 actividades · no se desactiva<\/small>/);
 assert.doesNotMatch(active,/data-category-toggle-state="sin_clasificar"|data-category-record="pago"/);
 assert.ok(active.lastIndexOf('data-category-record=')===active.indexOf('data-category-record="sin_clasificar"'));
 assert.match(categoryManagementMarkup(planning,{filter:'inactive'}),/data-category-record="pago"[\s\S]*?1 actividad · inactiva[\s\S]*?data-category-toggle-state="pago">Activar/);
 assert.match(categoryManagementMarkup(planning,{filter:'inactive',search:'zzz'}),/No hay categorías con esta búsqueda/);
 assert.match(categoryManagementMarkup({categories:[],activities:[]},{filter:'inactive'}),/No hay categorías inactivas/);
 assert.match(active,/class="d-flex align-items-center gap-2 px-2 py-2 border rounded bg-body" data-category-record="clases"/);
});

test('Un diseño ya guardado recibe Categorías como pestaña junto al Almanaque',()=>{
 const key='appstudio.v4.isur-calendario-v2-administracion-administrativo';
 const run=saved=>{
  const storage=new Map(saved?[[key,JSON.stringify(saved)]]:[]),root={dataset:{}};
  const document={body:{dataset:{studioPage:'administracion'}},documentElement:{setAttribute(){}},querySelectorAll:()=>[],
   querySelector:selector=>selector==='[data-as="app-studio"]'?root:selector.includes('"categorias"')?{}:null};
  const window={location:{search:'?rol=administrativo'},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}};
  vm.runInNewContext(read('src/planning/studioMarkup.js'),{window,document,URLSearchParams});
  return storage.has(key)?JSON.parse(storage.get(key)):null;
 };
 assert.deepEqual(run({groups:{g4:{panels:['actividades','historial','almanaque','otro']}}}).groups.g4.panels,['actividades','historial','almanaque','categorias','otro']);
 assert.deepEqual(run({groups:{g9:{panels:['historial']}}}).groups.g9.panels,['historial','categorias']);
 assert.deepEqual(run({groups:{g4:{panels:['almanaque']},g5:{panels:['categorias']}}}).groups,{g4:{panels:['almanaque']},g5:{panels:['categorias']}});
 assert.equal(run(null),null);
});

test('El menú "⋯" no se mide desde la lista y el árbol deja la cantidad bajo el nombre',()=>{
 const css=read('assets/css/planning.css'),shell=read('assets/css/appstudio-shell.css');
 assert.doesNotMatch(css,/\.planning-list-scroll\{contain:strict\}/);
 assert.match(css,/\.planning-list-scroll\{contain:size style\}/);
 assert.doesNotMatch(shell,/planning-category-manage-button|width: 18px; min-width: 18px; max-width: 18px; height: 18px/);
 assert.match(shell,/Ronda 23[\s\S]*\.planning-parent-more > \[data-row-more\]\) \{\s*display: inline-grid; place-items: center; width: 28px/);
 // Tarjeta por categoría (ronda 13) con 8 px entre tarjetas; sin marco común alrededor del árbol.
 const ronda23=shell.slice(shell.indexOf('/* Ronda 23'));
 assert.match(ronda23,/\.planning-activity-tree > li\.planning-tree-category \+ li \{ margin-top: 8px; \}/);
 assert.doesNotMatch(ronda23,/\.planning-activity-tree \{|border-top: 1px solid/);
 // El aviso de después ya no trae "Ver" (se quitó a pedido del usuario).
 const app=read('src/planning/app.js');
 assert.doesNotMatch(app,/showInactiveCategories|notifyCategoryDeactivated/);
 // Antes de confirmar, "Ver actividades" despliega cuáles pasarán a Sin clasificar (vigentes, con fechas y calendario).
 assert.match(app,/data-bs-toggle="collapse" data-bs-target="#planning-confirm-affected"[^>]*><i class="bi bi-list-ul" aria-hidden="true"><\/i> Ver actividades<\/button>/);
 assert.match(app,/const affected=model\(\)\.activities\.filter\(a=>a\.category===category\.id&&!a\.deletedAt\)/);
 assert.match(app,/affected:category\.active\?affected\.map\(a=>\(\{title:a\.title,detail:/);
 const activities=[{id:'a',title:'Matrícula de recuperación',category:'matricula',start:'2026-01-05',end:'2026-01-09'},{id:'b',title:'Matrícula de recuperación',category:'matricula',start:'2026-03-02',end:'2026-03-06'}];
 const html=activityTreeMarkup({activities,categories:{matricula:{label:'Matrícula',color:'#246b9b'}},ui:{},expanded:new Set(['category:matricula']),admin:true,renderOccurrence:a=>a.id});
 assert.match(html,/<span class="planning-tree-label" title="Matrícula">Matrícula<\/span><small class="text-body-secondary" data-tree-count>2 actividades<\/small>/);
 assert.match(html,/title="Matrícula de recuperación">Matrícula de recuperación<\/span><small class="text-body-secondary" data-tree-count>2 fechas<\/small>/);
 assert.match(html,/data-row-more="a" data-bs-toggle="dropdown"/);
});
