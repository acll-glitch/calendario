/** Lector OOXML local: ZIP, XML, valores en caché y estilos; solo módulos de Node. */
import {inflateRawSync} from 'node:zlib';
import {posix} from 'node:path';

export function openZip(bytes){
 let end=bytes.length-22;
 for(;end>=Math.max(0,bytes.length-65557);end--)if(bytes.readUInt32LE(end)===0x06054b50&&end+22+bytes.readUInt16LE(end+20)===bytes.length)break;
 if(end<0||bytes.readUInt32LE(end)!==0x06054b50)throw Error('No es un archivo ZIP/XLSX válido.');
 if(bytes.readUInt16LE(end+4)||bytes.readUInt16LE(end+6))throw Error('ZIP de varios discos no compatible.');
 const entries=new Map(),count=bytes.readUInt16LE(end+10);let offset=bytes.readUInt32LE(end+16);
 for(let i=0;i<count;i++){
  if(bytes.readUInt32LE(offset)!==0x02014b50)throw Error('Directorio ZIP inválido.');
  const length=bytes.readUInt16LE(offset+28),extra=bytes.readUInt16LE(offset+30),comment=bytes.readUInt16LE(offset+32),name=bytes.toString('utf8',offset+46,offset+46+length);
  entries.set(name,{flags:bytes.readUInt16LE(offset+8),method:bytes.readUInt16LE(offset+10),size:bytes.readUInt32LE(offset+20),uncompressed:bytes.readUInt32LE(offset+24),local:bytes.readUInt32LE(offset+42)});offset+=46+length+extra+comment;
 }
 return {has:name=>entries.has(name),read(name){
  const entry=entries.get(name);if(!entry)throw Error(`Falta la parte XLSX ${name}.`);
  if(entry.flags&1)throw Error('El libro está cifrado.');
  const start=entry.local;if(bytes.readUInt32LE(start)!==0x04034b50)throw Error('Entrada ZIP inválida.');
  const data=start+30+bytes.readUInt16LE(start+26)+bytes.readUInt16LE(start+28),raw=bytes.subarray(data,data+entry.size);
  const result=entry.method===8?inflateRawSync(raw):entry.method===0?raw:null;
  if(!result||result.length!==entry.uncompressed)throw Error(`Compresión/tamaño no compatible: ${name}.`);
  return result.toString('utf8');
 }};
}
const unescape=value=>value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,key)=>key[0]==='#'?String.fromCodePoint(parseInt(key.slice(key[1].toLowerCase()==='x'?2:1),key[1].toLowerCase()==='x'?16:10)):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"})[key]);
export function parseXml(xml){
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('El XML no puede incluir entidades externas.');
 const root={name:'#document',attrs:{},children:[]},stack=[root];
 for(const token of xml.matchAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<[^>]+>|[^<]+/g)){
  const value=token[0];if(value.startsWith('<?')||value.startsWith('<!--'))continue;
  if(token[1]!==undefined){stack.at(-1).children.push(token[1]);continue;}
  if(value.startsWith('</')){const closing=value.slice(2,-1).trim().split(':').at(-1);if(stack.at(-1).name!==closing)throw Error('XML con etiquetas desbalanceadas.');stack.pop();}
  else if(value[0]==='<'){
   const tag=/^<([^\s/>]+)/.exec(value),attrs={};if(!tag)throw Error('XML no compatible.');
   for(const attr of value.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))attrs[attr[1]]=unescape(attr[2]??attr[3]);
   const node={name:tag[1].split(':').at(-1),attrs,children:[]};stack.at(-1).children.push(node);if(!value.endsWith('/>'))stack.push(node);
  }else stack.at(-1).children.push(unescape(value));
 }
 if(stack.length!==1)throw Error('XML incompleto.');return root;
}
export const children=(node,name)=>(node?.children||[]).filter(child=>typeof child==='object'&&(!name||child.name===name));
export const child=(node,name)=>children(node,name)[0];
export const text=node=>typeof node==='string'?node:(node?.children||[]).filter(piece=>piece.name!=='rPh').map(text).join('');
export const columnName=number=>{let name='';for(let n=number+1;n;n=Math.floor((n-1)/26))name=String.fromCharCode(65+(n-1)%26)+name;return name;};
const columnIndex=name=>[...name].reduce((n,letter)=>n*26+letter.charCodeAt(0)-64,0)-1;
export const cellAddress=(row,column)=>columnName(column)+(row+1);
export function excelDate(serial,date1904=false){
 if(!Number.isFinite(serial)||serial<0||!date1904&&Math.floor(serial)===60)throw Error(`Fecha serial Excel no compatible: ${serial}.`);
 const base=date1904?Date.UTC(1904,0,1):Date.UTC(1899,11,serial<60?31:30);
 return new Date(base+Math.floor(serial)*86400000).toISOString().slice(0,10);
}
const palette=('000000 ffffff ff0000 00ff00 0000ff ffff00 ff00ff 00ffff 000000 ffffff ff0000 00ff00 0000ff ffff00 ff00ff 00ffff 800000 008000 000080 808000 800080 008080 c0c0c0 808080 9999ff 993366 ffffcc ccffff 660066 ff8080 0066cc ccccff 000080 ff00ff ffff00 00ffff 800080 800000 008080 0000ff 00ccff ccffff ccffcc ffff99 99ccff ff99cc cc99ff ffcc99 3366ff 33cccc 99cc00 ffcc00 ff9900 ff6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333').split(' ');
const patterns=['none','solid','mediumGray','darkGray','lightGray','darkHorizontal','darkVertical','darkDown','darkUp','darkGrid','darkTrellis','lightHorizontal','lightVertical','lightDown','lightUp','lightGrid','lightTrellis','gray125','gray0625'];
function tintColor(rgb,tint){
 if(!tint||!rgb)return rgb;
 // CT_Color.tint (OOXML): modifica la luminosidad HLS, aquí normalizada a 0–1.
 // https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.spreadsheet.color
 const channels=rgb.match(/\w\w/g).map(value=>parseInt(value,16)/255),max=Math.max(...channels),min=Math.min(...channels),delta=max-min;
 let light=(max+min)/2,hue=0,saturation=0;
 if(delta){saturation=light>.5?delta/(2-max-min):delta/(max+min);const index=channels.indexOf(max);hue=(index===0?(channels[1]-channels[2])/delta+(channels[1]<channels[2]?6:0):index===1?(channels[2]-channels[0])/delta+2:(channels[0]-channels[1])/delta+4)/6;}
 light=tint<0?light*(1+tint):light*(1-tint)+tint;
 const q=light<.5?light*(1+saturation):light+saturation-light*saturation,p=2*light-q;
 const channel=t=>{if(t<0)t++;if(t>1)t--;return t<1/6?p+(q-p)*6*t:t<.5?q:t<2/3?p+(q-p)*(2/3-t)*6:p;};
 return (saturation?[channel(hue+1/3),channel(hue),channel(hue-1/3)]:[light,light,light]).map(value=>Math.max(0,Math.min(255,Math.floor(value*255+1e-10))).toString(16).padStart(2,'0')).join('');
}
export function readXlsx(bytes){
 const zip=openZip(bytes),book=child(parseXml(zip.read('xl/workbook.xml')),'workbook'),rels=children(child(parseXml(zip.read('xl/_rels/workbook.xml.rels')),'Relationships'),'Relationship');
 const part=relation=>relation.attrs.Target.startsWith('/')?relation.attrs.Target.slice(1):posix.normalize(posix.join('xl',relation.attrs.Target));
 const related=type=>rels.find(relation=>relation.attrs.Type.endsWith('/'+type));
 const strings=related('sharedStrings')?children(child(parseXml(zip.read(part(related('sharedStrings')))),'sst'),'si').map(text):[];
 const styles=child(parseXml(zip.read(part(related('styles')))),'styleSheet'),theme=related('theme')?parseXml(zip.read(part(related('theme')))):null;
 const scheme=child(child(child(theme,'theme'),'themeElements'),'clrScheme'),themeKeys=['lt1','dk1','lt2','dk2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'];
 const indexed=children(child(child(styles,'colors'),'indexedColors'),'rgbColor').map(color=>color.attrs.rgb.slice(-6).toLowerCase());
 function color(node){
  if(!node)return null;const attrs=node.attrs;
  const entry=Object.hasOwn(attrs,'theme')?children(child(scheme,themeKeys[Number(attrs.theme)]))[0]:null;
  const rgb=attrs.rgb?.slice(-6).toLowerCase()||(attrs.indexed!==undefined?(indexed.length?indexed:palette)[Number(attrs.indexed)]:null)||entry?.attrs.lastClr||entry?.attrs.val;
  return rgb?'#'+tintColor(rgb.toLowerCase(),Number(attrs.tint||0)):null;
 }
 const fonts=children(child(styles,'fonts'),'font').map(font=>({color:color(child(font,'color')),bold:!!child(font,'b')&&child(font,'b').attrs.val!=='0'}));
 const fills=children(child(styles,'fills'),'fill').map(fill=>{const pattern=child(fill,'patternFill');if(!pattern)throw Error('Relleno degradado no compatible con el importador.');return {pattern:patterns.indexOf(pattern.attrs.patternType||'none'),fill:color(child(pattern,'fgColor'))};});
 const formats=new Map(children(child(styles,'numFmts'),'numFmt').map(format=>[Number(format.attrs.numFmtId),format.attrs.formatCode]));
 const formatsByCell=children(child(styles,'cellXfs'),'xf').map(xf=>{
  const id=Number(xf.attrs.numFmtId||0),code=(formats.get(id)||'').replace(/"[^"]*"|\\.|\[[^\]]*\]/g,'');
  return {...fills[Number(xf.attrs.fillId||0)],...fonts[Number(xf.attrs.fontId||0)],date:id>=14&&id<=22||id>=45&&id<=47||/[ymdhis]/i.test(code)};
 });
 const date1904=child(book,'workbookPr')?.attrs.date1904==='1',sheets=children(child(book,'sheets'),'sheet').map(sheet=>({name:sheet.attrs.name,state:sheet.attrs.state||'visible',relationship:rels.find(relation=>relation.attrs.Id===sheet.attrs['r:id'])}));
 const missingCached=[];
 return {date1904,sheets,missingCached,readSheet(sheet){
  const xml=child(parseXml(zip.read(part(sheet.relationship))),'worksheet'),cells=new Map(),columns=children(child(xml,'cols'),'col');let rowCount=0;
  for(const row of children(child(xml,'sheetData'),'row'))for(const entry of children(row,'c')){
   const address=entry.attrs.r,match=/^([A-Z]+)(\d+)$/.exec(address);if(!match)throw Error('Celda sin dirección válida.');const column=columnIndex(match[1]);rowCount=Math.max(rowCount,Number(match[2]));
   const cached=child(entry,'v'),formula=child(entry,'f'),type=entry.attrs.t;
   if(formula&&!cached)missingCached.push({sheet:sheet.name,cell:address,formula:text(formula)});
   const raw=text(cached),value=type==='s'?strings[Number(raw)]:type==='inlineStr'?text(child(entry,'is')):type==='str'||type==='e'?raw:raw===''?'':Number(raw);
   if(value===undefined)throw Error(`Cadena compartida no encontrada en ${sheet.name}!${address}.`);
   const inherited=Number(row.attrs.s||columns.find(col=>Number(col.attrs.min)<=column+1&&Number(col.attrs.max)>=column+1)?.attrs.style||0),style=formatsByCell[Number(entry.attrs.s??inherited)];
   if(!style||style.pattern<0)throw Error(`Estilo no compatible en ${sheet.name}!${address}.`);
   cells.set(address,{value,style,type,formula:formula?text(formula):null});
  }
  return {name:sheet.name,rowCount,cells,merges:children(child(xml,'mergeCells'),'mergeCell').map(node=>node.attrs.ref),cell(row,column){return cells.get(cellAddress(row,column))||{value:'',style:formatsByCell[0]};}};
 }};
}
