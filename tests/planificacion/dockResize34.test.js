import test from 'node:test';
import assert from 'node:assert/strict';
import {createDockResize} from '../../src/components/shared/DockResize.js';

test('DockResize usa el ancho conocido sin medir durante el clic y no repite escrituras iguales',()=>{
 const operations=[];let render,widths={left:380,right:380};
 const handle=()=>{
  const attributes=new Map();return {dataset:{},tabIndex:0,classList:{add(){},remove(){}},addEventListener(){},remove(){},getAttribute:name=>attributes.get(name)??null,setAttribute(name,value){operations.push(`write:${name}`);attributes.set(name,String(value));}};
 };
 const document={createElement:handle};
 const zone=()=>{
  const properties=new Map();return {hidden:false,style:{getPropertyValue:name=>properties.get(name)||'',setProperty(name,value){operations.push(`write:${name}`);properties.set(name,value);}},querySelector(){return this.handle;},append(value){this.handle=value;},getBoundingClientRect(){throw Error('El render no necesita volver a medir una zona tras escribir su ancho.');}};
 };
 const zones={left:zone(),right:zone()},area={get clientWidth(){operations.push('read:viewport');return 1440;}};
 const element={ownerDocument:document,querySelector:selector=>selector==='.app-layout'?area:zones[selector.includes('left')?'left':'right']};
 const view={innerWidth:1440,MutationObserver:class{observe(){}disconnect(){}},ResizeObserver:class{observe(){}disconnect(){}},addEventListener(){},requestAnimationFrame(){},cancelAnimationFrame(){}};
 const store={getState:()=>({ui:{dockWidths:widths}}),subscribe(selector,listener){render=listener;listener();return ()=>{};}};
 const resize=createDockResize({element,store,view,fitWidths:value=>value,widthBounds:()=>({min:360,max:500})});resize.mount();
 operations.length=0;render();assert.deepEqual(operations,[]);
 widths={left:400,right:410};operations.length=0;render();
 assert.equal(operations.filter(op=>op.startsWith('read:')).length,0);assert.ok(operations.every(op=>op.startsWith('write:')));
 operations.length=0;render();assert.deepEqual(operations,[]);resize.destroy();
});
