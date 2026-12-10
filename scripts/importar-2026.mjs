// Importa «Calendario Academico 2026 con Octubre v1.1 - 7may2026.xlsx» (10/12/2026), sin tocar los datos 2027.
// Uso: node scripts/importar-2026.mjs "<ruta del xlsx>" [--check]
//   Escribe datos-prueba/calendario-2026.json, datos-prueba/revision-2026.md y el archivo para
//   «Importar datos (.json)»: datos-prueba/isur-calendario-2026-y-2027.json (2027 de Tere + 2026).
//   No cambia la clave de datos: nadie pierde lo que está probando; solo lo carga quien lo importa.
//
// Decisiones del usuario (10/12/2026):
// - 2026 va junto a 2027, con nombres «… 2026».
// - Cada hoja de PES trae dos calendarios (arriba «todos menos GOT», abajo «Solo GOT»): PES 2026 y PES 2026 GOT.
// - Los sábados de PES van como actividades normales «Dictado de clases PES», sin actividad principal ni hijas.
// - Se omiten la «Hoja1» (borrador con cursos complementarios) y las fechas de enero de 2026 (periodo 2025-II).
// - El negro de la leyenda sirve a dos etiquetas (Consolidado y Matrícula de recuperación): se decide por la
//   posición. Antes de los exámenes de recuperación es Matrícula; después, Consolidado.
// Reglas que siguen del importador 2027: los colores de la leyenda clasifican los días; el blanco y los colores
// sin leyenda no son actividades; los feriados van al almanaque; los días seguidos forman un rango saltando fines
// de semana sin pintar y feriados; las tablas de pagos no entran (sus fechas son textos como «Hasta 21-Mar»).
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename} from 'node:path';
import {readXlsx,excelDate} from './read-xlsx.mjs';

const SHEETS={
 'Admisión 2026':{id:'adm-2026',name:'Admisión 2026',group:'Admisión'},
 '2026 REG Marzo y Agosto':{id:'reg-2026',name:'Regulares 2026',group:'Regulares'},
 '2026-I ING Marzo':{id:'ing-marzo-2026',name:'Ingresantes marzo 2026',group:'Ingresantes'},
 '2026-I ING Abril':{id:'ing-abril-2026',name:'Ingresantes abril 2026',group:'Ingresantes'},
 '2026-II ING Agosto':{id:'ing-agosto-2026',name:'Ingresantes agosto 2026',group:'Ingresantes'},
 '2026-III ING Octubre':{id:'ing-octubre-2026',name:'Ingresantes octubre 2026 (2026-III)',group:'Ingresantes'},
 'PES 2026-I':{pes:true,split:31},
 'PES 2026-II':{pes:true,split:19},
 'Hoja1':{skip:'borrador sin año con dos cursos complementarios; no es un calendario'},
};
const PES={top:{id:'pes-2026',name:'PES 2026',group:'Titulación'},bottom:{id:'pes-got-2026',name:'PES 2026 GOT',group:'Titulación'}};
const LABELS={
 'Pagos':['pago','Pagos'],'Cierre proceso de admisión':['admision','Cierre del proceso de admisión'],
 'Matrículas':['matricula','Matrículas'],'Revisión de grupos a cerrar':['matricula','Revisión de grupos a cerrar'],
 'Modificatoria de matrícula':['modificatoria','Modificatoria de matrícula'],'Bienvenida a alumnos':['bienvenida','Bienvenida a alumnos'],
 'Bienvenida de Alumnos':['bienvenida','Bienvenida a alumnos'],'Dictado de clases':['clases','Dictado de clases'],
 'Vencimiento de cuotas':['pago','Vencimiento de cuotas'],'Feriados':['feriado','Feriado'],'Feriado':['feriado','Feriado'],
 'Registro de permanentes':['registro','Registro de permanentes'],'Consolidado periodo académico':['cierre','Consolidado del periodo académico'],
 'Matrícula':['matricula','Matrícula de recuperación'],'Exámenes':['evaluacion','Exámenes de recuperación'],
 'Pagos y matrículas':['matricula','Pagos y matrículas'],'Inicio del periodo':['clases','Inicio del periodo'],
 'Cierre Proceso de Admisión':['admision','Cierre del proceso de admisión'],'Matrícula ingresantes':['matricula','Matrícula de ingresantes'],
 'Charla Informativa':['informativa','Charla informativa'],'Exámenes finales':['evaluacion','Exámenes finales'],
 'Entrega de exámenes finales':['evaluacion','Entrega de exámenes finales'],
};
// PES: la leyenda está debajo de cada mitad; los colores se fijan aquí (en 2026-I las clases no usan el color de su leyenda).
const PES_COLORS={
 'PES 2026-I':{'#dbe5f1':['clases','Dictado de clases PES'],'#7030a0':['pago','Pago de cuotas del PES'],'#000000':['pago','Pago del Examen de Suficiencia Profesional'],'#92d050':['evaluacion','Evaluación escrita ESP'],'#0070c0':['evaluacion','Evaluación práctica o demostrativa ESP'],'#ff0000':['feriado','Feriado']},
 'PES 2026-II':{'#fbd4b4':['clases','Dictado de clases PES'],'#7030a0':['pago','Pago de cuotas del PES'],'#000000':['pago','Pago del Examen de Suficiencia Profesional'],'#92d050':['evaluacion','Evaluación escrita ESP'],'#ccc0da':['evaluacion','Evaluación práctica o demostrativa ESP'],'#ff0000':['feriado','Feriado']},
};
// Colores de días que no están en la leyenda: se omiten (con aviso) o se corrigen cuando el dato lo deja claro.
const OVERRIDES={'2026-I ING Abril':{'#b899cf':['pago','Vencimiento de cuotas']}}; // 30/06: la tabla de pagos de abril lo da como cuota.
const IGNORED=new Set(['#ffffff','#33cc33']); // blanco «limpiado» y verde 13–15/01 sin leyenda (enero 2026, fuera del año)
const AMBIGUOUS='#000000',FIRST_DAY='2026-02-01';
const MONTHS={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};

const colIndex=s=>[...s].reduce((x,y)=>x*26+y.charCodeAt(0)-64,0)-1;
const colName=n=>{let s='';n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26);}return s;};
const addDays=(iso,n)=>new Date(Date.parse(iso+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const weekday=iso=>new Date(iso+'T00:00:00Z').getUTCDay();
const pos=a=>{const m=/^([A-Z]+)(\d+)$/.exec(a);return {col:colIndex(m[1]),row:+m[2]};};

export function importar2026(bytes,file){
 const wb=readXlsx(bytes),out=new Map(),almanac=new Map(),report=[];
 for(const sheet of wb.sheets.filter(s=>s.state==='visible')){
  const meta=SHEETS[sheet.name];if(!meta)throw Error(`Hoja visible no prevista: ${sheet.name}`);
  if(meta.skip){report.push({sheet:sheet.name,skipped:meta.skip});continue;}
  const {cells}=wb.readSheet(sheet),get=a=>cells.get(a),notes={ignored:{},early:0,fixed:[]};
  // Bloques de mes (encabezado sobre L … D).
  const blocks=[];
  for(const [a,c] of cells){const {col,row}=pos(a);if(get(colName(col)+(row+1))?.value!=='L'||get(colName(col+6)+(row+1))?.value!=='D')continue;
   let ym=null,t=null;if(typeof c.value==='number'&&c.value>40000)ym=excelDate(c.value,wb.date1904).slice(0,7);else if(MONTHS[String(c.value).trim().toLowerCase()])t=String(c.value).trim();
   blocks.push({a,row,col,ym,t});}
  blocks.sort((x,y)=>x.row-y.row||x.col-y.col);
  for(const [i,b] of blocks.entries())if(!b.ym&&b.t){const n=blocks.slice(i+1).find(x=>x.ym)?.ym;if(!n)throw Error(`${sheet.name}!${b.a}: mes sin año.`);
   const m=MONTHS[b.t.toLowerCase()],[ny,nm]=n.split('-').map(Number);b.ym=`${m<=nm?ny:ny-1}-${String(m).padStart(2,'0')}`;notes.fixed.push(`${b.a}=«${b.t}» → ${b.ym}`);}
  // Leyenda: etiqueta con su muestra de color a la izquierda.
  const legend=new Map();
  if(!meta.pes)for(const [a,c] of cells){if(typeof c.value!=='string'||!c.value.trim()||/^[LMJVSD]$/.test(c.value.trim()))continue;const {col,row}=pos(a);
   if(blocks.some(b=>col>=b.col&&col<=b.col+6&&row>=b.row&&row<=b.row+7))continue;
   const sw=get(colName(col-1)+row),label=c.value.trim();if(!sw?.style?.fill||sw.style.fill==='#ffffff'||!LABELS[label])continue;
   if(!legend.has(sw.style.fill))legend.set(sw.style.fill,new Set());legend.get(sw.style.fill).add(label);}
  const classify=fill=>{
   if(meta.pes)return PES_COLORS[sheet.name][fill]||null;
   if(OVERRIDES[sheet.name]?.[fill])return OVERRIDES[sheet.name][fill];
   const labels=[...(legend.get(fill)||[])];if(!labels.length)return null;
   if(fill===AMBIGUOUS)return ['ambiguo','ambiguo'];
   if(labels.length>1)throw Error(`${sheet.name}: el color ${fill} sirve a ${labels.join(' y ')}.`);
   return LABELS[labels[0]];};
  // Días pintados, separados por mitad en PES.
  const days={top:[],bottom:[]};
  for(const b of blocks)for(let r=b.row+2;r<=b.row+7;r++)for(let k=0;k<7;k++){
   const a=colName(b.col+k)+r,c=get(a);if(!c)continue;const d=typeof c.value==='number'&&c.value>=1&&c.value<=31?c.value:null;
   if(d===null||!c.style?.pattern||!c.style.fill)continue;
   const iso=`${b.ym}-${String(d).padStart(2,'0')}`;if(new Date(iso+'T00:00:00Z').toISOString().slice(0,10)!==iso)throw Error(`${sheet.name}!${a}: fecha inválida.`);
   const found=classify(c.style.fill);
   if(!found){if(!IGNORED.has(c.style.fill)&&!meta.pes&&c.style.fill!=='#dbe5f1')throw Error(`${sheet.name}!${a}: color ${c.style.fill} sin leyenda (${iso}).`);(notes.ignored[c.style.fill]??=[]).push(iso);continue;}
   (meta.pes&&b.row>meta.split?days.bottom:days.top).push({iso,cell:a,category:found[0],title:found[1]});
  }
  for(const [half,list] of Object.entries(days)){
   if(!list.length)continue;
   const cal=meta.pes?PES[half]:meta;
   const holidays=new Set(list.filter(d=>d.category==='feriado').map(d=>d.iso)),painted=new Set(list.map(d=>d.iso));
   for(const iso of holidays){if(!almanac.has(iso))almanac.set(iso,{date:iso,title:'Feriado',calendars:[]});const h=almanac.get(iso);if(!h.calendars.includes(cal.id))h.calendars.push(cal.id);}
   const acts=[];
   for(const key of new Set(list.filter(d=>d.category!=='feriado').map(d=>d.category+'|'+d.title))){
    const sel=list.filter(d=>d.category+'|'+d.title===key).sort((x,y)=>x.iso.localeCompare(y.iso));let cur=null;
    for(const d of sel){
     let join=!!cur&&!(d.category==='clases'&&meta.pes); // cada sábado de PES es una actividad
     if(join)for(let x=addDays(cur.end,1);x<d.iso;x=addDays(x,1)){if(holidays.has(x))continue;if((weekday(x)===0||weekday(x)===6)&&!painted.has(x))continue;join=false;break;}
     if(join){cur.end=d.iso;cur.cells.push(d.cell);}else{cur={calendarId:cal.id,title:d.title,category:d.category,start:d.iso,end:d.iso,cells:[d.cell],sheet:sheet.name};acts.push(cur);}
    }
   }
   // Negro: antes de los exámenes de recuperación es Matrícula de recuperación; después, Consolidado.
   const exams=acts.filter(a=>a.title==='Exámenes de recuperación');
   for(const a of acts.filter(a=>a.category==='ambiguo')){
    const next=exams.find(e=>e.start>a.end&&Date.parse(e.start)-Date.parse(a.end)<=30*864e5);
    [a.category,a.title]=next?['matricula','Matrícula de recuperación']:['cierre','Consolidado del periodo académico'];
   }
   const kept=acts.filter(a=>a.end>=FIRST_DAY);notes.early+=acts.length-kept.length;
   kept.sort((x,y)=>x.start.localeCompare(y.start)||x.title.localeCompare(y.title));
   for(const a of kept)a.id='act-'+createHash('sha256').update([a.calendarId,a.category,a.title,a.start,a.end].join('|')).digest('hex').slice(0,12);
   const months=blocks.filter(b=>!meta.pes||(half==='bottom')===(b.row>meta.split)).map(b=>b.ym).sort();
   if(!out.has(cal.id))out.set(cal.id,{id:cal.id,name:cal.name,group:cal.group,sheet:sheet.name,sheetTitle:String(get('A1')?.value||'').trim(),start:months[0]+'-01',end:addDays(addDays(months.at(-1)+'-01',32).slice(0,7)+'-01',-1),activities:[]});
   const target=out.get(cal.id);target.activities.push(...kept);
   if(months[0]+'-01'<target.start)target.start=months[0]+'-01';const end=addDays(addDays(months.at(-1)+'-01',32).slice(0,7)+'-01',-1);if(end>target.end)target.end=end;
   report.push({sheet:sheet.name,calendar:cal.name,activities:kept.length,holidays:holidays.size,earlyOmitted:acts.length-kept.length,ignored:Object.fromEntries(Object.entries(notes.ignored).map(([k,v])=>[k,v.length])),inferredMonths:notes.fixed});
  }
 }
 const order=['adm-2026','reg-2026','ing-marzo-2026','ing-abril-2026','ing-agosto-2026','ing-octubre-2026','pes-2026','pes-got-2026'];
 const calendars=[...out.values()].sort((x,y)=>order.indexOf(x.id)-order.indexOf(y.id));
 return {schemaVersion:1,source:{file,sheets:wb.sheets.length,importedAt:new Date().toISOString().slice(0,10)},calendars,almanac:[...almanac.values()].sort((x,y)=>x.date.localeCompare(y.date)),report};
}

function revisionMarkdown(data){
 const out=['# Revisión de la importación 2026','',`Fuente: ${data.source.file}`,'','| Calendario | Actividades | Feriados |','|---|---:|---:|'];
 for(const c of data.calendars)out.push(`| ${c.name} | ${c.activities.length} | ${data.almanac.filter(h=>h.calendars.includes(c.id)).length} |`);
 out.push('',`Almanaque: ${data.almanac.length} feriados distintos.`,'','## Por hoja','');
 for(const r of data.report)out.push(r.skipped?`- **${r.sheet}**: omitida (${r.skipped}).`:`- **${r.sheet} → ${r.calendar}**: ${r.activities} actividades, ${r.holidays} feriados; omitidas de enero 2026 (2025-II): ${r.earlyOmitted}; colores sin leyenda omitidos: ${JSON.stringify(r.ignored)}${r.inferredMonths.length?'; meses deducidos: '+r.inferredMonths.join(', '):''}.`);
 out.push('','## Actividades','');
 for(const c of data.calendars){out.push(`### ${c.name}`,'');for(const a of c.activities)out.push(`- ${a.start}${a.end!==a.start?' – '+a.end:''} · ${a.title} (${a.category})`);out.push('');}
 return out.join('\n');
}

if(import.meta.url===`file:///${process.argv[1]?.replace(/\\/g,'/')}`||process.argv[1]?.endsWith('importar-2026.mjs')){
 const path=process.argv[2];if(!path)throw Error('Indica la ruta del xlsx.');
 const data=importar2026(await readFile(path),basename(path));
 const total=data.calendars.reduce((n,c)=>n+c.activities.length,0);
 console.log(`${data.calendars.length} calendarios, ${total} registros, ${data.almanac.length} feriados.`);
 for(const c of data.calendars)console.log(`- ${c.name}: ${c.activities.length} (${c.start} → ${c.end})`);
 if(!process.argv.includes('--check')){
  await mkdir(new URL('../datos-prueba/',import.meta.url),{recursive:true});
  await writeFile(new URL('../datos-prueba/calendario-2026.json',import.meta.url),JSON.stringify(data,null,2)+'\n','utf8');
  await writeFile(new URL('../datos-prueba/revision-2026.md',import.meta.url),revisionMarkdown(data)+'\n','utf8');
 }
}
