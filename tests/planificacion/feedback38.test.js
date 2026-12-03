import {involvedAreaIds} from '../../src/domain/involvedAreas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,validatePlanning,visibleActivities,queryOptions} from '../../src/planning/domain.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {calendarGroups} from '../../src/planning/calendarSelection.js';
import {organizationTree} from '../../src/planning/organizationSelection.js';
import {iconDescriptor,workModeTooltip} from '../../src/planning/iconControls.js';

test('R26 no hay respaldo Institucional en datos ni filtro de organizaci?n',()=>{
 const planning=createReferencePlanning();
 assert.ok(planning.areas.every(area=>area.name!=='Institucional'));
 assert.ok(planning.activities.every(activity=>planning.areas.some(area=>area.id===activity.responsibleAreaId)));
 assert.doesNotMatch(organizationTree(planning,{organizationAreaIds:[]}),/Institucional|sin ?rea/);
});

test('Calendarios creados y editados pertenecen a su grupo, incluidos los grupos nuevos',()=>{
 const planning=createReferencePlanning(),original=planning.calendars[0];planning.calendars.push({...original,id:'nuevo',name:'Nuevo',group:'Regulares',created:true},{...original,id:'curso',name:'Curso propio',group:'Cursos nuevos',created:true});
 const groups=calendarGroups(planning,'administrativo');assert.equal(groups.some(group=>group.name==='Creados'),false);assert.ok(groups.find(group=>group.name==='Regulares').calendars.some(calendar=>calendar.id==='nuevo'));assert.deepEqual(groups.find(group=>group.name==='Cursos nuevos').calendars.map(calendar=>calendar.id),['curso']);
 planning.calendars.find(calendar=>calendar.id==='nuevo').group='Cursos nuevos';assert.equal(calendarGroups(planning,'administrativo').find(group=>group.name==='Cursos nuevos').calendars.length,2);
});
test('Resaltador separa el aviso corto del nombre accesible; Calendario mantiene su nombre',()=>{
 const button=active=>({matches:selector=>selector==='[data-highlight]',getAttribute:key=>key==='aria-pressed'?String(active):key==='aria-label'?'Resaltar Charla de BCP':null});
 assert.deepEqual(iconDescriptor(button(false)),{icon:'highlighter',label:'Resaltar Charla de BCP',tooltip:'Resaltar'});assert.equal(iconDescriptor(button(true)).tooltip,'Quitar resaltado');
 assert.equal(workModeTooltip({getAttribute:()=> 'year'}),'Meses');assert.equal(workModeTooltip({getAttribute:()=> 'gantt'}),'Presentación');
});
