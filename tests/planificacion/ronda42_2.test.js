import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
// Ronda 42.2: studioMarkup.js borra lo marcado con data-roles cuando el rol no coincide.
// Un data-planning-host que vive dentro de ese bloque puede faltar, y app.js no debe usarlo sin comprobarlo.
const read=path=>readFile(new URL(`../../${path}`,import.meta.url),'utf8');
const VOID=new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
function hostsInsideRoles(html){
 const stack=[],found=new Set(),tags=/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g;
 const clean=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,'');
 for(const [,closing,name,attrs,selfClosing] of clean.matchAll(tags)){
  const tag=name.toLowerCase();
  if(closing){const i=stack.map(e=>e.tag).lastIndexOf(tag);if(i>=0)stack.length=i;continue;}
  const host=attrs.match(/data-planning-host="([^"]+)"/)?.[1];
  if(host&&stack.some(e=>e.roles))found.add(host);
  if(!VOID.has(tag)&&!selfClosing)stack.push({tag,roles:/\sdata-roles=/.test(attrs)});
 }
 return found;
}
test('el menú de acciones del calendario sigue dentro del bloque que se quita por rol',async()=>{
 assert.ok(hostsInsideRoles(await read('administracion.html')).has('calendar-actions'));
});
// Usos directos ya revisados: solo corren con el mismo rol que conserva el contenedor.
// Un contenedor nuevo dentro de data-roles hace fallar la prueba hasta revisarlo.
const REVISADOS={
 'organization-summary':'solo con if(isAdmin()); el panel Organización es de administrativo',
 'organization-choices':'solo con if(isAdmin()); el panel Organización es de administrativo',
 'almanac-panel':'tras guardar un día no laborable, que solo hace administrativo',
 'student-calendar-filter':'con if(isStudent()) o al cambiar un control de ese mismo filtro',
 'student-download':'ya se comprueba con if(host(\'student-download\'))',
};
test('app.js no usa sin comprobar los contenedores que pueden faltar según el rol',async()=>{
 const app=await read('src/planning/app.js'),hosts=new Set([...hostsInsideRoles(await read('administracion.html')),...hostsInsideRoles(await read('publico.html'))]);
 assert.ok(!Object.hasOwn(REVISADOS,'calendar-actions'),'calendar-actions se usa con varios roles (ronda 42): no puede ir en la lista');
 for(const id of hosts){
  if(Object.hasOwn(REVISADOS,id))continue;
  const unguarded=new RegExp(`host\\(['"\`]${id}['"\`]\\)\\.`);
  assert.ok(!unguarded.test(app),`host('${id}') puede ser null para roles de consulta`);
 }
});
