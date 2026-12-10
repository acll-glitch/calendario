// Arma datos-prueba/isur-calendario-2026-y-2027.json para «Importar datos (.json)» (10/12/2026).
// Une los calendarios 2027 de Tere (los mismos del arranque) con los 2026 de datos-prueba/calendario-2026.json
// usando el mismo armado del prototipo (createReferencePlanning). No cambia la clave de datos ni el arranque:
// solo quien importa el archivo ve 2026, y su navegador queda reemplazado por estos datos.
// Uso: node scripts/importar-2026.mjs "<xlsx 2026>"  y luego  node scripts/armar-datos-2026-y-2027.mjs
import {readFile,writeFile} from 'node:fs/promises';
import {createSourceCalendars,createSourceAlmanac} from '../src/data/calendarData.js';
import {createReferencePlanning} from '../src/planning/domain.js';
import {buildExport,readImport} from '../src/planning/dataTransfer.js';

const data2026=JSON.parse(await readFile(new URL('../datos-prueba/calendario-2026.json',import.meta.url),'utf8'));
const almanac=new Map(createSourceAlmanac().map(h=>[h.date,h]));
for(const h of data2026.almanac){const x=almanac.get(h.date);if(x)x.calendars=[...new Set([...x.calendars,...h.calendars])];else almanac.set(h.date,structuredClone(h));}
const planning=createReferencePlanning([...createSourceCalendars(),...data2026.calendars],[...almanac.values()].sort((a,b)=>a.date.localeCompare(b.date)));
const ids2026=new Set(data2026.calendars.map(c=>c.id)),file=data2026.source.file;
// El origen de cada actividad 2026 apunta a su Excel, no al de 2027.
planning.activities=planning.activities.map(a=>{
 const origins=(a.source?.origins||[]).map(o=>ids2026.has(o.calendarId)?{...o,file}:o);
 return a.source?{...a,source:{...a.source,...(ids2026.has(a.source.calendarId)?{file}:{}),origins}}:a;
});
const out=buildExport(planning,{userName:'Datos de prueba 2026 y 2027'});
const text=JSON.stringify(out);readImport(text); // se valida igual que al importarlo en el navegador
await writeFile(new URL('../datos-prueba/isur-calendario-2026-y-2027.json',import.meta.url),text,'utf8');
const n=planning.activities.filter(a=>!a.deletedAt).length;
console.log(`${planning.calendars.length} calendarios, ${n} actividades (${planning.activities.filter(a=>a.calendarIds.some(id=>ids2026.has(id))).length} de 2026), ${planning.almanaque.length} feriados en el almanaque.`);
