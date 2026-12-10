import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createIconControls} from '../../src/planning/iconControls.js';

// R43.1 · El aviso «Volver» salía solo al abrir una capa: el foco llegaba al botón sin que nadie lo tocara.
function setup(){
 const instances=[],listeners=new Map(),frames=[];
 const attrs=new Map([['data-filter-layer-back',''],['aria-label','Volver']]);
 const back={nodeType:1,innerHTML:'',focusVisible:false,disabled:false,
  matches(selector){if(selector===':focus-visible')return this.focusVisible;return selector.split(',').some(part=>/^button\[data-filter-layer-back\]$|^\[data-filter-layer-back\]$/.test(part.trim()));},
  getAttribute:k=>attrs.get(k)??null,setAttribute:(k,v)=>attrs.set(k,v),hasAttribute:k=>attrs.has(k),
  classList:{contains:()=>true,add(){},remove(){}},getClientRects:()=>[{}],closest(selector){return selector==='button'?this:null;},contains:node=>node===back,querySelectorAll:()=>[]};
 const root={nodeType:1,matches:()=>false,closest:()=>null,contains:()=>true,querySelectorAll:()=>[back],addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener(){},
  ownerDocument:{body:{},defaultView:{getComputedStyle:()=>({visibility:'visible'}),requestAnimationFrame:fn=>frames.push(fn),cancelAnimationFrame(){}}}};
 class Tooltip{constructor(_,config){this.config=config;this.disposed=false;instances.push(this);}show(){}dispose(){this.disposed=true;}}
 class Observer{observe(){}disconnect(){}}
 createIconControls({root,Tooltip,Observer}).mount();
 const fire=(name,target=back)=>{listeners.get(name)({target,relatedTarget:null});frames.splice(0).forEach(fn=>fn());};
 return {back,instances,fire};
}

test('Abrir una capa no muestra el aviso de «Volver»: solo el mouse o el Tab',()=>{
 const {back,instances,fire}=setup();
 fire('focusin');assert.equal(instances.length,0,'El foco que llega solo no crea el aviso');
 fire('focusout');fire('mouseover');assert.equal(instances.length,1,'Pasar el mouse sí lo muestra');assert.equal(instances[0].config.title,'Volver');
 fire('mouseout');assert.equal(instances[0].disposed,true);
 back.focusVisible=true;fire('focusin');assert.equal(instances.length,2,'Con Tab (foco visible) sí lo muestra');
});

test('Ningún panel se abre al inicio, y Restablecer vuelve a ese estado',async()=>{
 for(const page of ['administracion','publico']){
  const html=await readFile(new URL(`../../${page}.html`,import.meta.url),'utf8');
  const panels=html.match(/<section data-as="app-studio-panel"[^>]*>/g);
  assert.ok(panels.length>=9);
  for(const panel of panels)assert.match(panel,/ data-cerrado[ >]/,`${page}: ${panel}`);
 }
 const reset=await readFile(new URL('../../src/planning/resetConfirmation.js',import.meta.url),'utf8');
 assert.match(reset,/structuredClone\(studio\.inicial\)/,'Restablecer usa el estado inicial del maquetado (todo cerrado)');
});

// R43.2 · Lista del almanaque en dos líneas y «+n» en la esquina opuesta al número.
test('La lista del almanaque muestra nombre, insignias y fechas, sin repetir «Feriado» y con tacho sin borde',async()=>{
 const {almanacListMarkup}=await import('../../src/planning/almanacViews.js');
 const html=almanacListMarkup([{id:'a',nombre:'Feriado',tipo:'feriado',recurrencia:'ninguna',desde:'2027-01-01',hasta:'2027-01-01'},{id:'b',nombre:'Día del Maestro',tipo:'feriado',recurrencia:'fija',desde:'07-06',hasta:'07-06'},{id:'c',nombre:'Paro',tipo:'suspension',recurrencia:'ninguna',desde:'2027-10-04',hasta:'2027-10-05'}]);
 assert.doesNotMatch(html,/Feriado · Feriado/);assert.equal((html.match(/badge[^>]*>Feriado</g)||[]).length,1,'Solo el que no se llama «Feriado» lleva la insignia');
 assert.match(html,/>Cada año</);assert.match(html,/>Suspensión</);assert.match(html,/text-body-secondary">1 ene\. 2027</);
 assert.match(html,/btn btn-sm btn-link link-danger flex-shrink-0" data-remove-holiday="a"/);assert.doesNotMatch(html,/btn-outline-danger/);
 const css=await readFile(new URL('../../assets/css/planning.css',import.meta.url),'utf8');
 assert.match(css,/\.range-overflow\{position:absolute;right:1px;top:16px;[^}]*font-size:8px/);
});

// R43.3 · Al entrar todo está cerrado, aunque la persona hubiera dejado paneles abiertos la vez anterior.
test('Cada entrada marca cerrados los paneles guardados y conserva su ubicación y tamaño',async()=>{
 const vm=await import('node:vm');
 const code=await readFile(new URL('../../src/planning/studioMarkup.js',import.meta.url),'utf8');
 const key='appstudio.v4.isur-calendario-v3-administracion-administrativo';
 const saved=new Map([[key,JSON.stringify({version:1,sizes:{right:333},panels:{calendario:{id:'calendario',closed:false},actividades:{id:'actividades',closed:false}},groups:{g1:{panels:['actividades']}},docks:{right:['g1']}})]]);
 const root={dataset:{}};
 const document={body:{dataset:{studioPage:'administracion'}},documentElement:{setAttribute(){}},querySelectorAll:()=>[],querySelector:()=>root};
 const window={location:{search:'?rol=administrativo'},localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)}};
 vm.runInNewContext(code,{window,document,URLSearchParams});
 const after=JSON.parse(saved.get(key));
 assert.deepEqual(Object.values(after.panels).map(p=>p.closed),[true,true]);
 assert.equal(after.sizes.right,333);assert.deepEqual(after.docks.right,['g1']);
 saved.set(key,'{dañado');assert.doesNotThrow(()=>vm.runInNewContext(code,{window,document,URLSearchParams}));
});

// R43.4 · Vuelve el calendario padre (reemplaza la R42.3), con la misma lista que «Actividad padre».
test('El calendario padre usa la lista plegable con nombre y fechas, y la ficha lo muestra',async()=>{
 const {parentChoiceField,activityParentField}=await import('../../src/planning/activityFormContext.js');
 const options=[{id:'ing',title:'Ingresantes 2027',start:'2027-01-04',end:'2027-12-18'},{id:'reg',title:'Regulares 2027',start:'2027-03-01',end:'2027-12-18'}];
 const html=parentChoiceField({noun:'calendario',options,current:options[1]});
 assert.match(html,/Calendario principal:<\/span><span class="text-body-secondary text-truncate" data-parent-current>Regulares 2027 · /);
 assert.match(html,/>Sin calendario principal</);assert.match(html,/placeholder="Buscar calendario principal"/);assert.match(html,/Ningún calendario coincide\./);
 assert.match(html,/name="parentId"\s+value="reg"[^>]*checked/);assert.doesNotMatch(html,/value="ing"[^>]*checked/);
 assert.match(parentChoiceField({noun:'calendario',options,hidden:true}),/<div class="mb-3" data-parent-field\s+hidden>/);
 assert.match(activityParentField({activities:[]},null),/Actividad principal:/,'Actividades usa el mismo nombre');
 const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/parentChoiceField\(\{noun:'calendario',options:parents,current:parents\.find\(c=>c\.id===calendar\?\.parentId\)\|\|null\}\)/,'R46: también para directores');
 assert.match(app,/!descendants\.has\(c\.id\)/,'no ofrece al propio calendario ni a sus descendientes (evita ciclos)');
 assert.match(app,/<dt>Calendario principal<\/dt>/);
});
