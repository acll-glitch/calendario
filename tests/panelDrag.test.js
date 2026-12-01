import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/createStore.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
import {actions} from '../src/state/actions.js';
import {normalizePanelOrder} from '../src/domain/workspaceLayout.js';
import {panelDropTarget} from '../src/domain/panelDropTarget.js';
import {createLocalWorkspaceRepository} from '../src/repositories/localWorkspaceRepository.js';
import {createWorkspacePreferencesService} from '../src/services/workspacePreferencesService.js';

test('moving and reordering pins the panel without changing its form or other panels',()=>{
 const store=createStore(reducer,initialState);
 store.dispatch(actions.openDialog({kind:'activity',form:{title:'Draft to retain'}}));
 store.dispatch(actions.setPanel('treasury',{open:true,pinned:true}));
 const dialog=store.getState().ui.dialog,treasury=store.getState().ui.panels.treasury;
 store.dispatch(actions.movePanel('activity','left','calendars'));
 assert.deepEqual(store.getState().ui.panelOrder.left,['activity','calendars']);
 assert.ok(!store.getState().ui.panelOrder.right.includes('activity'));
 assert.deepEqual(store.getState().ui.panels.activity,{open:true,pinned:true});
 assert.equal(store.getState().ui.dialog,dialog);assert.equal(store.getState().ui.panels.treasury,treasury);
 store.dispatch(actions.movePanel('activity','right','treasury'));
 assert.deepEqual(store.getState().ui.panelOrder.right,['activities','activity','treasury','details','period','backup']);
 store.dispatch(actions.movePanel('treasury','right','activity'));
 assert.deepEqual(store.getState().ui.panelOrder.right,['activities','treasury','activity','details','period','backup']);
 assert.equal(new Set(Object.values(store.getState().ui.panelOrder).flat()).size,7);
});
test('invalid or unchanged drops do not alter state',()=>{
 const store=createStore(reducer,initialState);
 for(const [id,side,before] of [['bad','left',null],['activity','top',null],['activity','left','treasury'],['activity','right','activity']])store.dispatch(actions.movePanel(id,side,before));
 assert.deepEqual(store.getState(),initialState);
 store.dispatch(actions.movePanel('activity','right'));
 const previous=store.getState();store.dispatch(actions.movePanel('activity','right'));assert.equal(store.getState(),previous);
});
test('drop target detects empty edges, visible dock insertion and cancellation in the center',()=>{
 const base={width:1200,height:800,draggedId:'activity',zones:{left:{rect:null,panels:[]},right:{rect:{left:850,right:1200,top:0,bottom:800},panels:[{id:'treasury',top:8,bottom:390},{id:'activity',top:400,bottom:790}]}}};
 assert.deepEqual(panelDropTarget({...base,x:20,y:300}),{side:'left',beforeId:null,lineY:12});
 assert.deepEqual(panelDropTarget({...base,x:900,y:90}),{side:'right',beforeId:'treasury',lineY:8});
 assert.deepEqual(panelDropTarget({...base,x:900,y:500}),{side:'right',beforeId:null,lineY:390});
 assert.equal(panelDropTarget({...base,x:600,y:300}),null);
 assert.equal(panelDropTarget({...base,x:-10,y:300}),null);
});
test('panel placement survives reload and old or invalid preferences normalize safely',()=>{
 let raw=null;const repo=createLocalWorkspaceRepository({storage:{getItem:()=>raw,setItem:(_,value)=>{raw=value;}}});
 const store=createStore(reducer,initialState),service=createWorkspacePreferencesService({store,repository:repo,schedule:()=>1,cancel:()=>{}});service.initialize();
 store.dispatch(actions.movePanel('treasury','left','calendars'));store.dispatch(actions.movePanel('calendars','right','details'));service.flush();
 const restored=createStore(reducer,initialState);restored.dispatch(actions.restoreWorkspace(repo.load()));
 assert.deepEqual(restored.getState().ui.panelOrder,store.getState().ui.panelOrder);
 assert.deepEqual(restored.getState().ui.panels.treasury,{open:true,pinned:true});
 assert.deepEqual(normalizePanelOrder(),initialState.ui.panelOrder);
 assert.deepEqual(normalizePanelOrder({left:['activity','activity','unknown'],right:['activity','calendars']}),{left:['activity'],right:['calendars','activities','treasury','details','period','backup']});
 service.destroy();
});
