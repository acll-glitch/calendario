import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {institutionalArea} from '../../src/planning/institutionalArea.js';
import {areaOptionMarkup,occurrenceCopyMarkup} from '../../src/planning/activityPresentation.js';
import {almanacContent,almanacFormContent,almanacListMarkup,nonWorkingTiles} from '../../src/planning/almanacViews.js';
import {filterHomeMarkup,filterSheetContent} from '../../src/planning/filterLayersMarkup.js';

test('Institucional se presenta sin dirección y las demás áreas conservan su referencia',()=>{
 const planning=createReferencePlanning(),before=structuredClone(planning),institutional=institutionalArea(planning),markup=areaOptionMarkup(institutional,planning,[institutional.id]);
 assert.match(markup,/value="area-institucional" checked> Institucional<\/label>/);assert.doesNotMatch(markup,/small|Dirección|Formación/);
 assert.match(areaOptionMarkup(planning.areas.find(area=>area.id==='demo-docencia'),planning),/<small>\(Dirección Académica\)<\/small>/);assert.deepEqual(planning,before);
});
test('Consulta pública y alumno tienen solo calendario; creación principal a todo el ancho en administración',()=>{
 assert.doesNotMatch(filterHomeMarkup(false),/Por organización|data-filter-open="activities"/);assert.match(filterHomeMarkup(true),/Por organización/);
 for(const kind of ['calendars','activities'])assert.match(filterSheetContent(kind,true),/class="btn btn-primary w-100"/);
});
test('Almanaque ofrece tres mosaicos con explicaciones, sin incrustar el formulario en la lista',()=>{
 const markup=almanacContent();assert.deepEqual([...markup.matchAll(/data-holiday-type-tile="([^"]+)"/g)].map(match=>match[1]),['feriado','suspension','receso']);
 // Prototipo AppStudio: el formulario sale del lado del panel Almanaque, así que no hay un id fijo que controlar.
 assert.equal([...markup.matchAll(/aria-haspopup="dialog"/g)].length,3);assert.doesNotMatch(markup,/aria-controls="planning-almanac-dialog"/);
 for(const tile of nonWorkingTiles){assert.ok(markup.includes(`bi-${tile.icon}" aria-hidden="true"`));assert.ok(markup.includes(tile.description));}
 assert.doesNotMatch(markup,/name="nombre"|name="recurrencia"|type="date"/);
});
test('Cada tipo propone su recurrencia y presenta Nombre, Fechas y Recurrencia en ese orden',()=>{
 for(const [type,recurrence] of [['feriado','fija'],['suspension','ninguna'],['receso','ninguna']]){
  const html=almanacFormContent([],{type});assert.match(html,new RegExp(`name="tipo" data-holiday-type value="${type}"`));assert.match(html,new RegExp(`<option value="${recurrence}" selected>`));assert.match(html,/name="nombre" required maxlength="120"/);
  assert.ok(html.indexOf('name="nombre"')<html.indexOf('data-holiday-fixed-fields'));assert.ok(html.indexOf('data-holiday-dated-fields')<html.indexOf('name="recurrencia"'));
  assert.match(html,/name="desdeMes"/);assert.match(html,/type="date" class="form-control" name="desde" required/);
 }
});
test('Fecha de otro año conserva identidad, tipo y nombre; la lista sigue agrupando años y permite quitar',()=>{
 const record={id:'variable',tipo:'receso',recurrencia:'variable',nombre:'Pausa <institucional>',fechas:[{desde:'2026-02-10',hasta:'2026-02-11'},{desde:'2027-02-15',hasta:'2027-02-16'}]},before=structuredClone(record);
 const form=almanacFormContent([record],{editingId:record.id});assert.match(form,/data-almanac-id value="variable"/);assert.match(form,/data-holiday-type value="receso"/);assert.match(form,/value="Pausa &lt;institucional&gt;" readonly/);assert.match(form,/data-holiday-recurrence disabled/);
 const list=almanacListMarkup([record]);assert.match(list,/2026: 10–11 feb\./);assert.match(list,/2027: 15–16 feb\./);assert.match(list,/data-remove-holiday="variable"/);assert.match(list,/data-holiday-add-year="variable"/);assert.deepEqual(record,before);
});
test('El nombre se separa de una única línea flexible de fecha e insignias, escapando los datos',()=>{
 const html=occurrenceCopyMarkup({title:'Charla <BCP>',dates:'8 ene. 2026 – 9 ene. 2026',status:{className:'text-bg-danger',label:'Vencida'},administrative:true});
 assert.match(html,/<strong title="Charla &lt;BCP&gt;">Charla &lt;BCP&gt;<\/strong><span class="planning-occurrence-meta"><small/);assert.match(html,/<\/small><span class="planning-occurrence-badges">/);assert.match(html,/badge text-bg-danger">Vencida/);assert.match(html,/badge text-bg-secondary">Administrativa/);
 assert.doesNotMatch(occurrenceCopyMarkup({title:'Pública',dates:'8 ene. 2026',status:{className:'text-bg-success',label:'Pendiente'}}),/Administrativa/);
});
