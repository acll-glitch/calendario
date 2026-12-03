import test from 'node:test';
import assert from 'node:assert/strict';
import { createSourceCalendars } from '../src/data/calendarData.js';
import { calendarLegend, eventAppearance, appearanceFrom } from '../src/domain/eventAppearance.js';
test('vivid palette has at least 4.5:1 text contrast for every imported event',()=>{
 const lum=hex=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};
 for(const c of createSourceCalendars())for(const a of c.activities){const p=eventAppearance(a),l1=lum(p.background),l2=lum(p.color);assert.ok((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)>=4.5)}
});
