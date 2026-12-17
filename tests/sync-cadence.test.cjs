const assert=require('node:assert/strict');
const {crearCadenciaSync,INTERVALO}=require('../web/sync-cadence.js');
function entorno(){
 let now=0,id=0,online=true,free=true,ejecuciones=0;const timers=new Map(),respuestas=[];
 const cad=crearCadenciaSync({ejecutar:()=>{ejecuciones++;return respuestas.length?respuestas.shift():'ok';},disponible:()=>online,libre:()=>free,ahora:()=>now,esperar:(fn,ms)=>{timers.set(++id,{fn,at:now+ms});return id;},cancelar:i=>timers.delete(i)});
 async function avanzar(ms){const hasta=now+ms;for(;;){const xs=[...timers].filter(([,t])=>t.at<=hasta).sort((a,b)=>a[1].at-b[1].at);if(!xs.length)break;const [k,t]=xs[0];timers.delete(k);now=t.at;await t.fn();}now=hasta;}
 return {cad,avanzar,respuestas,online:v=>{online=v;},libre:v=>{free=v;},ejecuciones:()=>ejecuciones,timers};
}
(async()=>{
 assert.equal(INTERVALO,5000);
 {const h=entorno();h.cad.reanudar();await h.avanzar(0);assert.equal(h.ejecuciones(),1);await h.avanzar(4999);assert.equal(h.ejecuciones(),1);await h.avanzar(1);assert.equal(h.ejecuciones(),2);}
 {const h=entorno();h.cad.reanudar();await h.avanzar(0);h.cad.solicitar();h.cad.solicitar();await h.avanzar(249);assert.equal(h.ejecuciones(),1);await h.avanzar(1);assert.equal(h.ejecuciones(),2);assert.equal(h.timers.size,1);}
 {const h=entorno();h.libre(false);h.cad.reanudar();await h.avanzar(0);assert.equal(h.ejecuciones(),0);h.libre(true);await h.avanzar(5000);assert.equal(h.ejecuciones(),1);}
 {const h=entorno();h.online(false);h.cad.reanudar();await h.avanzar(10000);assert.equal(h.ejecuciones(),0);h.online(true);h.cad.reanudar();await h.avanzar(0);assert.equal(h.ejecuciones(),1);h.cad.suspender();await h.avanzar(10000);assert.equal(h.ejecuciones(),1);}
 {const h=entorno();h.respuestas.push('conflicto');h.cad.reanudar();await h.avanzar(0);h.cad.solicitar();h.cad.reanudar();await h.avanzar(10000);assert.equal(h.ejecuciones(),1);assert.equal(h.cad.estado().pausa,'conflicto');h.cad.resolver();await h.avanzar(250);assert.equal(h.ejecuciones(),2);}
 {const h=entorno();h.respuestas.push('error','error','ok');h.cad.reanudar();await h.avanzar(0);h.cad.solicitar();await h.avanzar(4999);assert.equal(h.ejecuciones(),1);await h.avanzar(1);await h.avanzar(14999);assert.equal(h.ejecuciones(),2);await h.avanzar(1);assert.equal(h.ejecuciones(),3);assert.equal(h.cad.estado().fallos,0);}
 {let resolve;const h=entorno();h.respuestas.push(new Promise(r=>resolve=r));h.cad.reanudar();const [k,t]=[...h.timers][0];h.timers.delete(k);const primera=t.fn();h.cad.solicitar();h.cad.solicitar();assert.equal(h.timers.size,0);assert.equal(h.ejecuciones(),1);resolve('ok');await primera;await h.avanzar(250);assert.equal(h.ejecuciones(),2);}
 console.log('Cadencia: 7 escenarios correctos; intervalo 5 s, exclusión local, pausa y reintentos.');
})().catch(e=>{console.error(e);process.exitCode=1;});
