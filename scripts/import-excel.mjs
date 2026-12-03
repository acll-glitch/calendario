/** Importación de las dos plantillas XLSX: identidad, celdas y procedencia completa. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readXlsx,excelDate,cellAddress} from './read-xlsx.mjs';
import {unionCalendars} from './union-calendars.mjs';

const months={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,set:9,oct:10,nov:11,dic:12};
const dayAfter=day=>new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
const plusDays=(day,count)=>new Date(Date.parse(day+'T00:00:00Z')+count*86400000).toISOString().slice(0,10);
const styleKey=style=>`${style.pattern}|${style.fill}`;
const appearance=cell=>({color:(cell.style.pattern?cell.style.fill:cell.style.color)||'#646464',pattern:cell.style.pattern===18?'diagonal':'solid',fillPattern:cell.style.pattern});
function category(label){
 const name=label.toLowerCase();
 for(const [pattern,id] of [[/feriado/,'feriado'],[/modificatoria/,'modificatoria'],[/pago|vencimiento/,'pago'],[/bienvenida/,'bienvenida'],[/dictado|sesión de clase/,'clases'],[/registro/,'registro'],[/consolidado|entrega/,'cierre'],[/charla/,'informativa'],[/inicio/,'inicio'],[/admisión/,'admision'],[/examen|exámenes|evaluación/,'evaluacion'],[/matrícula|matrículas/,'matricula']])if(pattern.test(name))return id;
 return 'sin_clasificar';
}
const countBy=(records,key)=>{const counts={};for(const record of records)counts[record[key]]=(counts[record[key]]||0)+1;return counts;};
export function importExcel(bytes,file){
 const book=readXlsx(bytes),visible=book.sheets.filter(sheet=>sheet.state==='visible'),reports=[],calendars=[];
 if(![6,7].includes(visible.length))throw Error(`Se esperaban 7 hojas V1 o 6 hojas v1.1; se encontraron ${visible.length}.`);
 const names=['Admisión 2026','2026 REG MARZO Y REG AGOSTO','2026-I ING MARZO','2026-I ING ABRIL','2026-II ING AGOSTO','PES 2025 (todos sin GOT)','PES 2025 GOT'];
 const blocks=visible.flatMap(entry=>entry.name==='PES 26-I'?[{entry,index:5,section:'Todos menos GOT',first:0,last:30,headers:[4,12],columns:[1,10,19],legendColumn:1,labelColumn:2,legendFirst:22,legendLast:28,conceptColumn:18,dateColumns:[22],paymentFirst:23,paymentLast:29},{entry,index:6,section:'Guía Oficial de Turismo',first:31,last:60,headers:[34,42],columns:[1,10,19],legendColumn:1,labelColumn:2,legendFirst:51,legendLast:56,conceptColumn:18,dateColumns:[22,23,24,25],paymentFirst:52,paymentLast:56}]:[{entry,index:entry.name==='26-II ING Octubre'?7:names.indexOf(entry.name),section:null,first:0,last:Infinity,headers:[4,12,20,28],columns:entry.name==='26-II ING Octubre'?[2,11,20]:[1,10,19,28],legendColumn:entry.name==='26-II ING Octubre'?29:36,labelColumn:entry.name==='26-II ING Octubre'?30:37,legendFirst:0,legendLast:Infinity,conceptColumn:entry.name==='26-II ING Octubre'?32:39,dateColumns:[entry.name==='26-II ING Octubre'?33:40],paymentFirst:0,paymentLast:Infinity}]);
 for(const block of blocks){const {entry,index}=block;
  if(index<0)throw Error(`Hoja visible sin identidad revisada: ${entry.name}.`);
  const sheet=book.readSheet(entry),cell=(r,c)=>sheet.cell(r,c),value=(r,c)=>cell(r,c).value;
  const header=[...sheet.cells].filter(([address])=>Number(address.match(/\d+/)[0])===block.first+1).map(([,entry])=>entry.value).join(' ');
  if(!/2026/.test(header))throw Error(`La hoja visible ${sheet.name} no tiene encabezado de 2026.`);
  const notes=[],legends=new Map(),legendRows=[],paymentRows=[],unparsedPayments=[],ambiguousStyles=[],unknown={};let section='';
  for(let r=block.legendFirst;r<Math.min(sheet.rowCount,block.legendLast+1);r++){
   if(value(r,block.legendColumn)&&!value(r,block.labelColumn))section=String(value(r,block.legendColumn));
   if(!value(r,block.labelColumn))continue;
   let label=String(value(r,block.labelColumn));const style=cell(r,block.legendColumn).style,key=styleKey(style);
   legendRows.push({id:cellAddress(r,block.legendColumn),label,category:category(label),section,appearance:appearance(cell(r,block.legendColumn))});
   if(style.pattern===18||label==='Exámenes'&&[1,2,3,4].includes(index))label+=' de recuperación';
   if(!legends.has(key))legends.set(key,[]);legends.get(key).push({label,category:category(label)});
  }
  const legendFor=(label,kind)=>kind==='sin_clasificar'?null:legendRows.find(item=>item.label===label)||legendRows.find(item=>item.category===kind&&(!label.includes('recuperación')||item.section.toLowerCase().includes('recuperaci')));
  const payments=new Map(),pending=[];let period='2026';
  for(let r=block.first;r<Math.min(sheet.rowCount,block.last+1);r++){
   const concept=value(r,block.conceptColumn);if(typeof concept==='string'&&/^20\d{2}-[IV]+/.test(concept))period=/^20\d{2}-[IV]+/.exec(concept)[0];
   if(r<block.paymentFirst||r>block.paymentLast||['Fecha','Concepto',''].includes(concept)||typeof concept!=='string'||/^20\d{2}|Calendario|CRONOGRAMA/i.test(concept))continue;
   for(const dateColumn of block.dateColumns){
   const date=cell(r,dateColumn),address=cellAddress(r,dateColumn),isMerged=sheet.merges.some(range=>{const [a,b]=range.split(':');const m=/^([A-Z]+)(\d+)$/.exec(a),n=/^([A-Z]+)(\d+)$/.exec(b||a),column=c=>[...c].reduce((x,y)=>x*26+y.charCodeAt(0)-64,0)-1;return r>=Number(m[2])-1&&r<=Number(n[2])-1&&dateColumn>=column(m[1])&&dateColumn<=column(n[1])&&address!==a;});
   // El archivo puede guardar valores distintos bajo una celda combinada (GOT, ESP).
   // Solo se omiten seguidores vacíos: un valor guardado también es información fuente.
   if(isMerged&&date.value==='')continue;
   if(isMerged){const note='Hay valores guardados bajo celdas combinadas en la tabla de pagos. Se conservan todas sus celdas y las fechas distintas, incluida ESP de GOT.';if(!notes.includes(note))notes.push(note);}
   const dates=[];
   if(typeof date.value==='number'&&date.style.date)dates.push(excelDate(date.value,book.date1904));
   else if(typeof date.value==='string'){
    const year=Number(/20\d{2}/.exec(date.value)?.[0]||period.slice(0,4));
    for(const match of date.value.matchAll(/(\d{1,2})\s*[-/]\s*([A-Za-z]{3})/g)){
     const month=months[match[2].toLowerCase()];if(!month)continue;
     const iso=`${year}-${String(month).padStart(2,'0')}-${match[1].padStart(2,'0')}`;
     if(new Date(iso+'T00:00:00Z').toISOString().slice(0,10)!==iso)throw Error(`Fecha inválida en ${sheet.name}!${address}: ${date.value}.`);
     dates.push(iso);
    }
   }
   paymentRows.push({concept,period,value:date.value,dates,cells:[cellAddress(r,block.conceptColumn),address]});
   if(!dates.length){unparsedPayments.push({cells:[cellAddress(r,block.conceptColumn),address],concept,value:date.value});continue;}
   pending.push({concept,period,dates,cells:[cellAddress(r,block.conceptColumn),address],label:String(date.value)});
   }
  }
  // Ronda 29: el título de cada tabla de pagos manda, salvo que todas sus fechas caigan de agosto a diciembre
  // de ese año. La v1.1 rotula «2026-I» la tabla de Regulares con fechas de 2026-II; sin esto se duplicaban los pagos.
  for(const label of new Set(pending.map(item=>item.period))){
   const year=/^(20\d{2})-I$/.exec(label)?.[1];if(!year)continue;
   const days=pending.filter(item=>item.period===label).flatMap(item=>item.dates);
   if(!days.length||!days.every(day=>day.startsWith(year)&&Number(day.slice(5,7))>=8))continue;
   const fixed=`${year}-II`;
   for(const item of [...pending,...paymentRows])if(item.period===label)item.period=fixed;
   notes.push(`La tabla de pagos dice «${label}», pero todas sus fechas son de agosto a diciembre de ${year}: se importa como ${fixed}.`);
  }
  for(const item of pending){
   const title=(item.concept==='ESP'?'Pago ESP':item.concept==='Matrícula'?'Pago de matrícula':item.concept)+' · '+item.period;
   for(const day of item.dates){if(!payments.has(day))payments.set(day,[]);payments.get(day).push({title,category:'pago',cells:item.cells,label:item.label,method:'payment-table'});}
  }
  const cellsByDate=new Map(),weekLabels={};
  for(const headerRow of block.headers)for(const startColumn of block.columns){
   const monthHeader=value(headerRow,startColumn);
   let month;
   if(typeof monthHeader==='number'&&monthHeader>=40000)month=excelDate(monthHeader,book.date1904).slice(0,7);
   else if(index===7&&String(monthHeader).trim().toLowerCase()==='octubre'){
    const adjacent=value(headerRow,startColumn+9);
    if(typeof adjacent!=='number'||excelDate(adjacent,book.date1904).slice(5,7)!=='11')throw Error('Octubre sin año adyacente verificable.');
    month=excelDate(adjacent,book.date1904).slice(0,4)+'-10';
   }else continue;
   const [year,m]=month.split('-').map(Number),maxDay=new Date(Date.UTC(year,m,0)).getUTCDate();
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
    let matches=legends.get(styleKey(style))||[];
    if(!matches.length&&block.section&&style.fill==='#dbe5f1')matches=legendRows.filter(item=>item.category==='clases').map(item=>({label:item.label,category:item.category}));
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
  for(const item of daily){const key=JSON.stringify([item.title,item.category,item.method,item.label||'']);if(!groups.has(key))groups.set(key,[]);const previous=groups.get(key).find(entry=>entry.day===item.day);if(previous)previous.cells=[...new Set([...previous.cells,...item.cells])];else groups.get(key).push({...item,cells:[...item.cells]});}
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
  if(unknownCount)notes.push(`${unknownCount} celdas tienen un color sin correspondencia en la leyenda; se conservan como registros de fuente sin clasificar y no se asigna un área por inferencia.`);
  if(sheet.name.includes('2025'))notes.push('La pestaña dice 2025, pero su encabezado y sus fechas corresponden a 2026. Se conserva el nombre de origen.');
  if(sheet.name==='PES 2025 GOT'&&String(value(1,0)).includes('menos GOT'))notes.push('El subtítulo dice «Todas las carreras menos GOT», aunque la pestaña se llama GOT. Requiere confirmación.');
  if(sheet.name==='2026-I ING MARZO'&&daily.some(item=>item.day==='2026-11-11'&&item.category==='feriado')&&daily.some(item=>item.day==='2026-11-11'&&item.method==='payment-table'))notes.push('El 11 de noviembre está coloreado como feriado, aunque la tabla de pagos indica cuota 4. Se conservan ambas indicaciones.');
  if(sheet.name==='2026-II ING AGOSTO'&&Object.values(weekLabels).includes(17))notes.push('La hoja conserva números de semanas de marzo a julio, incluida una semana 17. Se muestran tal como están en el origen.');
  let start,weeks;
  if(index===0){start='2026-01-01';weeks=52;}else if([1,2].includes(index)){start='2026-03-23';weeks=16;}else if(index===4){start='2026-08-31';weeks=16;}else if(index===7){start='2026-10-19';weeks=16;}else{start='2026-04-20';weeks=index===6?10:16;}
  if(!cellsByDate.size)throw Error(`No se leyó ninguna fecha en ${sheet.name}.`);
  if(block.section)notes.push('PES 26-I contiene bloques separados de Demás carreras y Guía Oficial de Turismo. El azul claro #dbe5f1 de las sesiones se corresponde con la entrada de clases de su leyenda (#b8cce4).');
  if(index===7)notes.push('La pestaña dice Octubre, pero K3 dice INGRESANTES NOVIEMBRE 26-III y la tabla indica 2026-III ING NOVIEMBRE. Se conserva la identidad Octubre pedida y las fechas dibujadas, sin inventar cuotas.');
  calendars.push({id:index===7?'excel-2026-v11-octubre':`excel-2026-v1-${index}`,title:index===7?'26-II ING Octubre':names[index],group:index===0?'Admisión':index===5||index===6?String(value(block.first+1,0)):'Pregrado · '+sheet.name,year:2026,start,weeks,calendarType:index===0?'admission':'academic',weekLabels,activities,source:{file,sheet:sheet.name,section:block.section,header,notes,coverage:{start:[...cellsByDate.keys()].sort()[0],end:[...cellsByDate.keys()].sort().at(-1)},importVersion:3,legend:legendRows,paymentTables:paymentRows,visualVersion:2}});
  reports.push({sheet:sheet.name,section:block.section,activities:activities.length,categories:countBy(activities,'category'),dates:cellsByDate.size,unknownCells:unknown,unparsedPayments,outsidePayments,ambiguousStyles,payments:activities.filter(activity=>activity.source.method==='payment-table').length,notes});
 }
 if(book.missingCached.length)throw Error(`Fórmulas sin valor guardado: ${JSON.stringify(book.missingCached)}. Abre y guarda el libro con Excel antes de importar.`);
 calendars.sort((a,b)=>Number(b.id==='excel-2026-v1-1')-Number(a.id==='excel-2026-v1-1'));
 return {dataset:{file,sha256:createHash('sha256').update(bytes).digest('hex'),calendars},reports,visibleSheets:visible.map(sheet=>sheet.name),excludedSheets:book.sheets.filter(sheet=>sheet.state!=='visible').map(({name,state})=>({name,state})),missingCached:book.missingCached};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const workbooks=process.argv.slice(2).filter(argument=>argument!=='--check');if(workbooks.length!==2)throw Error('Uso: node scripts/import-excel.mjs "V1.xlsx" "v1.1.xlsx" [--check]');
 const imports=await Promise.all(workbooks.map(async workbook=>importExcel(await readFile(workbook),basename(workbook))));
 const dataset=unionCalendars(imports);
 if(!process.argv.includes('--check'))await writeFile(new URL('../src/data/calendarios-2026.json',import.meta.url),JSON.stringify(dataset,null,2)+'\n','utf8');
 console.log(JSON.stringify({sources:dataset.sources,sheets:dataset.audit.sheets,records:dataset.calendars.reduce((sum,c)=>sum+c.activities.length,0),conflicts:dataset.audit.conflicts.length,anomalies:imports.flatMap(i=>i.reports)},null,2));
}
