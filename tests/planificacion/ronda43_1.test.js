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
