import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutEventBands} from '../src/domain/eventBands.js';
import {monthRows} from '../src/utils/dates.js';
const event=(id,start,end,calendarId='one')=>({id,start,end,calendarId,title:id,category:'clases'});
test('a multi-day event is one continuous segment across its day columns',()=>{
 const weeks=layoutEventBands(monthRows(2026,2),[event('classes','2026-03-23','2026-03-28')]);
 const segments=weeks.flatMap(w=>w.segments);assert.equal(segments.length,1);
 assert.equal(segments[0].startColumn,0);assert.equal(segments[0].endColumn,5);assert.equal(segments[0].continuesBefore,false);assert.equal(segments[0].continuesAfter,false);
});
test('continuations keep the same lane across weeks and carry explicit arrows',()=>{
 const weeks=layoutEventBands(monthRows(2026,2),[event('long','2026-03-05','2026-03-18'),event('overlap','2026-03-09','2026-03-11')]);
 const long=weeks.flatMap(w=>w.segments).filter(s=>s.activity.id==='long');
 assert.equal(long.length,3);assert.deepEqual(long.map(s=>s.lane),[0,0,0]);
 assert.equal(long[0].continuesAfter,true);assert.equal(long[1].continuesBefore,true);assert.equal(long[1].continuesAfter,true);assert.equal(long[2].continuesAfter,false);
});
test('cross-month ranges are clipped to their month and signal continuation',()=>{
 const a=event('range','2026-03-30','2026-04-04');
 const march=layoutEventBands(monthRows(2026,2),[a]).flatMap(w=>w.segments);
 const april=layoutEventBands(monthRows(2026,3),[a]).flatMap(w=>w.segments);
 assert.equal(march[0].end,'2026-03-31');assert.equal(march[0].continuesAfter,true);
 assert.equal(april[0].start,'2026-04-01');assert.equal(april[0].continuesBefore,true);assert.equal(april[0].endColumn,5);
});
test('all simultaneous events receive visible lanes without a cap or hidden-record counters',()=>{
 const activities=Array.from({length:6},(_,i)=>event('same-id','2026-04-06','2026-04-10','calendar-'+i));
 const week=layoutEventBands(monthRows(2026,3),activities).find(w=>w.days.includes('2026-04-06'));
 assert.equal(week.segments.length,6);assert.equal(new Set(week.segments.map(s=>s.key)).size,6);
 assert.equal(week.laneCount,6);assert.deepEqual(week.segments.map(s=>s.lane),[0,1,2,3,4,5]);assert.equal('overflow' in week,false);
});
test('adjacent records can share a lane but remain separate bands with their own endpoints',()=>{
 const week=layoutEventBands(monthRows(2026,3),[event('a','2026-04-06','2026-04-07'),event('b','2026-04-08','2026-04-09')]).find(w=>w.days.includes('2026-04-06'));
 assert.equal(week.segments.length,2);assert.equal(week.segments[0].lane,week.segments[1].lane);assert.equal(week.segments[0].continuesAfter,false);assert.equal(week.segments[1].continuesBefore,false);
});
