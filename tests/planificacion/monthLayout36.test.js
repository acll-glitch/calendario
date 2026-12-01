import test from 'node:test';
import assert from 'node:assert/strict';
import {createMonthLayout} from '../../src/planning/monthLayout.js';

function fixture(){
 let onSizes,onVisibility,id=0;const frames=new Map(),events=new Map(),attributes=new Map();
 const view={ResizeObserver:class{constructor(callback){onSizes=callback;}observe(){}disconnect(){}},IntersectionObserver:class{constructor(callback){onVisibility=callback;}observe(){}disconnect(){}},requestAnimationFrame(callback){frames.set(++id,callback);return id;},cancelAnimationFrame(id){frames.delete(id);},addEventListener:(name,fn)=>events.set(name,fn)};
 const document={defaultView:view,addEventListener:(name,fn)=>events.set(name,fn),getSelection:()=>null};
 const element={ownerDocument:document,addEventListener:(name,fn)=>events.set(name,fn),setAttribute:(key,value)=>attributes.set(key,value),removeAttribute:key=>attributes.delete(key)};
 const nodes=Array.from({length:3},(_,i)=>{const values=new Map();return {i,values,style:{set inlineSize(value){values.set('inline-size',value);},set maxInlineSize(value){values.set('max-inline-size',value);},removeProperty:key=>values.delete(key)},getBoundingClientRect(){throw Error('No medir durante el clic');}};});
 const layout=createMonthLayout({element});layout.observe(nodes);onSizes(nodes.map(target=>({target,borderBoxSize:[{inlineSize:300}]})));onVisibility(nodes.map((target,i)=>({target,isIntersecting:i!==1,intersectionRatio:i===1?0:1})));
 return {layout,nodes,events,attributes,frames,frame(){const entries=[...frames];frames.clear();entries.forEach(([,fn])=>fn());}};
}
test('Cambiar el divisor conserva el DOM y reparte el diseño por cuadros, empezando por meses visibles',()=>{
 const f=fixture();f.layout.prepare();assert.ok(f.attributes.has('data-month-layout-pending'));assert.ok(f.nodes.every(node=>node.values.get('inline-size')==='300px'));
 f.frame();assert.ok(f.nodes.every(node=>node.values.size===2));
 f.frame();assert.equal(f.nodes[0].values.size,0);assert.equal(f.nodes[1].values.size,2);assert.equal(f.nodes[2].values.size,2);
 f.frame();assert.equal(f.nodes[2].values.size,0);f.frame();assert.ok(f.nodes.every(node=>node.values.size===0));assert.equal(f.attributes.has('data-month-layout-pending'),false);f.layout.destroy();
});
test('Foco, búsqueda e impresión liberan inmediatamente los meses pendientes sin ocultar sus controles',()=>{
 const f=fixture();f.layout.prepare();f.events.get('focusin')({target:{closest:()=>f.nodes[1]}});assert.equal(f.nodes[1].values.size,0);
 f.events.get('keydown')({ctrlKey:true,key:'f'});assert.ok(f.nodes.every(node=>node.values.size===0));assert.equal(f.frames.size,0);
 f.layout.prepare();f.events.get('beforeprint')();assert.ok(f.nodes.every(node=>node.values.size===0));assert.equal(f.attributes.size,0);f.layout.destroy();
});
test('Cambios rápidos cancelan el trabajo previo y destruir la vista no deja estilos ni cuadros pendientes',()=>{
 const f=fixture();f.layout.prepare();f.frame();f.layout.prepare();assert.equal(f.frames.size,1);f.layout.destroy();assert.equal(f.frames.size,0);assert.ok(f.nodes.every(node=>node.values.size===0));assert.equal(f.attributes.size,0);
});
