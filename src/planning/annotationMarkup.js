import {escapeHtml as esc} from '../utils/dom.js';

export const annotationTitle=a=>`${a.type==='MA'?'Marca':'Nota'} · ${a.content} · ${a.authorName}`;
/** Una nota visible por día; los tramos contiguos conservan su identidad y se cortan por semana. */
export function noteWeekSegments(days,annotations){
 const notes=annotations.filter(a=>a.type==='NO').sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
 const segments=[],overflow=[];
 days.forEach((day,column)=>{
  if(!day)return;
  const matches=notes.filter(a=>a.start<=day&&a.end>=day),note=matches[0];
  if(matches.length>1)overflow.push({day,column,count:matches.length-1});
  if(!note)return;
  const previous=segments.at(-1);
  if(previous?.annotation.id===note.id&&previous.endColumn===column-1){previous.endColumn=column;previous.end=day;}
  else segments.push({annotation:note,start:day,end:day,startColumn:column,endColumn:column});
 });
 return {segments,overflow};
}
export function markFlags(day,column,annotations){
 const marks=annotations.filter(a=>a.type==='MA'&&a.start===day);
 if(!marks.length)return '';
 return `<div class="d-flex justify-content-end align-self-start ms-auto position-relative z-2 gap-1 me-1" style="grid-column:${column+2};grid-row:1">${marks.map(a=>`<button type="button" class="btn btn-sm btn-link p-0 text-primary" data-annotation-id="${esc(a.id)}" title="${esc(annotationTitle(a))}" aria-label="${esc(annotationTitle(a))}"><i class="bi bi-flag-fill" aria-hidden="true"></i></button>`).join('')}</div>`;
}
export function noteBands(days,annotations,row){
 const {segments,overflow}=noteWeekSegments(days,annotations);
 return segments.map(({annotation:a,startColumn,endColumn,end})=>`<button type="button" class="event-band pe-3 bg-warning-subtle text-body border border-warning d-flex align-items-center gap-1 rounded" data-annotation-id="${esc(a.id)}" style="grid-column:${startColumn+2}/${endColumn+3};grid-row:${row}" title="${esc(annotationTitle(a))}" aria-label="${esc(annotationTitle(a))}"><i class="bi bi-sticky flex-shrink-0" aria-hidden="true"></i><span class="text-truncate">${esc(a.content)}</span>${a.canEdit&&end===a.end?`<span class="position-absolute end-0 top-0 h-100 border-start border-warning px-0 bg-warning-subtle" data-annotation-resize="${esc(a.id)}" title="Alargar nota"><i class="bi bi-grip-vertical" aria-hidden="true"></i></span>`:''}</button>`).join('')+overflow.map(({day,column,count})=>`<button type="button" class="btn btn-sm btn-warning rounded-pill py-0 px-1 align-self-start ms-auto position-relative z-3" data-annotations-day="${day}" style="grid-column:${column+2};grid-row:${row}" aria-label="Ver ${count+1} notas del día">+${count}</button>`).join('');
}
export function annotationPreview(notes){
 return notes.map(a=>`<span class="d-flex align-items-start gap-1 bg-warning-subtle text-body rounded p-1"><i class="bi bi-sticky" aria-hidden="true"></i><span>${esc(a.content)}</span></span>`).join('');
}
