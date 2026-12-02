import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFilterLayers} from '../src/planning/filterLayers.js';
import {filterLayerHeader,LAYER_BODY_CLASS} from '../src/planning/filterLayersMarkup.js';
import {secondaryRowAction} from '../src/planning/rowActions.js';
import {syncClearHighlights} from '../src/planning/highlightControls.js';
import {iconDescriptor} from '../src/planning/iconControls.js';
import {triggerSide} from '../src/planning/studioBar.js';

test('Las hojas comparten cabecera Bootstrap accesible, sin clases de panel AppStudio',()=>{
 const html=filterLayerHeader('Calendario <ISUR>','hoja');
 assert.match(html,/offcanvas-header/);assert.match(html,/offcanvas-title/);assert.match(html,/Calendario &lt;ISUR&gt;/);
 assert.match(html,/btn-close[^>]+data-filter-layer-close aria-label="Cerrar"/);
 assert.match(html,/data-filter-layer-back aria-label="Volver"/);assert.match(html,/id="hoja-title"/);
 assert.doesNotMatch(html,/as-group|as-icon|planning-studio-panel/);
 assert.equal(LAYER_BODY_CLASS,'offcanvas-body planning-layer-body');
 assert.equal(iconDescriptor({matches:s=>s==='[data-filter-layer-close],[data-row-menu-action]'}),null);
});

test('La acción secundaria ofrece un menú con el mismo identificador y texto escapado',()=>{
 const html=secondaryRowAction({attribute:'data-edit-current',id:'a"b',label:'Editar <actividad>',icon:'pencil'});
 assert.equal((html.match(/data-edit-current="a&quot;b"/g)||[]).length,2);
 assert.match(html,/data-row-more="a&quot;b"/);assert.match(html,/data-bs-toggle="dropdown"/);
 assert.match(html,/data-row-menu-action/);assert.match(html,/Editar &lt;actividad&gt;/);
 assert.match(html,/aria-label="Más acciones"/);assert.match(html,/strategy":"fixed"/);
});

test('Limpiar actualiza solo la etiqueta: conserva el icono y el aspecto de botón',()=>{
 const label={},icon={className:'bi bi-x-circle'},button={className:'btn btn-sm btn-outline-primary',querySelector:s=>s==='[data-clear-label]'?label:icon};
 syncClearHighlights(button,['a','b','a']);assert.equal(label.textContent,'Quitar resaltados (2)');assert.equal(button.hidden,false);
 syncClearHighlights(button,[]);assert.equal(button.hidden,true);assert.equal(icon.className,'bi bi-x-circle');assert.match(button.className,/btn-outline-primary/);
 for(const page of ['administracion','publico']){
  const html=readFileSync(new URL(`../${page}.html`,import.meta.url),'utf8');
  assert.match(html,/fs-5 fw-semibold lh-sm m-0 text-truncate/);
  assert.match(html,/btn btn-sm btn-outline-primary align-self-start[^>]+data-clear-selection/);
  assert.match(html,/bi-x-circle[^>]*><\/i> <span data-clear-label>/);
 }
});

function layerFixture(side){
 const classes=()=>{const values=new Set();return {add:v=>values.add(v),remove:v=>values.delete(v),contains:v=>values.has(v),toggle(v,on){on?values.add(v):values.delete(v);}};};
 let doc;const node=()=>({children:[],attrs:new Map(),listeners:new Map(),classList:classes(),style:{setProperty(){}},dataset:{},ownerDocument:doc,
  addEventListener(name,handler){this.listeners.set(name,handler);},
  fire(name,target=this){const event={target,preventDefault(){this.defaultPrevented=true;}};this.listeners.get(name)?.(event);return event;},
  setAttribute(key,value){this.attrs.set(key,value);},getAttribute(key){return this.attrs.get(key)??null;},hasAttribute(key){return this.attrs.has(key);},
  contains:()=>true,closest:()=>null,getClientRects:()=>[{}],focus(){doc.activeElement=this;},querySelector(selector){return selector.includes("offcanvas-body")?this.back:selector.includes("filter-layer-back")?this.back:null;},remove(){},
 });
 doc={defaultView:{getComputedStyle:()=>({visibility:'visible'}),ResizeObserver:class{observe(){}disconnect(){}}},createElement:()=>node()};
 doc.body={classList:classes()};doc.querySelector=()=>null;
 const root=node();root.append=n=>{n.back=node();};const base=node();base.back=node();
 class Offcanvas{
  constructor(element,options){this.element=element;this.options=options;this._backdrop={_getElement:()=>({style:{}})};this._focustrap={_config:{autofocus:true},activate(){},deactivate(){}};}
  show(){this.element.classList.add('show');this.element.fire('shown.bs.offcanvas');}
  hide(){if(this.element.fire('hide.bs.offcanvas').defaultPrevented)return;this.element.classList.remove('show');this.element.fire('hidden.bs.offcanvas');}
  dispose(){}
 }
 const layers=createFilterLayers({root,base,side,Offcanvas});layers.mount();
 return {layers,doc,node};
}

test('Apilar hojas conserva lado y formulario anterior; cerrar solo la superior devuelve el foco',()=>{
 for(const side of ['left','right']){
  const f=layerFixture(side),original=f.node(),childTrigger=f.node();
  const parent=f.layers.create({id:'parent',title:'Actividad'}),child=f.layers.create({id:'child',title:'Área'});
  assert.match(parent.element.className,new RegExp(`offcanvas-${side==='left'?'start':'end'}`));
  assert.equal(parent.instance.options.backdrop,true);
  parent.element.savedDraft='Sin guardar';f.layers.open('parent',original);f.layers.open('child',childTrigger);
  assert.equal(f.layers.depth(),2);assert.equal(parent.element.inert,true);assert.equal(child.element.inert,false);
  f.layers.close('parent');assert.equal(f.layers.depth(),2);
  f.layers.close();assert.equal(f.layers.depth(),1);assert.equal(parent.element.savedDraft,'Sin guardar');assert.equal(parent.element.inert,false);assert.equal(f.doc.activeElement,childTrigger);
  f.layers.close();assert.equal(f.layers.depth(),0);assert.equal(f.doc.activeElement,original);f.layers.destroy();
 }
});

test('Los eventos de un offcanvas anidado no cierran ni alteran la hoja que lo contiene',()=>{
 const f=layerFixture('right'),parent=f.layers.create({id:'form',title:'Actividad'});f.layers.open('form',f.node());
 const nested=f.node();parent.element.fire('hide.bs.offcanvas',nested);parent.element.fire('hidden.bs.offcanvas',nested);
 assert.equal(f.layers.depth(),1);assert.equal(parent.closing,false);assert.equal(parent.element.hidden,false);
 f.layers.close();assert.equal(f.layers.depth(),0);f.layers.destroy();
});

test('El lado sigue al panel reubicado y a su flyout, incluso cuando ocupa todo el ancho móvil',()=>{
 for(const side of ['left','right']){
  const dock={dataset:{dropZona:side}},flyout={classList:{contains:()=>side==='left'}};
  assert.equal(triggerSide({isConnected:true,closest:selector=>selector==='[data-drop-zona]'?dock:null}),side);
  assert.equal(triggerSide({isConnected:true,closest:selector=>selector==='.as-flyout-left,.as-flyout-right'?flyout:null}),side);
  assert.equal(triggerSide({closest:selector=>selector==='[data-filter-layer]'?{dataset:{layerSide:side}}:null}),side);
 }
});
