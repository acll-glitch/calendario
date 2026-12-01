import test from 'node:test';
import assert from 'node:assert/strict';
import {renderMonthBands} from '../src/components/Calendar/renderMonthBands.js';
import {layoutEventBands} from '../src/domain/eventBands.js';
import {monthRows} from '../src/utils/dates.js';
import {selectEventDetails,renderEventDetails} from '../src/components/Calendar/EventDetails.js';
const events=Array.from({length:12},(_,i)=>({id:`id-${i}`,calendarId:`calendar-${i}`,calendarTag:`CAL-${i+1}`,title:`Actividad completa ${i+1}`,category:'clases',start:'2026-04-06',end:'2026-04-17'}));
test('dense calendar keeps every band without inline editors or weekly lists',()=>{
 const html=renderMonthBands({year:2026,month:3,activities:events});
 const segments=layoutEventBands(monthRows(2026,3),events).flatMap(w=>w.segments);
 assert.equal((html.match(/class="event-band /g)||[]).length,segments.length);
 assert.ok(html.includes('--band-lanes:12'));
 assert.ok(!/week-event-details|data-edit-band|\+\d+ más/.test(html));
 for(const event of events){assert.ok(html.includes(event.title));assert.ok(html.includes(`data-event-owner="${event.calendarId}"`));}
});
test('continued bands preserve owner and real event boundaries across months',()=>{
 const activity={...events[0],start:'2026-03-30',end:'2026-04-10'};
 for(const month of [2,3]){const html=renderMonthBands({year:2026,month,activities:[activity],inspectedEvent:{id:activity.id,calendarId:activity.calendarId}});assert.ok(html.includes('inspected-band'));assert.ok(html.includes('data-event-id="id-0"'));assert.ok(html.includes('data-event-owner="calendar-0"'));assert.ok(html.includes('30 mar'));assert.ok(html.includes('10 abr'));}
});
test('side detail resolves same-id events by owner and exposes full dates outside canvas',()=>{
 const state={calendars:[{id:'a',title:'A',activities:[{...events[0],id:'same'}]},{id:'b',title:'B',activities:[{...events[1],id:'same'}]}],ui:{view:'year',selectedCalendarIds:['a','b'],category:'all',inspectedEvent:{id:'same',calendarId:'b'}}};
 const model=selectEventDetails(state);assert.equal(model.activity.calendarTitle,'B');
 const html=renderEventDetails(model);assert.ok(html.includes('datetime="2026-04-06"'));assert.ok(html.includes('datetime="2026-04-17"'));assert.ok(html.includes('data-owner="b"'));
 state.ui.selectedCalendarIds=['a'];assert.equal(selectEventDetails(state),null);
});
test('day sidebar includes every coincident event without switching to list view',()=>{
 const state={calendars:[{id:'a',title:'A',activities:events}],ui:{view:'year',selectedCalendarIds:['a'],category:'all',selectedDay:'2026-04-07'}};
 assert.equal(selectEventDetails(state).events.length,12);
 state.ui.view='list';assert.equal(selectEventDetails(state),null);
});
