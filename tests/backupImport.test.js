import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareBackup} from '../src/domain/backupImport.js';
import {createExportService} from '../src/services/exportService.js';
import {createExcelCalendars} from '../src/data/excelCalendars.js';
import {separateTreasuryCalendars} from '../src/domain/treasuryCalendars.js';
import {createSampleCalendars} from '../src/data/sampleCalendars.js';
import {createCalendarService} from '../src/services/calendarService.js';
import {createLocalCalendarRepository} from '../src/repositories/localCalendarRepository.js';
import {createStore} from '../src/core/createStore.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
const stringify=calendars=>JSON.stringify({version:1,calendars});
test('exported Excel data round-trips with exact events, colours and Treasury links',()=>{
 const calendars=separateTreasuryCalendars(createExcelCalendars());let text;
 createExportService({download:value=>{text=value;}}).backup(calendars);
 const result=prepareBackup(text,separateTreasuryCalendars);
 assert.deepEqual(result.calendars,JSON.parse(JSON.stringify(calendars)));
 assert.equal(result.activityCount,calendars.reduce((sum,c)=>sum+c.activities.length,0));
 assert.ok(result.calendars.some(c=>c.kind==='treasury'));
});
test('rejects invalid, oversized or inconsistent backups before changing data',()=>{
 const calendars=createSampleCalendars(),valid=stringify(calendars);
 for(const text of ['{','{}',JSON.stringify({version:2,calendars}),valid+'x','x'.repeat(10*1024*1024+1)])assert.throws(()=>prepareBackup(text));
 const bad=structuredClone(calendars);bad[0].activities[0].end='2026-01-01';bad[0].activities[0].start='2026-05-01';assert.throws(()=>prepareBackup(stringify(bad)));
 const duplicate=[calendars[0],calendars[0]];assert.throws(()=>prepareBackup(stringify(duplicate)));
 const metadata=structuredClone(calendars);metadata[0].source={legend:'invalid'};assert.throws(()=>prepareBackup(stringify(metadata)));
 const payments=separateTreasuryCalendars(calendars).filter(c=>c.kind==='treasury');assert.throws(()=>prepareBackup(stringify(payments)));
 assert.equal(prepareBackup('\uFEFF'+valid).calendarCount,calendars.length);
});
test('imports replace atomically and remain exact after reload, including an empty backup',()=>{
 let raw=null;const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value;}};
 const create=()=>{
  const store=createStore(reducer,initialState),repository=createLocalCalendarRepository({storage});
  const service=createCalendarService({store,repository,sampleFactory:createSampleCalendars,referenceFactory:createExcelCalendars,organizeCalendars:separateTreasuryCalendars});service.initialize();return {store,service};
 };
 const first=create(),subset=separateTreasuryCalendars(createSampleCalendars().slice(0,1));
 const before=first.store.getState();first.service.previewBackup(stringify(subset));assert.equal(first.store.getState(),before);
 first.service.importBackup(subset);assert.deepEqual(first.store.getState().calendars,JSON.parse(JSON.stringify(subset)));
 assert.equal(first.store.getState().ui.dialog,null);first.service.destroy();
 const next=create();assert.deepEqual(next.store.getState().calendars,JSON.parse(JSON.stringify(subset)));
 next.service.importBackup([]);next.service.destroy();const empty=create();assert.deepEqual(empty.store.getState().calendars,[]);empty.service.destroy();
});
test('a failed write leaves both the current Store and saved backup untouched',()=>{
 let raw=null,fail=false;const storage={getItem:()=>raw,setItem:(_,value)=>{if(fail)throw Error('Quota');raw=value;}};
 const store=createStore(reducer,initialState),repository=createLocalCalendarRepository({storage});
 const service=createCalendarService({store,repository,sampleFactory:createSampleCalendars,organizeCalendars:separateTreasuryCalendars});service.initialize();
 const previous=store.getState(),saved=raw;fail=true;
 assert.throws(()=>service.importBackup([]),/conservaron/);assert.equal(store.getState(),previous);assert.equal(raw,saved);service.destroy();
});

