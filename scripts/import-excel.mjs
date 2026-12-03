/** Port del importador XLS a XLSX; conserva identidad, celdas y reglas de la plantilla. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readXlsx,excelDate,cellAddress} from './read-xlsx.mjs';

const months={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,set:9,oct:10,nov:11,dic:12};
const dayAfter=day=>new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
const plusDays=(day,count)=>new Date(Date.parse(day+'T00:00:00Z')+count*86400000).toISOString().slice(0,10);
const styleKey=style=>`${style.pattern}|${style.fill}`;
const appearance=cell=>({color:(cell.style.pattern?cell.style.fill:cell.style.color)||'#646464',pattern:cell.style.pattern===18?'diagonal':'solid',fillPattern:cell.style.pattern});
function category(label){
 const name=label.toLowerCase();
 for(const [pattern,id] of [[/feriado/,'feriado'],[/modificatoria/,'modificatoria'],[/pago|vencimiento/,'pago'],[/bienvenida/,'bienvenida'],[/dictado/,'clases'],[/registro/,'registro'],[/consolidado|entrega/,'cierre'],[/charla/,'informativa'],[/inicio/,'inicio'],[/admisión/,'admision'],[/examen|exámenes|evaluación/,'evaluacion'],[/matrícula|matrículas/,'matricula']])if(pattern.test(name))return id;
 return 'sin_clasificar';
}
const countBy=(records,key)=>{const counts={};for(const record of records)counts[record[key]]=(counts[record[key]]||0)+1;return counts;};
export function importExcel(bytes,file){
 const book=readXlsx(bytes),visible=book.sheets.filter(sheet=>sheet.state==='visible'),reports=[],calendars=[];
 if(visible.length!==7)throw Error(`Se esperaban 7 hojas visibles; se encontraron ${visible.length}.`);
 for(const [index,entry] of visible.entries()){
  const sheet=book.readSheet(entry),cell=(r,c)=>sheet.cell(r,c),value=(r,c)=>cell(r,c).value;
  if(!/2026/.test(String(value(0,0))))throw Error(`La hoja visible ${sheet.name} no tiene encabezado de 2026.`);
  const notes=[],legends=new Map(),legendRows=[],unparsedPayments=[],ambiguousStyles=[],unknown={};let section='';
  for(let r=0;r<sheet.rowCount;r++){
   if(value(r,36)&&!value(r,37))section=String(value(r,36));
   if(!value(r,37))continue;
   let label=String(value(r,37));const style=cell(r,36).style,key=styleKey(style);
   legendRows.push({id:cellAddress(r,36),label,category:category(label),section,appearance:appearance(cell(r,36))});
   if(style.pattern===18||label==='Exámenes'&&[1,2,3,4].includes(index))label+=' de recuperación';
   if(!legends.has(key))legends.set(key,[]);legends.get(key).push({label,category:category(label)});
  }
  const legendFor=(label,kind)=>kind==='sin_clasificar'?null:legendRows.find(item=>item.label===label)||legendRows.find(item=>item.category===kind&&(!label.includes('recuperación')||item.section.toLowerCase().includes('recuperaci')));
  const payments=new Map();let period='2026';
  for(let r=0;r<sheet.rowCount;r++){
   const concept=value(r,39),date=cell(r,40);if(typeof concept==='string'&&/^20\d{2}-[IV]+$/.test(concept))period=concept;
   if(!date.value||['Fecha','Concepto',''].includes(concept)||typeof concept!=='string')continue;
   const dates=[];
   if(typeof date.value==='number'&&date.style.date)dates.push(excelDate(date.value,book.date1904));
   else if(typeof date.value==='string'){
    const year=Number(/20\d{2}/.exec(date.value)?.[0]||period.slice(0,4));
    for(const match of date.value.matchAll(/(\d{1,2})\s*[-/]\s*([A-Za-z]{3})/g)){
     const month=months[match[2].toLowerCase()];if(!month)continue;
     const iso=`${year}-${String(month).padStart(2,'0')}-${match[1].padStart(2,'0')}`;
     if(new Date(iso+'T00:00:00Z').toISOString().slice(0,10)!==iso)throw Error(`Fecha inválida en ${sheet.name}!${cellAddress(r,40)}: ${date.value}.`);
     dates.push(iso);
    }
   }
   if(!dates.length){unparsedPayments.push({cells:[cellAddress(r,39),cellAddress(r,40)],concept,value:date.value});continue;}
   const title=(concept==='ESP'?'Pago ESP':concept==='Matrícula'?'Pago de matrícula':concept)+' · '+period;
   for(const day of dates){if(!payments.has(day))payments.set(day,[]);payments.get(day).push({title,category:'pago',cells:[cellAddress(r,39),cellAddress(r,40)],label:String(date.value),method:'payment-table'});}
  }
  const cellsByDate=new Map(),weekLabels={};
  for(const headerRow of [4,12,20,28])for(const startColumn of [1,10,19,28]){
   const header=value(headerRow,startColumn);if(typeof header!=='number'||header<40000)continue;
   const month=excelDate(header,book.date1904).slice(0,7),[year,m]=month.split('-').map(Number),maxDay=new Date(Date.UTC(year,m,0)).getUTCDate();
   for(let r=headerRow+2;r<Math.min(headerRow+7,sheet.rowCount);r++){
    const rowDates=[];
    for(let c=startColumn;c<startColumn+7;c++){
     const entry=cell(r,c);if(typeof entry.value!=='number'||!Number.isInteger(entry.value)||entry.value<1||entry.value>maxDay)continue;
     const day=month+'-'+String(entry.value).padStart(2,'0');rowDates.push(day);cellsByDate.set(day,{cell:entry,address:cellAddress(r,c)});
    }
    const marker=value(r,startColumn-1);
    if(typeof marker==='number'&&marker>=1&&marker<=52&&rowDates.length){
     const anchor=rowDates.filter(day=>Number(day.slice(8))<=7).sort()[0]||rowDates.sort()[0],monday=plusDays(anchor,-((new Date(anchor+'T00:00:00Z').getUTCDay()+6)%7));
     for(let offset=0;offset<7;offset++)weekLabels[plusDays(monday,offset)]=marker;
    }
   }
  }
  const daily=[];
  for(const [day,source] of [...cellsByDate].sort(([a],[b])=>a.localeCompare(b))){
   const style=source.cell.style;let label=null,kind=null;
   if(style.pattern&&style.fill!=='#ffffff'&&style.fill!==null){
    const matches=legends.get(styleKey(style))||[];
    if(matches.length>1&&matches.some(match=>match.label==='Vencimiento de cuotas')&&matches.some(match=>match.label==='Registro de permanentes')){label=style.color==='#ffffff'?'Vencimiento de cuotas':'Registro de permanentes';kind=category(label);}
    else if(matches.length){({label,category:kind}=matches[0]);if(matches.length>1)ambiguousStyles.push({day,cell:source.address,labels:matches.map(match=>match.label)});}
    else{label='Actividad sin etiqueta en la leyenda';kind='sin_clasificar';const key=styleKey(style);(unknown[key]??=[]).push({day,cell:source.address});}
   }else if(style.color==='#ff0000'&&style.bold&&[...legends.values()].flat().some(item=>item.label.includes('Examen de Admisión'))){label='Examen de Admisión';kind='admision';}
   const legend=label?legendFor(label,kind):null,visual={legendId:legend?.id||null,appearance:appearance(source.cell)};
   if(label&&!(kind==='pago'&&payments.has(day)))daily.push({day,title:label,category:kind,cells:[source.address],method:'calendar-style',...visual});
   for(const payment of payments.get(day)||[]){
    const fallback=legendRows.find(item=>item.category==='pago'&&/cuota|vencimiento/i.test(item.label));
    daily.push({day,...payment,...(label?visual:{legendId:fallback?.id||null,appearance:fallback?.appearance||{color:'#ffcc00',pattern:'solid'}})});
   }
   payments.delete(day);
  }
  const outsidePayments=[];
  for(const [day,items] of payments)for(const item of items){
   const fallback=legendRows.find(legend=>legend.category==='pago');daily.push({day,...item,legendId:fallback?.id||null,appearance:fallback?.appearance||{color:'#ffcc00',pattern:'solid'}});outsidePayments.push({day,title:item.title,cells:item.cells});
  }
  const groups=new Map(),activities=[];
  for(const item of daily){const key=JSON.stringify([item.title,item.category,item.method,item.label||'']);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
  for(const items of groups.values()){
   const first=items[0],segments=[];
   for(const item of items.sort((a,b)=>a.day.localeCompare(b.day))){
    const last=segments.at(-1);if(last&&item.day===dayAfter(last.end)){last.end=item.day;last.cells.push(...item.cells);}else segments.push({start:item.day,end:item.day,cells:[...item.cells],legendId:item.legendId,appearance:item.appearance});
   }
   for(const segment of segments){
    const key=`${index}|${first.title}|${segment.start}|${segment.end}|${first.method}`;
    activities.push({id:'xls-'+createHash('sha256').update(key).digest('hex').slice(0,16),title:first.title,category:first.category,start:segment.start,end:segment.end,source:{sheet:sheet.name,cells:segment.cells,method:first.method,legendId:segment.legendId,appearance:segment.appearance,...(first.label?{originalText:first.label}:{})}});
   }
  }
  // El orden ordinal evita diferencias de ICU entre equipos al ordenar títulos con tildes.
  activities.sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:a.title<b.title?-1:a.title>b.title?1:0);
  const unknownCount=Object.values(unknown).flat().length;
  if(unknownCount)notes.push(`${unknownCount} celdas tienen un color sin correspondencia en la leyenda; se muestran como actividades sin clasificar.`);
  if(sheet.name.includes('2025'))notes.push('La pestaña dice 2025, pero su encabezado y sus fechas corresponden a 2026. Se conserva el nombre de origen.');
  if(sheet.name==='PES 2025 GOT'&&String(value(1,0)).includes('menos GOT'))notes.push('El subtítulo dice «Todas las carreras menos GOT», aunque la pestaña se llama GOT. Requiere confirmación.');
  if(sheet.name==='2026-I ING MARZO'&&daily.some(item=>item.day==='2026-11-11'&&item.category==='feriado')&&daily.some(item=>item.day==='2026-11-11'&&item.method==='payment-table'))notes.push('El 11 de noviembre está coloreado como feriado, aunque la tabla de pagos indica cuota 4. Se conservan ambas indicaciones.');
  if(sheet.name==='2026-II ING AGOSTO'&&Object.values(weekLabels).includes(17))notes.push('La hoja conserva números de semanas de marzo a julio, incluida una semana 17. Se muestran tal como están en el origen.');
  let start,weeks;
  if(index===0){start='2026-01-01';weeks=52;}else if([1,2].includes(index)){start='2026-03-23';weeks=16;}else if(index===4){start='2026-08-31';weeks=16;}else{start='2026-04-20';weeks=index>=5&&sheet.name.endsWith('GOT')?10:16;}
  if(!cellsByDate.size)throw Error(`No se leyó ninguna fecha en ${sheet.name}.`);
  calendars.push({id:`excel-2026-v1-${index}`,title:sheet.name,group:index===0?'Admisión':index>=5?String(value(1,0)):'Pregrado · '+sheet.name,year:2026,start,weeks,calendarType:index===0?'admission':'academic',weekLabels,activities,source:{file,sheet:sheet.name,notes,coverage:{start:[...cellsByDate.keys()].sort()[0],end:[...cellsByDate.keys()].sort().at(-1)},importVersion:2,legend:legendRows,visualVersion:2}});
  reports.push({sheet:sheet.name,activities:activities.length,categories:countBy(activities,'category'),dates:cellsByDate.size,unknownCells:unknown,unparsedPayments,outsidePayments,ambiguousStyles,payments:activities.filter(activity=>activity.source.method==='payment-table').length,notes});
 }
 if(book.missingCached.length)throw Error(`Fórmulas sin valor guardado: ${JSON.stringify(book.missingCached)}. Abre y guarda el libro con Excel antes de importar.`);
 calendars.sort((a,b)=>Number(b.id==='excel-2026-v1-1')-Number(a.id==='excel-2026-v1-1'));
 return {dataset:{file,sha256:createHash('sha256').update(bytes).digest('hex'),calendars},reports,excludedSheets:book.sheets.filter(sheet=>sheet.state!=='visible').map(({name,state})=>({name,state})),missingCached:book.missingCached};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const workbook=process.argv[2];if(!workbook)throw Error('Uso: node scripts/import-excel.mjs "archivo.xlsx" [--check]');
 const {dataset,...report}=importExcel(await readFile(workbook),basename(workbook));
 if(!process.argv.includes('--check'))await writeFile(new URL('../src/data/excelCalendars.js',import.meta.url),'// Generated from the source workbook by scripts/import-excel.mjs.\nconst dataset = '+JSON.stringify(dataset,null,2)+';\n\nexport const excelSource = Object.freeze({ file: dataset.file, sha256: dataset.sha256 });\nexport function createExcelCalendars() { return structuredClone(dataset.calendars); }\n','utf8');
 console.log(JSON.stringify({file:dataset.file,sha256:dataset.sha256,...report},null,2));
}
