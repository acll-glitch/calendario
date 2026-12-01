import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/createStore.js';
import {initialState} from '../src/state/initialState.js';
import {reducer} from '../src/state/reducer.js';
import {actions} from '../src/state/actions.js';

test('floating tools replace floating tools but leave docked panels open',()=>{
  const store=createStore(reducer,initialState);
  store.dispatch(actions.setPanel('calendars',{open:true,pinned:true}));
  store.dispatch(actions.setPanel('details',{open:true}));
  store.dispatch(actions.setPanel('activity',{open:true}));
  assert.deepEqual(store.getState().ui.panels,{
    calendars:{open:true,pinned:true},details:{open:false,pinned:false},activity:{open:true,pinned:false},
  });
});
test('pin toggles preserve the draft and closing preserves the docking preference',()=>{
  const store=createStore(reducer,initialState);
  store.dispatch(actions.openDialog({kind:'activity',form:{title:'Draft',start:'2026-04-01',end:'2026-04-03'}}));
  store.dispatch(actions.setPanel('activity',{open:true,pinned:true}));
  store.dispatch(actions.setPanel('activity',{pinned:false}));
  assert.equal(store.getState().ui.dialog.form.title,'Draft');
  store.dispatch(actions.setPanel('activity',{pinned:true}));
  store.dispatch(actions.setPanel('activity',{open:false}));
  store.dispatch(actions.setPanel('activity',{open:true}));
  assert.deepEqual(store.getState().ui.panels.activity,{open:true,pinned:true});
});
test('Unpinning keeps a panel open as an overlay and replaces other overlays',()=>{
 const store=createStore(reducer,initialState);store.dispatch(actions.setPanel('activity',{open:true,pinned:true}));store.dispatch(actions.setPanel('treasury',{open:true}));store.dispatch(actions.setPanel('activity',{pinned:false}));
 assert.deepEqual(store.getState().ui.panels.activity,{open:true,pinned:false});assert.equal(store.getState().ui.panels.treasury.open,false);
 store.dispatch(actions.setPanel('activity',{open:false}));assert.deepEqual(store.getState().ui.panels.activity,{open:false,pinned:false});
});
