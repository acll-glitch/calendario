import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/createStore.js';
import {initialState} from '../src/state/initialState.js';
import {reducer} from '../src/state/reducer.js';
import {actions} from '../src/state/actions.js';
import {createLocalWorkspaceRepository} from '../src/repositories/localWorkspaceRepository.js';
import {createWorkspacePreferencesService} from '../src/services/workspacePreferencesService.js';
import {dockWidthBounds,fitDockWidths} from '../src/domain/workspaceLayout.js';
const key='calendario-academico:workspace:v1';
function memoryStorage(){const data=new Map();return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};}

test('panel sizes and docking survive a new store without persisting event drafts',()=>{
  const storage=memoryStorage(),repository=createLocalWorkspaceRepository({storage});
  const first=createStore(reducer,initialState);
  let writes=0;const service=createWorkspacePreferencesService({store:first,repository:{load:()=>repository.load(),save:value=>{writes++;repository.save(value);}},schedule:()=>1,cancel:()=>{}});
  service.initialize();
  first.dispatch(actions.setPanel('calendars',{open:true,pinned:true}));
  first.dispatch(actions.setPanel('activity',{open:true,pinned:true}));
  first.dispatch(actions.setDockWidth('left',312));first.dispatch(actions.setDockWidth('right',428));
  first.dispatch(actions.openDialog({kind:'activity',form:{title:'Unsaved draft'}}));
  assert.equal(writes,0);service.flush();assert.equal(writes,1);
  assert.ok(!storage.getItem(key).includes('Unsaved draft'));
  const next=createStore(reducer,initialState);
  const restored=createWorkspacePreferencesService({store:next,repository,schedule:()=>1,cancel:()=>{}});restored.initialize();
  assert.deepEqual(next.getState().ui.dockWidths,{left:312,right:428});
  assert.deepEqual(next.getState().ui.panels.calendars,{open:true,pinned:true});
  assert.deepEqual(next.getState().ui.panels.activity,{open:false,pinned:true});
  assert.equal(next.getState().ui.dialog,null);service.destroy();restored.destroy();
});
test('resizing preserves every panel and dialog and rejects invalid sides or widths',()=>{
  const store=createStore(reducer,initialState);
  store.dispatch(actions.setPanel('activity',{open:true,pinned:true}));
  store.dispatch(actions.openDialog({kind:'activity',form:{title:'Keep typing'}}));
  const {panels,dialog}=store.getState().ui;
  store.dispatch(actions.setDockWidth('right',410.7));
  assert.equal(store.getState().ui.dockWidths.right,411);
  assert.equal(store.getState().ui.panels,panels);assert.equal(store.getState().ui.dialog,dialog);
  const previous=store.getState();
  for(const [side,width] of [['__proto__',400],['right',NaN],['left',Infinity],['right','500']])store.dispatch(actions.setDockWidth(side,width));
  assert.equal(store.getState(),previous);
  store.dispatch(actions.setDockWidth('right',99999));assert.equal(store.getState().ui.dockWidths.right,640);
  store.dispatch(actions.setDockWidth('left',-30));assert.equal(store.getState().ui.dockWidths.left,220);
});
test('viewport bounds reserve calendar space while keeping saved sizes independent',()=>{
  assert.deepEqual(dockWidthBounds('right',1280,300),{min:260,max:580});
  assert.deepEqual(dockWidthBounds('left',1920,360),{min:220,max:640});
  assert.deepEqual(dockWidthBounds('right',900,280),{min:260,max:260});
  const requested={left:330,right:410};
  assert.deepEqual(fitDockWidths(requested,1242,{left:true,right:true}),requested);
  const fitted=fitDockWidths(requested,1000,{left:true,right:true});
  assert.ok(fitted.left+fitted.right<=600);assert.deepEqual(requested,{left:330,right:410});
  assert.deepEqual(fitDockWidths(requested,700,{left:true,right:true}),requested);
});
test('invalid stored preferences cannot inject panel ids, arbitrary state or invalid sizes',()=>{
  const storage=memoryStorage(),repo=createLocalWorkspaceRepository({storage});
  storage.setItem(key,JSON.stringify({version:1,layout:{panels:{other:{open:true,pinned:true},details:{open:true,pinned:'true'}},dockWidths:{left:-100,right:9999},dialog:{kind:'activity'}}}));
  const layout=repo.load();assert.equal(layout.panels.other,undefined);assert.equal(layout.dialog,undefined);
  assert.deepEqual(layout.panels.details,{open:false,pinned:false});assert.deepEqual(layout.dockWidths,{left:220,right:640});
});
test('corrupt settings remain intact until an explicit layout change and saving failures are surfaced',()=>{
  const storage=memoryStorage();storage.setItem(key,'broken');
  const store=createStore(reducer,initialState),repo=createLocalWorkspaceRepository({storage});
  const service=createWorkspacePreferencesService({store,repository:repo,schedule:()=>1,cancel:()=>{}});service.initialize();service.flush();
  assert.equal(storage.getItem(key),'broken');assert.match(store.getState().ui.storageError,/recuperar/);
  store.dispatch(actions.setDockWidth('left',310));service.destroy();assert.equal(repo.load().dockWidths.left,310);
  const failing=createWorkspacePreferencesService({store,repository:{load:()=>null,save:()=>{throw Error('Quota');}},schedule:()=>1,cancel:()=>{}});
  failing.initialize();store.dispatch(actions.setDockWidth('right',450));failing.flush();assert.match(store.getState().ui.storageError,/guardar/);failing.destroy();
});

