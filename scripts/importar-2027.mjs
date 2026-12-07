// Importa el Excel del calendario 2027 a datos limpios, sin inventar nada.
// Fuente vigente desde el 07/12/2026: «Calendario Academico 2027.xls Aprobado Tere.xls.xlsx»
// (reemplaza a «Calendario Academico 2027 v2.xlsx»; agrega la hoja de PES).
// Uso: node scripts/importar-2027.mjs "<ruta del xlsx>" [--check]
//   Escribe src/data/calendario-2027.json y revision-2027.md (con --check solo muestra el resumen).
//
// Reglas acordadas con el usuario (03/12/2026):
// - Solo entra lo que tiene fecha o rango. Las tablas de pagos sin fecha se omiten.
// - Los días se clasifican por el color de la leyenda de su hoja (relleno y patrón).
// - Se ignoran las celdas pintadas de blanco (calendarios «limpiados») y las letras sueltas de los márgenes.
// - Los colores que no están en la leyenda no son actividades. El morado #5f497a corresponde a notas, que irán en otra tabla.
// - Los feriados van al almanaque, no a las actividades.
// - Los días seguidos de una misma actividad forman un rango; se saltan fines de semana sin pintar y feriados.
// - No se completa nada: lo que falta (bienvenida, pagos de abril, cuotas) lo agrega la institución.
// - PES (07/12/2026): las clases son solo los sábados, cada uno pintado aparte. Cada sábado es una
//   actividad hija de «Dictado de clases 2027-I (sábados)» o «… 2027-II»: un salto de más de 14 días
//   entre sábados abre el semestre siguiente. El padre lo crea el modelo (sourceActivityParents.js).
//   Cada sábado se llama «Dictado de clases PES» para no chocar (freno a copias, ronda 41) con el
//   «Dictado de clases» de los semestres de los otros calendarios.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename} from 'node:path';
import {readXlsx,excelDate} from './read-xlsx.mjs';

const SHEETS={
 '2027 REG Marzo y Agosto':{id:'reg-2027',name:'Regulares 2027',group:'Regulares'},
 'ING MARZO':{id:'ing-marzo-2027',name:'Ingresantes marzo 2027',group:'Ingresantes'},
 '27-I ABRIL':{id:'ing-abril-2027',name:'Ingresantes abril 2027',group:'Ingresantes'},
 '2027-II ING AGOSTO':{id:'ing-agosto-2027',name:'Ingresantes agosto 2027',group:'Ingresantes'},
 'PES 2027-1 Y 2027-2':{id:'pes-2027',name:'PES 2027',group:'Titulación',saturdayClasses:true},
 '27-3 OCTUBRE':{id:'ing-octubre-2027',name:'Ingresantes octubre 2027 (2027-III)',group:'Ingresantes'},
};
// Categoría por etiqueta de la leyenda; en la sección de recuperación cambian de nombre.
const CATEGORY={
 'Pagos':['pago','Pagos'],
 'Cierre proceso de admisión':['admision','Cierre del proceso de admisión'],
 'Matrículas':['matricula','Matrículas'],
 'Revisión de grupos a cerrar':['matricula','Revisión de grupos a cerrar'],
 'Modificatoria de matrícula':['modificatoria','Modificatoria de matrícula'],
 'Bienvenida a alumnos':['bienvenida','Bienvenida a alumnos'],
 'Dictado de clases':['clases','Dictado de clases'],
 'Vencimiento de cuotas':['pago','Vencimiento de cuotas'],
 'Feriados':['feriado','Feriado'],
 'Registro de permanentes':['registro','Registro de permanentes'],
 'Consolidado periodo académico':['cierre','Consolidado del periodo académico'],
};
const RECOVERY={'Matrícula':['matricula','Matrícula de recuperación'],'Exámenes':['evaluacion','Exámenes de recuperación']};
const MONTHS={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};
const WHITE='#ffffff';

const colIndex=s=>[...s].reduce((x,y)=>x*26+y.charCodeAt(0)-64,0)-1;
const colName=n=>{let s='';n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26);}return s;};
const addDays=(iso,n)=>new Date(Date.parse(iso+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const weekday=iso=>new Date(iso+'T00:00:00Z').getUTCDay(); // 0 = domingo

export function importar2027(bytes,file){
 const wb=readXlsx(bytes),calendars=[],almanac=new Map(),report=[];
 const visible=wb.sheets.filter(s=>s.state==='visible');
 for(const sheet of visible){
  const meta=SHEETS[sheet.name];if(!meta)throw Error(`Hoja visible no prevista: ${sheet.name}`);
  const {cells}=wb.readSheet(sheet),get=a=>cells.get(a),title=String(get('A1')?.value||'').trim();
  const omitted={white:[],unknown:{},letters:[],emptyPayments:[]};
  // 1) Leyenda: etiqueta con su muestra de color a la izquierda, dentro de las columnas de leyenda.
  const legend=new Map();let recovery=false;
  const legendCells=[...cells].filter(([a,c])=>typeof c.value==='string'&&c.value.trim()).map(([a,c])=>{const m=/^([A-Z]+)(\d+)$/.exec(a);return {a,c,col:colIndex(m[1]),row:+m[2]};}).filter(x=>x.col>=colIndex('AC')).sort((x,y)=>x.row-y.row||x.col-y.col);
  for(const x of legendCells){
   const label=x.c.value.trim();if(/Periodos Recuperaci/i.test(label)){recovery=x.row;continue;}
   const swatch=get(colName(x.col-1)+x.row);if(!swatch?.style?.pattern||!swatch.style.fill||swatch.value==='Concepto')continue;
   const map=recovery&&x.row>recovery?RECOVERY:CATEGORY;const found=map[label];if(!found)throw Error(`${sheet.name}: etiqueta de leyenda desconocida «${label}».`);
   const key=swatch.style.fill+'|'+swatch.style.pattern;if(!legend.has(key))legend.set(key,{category:found[0],title:found[1],legendCell:x.a,code:String(swatch.value||'')});
  }
  // 2) Bloques de mes: encabezado sobre una fila L M M J V S D.
  const blocks=[];
  for(const [a,c] of cells){const m=/^([A-Z]+)(\d+)$/.exec(a),row=+m[2],cc=colIndex(m[1]);
   if(get(colName(cc)+(row+1))?.value!=='L'||get(colName(cc+6)+(row+1))?.value!=='D')continue;
   let ym=null,text=null;if(typeof c.value==='number'&&c.value>40000)ym=excelDate(c.value,wb.date1904).slice(0,7);else if(MONTHS[String(c.value).trim().toLowerCase()])text=String(c.value).trim();
   blocks.push({a,row,cc,ym,text});}
  blocks.sort((x,y)=>x.row-y.row||x.cc-y.cc);
  for(const [i,b] of blocks.entries())if(!b.ym&&b.text){ // Mes escrito como texto: el año sale del bloque siguiente.
   const next=blocks[i+1]?.ym;if(!next)throw Error(`${sheet.name}!${b.a}: mes «${b.text}» sin año deducible.`);
   const month=MONTHS[b.text.toLowerCase()],[ny,nm]=next.split('-').map(Number);b.ym=`${month<=nm?ny:ny-1}-${String(month).padStart(2,'0')}`;b.inferred=true;}
  if(blocks.some(b=>!b.ym))throw Error(`${sheet.name}: hay meses sin fecha.`);
  // 3) Días pintados.
  const days=[];
  for(const b of blocks)for(let r=b.row+2;r<=b.row+7;r++)for(let k=0;k<7;k++){
   const a=colName(b.cc+k)+r,c=get(a);if(!c)continue;
   const day=typeof c.value==='number'&&c.value>=1&&c.value<=31?c.value:null;
   if(day===null){if(c.value!=='')omitted.letters.push(`${a}=${c.value}`);continue;}
   const iso=`${b.ym}-${String(day).padStart(2,'0')}`;
   if(new Date(iso+'T00:00:00Z').toISOString().slice(0,10)!==iso)throw Error(`${sheet.name}!${a}: fecha inválida ${iso}.`);
   if(!c.style?.pattern||!c.style.fill)continue;
   if(c.style.fill===WHITE){omitted.white.push(iso);continue;}
   const entry=legend.get(c.style.fill+'|'+c.style.pattern);
   if(!entry){(omitted.unknown[c.style.fill]??=[]).push({iso,cell:a});continue;}
   days.push({iso,cell:a,...entry});
  }
  // Letras en márgenes (fuera de la cuadrícula y de la leyenda): se ignoran pero se informan.
  for(const [a,c] of cells){const m=/^([A-Z]+)(\d+)$/.exec(a),cc=colIndex(m[1]),row=+m[2];
   if(typeof c.value!=='string'||!/^(P|M|PYM|R|EA|C|F)$/.test(c.value.trim())||cc>=colIndex('AC'))continue;
   if(blocks.some(b=>cc>=b.cc&&cc<=b.cc+6&&row>=b.row&&row<=b.row+7))continue;omitted.letters.push(`${a}=${c.value.trim()}`);}
  // 4) Tablas de pagos: solo entran las filas con fecha.
  for(const [a,c] of cells){if(c.value!=='Concepto')continue;const m=/^([A-Z]+)(\d+)$/.exec(a),cc=colIndex(m[1]);
   if(get(colName(cc+1)+m[2])?.value!=='Fecha')continue;
   const period=String(get(colName(cc)+(+m[2]-1))?.value||'').trim();
   for(let r=+m[2]+1;;r++){const concept=get(colName(cc)+r)?.value;if(typeof concept!=='string'||!concept.trim()||/^20\d\d|Calendario/i.test(concept))break;
    const date=get(colName(cc+1)+r);
    if(date?.value===''||date?.value==null){omitted.emptyPayments.push(`${period} ${concept}`);continue;}
    throw Error(`${sheet.name}!${colName(cc+1)}${r}: la tabla de pagos ya trae fecha («${date.value}»). Revisar antes de importar.`);}
  }
  // 5) Feriados al almanaque; el resto se agrupa en rangos.
  for(const d of days.filter(d=>d.category==='feriado')){const k=d.iso;if(!almanac.has(k))almanac.set(k,{date:k,title:'Feriado',calendars:[]});almanac.get(k).calendars.push(meta.id);}
  const painted=new Map();for(const d of days)painted.set(d.iso,d);
  const holidays=new Set(days.filter(d=>d.category==='feriado').map(d=>d.iso));
  const activities=[];
  for(const key of new Set(days.filter(d=>d.category!=='feriado').map(d=>d.category+'|'+d.title))){
   const list=days.filter(d=>d.category+'|'+d.title===key).sort((x,y)=>x.iso.localeCompare(y.iso));
   let cur=null;
   for(const d of list){
    // Un mismo rango continúa si entre medias solo hay fines de semana sin pintar o feriados.
    let joinable=false;
    if(cur){joinable=true;for(let x=addDays(cur.end,1);x<d.iso;x=addDays(x,1)){if(holidays.has(x))continue;if((weekday(x)===0||weekday(x)===6)&&!painted.has(x))continue;joinable=false;break;}}
    if(joinable){cur.end=d.iso;cur.cells.push(d.cell);}
    else{cur={calendarId:meta.id,title:d.title,category:d.category,start:d.iso,end:d.iso,cells:[d.cell],sheet:sheet.name};activities.push(cur);}
   }
  }
  activities.sort((x,y)=>x.start.localeCompare(y.start)||x.title.localeCompare(y.title));
  if(meta.saturdayClasses){
   let semester=0,last=null;
   for(const a of activities.filter(a=>a.category==='clases')){
    if(a.start!==a.end||weekday(a.start)!==6)throw Error(`${sheet.name}: clase fuera de sábado (${a.start}–${a.end}).`);
    if(!last||Date.parse(a.start)-Date.parse(last)>14*864e5)semester++;last=a.start;
    const roman=['I','II','III'][semester-1];a.title='Dictado de clases PES';a.parent={id:`${meta.id}-clases-${roman}`,title:`Dictado de clases 2027-${roman} (sábados)`};
   }
  }
  for(const a of activities)a.id='act-'+createHash('sha256').update([a.calendarId,a.category,a.title,a.start,a.end].join('|')).digest('hex').slice(0,12);
  const months=blocks.map(b=>b.ym).sort();
  const {saturdayClasses,...calendarMeta}=meta;
  calendars.push({...calendarMeta,sheet:sheet.name,sheetTitle:title,start:months[0]+'-01',end:addDays(addDays(months.at(-1)+'-01',32).slice(0,7)+'-01',-1),activities});
  report.push({sheet:sheet.name,calendar:meta.name,title,months:[months[0],months.at(-1)],inferredMonths:blocks.filter(b=>b.inferred).map(b=>`${b.a}=«${b.text}» → ${b.ym}`),
   activities:activities.length,holidays:holidays.size,legend:[...legend.values()].map(l=>l.title),
   paintedWithoutUse:[...legend.values()].filter(l=>!days.some(d=>d.title===l.title)).map(l=>l.title),
   white:omitted.white.length,unknown:Object.fromEntries(Object.entries(omitted.unknown).map(([k,v])=>[k,v.map(x=>`${x.iso} (${x.cell})`)])),
   letters:omitted.letters,emptyPayments:omitted.emptyPayments});
 }
 return {schemaVersion:1,source:{file,sha256:createHash('sha256').update(bytes).digest('hex'),visibleSheets:visible.map(s=>s.name),hiddenSheets:wb.sheets.filter(s=>s.state!=='visible').map(s=>s.name)},
  calendars,almanac:[...almanac.values()].sort((x,y)=>x.date.localeCompare(y.date)),report};
}

const fmt=iso=>iso.slice(8)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4);
export function revisionMarkdown(data){
 const out=[`# Revisión de datos · ${data.source.file}`,'',`Generado por \`importar-2027.mjs\`. Hojas visibles: ${data.source.visibleSheets.length}. Ocultas, que no se leen: ${data.source.hiddenSheets.length}.`,''];
 out.push('| Calendario | Actividades | Feriados |','|---|---|---|');
 for(const c of data.calendars)out.push(`| ${c.name} | ${c.activities.length} | ${data.almanac.filter(h=>h.calendars.includes(c.id)).length} |`);
 out.push('',`Almanaque: ${data.almanac.length} feriados distintos.`,'');
 for(const c of data.calendars){
  const r=data.report.find(x=>x.sheet===c.sheet);
  out.push(`## ${c.name}`,'',`Hoja «${c.sheet}» · ${c.sheetTitle} · ${fmt(c.start)} a ${fmt(c.end)}`,'');
  out.push('| Desde | Hasta | Categoría | Actividad |','|---|---|---|---|');
  for(const a of c.activities)out.push(`| ${fmt(a.start)} | ${a.start===a.end?'':fmt(a.end)} | ${a.category} | ${a.title}${a.parent?` · hija de «${a.parent.title}»`:''} |`);
  out.push('','**Omitido o señalado:**','');
  if(r.inferredMonths.length)out.push(`- Mes deducido: ${r.inferredMonths.join('; ')}.`);
  if(r.paintedWithoutUse.length)out.push(`- En la leyenda, pero sin ningún día pintado: ${r.paintedWithoutUse.join(', ')}.`);
  if(r.white)out.push(`- ${r.white} días pintados de blanco: se ignoran.`);
  for(const [color,list] of Object.entries(r.unknown))out.push(`- Color ${color} fuera de la leyenda (${list.length}): ${list.join(', ')}. No entra.`);
  if(r.letters.length)out.push(`- Letras sueltas, que se ignoran: ${r.letters.join(' ')}.`);
  if(r.emptyPayments.length)out.push(`- Tabla de pagos sin fechas, que se omite: ${r.emptyPayments.join(', ')}.`);
  out.push('');
 }
 return out.join('\n');
}

if(process.argv[1]&&basename(process.argv[1])==='importar-2027.mjs'){
 const path=process.argv.slice(2).find(a=>a!=='--check');if(!path)throw Error('Uso: node scripts/importar-2027.mjs "Calendario Academico 2027 v2.xlsx" [--check]');
 const data=importar2027(await readFile(path),basename(path));
 for(const r of data.report)console.log(`${r.calendar.padEnd(38)} ${String(r.activities).padStart(3)} actividades · ${String(r.holidays).padStart(2)} feriados`);
 if(!process.argv.includes('--check')){
  await writeFile(new URL('../src/data/calendario-2027.json',import.meta.url),JSON.stringify(data,null,2)+'\n','utf8');
  await writeFile(new URL('../revision-2027.md',import.meta.url),revisionMarkdown(data)+'\n','utf8');
  console.log('Escritos src/data/calendario-2027.json y revision-2027.md');
 }
}
