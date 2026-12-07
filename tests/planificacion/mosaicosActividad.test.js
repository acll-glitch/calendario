import test from 'node:test';
import assert from 'node:assert/strict';
import {activityTileSummaries,activityErrorSection} from '../../src/planning/activityTiles.js';
import {createMonthGrid} from '../../src/components/Calendar/MonthGrid.js';
import {readFile} from 'node:fs/promises';
const planning={areas:[{id:'a',name:'Vida Estudiantil'},{id:'b',name:'Docencia'},{id:'demo-docencia',name:'Institucional'}],calendars:[{id:'c',name:'Regulares 2026'},{id:'d',name:'Ingresantes marzo 2026'}],activities:[{id:'e',title:'Matrículas'},{id:'f',title:'Pago de matrícula'}]};
test('Mosaicos resumen los valores propuestos y varias selecciones sin modificar los datos',()=>{
 const selection={responsibleAreaId:'a',collaboratorAreaIds:[],calendarIds:['c','d'],predecessorIds:['e','f'],institutional:false},before=structuredClone(selection);
 assert.deepEqual(activityTileSummaries(selection,planning),{areas:{count:1,summary:'Vida Estudiantil · falta persona'},collaborators:{count:0,summary:'Ninguno'},calendars:{count:2,summary:'Regulares 2026 y 1 más'},predecessors:{count:2,summary:'Matrículas y 1 más'}});
 assert.deepEqual(selection,before);
 const empty=activityTileSummaries({responsibleAreaId:'',collaboratorAreaIds:[],calendarIds:[],predecessorIds:[],institutional:false},planning);
 assert.deepEqual(empty.areas,{count:0,summary:'Elige área y persona'});assert.equal(empty.calendars.count,0);assert.equal(empty.predecessors.summary,'Ninguna');
 assert.deepEqual(activityTileSummaries({...selection,responsibleAreaId:'demo-docencia',collaboratorAreaIds:[]},planning).areas,{count:1,summary:'Institucional · falta persona'});
});
test('Errores existentes abren su mosaico, sin asociar errores de fechas o título a otra sección',()=>{
 for(const message of ['La dependencia formaría un ciclo.','Una actividad no puede depender de sí misma.','Selecciona una actividad predecesora válida.'])assert.equal(activityErrorSection(message),'predecessors');
 assert.equal(activityErrorSection('Una de las áreas asociadas no está registrada.'),'areas');
 assert.equal(activityErrorSection('Calendario asignado no válido.'),'calendars');
 assert.equal(activityErrorSection('La fecha final no puede ser anterior al inicio.'),null);
});
test('El calendario tradicional conserva selección accesible y separa el número del día feriado',()=>{
 const element={innerHTML:''},grid=createMonthGrid({element,eventBus:{}});
 grid.render({year:2026,month:3,calendar:null,activities:[],selectedDay:'2026-04-02',almanaque:[{fecha:'2026-04-02',nombre:'Jueves Santo'}]});
 const cell=element.innerHTML.match(/<button[^>]*data-day="2026-04-02"[^>]*>[\s\S]*?<\/button>/)[0];
 assert.match(cell,/selected almanac-day/);assert.match(cell,/aria-pressed="true"/);assert.match(cell,/<span class="calendar-day-number">2<\/span>/);assert.match(cell,/title="[^"]*Jueves Santo/);assert.doesNotMatch(cell,/>Jueves Santo</);
});
test('El número elegido utiliza azul marino y blanco con contraste superior a 4,5:1',async()=>{
 const css=await readFile(new URL('../../assets/css/planning.css',import.meta.url),'utf8');
 assert.match(css,/\.range-day\.selected>\.range-day-number,\.calendar-day\.selected>\.calendar-day-number\{[^}]*background:#003060;color:#fff/);
 const rgb=[0,48,96].map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 const luminance=rgb.reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);assert.ok(1.05/(luminance+.05)>=4.5);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.planning-activity-selection-panel/);
});
