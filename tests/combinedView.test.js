import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/createStore.js';
import {initialState} from '../src/state/initialState.js';
import {reducer} from '../src/state/reducer.js';
import {actions} from '../src/state/actions.js';
import {selectSelectedCalendars,selectVisibleActivities,selectActivitiesForDay} from '../src/state/selectors.js';
import {eventAppearance} from '../src/domain/eventAppearance.js';
import {createCalendarService} from '../src/services/calendarService.js';

function makeStore(){
 const s=createStore(reducer,initialState);
 const event=(color)=>({id:'same-id',title:'Clases',category:'clases',start:'2026-04-01',end:'2026-04-05',source:{appearance:{color}}});
 s.dispatch(actions.hydrate([{id:'one',title:'Uno',group:'A',start:'2026-04-01',weeks:16,activities:[event('#ccffff')]},{id:'two',title:'Dos',group:'B',start:'2026-04-01',weeks:16,activities:[event('#99ccff')]}]));return s;
}
test('calendar checkboxes add and remove independently, including empty and all selections',()=>{
 const s=makeStore();s.dispatch(actions.selectCalendars(['one']));s.dispatch(actions.toggleCalendar('two'));assert.equal(selectSelectedCalendars(s.getState()).length,2);
 s.dispatch(actions.toggleCalendar('one'));assert.deepEqual(s.getState().ui.selectedCalendarIds,['two']);
 s.dispatch(actions.clearCalendars());assert.equal(selectVisibleActivities(s.getState()).length,0);assert.equal(s.getState().ui.selectedCalendarId,null);
 s.dispatch(actions.selectAllCalendars());assert.equal(selectSelectedCalendars(s.getState()).length,2);
});
test('overlapping activities retain their calendar identity even with duplicate event ids',()=>{
 const s=makeStore();s.dispatch(actions.selectAllCalendars());const activities=selectActivitiesForDay(s.getState(),'2026-04-02');
 assert.equal(activities.length,2);assert.deepEqual(new Set(activities.map(a=>a.calendarId)),new Set(['one','two']));
 assert.notEqual(activities[0].calendarTag,activities[1].calendarTag);
 assert.equal(eventAppearance(activities[0],'combined').background,eventAppearance(activities[1],'combined').background);
 assert.notEqual(eventAppearance(activities[0],'excel').background,eventAppearance(activities[1],'excel').background);
});
test('mode switching preserves selected calendars and clears incompatible filters and day scope',()=>{
 const s=makeStore();s.dispatch(actions.selectAllCalendars());s.dispatch(actions.setCategory('clases'));s.dispatch(actions.selectDayInCalendar('2026-04-02','two'));
 s.dispatch(actions.setMode('excel'));assert.equal(s.getState().ui.mode,'excel');assert.equal(s.getState().ui.category,'all');assert.equal(s.getState().ui.selectedDay,null);assert.equal(s.getState().ui.dayCalendarId,null);assert.equal(s.getState().ui.selectedCalendarIds.length,2);
});
test('editing a coincident event only changes the explicitly targeted calendar',()=>{
 const s=makeStore();s.dispatch(actions.setArea('gestion'));s.dispatch(actions.selectAllCalendars());const svc=createCalendarService({store:s,repository:{load:()=>null,save:()=>{}},sampleFactory:()=>[]});
 svc.saveActivity('two',{...s.getState().calendars[1].activities[0],title:'Cambio en Dos'});
 assert.equal(s.getState().calendars[0].activities[0].title,'Clases');assert.equal(s.getState().calendars[1].activities[0].title,'Cambio en Dos');
});
