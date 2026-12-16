'use strict';
const assert=require('node:assert/strict');
const {politicaSync}=require('../web/sync-policy.js');
function harness(){
 let time=0,next=0,online=true,free=true,attempts=0;
 const timers=new Map();
 const p=politicaSync({ejecutar:()=>attempts++,disponible:()=>online,libre:()=>free,ahora:()=>time,esperar:(f,ms)=>{const id=++next;timers.set(id,{f,at:time+ms});return id;},cancelar:id=>timers.delete(id)});
 function advance(ms){const end=time+ms;while(true){const x=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!x||x[1].at>end)break;time=x[1].at;timers.delete(x[0]);x[1].f();}time=end;}
 return {p,advance,count:()=>attempts,online:v=>online=v,free:v=>free=v,timers};
}
{const h=harness();h.p.programar();h.p.programar();h.advance(1499);assert.equal(h.count(),0);h.advance(1);assert.equal(h.count(),1);h.p.programar();h.advance(60000);assert.equal(h.count(),1);h.p.terminar('ok');h.advance(2000);assert.equal(h.count(),2);}
{const h=harness();h.free(false);h.p.programar();h.advance(1500);assert.equal(h.count(),0);h.free(true);h.advance(2000);assert.equal(h.count(),1);}
{const h=harness();h.online(false);h.p.programar();h.advance(60000);assert.equal(h.count(),0);assert.equal(h.p.estado().pendiente,true);h.online(true);h.p.programar();h.advance(1500);assert.equal(h.count(),1);}
{const h=harness();h.p.programar(0);h.advance(0);for(const ms of [5000,15000,30000,60000,120000,120000]){const n=h.count();h.p.terminar('error');h.p.programar(0);h.advance(ms-1);assert.equal(h.count(),n);h.advance(1);assert.equal(h.count(),n+1);}h.p.terminar('ok');assert.equal(h.p.estado().fallos,0);}
{for(const reason of ['conflicto','autorizacion','revision']){const h=harness();h.p.programar(0);h.advance(0);h.p.terminar(reason);h.p.programar(0);h.advance(600000);assert.equal(h.count(),1);assert.equal(h.p.estado().pausa,reason);h.p.manual();h.p.terminar('ok');h.p.programar(0);h.advance(0);assert.equal(h.count(),2);}}
{const h=harness();h.p.programar();h.p.suspender();h.advance(60000);assert.equal(h.count(),0);h.p.programar();h.advance(1500);assert.equal(h.count(),1);}
{const h=harness();h.p.programar(0);h.advance(0);h.p.terminar('error');h.p.reiniciar();h.advance(600000);assert.equal(h.count(),1);assert.equal(h.p.estado().pendiente,false);}
console.log('Sync policy: 7 escenarios de coordinación correctos');
