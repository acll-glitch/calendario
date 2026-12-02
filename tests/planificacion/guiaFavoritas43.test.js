import test from 'node:test';
import assert from 'node:assert/strict';
import {createFavoritesGuide} from '../../src/planning/favoritesGuide.js';

test('La guía solo empieza por elección, avanza al guardar y volver, y se puede saltar o cerrar sin continuar',()=>{
 const listeners=new Map(),frames=new Map(),instances=[];let sequence=0;
 const view={requestAnimationFrame:fn=>{frames.set(++sequence,fn);return sequence;},cancelAnimationFrame:id=>frames.delete(id),CustomEvent:class{constructor(type,options){this.type=type;Object.assign(this,options);}}};
 const announcement={attrs:new Map(),setAttribute(name,value){this.attrs.set(name,value);},remove(){this.removed=true;}};
 const root={ownerDocument:{defaultView:view,createElement:()=>announcement},append(){},addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
 const target=()=>({isConnected:true,attrs:new Map(),closest:selector=>selector==='.offcanvas-body'?root:null,setAttribute(name,value){this.attrs.set(name,value);},removeAttribute(name){this.attrs.delete(name);},dispatchEvent(){},focus(){this.focused=true;}}),star=target(),toggle=target();
 class Popover{constructor(target,config){Object.assign(this,{target,config});instances.push(this);}show(){this.shown=true;}dispose(){this.disposed=true;}}
 const flush=()=>{const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn());},guide=createFavoritesGuide({root,Popover});
 guide.choice(star,false);flush();assert.equal(instances.length,0);assert.equal(guide.close(),false);
 guide.start();guide.choice(star,false);flush();assert.match(instances.at(-1).config.content,/Toca ★ para guardarla/);assert.equal(announcement.attrs.get('role'),'status');assert.equal(announcement.attrs.get('aria-live'),'polite');flush();assert.equal(announcement.textContent,'Toca ★ para guardarla');assert.match(instances.at(-1).config.content,/data-favorites-guide-skip>Saltar/);assert.ok(star.attrs.has('data-favorites-guide-anchor'));
 guide.saved();guide.beforeRender();assert.equal(instances.at(-1).disposed,true);guide.choice(star,true);flush();assert.match(instances.at(-1).config.content,/Listo\. Vuelve con ←/);
 guide.back(toggle,true);flush();assert.match(instances.at(-1).config.content,/Actívalo aquí/);assert.ok(toggle.attrs.has('data-favorites-guide-anchor'));assert.equal(star.attrs.has('data-favorites-guide-anchor'),false);
 assert.equal(guide.close(),true);assert.equal(guide.close(),false);assert.equal(instances.at(-1).disposed,true);assert.equal(toggle.attrs.has('data-favorites-guide-anchor'),false);
 guide.start();guide.choice(star,false);flush();listeners.get('click')({target:{closest:()=>({})}});assert.equal(star.focused,true);assert.equal(guide.close(),false);const count=instances.length;guide.back(toggle,true);flush();assert.equal(instances.length,count);
 guide.start();guide.choice(star,false);guide.close();flush();assert.equal(instances.length,count,'Escape cancela también el cuadro pendiente');guide.destroy();assert.equal(listeners.size,0);
});
