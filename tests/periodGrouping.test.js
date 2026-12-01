import test from 'node:test';
import assert from 'node:assert/strict';
import {activityPeriodKeys,isInSelectedPeriods,availablePeriods} from '../src/domain/periodGrouping.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
import {actions} from '../src/state/actions.js';
const academic={kind:'academic',start:'2026-03-23',activities:[]};
test('periodos de consulta y cruces conservan ambos periodos',()=>{
 assert.deepEqual(activityPeriodKeys(academic,{start:'2026-07-30',end:'2026-08-02'}),['2026-I','2026-II']);
 assert.deepEqual(activityPeriodKeys(academic,{start:'2027-01-03',end:'2027-01-03'}),['2026-II']);
 assert.deepEqual(activityPeriodKeys({kind:'treasury',period:'2026-II',start:'2026-03-23'},{start:'2027-01-03',end:'2027-01-03'}),['2026-II']);
 assert.equal(isInSelectedPeriods(academic,{start:'2026-09-01',end:'2026-09-02'},['2026-I']),false);
});
test('selección múltiple de periodos se controla con el reducer',()=>{
 const a=reducer(initialState,actions.togglePeriod('2026-I'));
 assert.deepEqual(a.ui.selectedPeriods,['2026-II','2026-III']);
 const b=reducer(a,actions.togglePeriod('2026-I'));
 assert.deepEqual(b.ui.selectedPeriods,['2026-II','2026-III','2026-I']);
 const c=reducer(b,actions.setView('gantt'));
 assert.equal(c.ui.view,'gantt');
});
test('períodos disponibles se obtienen del contenido',()=>{
 const c={...academic,activities:[{start:'2026-03-23',end:'2026-04-10'},{start:'2026-09-01',end:'2026-09-03'}]};
 assert.deepEqual(availablePeriods([c]),['2026-I','2026-II']);
});
