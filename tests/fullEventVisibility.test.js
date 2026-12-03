import test from 'node:test';
import assert from 'node:assert/strict';
import {renderMonthBands} from '../src/components/Calendar/renderMonthBands.js';
import {layoutEventBands} from '../src/domain/eventBands.js';
import {monthRows} from '../src/utils/dates.js';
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