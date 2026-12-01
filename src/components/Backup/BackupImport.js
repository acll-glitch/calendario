import {createDockablePanel} from '../shared/DockablePanel.js';
import {maxBackupBytes} from '../../domain/backupImport.js';
import {escapeHtml as html} from '../../utils/dom.js';
export function createBackupImport({element,store,eventBus,calendarService,exportService,categoryService,Offcanvas}){
  let panel,controller,off,prepared=null,request=0;
  const status=message=>{const node=panel.body().querySelector('[data-import-status]');node.textContent=message;node.hidden=!message;};
  return {
    mount(){
      panel=createDockablePanel({element,store,Offcanvas,id:'backup',title:'Importar respaldo JSON'});panel.mount();controller=new AbortController();
      panel.body().innerHTML='<p class="small">Selecciona un respaldo generado con «Respaldo JSON». Primero se validará el archivo.</p><label class="form-label" for="backup-file">Archivo de respaldo</label><input id="backup-file" type="file" class="form-control" accept=".json,application/json"><div class="alert alert-info small mt-3" role="status" data-import-status hidden></div><div data-import-preview></div><button class="btn btn-outline-success mt-3" type="button" data-current-backup>Descargar respaldo actual</button><button class="btn btn-success mt-3" type="button" data-apply-import disabled>Importar y reemplazar</button>';
      const body=panel.body(),apply=body.querySelector('[data-apply-import]'),preview=body.querySelector('[data-import-preview]');
      body.querySelector('input').addEventListener('change',async event=>{
        const current=++request,file=event.target.files[0];prepared=null;apply.disabled=true;preview.replaceChildren();status('');if(!file)return;
        try{
          if(file.size>maxBackupBytes)throw Error('El respaldo debe ocupar como máximo 10 MB.');
          const text=await file.text();if(current!==request)return;
          prepared=calendarService.previewBackup(text);
          preview.innerHTML=`<h3 class="fs-6 mt-3">Respaldo validado</h3><p class="small">${prepared.calendarCount} calendarios · ${prepared.activityCount} eventos${prepared.periodDefinitions?` · ${prepared.periodDefinitions.length} periodos · ${prepared.customAreas.length} áreas adicionales`:''}</p><ul class="small import-calendar-list">${prepared.calendars.map(c=>`<li>${html(c.title)} (${c.activities.length} eventos)</li>`).join('')}</ul><p class="small text-danger">Reemplazará los ${store.getState().calendars.length} calendarios de este navegador. No se combinarán los datos. Antes de continuar se descargará automáticamente un respaldo de los datos actuales.</p>`;apply.disabled=false;
        }catch(error){if(current===request)status(error.message);}
      },{signal:controller.signal});
      body.querySelector('[data-current-backup]').addEventListener('click',()=>exportService.backup(store.getState().calendars,categoryService?.list?.()||[],store.getState().periodDefinitions,store.getState().customAreas),{signal:controller.signal});
      apply.addEventListener('click',()=>{
        if(!prepared)return;apply.disabled=true;
        try{
          exportService.backup(store.getState().calendars,categoryService?.list?.()||[],store.getState().periodDefinitions,store.getState().customAreas);
          calendarService.importBackup(prepared.calendars,prepared.categories,prepared.periodDefinitions,prepared.customAreas);prepared=null;preview.replaceChildren();body.querySelector('input').value='';
          status('Respaldo importado y guardado. Ya puedes consultar los calendarios.');
        }catch(error){status(error.message);apply.disabled=false;}
      },{signal:controller.signal});
      off=eventBus.on('backup:import',()=>panel.show());
    },
    destroy(){request++;off?.();controller?.abort();panel?.destroy();},
  };
}
