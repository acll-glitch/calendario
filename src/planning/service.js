import {holidayUpdateImpact,holidayImpact,assertActivityAlmanac,activityRecesses,rescheduleActivity,assertHolidayWarnings,assertNoRecess} from './reschedule.js';
import {calendarOwnership} from './calendarOwnership.js';
import {recalculateParentDates,assertManualParentDates,assertParentRetirable} from './activityParents.js';
import {canEditActivity,editableAreaIds,canManageInstitution,canViewAdminPanels,assertEditableActivities,assertPlanningChanges,canManageCalendar,canCreateCalendar,canAssociateActivity,calendarOwnerAreaIds,isCalendarAssociationChange} from './permissions.js';
import {createAnnotation as makeAnnotation,editAnnotation as changeAnnotation,moveAnnotation as shiftAnnotation,canDeleteAnnotation,canViewAnnotation,annotationsEnabled,annotationTypes} from './annotations.js';
import {selectedCalendarIds} from './calendarSelection.js';
import {categoryRecords,categoryIsActive} from './categoryManagement.js';
import {makeActivityTemplate} from './activityCatalog.js';
import {createReferencePlanning,validatePlanning,validateActivity,validatePeriod,changeSet,defaultId,activityIdentity,activityNameKey,belongsToCalendar} from './domain.js';
import {isAdministrator,canViewActivity,planningSeenBy} from './access.js';
import {assertActivityConflicts} from './activityConflicts.js';
import {calendarStatus} from './calendarPublication.js';
import {preparePeopleCatalog,validatePeopleSelection} from './people.js';
import {buildCalendarReplica,replicationResult} from './calendarReplication.js';
import {planningActions} from './state.js';
import {parseDate,addDays} from '../utils/dates.js';
import {activityCategories} from '../domain/activityCategories.js';
import {entityName,historyEntry,historyOperationKey,historyMatches} from './history.js';
import {predecessorIds,dependencyNotice,successorMoves,resolvePredecessorNumbers} from './dependencies.js';
import {renameActivityNameChanges} from './activityNames.js';
import {holidayRangeLabel} from './holidayRanges.js';
import {holidayTypes,fixedRangeLabel,expandHolidays,sortHolidays} from './nonWorkingDays.js';
import {currentUser} from './users.js';
import {calendarNameConflict,calendarRecovery} from './calendarTrash.js';
const snapshot=a=>a?structuredClone(a):null;
/** Operaciones sin conocimiento del navegador; persistencia confirmada ANTES de actualizar el Store. */
export function createPlanningService({store,repository,seed=createReferencePlanning,idFactory=defaultId,now=()=>new Date().toISOString()}={}){
 let busy=false;
 const get=()=>store.getState().planning;
 // Editan el área responsable y la persona responsable; las áreas colaboradoras solo ven.
 // El rol de página y el alcance de usuario se validan antes de cada escritura.
 const actor=()=>currentUser(get(),store.getState().ui.currentUserId);
 const assertEdit=()=>{if(!isAdministrator(store.getState().ui)||!canViewAdminPanels(actor()))throw Error('Este rol es exclusivamente de consulta.');};
 const assertCalendar=id=>{assertEdit();const calendar=get()?.calendars.find(c=>c.id===id);if(!canManageCalendar(get(),actor(),calendar))throw Error('No puedes administrar este calendario.');return calendar;};
 const assertInstitution=()=>{assertEdit();if(!canManageInstitution(actor()))throw Error('Solo el Administrador general puede gestionar categorías, días no laborables y organización.');};
 async function transaction(makeNext){
  assertEdit();if(busy)throw Error('Hay una operación en curso.');busy=true;
  try{const current=get();if(!current)throw Error('La planificación aún no está lista.');const manual=makeNext(current);assertManualParentDates(current,manual);const proposed=recalculateParentDates(manual);assertPlanningChanges(current,proposed,actor());const next=preparePeopleCatalog(proposed);validatePlanning(next);await repository.save(next);store.dispatch(planningActions.replace(next));return next;}
  finally{busy=false;}
 }
 function retireActivity(planning,before){assertParentRetirable(planning,before);return {...before,deletedAt:now()};}
 function audit(operation,type,id,before,after,extra={}){
  const actor=currentUser(get(),store.getState().ui.currentUserId);
  const parentName=id=>get().activities.find(a=>a.id===id)?.title||'Ninguna';
  const parentChange=type==='activity'&&(before?.parentId||null)!==(after?.parentId||null)?`Actividad principal: ${parentName(before?.parentId)} → ${parentName(after?.parentId)}`:null;
  const areaLabel=id=>get().areas.find(a=>a.id===id)?.name||'Institucional';
  const calendarAreaChange=type==='calendar'&&before&&after&&(before.areaId||null)!==(after.areaId||null)?'Área dueña: '+areaLabel(before.areaId)+' → '+areaLabel(after.areaId):null;
  return {...(calendarAreaChange?{calendarAreaChange}:{}),...(parentChange?{parentChange}:{}),id:idFactory(),...(type==='activity'?{activityId:id}:{}),entityType:type,entityId:id,entityName:entityName(after||before),operation,at:now(),actorId:actor.id,actorLabel:actor.name,changes:type==='activity'?changeSet(before,after):{},before:snapshot(before),after:snapshot(after),...extra};
 }
 async function saveHoliday(data={},options={},editingId=null){
   assertInstitution();return transaction(current=>{
    const impact=editingId?holidayUpdateImpact(current,editingId,data,options.year):holidayImpact(current,data,idFactory());const {before,holiday,entries,affected}=impact;
    const {tipo,recurrencia}=holiday,desde=data.desde||data.fecha,hasta=data.hasta||desde;
    if(affected.length&&tipo==='feriado'&&!options.acceptActivities){const error=Error(`Hay ${affected.length} actividades en estas fechas. Tenlo en cuenta.`);error.code='holiday-activities';throw error;}
    if(affected.length&&tipo!=='feriado'&&!(tipo==='suspension'&&['skip','reschedule'].includes(options.mode))&&!(tipo==='receso'&&options.decisions)){const error=Error('Revisa las actividades afectadas antes de guardar.');error.code='pause-decisions';error.impact=impact;throw error;}
    const updates=new Map(),activityEntries=[];
    const withHoliday={...current,almanaque:entries};
    for(const before of affected){
     const decision=tipo==='receso'?options.decisions?.[before.id]:options.mode==='reschedule'&&options.selectedIds?.includes(before.id)?'reschedule':'skip';
     if(tipo==='receso'&&!['retire','reschedule'].includes(decision))throw Error('Elige Suspender o Reprogramar para todas las actividades del receso.');
     if(decision==='skip')continue;
     const after=decision==='retire'?retireActivity(current,before):rescheduleActivity(before,impact.ranges,withHoliday,tipo);
     updates.set(before.id,after);
     activityEntries.push(audit(decision==='retire'?'retiro':'reprogramación','activity',before.id,before,after,{summary:(decision==='retire'?'Suspendida':'Reprogramada')+' por '+holidayTypes[tipo]+' «'+holiday.nombre+'» · '+impact.ranges.filter(p=>before.start<=p.end&&before.end>=p.start).map(p=>holidayRangeLabel(p.start,p.end)).join('; ')}));
    }
    const activities=current.activities.map(a=>updates.get(a.id)||a),proposed={...withHoliday,activities};
    for(const after of updates.values())if(!after.deletedAt){assertActivityAlmanac(proposed,after,{acceptHolidays:true});assertActivityConflicts(proposed,after,{allowOverlap:true});}

    assertHolidayWarnings(proposed,[...updates.values()].filter(a=>!a.deletedAt),options.acceptHolidays);
    const dates=recurrencia==='fija'?`${fixedRangeLabel(desde,hasta)} · cada año`:holidayRangeLabel(desde,hasta);
    return {...current,activities,almanaque:sortHolidays(entries),history:[...current.history,...activityEntries,audit(editingId?'ED':before?'actualización':'creación','almanac',holiday.id,before,holiday,{entityName:`${editingId?holidayTypes[tipo]:before?'Fecha agregada':holidayTypes[tipo]+' agregado'}: ${holiday.nombre} · ${dates}`})]};
   });
 }
 return {
  async initialize(){
   try{const loaded=await repository.load();const model=loaded||seed();validatePlanning(model);if(model!==loaded)await repository.save(model);store.dispatch(planningActions.hydrate(model));return model;}
   catch(error){store.dispatch(planningActions.ui({loading:false,error:`No se pudo abrir la planificación local: ${error.message}. No se sobrescribieron los datos.`}));throw error;}
  },
  getPlanning:get,
  async refresh(){
   const loaded=await repository.load();if(!loaded)return get();
   validatePlanning(loaded);store.dispatch(planningActions.replace(loaded));return loaded;
  },
  async createAnnotation(data){
   return transaction(current=>{
    if(!annotationsEnabled(store.getState().ui))throw Error('Las anotaciones son solo de administración.');
    const actor=currentUser(current,store.getState().ui.currentUserId);
    const after=makeAnnotation(current,actor,data,{id:idFactory(),now:now(),calendarIds:selectedCalendarIds(store.getState().ui)});
    return {...current,annotations:[...current.annotations,after],history:[...current.history,audit('CR','annotation',after.id,null,after,{entityLabel:annotationTypes[after.type]})]};
   });
  },
  async editAnnotation(id,patch){
   return transaction(current=>{
    if(!annotationsEnabled(store.getState().ui))throw Error('Las anotaciones son solo de administración.');
    const {before,after}=changeAnnotation(current,currentUser(current,store.getState().ui.currentUserId),id,patch,now());
    if(before.content===after.content&&before.end===after.end)return current;
    return {...current,annotations:current.annotations.map(a=>a.id===id?after:a),history:[...current.history,audit('ED','annotation',id,before,after,{entityLabel:annotationTypes[after.type]})]};
   });
  },
  async moveAnnotation(id,start){
   return transaction(current=>{
    if(!annotationsEnabled(store.getState().ui))throw Error('Las anotaciones son solo de administración.');
    const {before,after}=shiftAnnotation(current,currentUser(current,store.getState().ui.currentUserId),id,start,now());
    if(before.start===after.start)return current;
    return {...current,annotations:current.annotations.map(a=>a.id===id?after:a),history:[...current.history,audit('ED','annotation',id,before,after,{entityLabel:annotationTypes[after.type]})]};
   });
  },
  async deleteAnnotation(id){
   return transaction(current=>{
    if(!annotationsEnabled(store.getState().ui))throw Error('Las anotaciones son solo de administración.');
    const before=current.annotations.find(a=>a.id===id);
    if(!canDeleteAnnotation(current,currentUser(current,store.getState().ui.currentUserId),before))throw Error('No puedes eliminar esta anotación.');
    return {...current,annotations:current.annotations.filter(a=>a.id!==id),history:[...current.history,audit('EL','annotation',id,before,null,{entityLabel:annotationTypes[before.type]})]};
   });
  },
  previewHoliday(data){assertInstitution();return holidayImpact(get(),data);},
  async addHoliday(data={},options={}){return saveHoliday(data,options);},
  async updateHoliday(id,data={},options={}){assertInstitution();if(!id)throw Error('Día no laborable no encontrado.');return saveHoliday(data,options,id);},
  async removeHoliday(id,{year=null}={}){
   assertInstitution();return transaction(current=>{
    const key=/^\d{4}-\d{2}-\d{2}$/.test(id)?expandHolidays(current.almanaque,id,id)[0]?.recordId:id;
    const before=current.almanaque.find(h=>h.id===key);if(!before)throw Error('Fecha no encontrada en el almanaque.');
    let after=null;
    if(year!==null){
     if(before.recurrencia!=='variable'||!before.fechas.some(range=>range.desde.slice(0,4)===String(year)))throw Error('Fecha del año no encontrada.');
     const fechas=before.fechas.filter(range=>range.desde.slice(0,4)!==String(year));if(fechas.length)after={...before,fechas};
    }
    return {...current,almanaque:sortHolidays([...current.almanaque.filter(h=>h.id!==key),...(after?[after]:[])]),history:[...current.history,audit(after?'actualización':'retiro','almanac',key,before,after,{entityName:`${year!==null?'Fecha quitada':'Día no laborable quitado'}: ${before.nombre}${year!==null?' · '+year:''}`})]};
   });
  },
  /** Solo cambia la asociación; no concede edición sobre el contenido. */
  async associateActivities(calendarId,ids,{remove=false}={}){
   return transaction(current=>{
    const calendar=current.calendars.find(c=>c.id===calendarId&&!c.deletedAt);
    if(!calendar)throw Error('Elige un calendario vigente.');
    if(!Array.isArray(ids)||!ids.length)throw Error('Marca al menos una actividad.');
    const chosen=[...new Set(ids)].map(id=>current.activities.find(a=>a.id===id&&!a.deletedAt));
    if(chosen.some(a=>!a||!canViewActivity(a,current,store.getState().ui.role)))throw Error('Actividad no disponible.');
    if(chosen.some(a=>!canAssociateActivity(current,actor(),a,calendar)))throw Error('No puedes modificar asociaciones fuera de tu alcance.');
    const updates=new Map(),entries=[];
    for(const before of chosen){
     const links=Array.isArray(before.calendarIds)?before.calendarIds:current.calendars.filter(c=>belongsToCalendar(before,c.id,current)).map(c=>c.id);
     if(remove?!links.includes(calendarId):links.includes(calendarId))continue;
     const after={...before,calendarIds:remove?links.filter(id=>id!==calendarId):[...links,calendarId]};
     updates.set(after.id,after);entries.push(audit('actualización','activity',after.id,before,after));
    }
    if(!updates.size)return current;
    return {...current,activities:current.activities.map(a=>updates.get(a.id)||a),history:[...current.history,...entries]};
   });
  },
  async shareCalendar(sourceId,name,data={}){
   assertEdit();if(!canCreateCalendar(get(),actor()))throw Error('No puedes crear calendarios.');return transaction(current=>{
    const source=current.calendars.find(c=>c.id===sourceId&&!c.deletedAt);
    if(!source)throw Error('Calendario no encontrado.');
    name=String(name||'').trim();
    if(!name||name.length>120)throw Error('Indica el nombre del calendario (máximo 120 caracteres).');
    if(calendarNameConflict(planningSeenBy(current,actor()),name))throw Error('Ya existe un calendario con ese nombre.');
    const ownership=calendarOwnership(current,actor(),data),calendar={...ownership,authorId:actor().id,authorName:actor().name,createdAt:now(),id:idFactory(),name,group:source.group,type:source.type,start:source.start,end:source.end,status:'borrador',deletedAt:null,created:true,activityIds:[]},entries=[];
    const activities=current.activities.map(before=>{
     if(before.deletedAt||!belongsToCalendar(before,sourceId,current))return before;
     const links=Array.isArray(before.calendarIds)?before.calendarIds:current.calendars.filter(c=>belongsToCalendar(before,c.id,current)).map(c=>c.id);
     const after={...before,calendarIds:[...new Set([...links,calendar.id])]};calendar.activityIds.push(before.id);entries.push(audit('actualización','activity',before.id,before,after));return after;
    });
    return {...current,calendars:[...current.calendars,calendar],activities,history:[...current.history,audit('creación','calendar',calendar.id,null,calendar),...entries]};
   });
  },
  async saveActivityTemplate(activityId){
   return transaction(current=>{const t=makeActivityTemplate(current.activities.find(a=>a.id===activityId),idFactory());const templates=current.activityTemplates||[];const signature=x=>JSON.stringify(Object.fromEntries(Object.entries(x).filter(([key])=>key!=='id')));if(templates.some(item=>signature(item)===signature(t)))throw Error('Esta plantilla ya existe.');return {...current,activityTemplates:[...templates,t]};});
  },
  async removeActivityTemplate(id){
   return transaction(current=>({...current,activityTemplates:(current.activityTemplates||[]).filter(t=>t.id!==id)}));
  },
  async saveActivity(payload,{operation='actualización',allowOverlap=false,acceptHolidays=false}={}){
   return transaction(current=>{
    if(typeof payload.title!=='string'||!payload.title.trim())throw Error('El nombre de la actividad es obligatorio (máximo 120 caracteres).');
    const found=payload.id?current.activities.find(a=>a.id===payload.id):null;

    if(payload.id&&!found)throw Error('La actividad que intentas editar no existe.');
    const links=Object.hasOwn(payload,'predecessorIds')||Object.hasOwn(payload,'predecessorId')?predecessorIds(payload):predecessorIds(found);
    const activity={...found,...payload,category:payload.category===undefined?found?.category??null:payload.category,id:found?.id||idFactory(),activityNumber:found?.activityNumber||current.meta.nextActivityNumber,predecessorIds:Array.isArray(links)?[...links]:links,collaboratorAreaIds:Object.hasOwn(payload,'collaboratorAreaIds')?payload.collaboratorAreaIds:found?.collaboratorAreaIds||[],deletedAt:null};
    if(found&&Array.isArray(links)&&Array.isArray(activity.acceptedOverlapIds)){const removed=predecessorIds(found).filter(id=>!links.includes(id));activity.acceptedOverlapIds=activity.acceptedOverlapIds.filter(id=>!removed.includes(id)||!(found.acceptedOverlapIds||[]).includes(id));}
    delete activity.predecessorId;delete activity.areaIds;
    // Los vínculos antiguos se conservan únicamente en los registros de referencia;
    // no se crean ni se guardan asociaciones al registrar o modificar actividades.
    delete activity.periodId;
    if(found?.deletedAt)throw Error('No puedes editar una actividad retirada.');
    if(!isCalendarAssociationChange(current,current,actor(),found,activity))assertEditableActivities(current,actor(),[found,activity]);
    validateActivity(activity,current);
    if((!found||found.category!==activity.category)&&!categoryIsActive(current,activity.category))throw Error('La categoría está inactiva. Selecciona otra categoría.');
    // R22 reemplaza el guardado opcional: toda escritura de actividad exige persona responsable.
    validatePeopleSelection(activity,current,{required:true});
    // Una actividad puede quedar sin categoría.
    assertNoRecess(current,activity);
    const identity=activityIdentity(activity);
    // Las coincidencias importadas se mantienen; una escritura no puede añadir otra.
    if(!found||activityIdentity(found)!==identity)assertActivityConflicts(current,activity,{role:store.getState().ui.role,allowOverlap});
    assertActivityAlmanac(current,activity,{acceptHolidays});
    const op=found?operation:'creación';
    return {...current,meta:{...current.meta,nextActivityNumber:found?current.meta.nextActivityNumber:activity.activityNumber+1},activities:found?current.activities.map(a=>a.id===activity.id?activity:a):[...current.activities,activity],history:[...current.history,audit(op,'activity',activity.id,found,activity)]};
   });
  },
  async renameActivityName(category,oldTitle,title){
   return transaction(current=>{
    const batch=renameActivityNameChanges(current,category,oldTitle,title);
    assertEditableActivities(current,actor(),batch.map(m=>m.before));
    if(!batch.length)return current;
    for(const {after} of batch)assertActivityConflicts(current,after,{role:store.getState().ui.role});
    const updates=new Map(batch.map(change=>[change.entityId,change.after])),first=batch[0];
    return {...current,activities:current.activities.map(a=>updates.get(a.id)||a),history:[...current.history,audit('renombrar','activity',first.entityId,first.before,first.after,{entityName:`Renombrar · ${title.trim()} · ${batch.length} ${batch.length===1?'fecha':'fechas'}`,batch:snapshot(batch)})]};
   });
  },
  async moveActivity(id,newStart,options={}){
   const found=get()?.activities.find(a=>a.id===id&&!a.deletedAt);if(!found)throw Error('Actividad no encontrada.');
   parseDate(newStart);
   const days=Math.round((parseDate(newStart)-parseDate(found.start))/86400000);
   return this.saveActivity({...found,start:newStart,end:addDays(found.end,days)},{...options,operation:'reprogramación'});
  },
  getSuccessorMoves(id){assertEdit();return successorMoves(get(),id);},
  async savePredecessors(id,text){
   return transaction(current=>{
    const before=current.activities.find(a=>a.id===id&&!a.deletedAt);if(!before)throw Error('Actividad no encontrada.');
    const after={...before,predecessorIds:resolvePredecessorNumbers(text,current,predecessorIds(before))};if(before.acceptedOverlapIds)after.acceptedOverlapIds=before.acceptedOverlapIds.filter(id=>after.predecessorIds.includes(id));validateActivity(after,current);
    if(JSON.stringify(predecessorIds(before))===JSON.stringify(after.predecessorIds))return current;
    return {...current,activities:current.activities.map(a=>a.id===id?after:a),history:[...current.history,audit('actualización','activity',id,before,after)]};
   });
  },
  async linkActivities(ids,{unlink=false}={}){
   return transaction(current=>{
    if(!Array.isArray(ids)||new Set(ids).size<2)throw Error('Marca al menos dos actividades.');
    const selected=[...new Set(ids)].map(id=>{
     const a=current.activities.find(a=>a.id===id&&!a.deletedAt);if(!a)throw Error('Actividad no encontrada.');return a;
    }).sort((a,b)=>a.start.localeCompare(b.start)||a.activityNumber-b.activityNumber);
    const selectedIds=new Set(selected.map(a=>a.id)),updates=new Map(),batch=[];
    for(let i=0;i<selected.length;i++){
     const before=selected[i],parents=predecessorIds(before);
     const links=unlink?parents.filter(id=>!selectedIds.has(id)):i?[...new Set([...parents,selected[i-1].id])]:parents;
     if(JSON.stringify(links)===JSON.stringify(parents))continue;
     const after={...before,predecessorIds:links};if(before.acceptedOverlapIds)after.acceptedOverlapIds=before.acceptedOverlapIds.filter(id=>links.includes(id));updates.set(after.id,after);batch.push({entityId:after.id,before:snapshot(before),after:snapshot(after)});
    }
    if(!batch.length)return current;
    const first=batch[0],label=unlink?'Desvincular':'Vincular';
    return {...current,activities:current.activities.map(a=>updates.get(a.id)||a),history:[...current.history,audit(unlink?'desvincular':'vincular','activity',first.entityId,first.before,first.after,{entityName:`${label} · ${batch.length} ${batch.length===1?'actividad':'actividades'}`,batch})]};
   });
  },
  async acceptDependencyOverlap(id,predecessorId){
   return transaction(current=>{
    const before=current.activities.find(a=>a.id===id&&!a.deletedAt),parent=current.activities.find(a=>a.id===predecessorId&&!a.deletedAt);
    if(!before||!predecessorIds(before).includes(predecessorId)||!dependencyNotice(before,parent))throw Error('Este vínculo no tiene un cruce pendiente.');
    assertEditableActivities(current,actor(),[before]);
    const after={...before,acceptedOverlapIds:[...(before.acceptedOverlapIds||[]),predecessorId]};
    return {...current,activities:current.activities.map(a=>a.id===id?after:a),history:[...current.history,audit('actualización','activity',id,before,after,{summary:'Dejar así: cruce aceptado con '+parent.title})]};
   });
  },
  async unlinkDependency(id,predecessorId){
   return transaction(current=>{
    const before=current.activities.find(a=>a.id===id&&!a.deletedAt);if(!before||!predecessorIds(before).includes(predecessorId))throw Error('Vínculo no encontrado.');
    assertEditableActivities(current,actor(),[before]);
    const after={...before,predecessorIds:predecessorIds(before).filter(p=>p!==predecessorId)};
    if(before.acceptedOverlapIds)after.acceptedOverlapIds=before.acceptedOverlapIds.filter(p=>p!==predecessorId);
    return {...current,activities:current.activities.map(a=>a.id===id?after:a),history:[...current.history,audit('desvincular','activity',id,before,after)]};
   });
  },
  async moveSuccessors(id,{acceptHolidays=false}={}){
   return transaction(current=>{
    const moves=successorMoves(current,id);if(!moves.length)return current;
    assertEditableActivities(current,actor(),moves.flatMap(m=>[m.before,m.after]));
    for(const move of moves)assertActivityAlmanac(current,move.after,{acceptHolidays:true});
    assertHolidayWarnings(current,moves.map(m=>m.after),acceptHolidays);
    const updates=new Map(moves.map(m=>[m.after.id,m.after]));
    const first=moves[0];
    const entry=audit('mover sucesoras','activity',first.after.id,first.before,first.after,{entityName:`Mover sucesoras · ${moves.length} actividades`,batch:moves.map(m=>({entityId:m.after.id,before:snapshot(m.before),after:snapshot(m.after)}))});
    return {...current,activities:current.activities.map(a=>updates.get(a.id)||a),history:[...current.history,entry]};
   });
  },
  async deleteActivity(id){
   return transaction(current=>{
    const found=current.activities.find(a=>a.id===id&&!a.deletedAt);if(!found)throw Error('Actividad no encontrada.');
    const updated=retireActivity(current,found);
    return {...current,activities:current.activities.map(a=>a.id===id?updated:a),history:[...current.history,audit('retiro','activity',id,found,updated)]};
   });
  },
  async createPeriod(data){
   assertInstitution();return transaction(current=>{
    const p={id:idFactory(),code:String(data.code||'').trim().toUpperCase(),name:String(data.name||'').trim(),type:data.type||'academic',start:data.start,end:data.end,provisional:true,rangeBasis:'configurado por operador local; pendiente de validación institucional'};
    validatePeriod(p,current.periods);
    return {...current,periods:[...current.periods,p],history:[...current.history,audit('creación','period',p.id,null,p)]};
   });
  },
  async createCalendar(data){return this.saveCalendar(data);},
  async saveCalendar(data){
   assertEdit();if(!canCreateCalendar(get(),actor()))throw Error('No puedes crear calendarios.');return transaction(current=>{
    const found=data.id?current.calendars.find(c=>c.id===data.id&&!c.deletedAt):null;
    if(data.id&&!found)throw Error('Calendario no encontrado.');
    const name=String(data.name||'').trim(),group=String(data.group||'').trim();
    if(!name||name.length>120)throw Error('Indica el nombre del calendario (máximo 120 caracteres).');
    if(!group||group.length>70)throw Error('Indica un grupo (máximo 70 caracteres).');
    if(!['academic','administrative'].includes(data.type))throw Error('Selecciona un tipo de calendario válido.');
    if(calendarNameConflict(planningSeenBy(current,actor()),name,found?.id))throw Error('Ya existe un calendario con ese nombre.')/* R49: solo contra lo que ve el usuario */;
    parseDate(data.start);parseDate(data.end);
    if(data.end<data.start)throw Error('La fecha final no puede ser anterior al inicio.');
    const existingGroup=current.calendars.find(c=>!c.deletedAt&&activityNameKey(c.group)===activityNameKey(group))?.group;
    const ownership=calendarOwnership(current,actor(),data,found);
    const calendar={...found,...ownership,...(!found?{authorId:actor().id,authorName:actor().name,createdAt:now()}:{}),id:found?.id||idFactory(),name,group:existingGroup||group,type:data.type,start:data.start,end:data.end,status:found?calendarStatus(found):'borrador',deletedAt:null,...(!found?{created:true,activityIds:[]}: {})};
    const calendars=found?current.calendars.map(c=>{
     if(c.id===found.id)return calendar;
     if(c.parentId===found.id&&(found.areaId||null)!==(calendar.areaId||null)&&c.parentAuthorization?.rank!=='administrador-general'&&!c.parentAuthorization?.areaIds?.includes(calendar.areaId)){
      if(!canManageCalendar(current,actor(),c))throw Error('El cambio de área requiere administrar también los calendarios hijos.');
      return {...c,parentAuthorization:{actorId:actor().id,rank:actor().rank,areaIds:calendarOwnerAreaIds(current,actor())}};
     }return c;
    }):[...current.calendars,calendar];
    return {...current,calendars,history:[...current.history,audit(found?'actualización':'creación','calendar',calendar.id,found,calendar)]};
   });
  },
  /** Una transacción: calendario, actividades nuevas y sus registros de auditoría. */
  async replicateCalendar(sourceId,data){
   assertEdit();if(!canCreateCalendar(get(),actor()))throw Error('No puedes crear calendarios.');return transaction(current=>{
    const ownership=calendarOwnership(current,actor(),data);
    const replica=buildCalendarReplica(current,sourceId,data,idFactory,actor()),{calendar,activities,source}=replica;
    Object.assign(calendar,ownership,{authorId:actor().id,authorName:actor().name,createdAt:now()});
    const recessCopies=activities.filter(a=>activityRecesses(current,a).length);
    const recessWarning=recessCopies.length?' · '+recessCopies.length+' actividades en receso: '+recessCopies.map(a=>a.title).join(', '):'';
    const operationId=idFactory();
    const entries=[audit('replicación','calendar',calendar.id,null,calendar,{operationId,sourceCalendarId:source.id,sourceCalendarName:source.name,entityName:calendar.name+' · '+replicationResult(replica)+recessWarning}),...activities.map(a=>audit('creación','activity',a.id,null,a,{operationId,sourceCalendarId:source.id,sourceCalendarName:source.name}))];
    return {...current,calendars:[...current.calendars,calendar],activities:[...current.activities,...activities],meta:{...current.meta,nextActivityNumber:replica.nextActivityNumber},history:[...current.history,...entries]};
   });
  },
  /** Publicar pide para quién es: type ('academic' = todos, 'administrative' = solo administración). Sin type se conserva. */
  async publishCalendar(id,type=null){
   assertCalendar(id);return transaction(current=>{
    const before=current.calendars.find(calendar=>calendar.id===id&&!calendar.deletedAt);
    if(!before)throw Error('Calendario no encontrado.');
    if(calendarStatus(before)!=='borrador')throw Error('El calendario ya está publicado.');
    if(calendarNameConflict(planningSeenBy(current,actor()),before.name,before.id))throw Error('Ya existe un calendario con ese nombre.')/* R49: se revisa de nuevo al publicar */;
    if(type!==null&&!['academic','administrative'].includes(type))throw Error('Selecciona para quién es el calendario.');
    const after={...before,status:'publicado',...(type?{type}:{})};
    return {...current,calendars:current.calendars.map(calendar=>calendar.id===id?after:calendar),history:[...current.history,audit('publicación','calendar',id,before,after)]};
   });
  },
  /** Volver a Borrador: deja de verse para alumnos y público; la visibilidad elegida se conserva. */
  async unpublishCalendar(id){
   assertCalendar(id);return transaction(current=>{
    const before=current.calendars.find(calendar=>calendar.id===id&&!calendar.deletedAt);
    if(!before)throw Error('Calendario no encontrado.');
    if(calendarStatus(before)==='borrador')throw Error('El calendario ya está en borrador.');
    const after={...before,status:'borrador'};
    return {...current,calendars:current.calendars.map(calendar=>calendar.id===id?after:calendar),history:[...current.history,audit('vuelta a borrador','calendar',id,before,after)]};
   });
  },
  async deleteCalendar(id){
   assertCalendar(id);return transaction(current=>{
    const found=current.calendars.find(c=>c.id===id&&!c.deletedAt);if(!found)throw Error('Calendario no encontrado.');
    const after={...found,deletedAt:now()};
    return {...current,calendars:current.calendars.map(c=>c.id===id?after:c),history:[...current.history,audit('retiro','calendar',id,found,after)]};
   });
  },
  // R46.9 (10/12/2026): «Limpiar papelera» elimina definitivamente los calendarios retirados que el usuario administra.
  // Quedan marcados (purgedAt) para que el Historial los siga nombrando; no se recuperan y liberan su nombre.
  async emptyCalendarTrash(){
   assertEdit();return transaction(current=>{
    const user=actor(),at=now(),targets=current.calendars.filter(c=>c.deletedAt&&!c.purgedAt&&canManageCalendar(current,user,c));
    if(!targets.length)throw Error('La papelera está vacía.');
    const ids=new Set(targets.map(c=>c.id)),after=new Map(targets.map(c=>[c.id,{...c,purgedAt:at}]));
    return {...current,calendars:current.calendars.map(c=>after.get(c.id)||c),history:[...current.history,...targets.map(c=>audit('EL','calendar',c.id,c,after.get(c.id)))]};
   });
  },
  async recoverCalendar(id,name){
   assertCalendar(id);return transaction(current=>{
    const {before,after}=calendarRecovery(planningSeenBy(current,actor()),id,name)/* R49: nombre solo contra lo que ve el usuario */;
    return {...current,calendars:current.calendars.map(calendar=>calendar.id===id?after:calendar),history:[...current.history,audit('RS','calendar',id,before,after)]};
   });
  },
  async addArea({name,directionId}){
   assertInstitution();return transaction(current=>{
    if(!current.directions.some(d=>d.id===directionId))throw Error('Selecciona una dirección.');
    if(!String(name||'').trim()||name.length>70)throw Error('Indica un nombre de área válido.');
    if(current.areas.some(a=>a.directionId===directionId&&a.name.toLowerCase()===name.trim().toLowerCase()))throw Error('Esa área ya está registrada en la dirección.');
    const area={id:idFactory(),name:name.trim(),directionId,provisional:true};
    return {...current,areas:[...current.areas,area],history:[...current.history,audit('creación','area',area.id,null,area)]};
   });
  },
  async addCategory({name,color}){
   assertInstitution();return transaction(current=>{
    const normalized=String(name||'').trim();if(!normalized||normalized.length>70)throw Error('Indica un nombre de categoría válido.');
    if(!/^#[0-9a-fA-F]{6}$/.test(color))throw Error('Selecciona un color válido.');
    const compare=value=>String(value||'').trim().toLocaleLowerCase('es');
    if([...Object.entries(activityCategories).filter(([id])=>!id.startsWith('custom-')).map(([,c])=>c.label),...current.categories.map(c=>c.label)].some(label=>compare(label)===compare(normalized)))throw Error('Ya existe una categoría con ese nombre.');
    const id=`custom-${idFactory()}`;
    const category={id,label:normalized,color};
    return {...current,categories:[...current.categories,category],history:[...current.history,audit('creación','category',id,null,category)]};
   });
  },
  async setCategoryActive(id,active){
   assertInstitution();return transaction(current=>{
    if(typeof active!=='boolean'||id==='sin_clasificar')throw Error('No se puede cambiar el estado de esta categoría.');
    const before=categoryRecords(current).find(c=>c.id===id);
    if(!before)throw Error('Categoría no encontrada.');
    if(before.active===active)return current;
    const after={...before,active};
    const activityChanges=active?[]:current.activities.filter(a=>a.category===id).map(a=>({entityId:a.id,before:snapshot(a),after:{...snapshot(a),category:null}}));
    const changed=new Map(activityChanges.map(m=>[m.entityId,m.after]));
    return {...current,categories:[...current.categories.filter(c=>c.id!==id),after],activities:current.activities.map(a=>changed.get(a.id)||a),history:[...current.history,audit(active?'activación':'desactivación','category',id,before,after,{activityChanges})]};
   });
  },
  getHistory(activityId=null,{calendarId=null,operation=null,search=''}={}){
   assertEdit();
   const planning=get(),state=store.getState().ui,actor=currentUser(planning,state.currentUserId);
   return planning.history.filter(entry=>entry.entityType!=='annotation'||annotationsEnabled(state)&&canViewAnnotation(planning,actor,entry.after||entry.before)).map(entry=>historyEntry(entry,planning)).filter(entry=>!activityId||(entry.entityType==='activity'&&(entry.entityId===activityId||entry.batch?.some(m=>m.entityId===activityId)))||entry.activityChanges?.some(m=>m.entityId===activityId)).map(entry=>{
    const values=[entry.before,entry.after,...(entry.batch||[]).flatMap(m=>[m.before,m.after]),...(entry.activityChanges||[]).flatMap(m=>[m.before,m.after])].filter(Boolean);
    const calendarIds=entry.entityType==='annotation'?[...new Set(values.map(v=>v.calendarId).filter(Boolean))]:entry.entityType==='calendar'?[entry.entityId]:(entry.entityType==='activity'||entry.activityChanges?.length)?[...new Set(values.flatMap(v=>v.calendarIds||planning.calendars.filter(c=>c.activityIds?.includes(v.id)).map(c=>c.id)))]:[];
    const calendarNames=calendarIds.map(id=>planning.calendars.find(c=>c.id===id)?.name|| (entry.entityType==='calendar'?entry.entityName:id));
    const areaName=id=>get().areas.find(a=>a.id===id)?.name||id||'Ninguna';const areaChanges=[];
 if(entry.changes?.responsibleAreaId){const c=entry.changes.responsibleAreaId;areaChanges.push('Área responsable: '+areaName(c.from)+' → '+areaName(c.to));}
 if(entry.changes?.collaboratorAreaIds){const c=entry.changes.collaboratorAreaIds,from=c.from||[],to=c.to||[];areaChanges.push('Áreas colaboradoras: '+[...to.filter(id=>!from.includes(id)).map(id=>'+ '+areaName(id)),...from.filter(id=>!to.includes(id)).map(id=>'− '+areaName(id))].join(', '));}
 return {...entry,calendarIds,calendarNames,areaChanges};
   }).filter(e=>(!calendarId||e.calendarIds.includes(calendarId))&&(!operation||historyOperationKey(e.operation)===historyOperationKey(operation))&&historyMatches(e,search)).reverse();
  },
  canEdit:activity=>{try{assertEdit();return activity?canEditActivity(get(),actor(),activity):editableAreaIds(get(),actor()).length>0;}catch{return false;}}
 };
}
