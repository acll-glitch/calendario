import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultDock,dockReduce,safeDockPreferences,mobileDockPreferences} from '../../src/planning/dockAdapter.js';
const update=(dock,id,patch)=>dockReduce(dock,{type:'ui/panel',payload:{id,patch}});
test('Historial sustituye a Actividades aunque estén anclados; cerrar y chincheta conservan el otro estado',()=>{
 const original=structuredClone(defaultDock);
 const history=update(original,'history',{open:true});
 assert.equal(history.panels.history.open,true);assert.equal(history.panels.activities.open,false);assert.equal(history.panels.filters.open,false);
 const floating=update(history,'history',{pinned:false});assert.equal(floating.panels.history.open,true);
 const shown=update(floating,'history',{open:true});const pinned=update(shown,'history',{pinned:true});
 assert.equal(pinned.panels.history.open,true);assert.equal(pinned.panels.history.pinned,true);
 const activities=update(pinned,'activities',{open:true});assert.equal(activities.panels.history.open,false);assert.equal(activities.panels.activities.open,true);
 assert.deepEqual(defaultDock,original);
});
test('Restauración incorpora Historial a diseños anteriores y evita dos paneles derechos abiertos',()=>{
 const old=structuredClone(defaultDock);delete old.panels.history;old.panelOrder.right=['activities'];
 const restored=safeDockPreferences(old);assert.equal(restored.panels.history.open,false);assert.deepEqual(restored.panelOrder.right,['activities','history']);
 const invalid=structuredClone(defaultDock);invalid.panels.history.open=true;
 assert.equal(Object.entries(safeDockPreferences(invalid).panels).filter(([id,p])=>['activities','history'].includes(id)&&p.open).length,1);
 const history=update(defaultDock,'history',{open:true});assert.deepEqual(safeDockPreferences(history),history);
 const mobile=mobileDockPreferences(history);assert.ok(Object.values(mobile.panels).filter(p=>p.open).length<=1);assert.ok(Object.values(mobile.panels).every(p=>!p.pinned));
 const moved=dockReduce(defaultDock,{type:'ui/movePanel',payload:{id:'history',side:'right',beforeId:'activities'}});
 assert.equal(moved.panels.activities.open,false);assert.equal(moved.panels.history.open,true);
});
