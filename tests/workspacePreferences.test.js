import test from 'node:test';
import assert from 'node:assert/strict';
import {dockWidthBounds,fitDockWidths} from '../src/domain/workspaceLayout.js';
const key='calendario-academico:workspace:v1';
function memoryStorage(){const data=new Map();return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};}

test('viewport bounds reserve calendar space while keeping saved sizes independent',()=>{
  assert.deepEqual(dockWidthBounds('right',1280,300),{min:260,max:580});
  assert.deepEqual(dockWidthBounds('left',1920,360),{min:220,max:640});
  assert.deepEqual(dockWidthBounds('right',900,280),{min:260,max:260});
  const requested={left:330,right:410};
  assert.deepEqual(fitDockWidths(requested,1242,{left:true,right:true}),requested);
  const fitted=fitDockWidths(requested,1000,{left:true,right:true});
  assert.ok(fitted.left+fitted.right<=600);assert.deepEqual(requested,{left:330,right:410});
  assert.deepEqual(fitDockWidths(requested,700,{left:true,right:true}),requested);
});