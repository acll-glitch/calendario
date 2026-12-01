import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/createStore.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
import {createCalendarService} from '../src/services/calendarService.js';
test('Mover rango desplaza solo la actividad elegida, sin cambiar su duración ni otras actividades',()=>{
 const calendar={id:'c1',kind:'academic',title:'Periodo de prueba',group:'Grupo',start:'2026-03-23',weeks:16,year:2026,activities:[
  {id:'a1',title:'Clases semana 3',category:'clases',start:'2026-04-06',end:'2026-04-11'},
  {id:'a2',title:'Clases semana 4',category:'clases',start:'2026-04-13',end:'2026-04-18'},
 ]};
 const store=createStore(reducer,initialState);
 const repo={load:()=>[calendar],save:()=>{},isRestored:()=>true};
 const service=createCalendarService({store,repository:repo,sampleFactory:()=>[calendar]});
 service.initialize();
 store.dispatch({type:'ui/area',payload:'gestion'});
 const moved=service.moveActivityRange('c1','a1','2026-04-09');
 assert.deepEqual(moved,{start:'2026-04-09',end:'2026-04-14'});
 assert.equal(store.getState().calendars[0].activities.find(a=>a.id==='a2').start,'2026-04-13');
 service.destroy();
});
