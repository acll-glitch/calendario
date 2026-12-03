import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentYearPatch,displayFromIso,maskDate,parseDisplayDate} from '../src/planning/datePickers.js';
import {planningInitialState,planningReducer,planningActions} from '../src/planning/state.js';
import {createStore} from '../src/core/createStore.js';
import {createReferencePlanning} from '../src/planning/domain.js';
import {timeQuery} from '../src/planning/timeQuery.js';

test('Fechas: el módulo reutilizable muestra ISO como dd/mm/aaaa y vuelve a leerlo',()=>{
 assert.equal(displayFromIso('2027-03-05'),'05/03/2027');assert.equal(displayFromIso(''),'');assert.equal(displayFromIso('05/03/2027'),'');
 for(const iso of ['2027-01-01','2027-12-31','2028-02-29'])assert.equal(parseDisplayDate(maskDate(displayFromIso(iso).replaceAll('/',''))),iso);
});
test('Tiempo sin año: sin rango (o con ✕) se consulta el año actual completo',()=>{
 const patch=currentYearPatch(new Date(2027,5,15));
 assert.deepEqual(patch,{dateFrom:'',dateTo:'',year:2027,visibleMonth:'all',selectedDay:null});
 const store=createStore(planningReducer,planningInitialState);store.dispatch(planningActions.hydrate(createReferencePlanning()));
 store.dispatch(planningActions.ui({dateFrom:'2027-01-01',dateTo:'2027-12-31'}));assert.equal(timeQuery(store.getState().ui).scope,'dates');
 store.dispatch(planningActions.ui(currentYearPatch(new Date(2027,11,1))));
 const ui=store.getState().ui;assert.equal(timeQuery(ui).scope,'year');assert.equal(ui.year,2027);assert.equal(ui.dateFrom,'');
});
test('Tiempo sin año en el maquetado y barra en el orden pedido',()=>{
 for(const name of ['administracion','publico']){
  const page=readFileSync(new URL(`../${name}.html`,import.meta.url),'utf8');
  const tiempo=page.slice(page.indexOf('data-time-menu'),page.indexOf('data-time-accept'));
  assert.match(tiempo,/data-time-tab="year"/);assert.match(tiempo,/data-year-field/); // ronda 11: vuelve el año como pestañaassert.match(tiempo,/data-date-range/); // el filtro Mes se quitó en la ronda 4
  const bar=page.slice(page.indexOf('<nav class="planning-studio-bar'),page.indexOf('</nav>',page.indexOf('<nav class="planning-studio-bar')));
  const order=['data-time-toggle','data-studio-new','data-studio-panels','data-planning-view="year"'] /* ronda 15: Nuevo a la izquierda de Paneles */.map(mark=>bar.indexOf(mark));
  assert.ok(order.every((pos,i)=>pos>0&&(i===0||pos>order[i-1])),order.join());
  assert.doesNotMatch(bar,/Aplicaciones|Cuenta de usuario|>AN</);assert.match(page,/<h1 class="fs-5/); // ronda 5: título un poco más chico
 }
 const app=readFileSync(new URL('../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/attachFormDatePickers\(pickerForm/);assert.doesNotMatch(app,/data-time-year|data-year-value/);
});
