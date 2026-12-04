import test from 'node:test';
import assert from 'node:assert/strict';
import {fitPlanningDockWidths,planningDockBounds} from '../../src/planning/dockAdapter.js';
import {createReferencePlanning,queryOptions,visibleActivities} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {activityTreeMarkup} from '../../src/planning/activityTree.js';
import {studentCalendarControl} from '../../src/planning/queryControls.js';
import {viewHelpText} from '../../src/planning/organization.js';
import {iconDescriptor} from '../../src/planning/iconControls.js';

test('Dos paneles reservan 640 px para el calendario a 1440, con sus espacios y relleno',()=>{
 const visible={left:true,right:true},requested={left:400,right:400},viewport=1440-15;
 for(const sizes of [requested,{left:520,right:512},{left:280,right:360}]){
  const widths=fitPlanningDockWidths(sizes,viewport,visible);
  assert.ok(widths.left>=360&&widths.right>=360);assert.ok(viewport-widths.left-widths.right-24-24>=640);
  assert.ok(widths.left<=380&&widths.right<=380);
 }
 const fitted=fitPlanningDockWidths(requested,viewport,visible),bounds=planningDockBounds('left',viewport,fitted.right,visible);
 assert.equal(bounds.min,360);assert.ok(viewport-bounds.max-fitted.right-24-24>=640);
 assert.deepEqual(requested,{left:400,right:400});
});

test('Un solo panel vuelve a 460 y el ajuste pequeño no desborda el escritorio',()=>{
 for(const visible of [{left:true,right:false},{left:false,right:true}]){
  const widths=fitPlanningDockWidths({left:400,right:400},1425,visible);assert.equal(widths[visible.left?'left':'right'],460);
 }
 const widths=fitPlanningDockWidths({left:400,right:400},977,{left:true,right:true});
 assert.ok(widths.left+widths.right+24<=977-400);
});

test('Solo favoritas desaparece, se ignora su estado antiguo y Mi calendario conserva las favoritas',()=>{
 const planning=createReferencePlanning(),favorite=planning.activities.find(a=>a.audience==='public'&&!a.deletedAt);
 const saved={...structuredClone(planningInitialState),ui:{...planningInitialState.ui,role:'alumno',importantOnly:true,importantActivityIds:[favorite.id]}};
 const state=planningReducer(saved,planningActions.hydrate(planning));
 assert.ok(!Object.hasOwn(planningInitialState.ui,'importantOnly'));assert.ok(!Object.hasOwn(state.ui,'importantOnly'));assert.ok(!Object.hasOwn(queryOptions(state.ui),'importantOnly'));
 assert.deepEqual(visibleActivities(planning,queryOptions(saved.ui)),visibleActivities(planning,queryOptions(state.ui)));
 assert.deepEqual(visibleActivities(planning,queryOptions({...state.ui,timeScope:'favorites'})).map(a=>a.id),[favorite.id]);
 assert.doesNotMatch(activityTreeMarkup({activities:[favorite],ui:state.ui,categories:{[favorite.category]:{label:'Categoría',color:'#003060'}}}),/Solo favoritas|data-important-only/);
 assert.match(studentCalendarControl(state.ui),/Mi calendario/);
});

test('El aviso y el nombre accesible de Vista dicen Perspectiva de visualización',()=>{
 const button={matches:selector=>selector==='[data-view-info]',getAttribute:()=>null};
 assert.deepEqual(iconDescriptor(button),{icon:'info-circle',label:viewHelpText});
 assert.equal(viewHelpText,'Perspectiva de visualización');
});
