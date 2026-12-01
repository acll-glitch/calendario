import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {iconDescriptor,createIconControls,workModeTooltip} from '../../src/planning/iconControls.js';
function button(attributes={}){
 const attrs=new Map(Object.entries(attributes)),classes=new Set();
 return {nodeType:1,innerHTML:'Texto anterior',textContent:'Texto anterior',visible:true,connected:true,
  matches(selector){return selector.split(',').some(part=>{if(part.trim()==='button')return true;const m=part.trim().match(/^(?:button)?\[([^=\]]+)(?:="([^"]*)")?\]$/);return !!m&&attrs.has(m[1])&&(m[2]===undefined||attrs.get(m[1])===m[2]);});},
  getAttribute:k=>attrs.get(k)??null,setAttribute:(k,v)=>attrs.set(k,v),hasAttribute:k=>attrs.has(k),removeAttribute:k=>attrs.delete(k),
  classList:{contains:k=>classes.has(k),add:k=>classes.add(k)},getClientRects(){this.measurements=(this.measurements||0)+1;return this.visible?[{}]:[];},closest(selector){return selector==='button'?this:null;},contains(node){return node===this||node.parent===this;},querySelectorAll:()=>[],
 };
}
test('Accesos e iconos activos tienen nombres y existen en la biblioteca local',async()=>{
 const css=await readFile(new URL('../../assets/vendor/bootstrap-icons/bootstrap-icons.min.css',import.meta.url),'utf8');
 for(const [access,icon,label] of [['filters','funnel','Filtros'],['activities','list-ul','Actividades'],['calendar','calendar-plus','Crear calendario'],['almanac','calendar-event','Almanaque'],['history','clock-history','Historial']]){
  assert.deepEqual(iconDescriptor(button({'data-panel-access':access})),{icon,label});assert.ok(css.includes(`.bi-${icon}::before`));
 }
 for(const [attribute,inactive,active] of [['data-panel-pin','pin-angle','pin-angle-fill'],['data-important','star','star-fill'],['data-gantt-fullscreen','fullscreen','fullscreen-exit']]){
  assert.equal(iconDescriptor(button({[attribute]:'','aria-pressed':'false'})).icon,inactive);
  assert.equal(iconDescriptor(button({[attribute]:'','aria-pressed':'true'})).icon,active);
 }
 for(const attributes of [{'type':'submit','data-undo-change':'id'},{'data-accept-confirmation':'','data-delete-current':''},{'data-cancel-confirmation':''},{'data-time-scope':'year'},{'data-gantt-scale':'month'},{'data-planning-view':'gantt'}])assert.equal(iconDescriptor(button(attributes)),null);
 for(const name of ['administracion','publico']){
  const html=await readFile(new URL(`../../${name}.html`,import.meta.url),'utf8');
  assert.ok(html.indexOf('bootstrap-icons/bootstrap-icons.min.css')>html.indexOf('bootstrap/bootstrap.min.css'));
 }
});
test('Tooltips se crean solo al usar el botón y se eliminan al salir o repintar, sin recorrer días ni barras',()=>{
 const instances=[],listeners=new Map(),frames=new Map();let callback,disconnected=false,frameId=0;
 const first=button({'data-important':'a','aria-pressed':'false'}),traditional=button({'data-planning-view':'year','aria-label':'Calendario'}),gantt=button({'data-planning-view':'gantt','aria-label':'Gantt','aria-disabled':'false'}),perspective=button({'data-view-scope':'academic'}),clear=button({'data-clear-selection':''});let buttons=[first,traditional,gantt,perspective,clear];
 perspective.innerHTML='Académica';
 traditional.innerHTML='<i class="bi bi-calendar3" aria-hidden="true"></i> Calendario';gantt.innerHTML='<i class="bi bi-bar-chart-steps" aria-hidden="true"></i> Gantt';
 const traditionalContent=traditional.innerHTML,ganttContent=gantt.innerHTML;
 let scans=0,options;
 const root={nodeType:1,matches:()=>false,closest:()=>null,ownerDocument:{body:{},defaultView:{getComputedStyle:()=>({visibility:'visible'}),requestAnimationFrame(fn){frames.set(++frameId,fn);return frameId;},cancelAnimationFrame:id=>frames.delete(id)}},contains:b=>b.connected,querySelectorAll:()=>{scans++;return buttons;},addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
 class Observer{constructor(cb){callback=cb;}observe(_,opts){options=opts;}disconnect(){disconnected=true;}}
 class Tooltip{constructor(target,config){this.target=target;this.config=config;this.disposed=false;this.shown=0;instances.push(this);}dispose(){this.disposed=true;}show(){this.shown++;}}
 const controls=createIconControls({root,Tooltip,Observer});controls.mount();
 assert.match(clear.innerHTML,/bi-highlighter/);assert.match(clear.innerHTML,/bi-x-circle-fill planning-clear-badge position-absolute" aria-hidden="true"/);assert.doesNotMatch(clear.innerHTML,/translate-middle|start-100|top-0/);
 assert.equal(traditional.innerHTML,traditionalContent);assert.equal(gantt.innerHTML,ganttContent);assert.equal(traditional.classList.contains('planning-icon-button'),false);
 assert.match(first.innerHTML,/bi-star" aria-hidden="true"/);assert.equal(first.getAttribute('aria-label'),'Marcar como favorita');
 assert.equal(instances.length,0);assert.equal(first.measurements||0,0,'Pintar no mide ni crea cientos de avisos');
 assert.ok(!options.attributeFilter.includes('class'));
 callback([]);assert.equal(instances.length,0);
 const flush=()=>{const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn());};
 const event=(name,target,relatedTarget=null)=>{listeners.get(name)({target,relatedTarget});flush();};
 listeners.get('mouseover')({target:first});listeners.get('focusin')({target:first});
 assert.equal(frames.size,1,'Hover y foco comparten un solo cuadro');assert.equal(instances.length,0);assert.equal(first.measurements||0,0);
 listeners.get('click')();flush();assert.equal(instances.length,0,'Un clic inmediato cancela el aviso antes de medirlo');
 event('mouseover',first);assert.equal(instances.length,1);assert.equal(instances[0].shown,1);
 assert.equal(instances[0].config.title,first.getAttribute('aria-label'));assert.equal(instances[0].config.trigger,'manual');
 event('focusin',first);assert.equal(instances.length,1);
 event('mouseout',first);assert.equal(instances[0].disposed,false,'El foco sigue usando el aviso');
 event('focusout',first);assert.equal(instances[0].disposed,true);
 event('focusin',first);assert.equal(instances.length,2);
 const attribute=(target,attributeName)=>callback([{type:'attributes',target,attributeName}]);
 first.setAttribute('aria-pressed','true');attribute(first,'aria-pressed');assert.equal(instances[1].disposed,true);assert.equal(instances.length,2);assert.match(first.innerHTML,/bi-star-fill/);
 assert.equal(scans,1,'Cambiar un botón no vuelve a consultar todos los controles');
 event('mouseover',first);assert.equal(instances[2].config.title,'Quitar de favoritas');
 listeners.get('click')();assert.equal(instances[2].disposed,true);
 event('mouseover',first);const active=instances.at(-1);
 first.connected=false;const next=button({'data-undo-change':'b'});buttons=[next];callback([{type:'childList',target:root,addedNodes:[next],removedNodes:[first]}]);
 assert.equal(active.disposed,true);assert.equal(instances.length,4,'Agregar botones no crea avisos');
 event('focusin',next);assert.equal(instances.at(-1).config.title,'Deshacer');
 next.visible=false;attribute(next,'hidden');assert.equal(instances.at(-1).disposed,true);
 next.visible=true;attribute(next,'hidden');assert.equal(instances.length,5);
 const scansBefore=scans;attribute(root,'hidden');assert.equal(scans,scansBefore,'Abrir un panel no recorre cientos de iconos ya pintados');
 event('mouseover',next);event('mouseout',next,{parent:next});assert.equal(instances.at(-1).disposed,false,'Moverse dentro del botón conserva el aviso');
 event('mouseout',next);assert.equal(instances.at(-1).disposed,true);
 const day={nodeType:1,closest:()=>true,querySelectorAll(){throw Error('No se debe recorrer un día o barra');}};
 callback([{type:'childList',target:day,addedNodes:[day],removedNodes:[]}]);assert.equal(scans,1);
 const beforeModes=instances.length;
 event('mouseover',traditional);assert.equal(instances.length,beforeModes+1);assert.equal(instances.at(-1).config.title,'Calendario');
 event('focusin',traditional);assert.equal(instances.length,beforeModes+1);event('mouseout',traditional);assert.equal(instances.at(-1).disposed,false);event('focusout',traditional);assert.equal(instances.at(-1).disposed,true);
 event('focusin',gantt);assert.equal(instances.at(-1).config.title,'Presentación');
 gantt.setAttribute('aria-disabled','true');attribute(gantt,'aria-disabled');assert.equal(instances.at(-1).disposed,false);
 event('focusin',gantt);assert.equal(instances.at(-1).config.title,'Presentación');event('focusout',gantt);
 assert.equal(traditional.innerHTML,traditionalContent);assert.equal(gantt.innerHTML,ganttContent);assert.equal(traditional.getAttribute('aria-label'),'Calendario');assert.equal(gantt.getAttribute('aria-label'),'Gantt');
 const beforePerspective=instances.length;event('mouseover',perspective);event('focusin',perspective);event('mouseout',perspective);event('focusout',perspective);assert.equal(instances.length,beforePerspective,'Las pestañas no crean avisos');
 assert.equal(perspective.innerHTML,'Académica');assert.equal(perspective.getAttribute('aria-label'),null);assert.equal(perspective.classList.contains('planning-icon-button'),false);
 const beforeClear=instances.length;clear.disabled=true;event('mouseover',clear);assert.equal(instances.length,beforeClear);
 clear.disabled=false;event('focusin',clear);assert.equal(instances.at(-1).config.title,'Quitar selección y resaltados');assert.equal(clear.getAttribute('aria-label'),'Quitar selección y resaltados');event('focusout',clear);
 const beforeSlide=instances.length,originalClosest=next.closest;let moving=true;
 next.closest=selector=>selector==='.offcanvas.showing,.offcanvas.hiding'?(moving?{}:null):originalClosest.call(next,selector);
 event('mouseover',next);assert.equal(instances.length,beforeSlide,'El aviso espera a que la capa termine de deslizarse');flush();assert.equal(instances.length,beforeSlide);moving=false;flush();assert.equal(instances.length,beforeSlide+1);event('mouseout',next);
 event('focusin',next);const beforeGuide=instances.length,oldTooltip=instances.at(-1);next.setAttribute('data-favorites-guide-anchor','');event('planning:guide-anchor',next);assert.equal(oldTooltip.disposed,true);event('mouseover',next);event('focusin',next);assert.equal(instances.length,beforeGuide,'El Popover de la guía sustituye al Tooltip en su ancla');next.removeAttribute('data-favorites-guide-anchor');event('focusout',next);event('focusin',next);assert.equal(instances.length,beforeGuide+1,'El aviso vuelve a funcionar al terminar la guía');
 controls.destroy();assert.equal(disconnected,true);assert.ok(instances.every(i=>i.disposed));assert.equal(listeners.size,0);
});

test('Los modos conservan sus nombres y las pestañas no tienen aviso propio',()=>{
 assert.equal(workModeTooltip(button({'data-planning-view':'year'})),'Calendario');
 assert.equal(workModeTooltip(button({'data-planning-view':'gantt','aria-disabled':'false'})),'Presentación');
 assert.equal(workModeTooltip(button({'data-planning-view':'gantt','aria-disabled':'true'})),'Presentación');
 assert.equal(workModeTooltip(button({'data-panel-access':'filters'})),null);
 for(const scope of ['all','academic','administrative'])assert.equal(workModeTooltip(button({'data-view-scope':scope})),null);
});
