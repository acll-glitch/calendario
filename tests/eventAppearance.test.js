import test from 'node:test';
import assert from 'node:assert/strict';
import { createSourceCalendars } from '../src/data/calendarData.js';
import { calendarLegend, eventAppearance, appearanceFrom } from '../src/domain/eventAppearance.js';
import { createStore } from '../src/core/createStore.js';
import { reducer } from '../src/state/reducer.js';
import { initialState } from '../src/state/initialState.js';
import { actions } from '../src/state/actions.js';
import { selectVisibleActivities } from '../src/state/selectors.js';
import { createCalendarService } from '../src/services/calendarService.js';

test('worksheet legends retain original labels and source palette',()=>{
 const calendars=createSourceCalendars(),regular=calendars[0],pes=calendars.find(c=>c.title==='PES 2025 GOT');
 const regularClass=regular.source.legend.find(l=>l.label==='Dictado de clases');
 const pesClass=pes.source.legend.find(l=>l.label==='Dictado de clases');
 assert.equal(regularClass.appearance.color,'#daeef3'); assert.equal(pesClass.appearance.color,'#b8cce4');
 assert.notEqual(appearanceFrom(regularClass.appearance).background,appearanceFrom(pesClass.appearance).background);
 assert.ok(calendarLegend(regular).some(l=>l.label==='Registro de permanentes'));
 assert.ok(!calendarLegend(regular).some(l=>l.label==='Charla Informativa'));
 assert.ok(calendarLegend(regular).some(l=>l.key==='color:#33cc33'));
 assert.ok(regular.activities.filter(a=>a.title==='Exámenes de recuperación').every(a=>a.category==='evaluacion'));
 const activity=regular.activities.find(a=>a.title==='Dictado de clases');
 assert.equal(eventAppearance(activity).background,calendarLegend(regular).find(l=>l.label==='Dictado de clases').appearance.background);
 assert.ok(calendarLegend(regular).some(l=>l.appearance.pattern.includes('gradient')));
});
test('vivid palette has at least 4.5:1 text contrast for every imported event',()=>{
 const lum=hex=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};
 for(const c of createSourceCalendars())for(const a of c.activities){const p=eventAppearance(a),l1=lum(p.background),l2=lum(p.color);assert.ok((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)>=4.5)}
});
test('legend filtering separates payment windows from payment deadlines',()=>{
 const store=createStore(reducer,initialState);store.dispatch(actions.hydrate(createSourceCalendars()));
 const c=store.getState().calendars[0],entry=c.source.legend.find(l=>l.label==='Vencimiento de cuotas');
 store.dispatch(actions.setCategory(`legend:${entry.id}`));
 assert.ok(selectVisibleActivities(store.getState()).length>0);
 assert.ok(selectVisibleActivities(store.getState()).every(a=>a.source.legendId===entry.id));
});
test('visual metadata upgrades preserve existing local edits and deletions',()=>{
 const calendars=createSourceCalendars(),first=calendars[0];
 delete first.source.legend;delete first.source.visualVersion;
 first.activities.pop();first.activities[0].title='Mi edición';
 for(const a of first.activities){delete a.source.legendId;delete a.source.appearance;}
 let saved;
 const store=createStore(reducer,initialState);
 const service=createCalendarService({store,repository:{load:()=>calendars,save:value=>{saved=value}},referenceFactory:createSourceCalendars,sampleFactory:()=>[]});
 service.initialize();assert.equal(saved[0].activities.length,141);assert.equal(saved[0].activities[0].title,'Mi edición');assert.ok(saved[0].source.legend);assert.ok(saved[0].activities[0].source.appearance);service.destroy();
});
