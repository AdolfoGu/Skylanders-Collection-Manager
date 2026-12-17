const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync('web/drive.js','utf8'),cad=fs.readFileSync('web/sync-cadence.js','utf8'),html=fs.readFileSync('web/index.html','utf8');
assert.ok(html.indexOf('/sync-cadence.js?')<html.indexOf('/drive.js?'));
const nodes=new Map(),calls=[],events={},docEvents={},timers=new Map();let now=0,next=0,abierto=false,pendiente=null,fallo=0,accion='igual';
function node(id){if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,checked:false,dataset:{},value:'',files:[],append(){},replaceChildren(){},addEventListener(){}});return nodes.get(id);}
const ctx=vm.createContext({document:{getElementById:node,querySelector:()=>abierto?{}:null,querySelectorAll:()=>[],addEventListener:(k,v)=>docEvents[k]=v,hidden:false},localStorage:{getItem:()=>null,setItem(){}},window:{addEventListener:(k,v)=>events[k]=v},navigator:{onLine:true},location:{search:'',pathname:'/profile',hash:''},URLSearchParams,URL,Date:{now:()=>now},Number,console,busy:false,view:'all',el:(tag,t)=>({textContent:t,append(){}}),icono:()=>({}),api:async(path)=>{
 calls.push(path);
 if(path==='drive/status')return {habilitado:true,conectado:true};
 if(path==='drive/turn-sync'){if(pendiente)await pendiente;if(fallo)throw {status:fallo};return {estado:accion,revision_local:'a'.repeat(64),revision_oficial:'a'.repeat(64),generacion:1};}
 throw Error(path);
},setTimeout:(fn,ms)=>{timers.set(++next,{fn,at:now+ms});return next;},clearTimeout:id=>timers.delete(id),setInterval(){},history:{replaceState(){}}});
vm.runInContext(cad,ctx);
vm.runInContext(js,ctx);
const turn=()=>new Promise(r=>setImmediate(r));
const count=()=>calls.filter(x=>x==='drive/turn-sync').length;
async function avanzar(ms){const hasta=now+ms;for(;;){const xs=[...timers].filter(([,t])=>t.at<=hasta).sort((a,b)=>a[1].at-b[1].at);if(!xs.length)break;const [k,t]=xs[0];timers.delete(k);now=t.at;await t.fn();}now=hasta;}
(async()=>{
 await turn();assert.equal(node('drive-monitor').checked,false);assert.equal(count(),0);
 node('drive-monitor').checked=true;node('drive-monitor').onchange();await avanzar(0);assert.equal(count(),1);assert.equal(node('drive-monitor-status').dataset.tone,'success');assert.equal(ctx.busy,false);
 await avanzar(4999);assert.equal(count(),1);await avanzar(1);assert.equal(count(),2);
 abierto=true;await avanzar(5000);assert.equal(count(),2);abierto=false;
 events['skylanders-collection-changed']();await avanzar(250);assert.equal(count(),3);
 fallo=412;await avanzar(5000);assert.equal(count(),4);await avanzar(20000);assert.equal(count(),4);assert.equal(node('drive-monitor-status').dataset.tone,'warning');
 fallo=0;await node('drive-monitor-now').onclick();await avanzar(0);assert.equal(count(),5);
 node('drive-monitor').checked=false;node('drive-monitor').onchange();await avanzar(10000);assert.equal(count(),5);
 let resolve;pendiente=new Promise(r=>resolve=r);const a=node('drive-monitor-now').onclick();await node('drive-monitor-now').onclick();assert.equal(count(),6);resolve();await a;assert.equal(count(),6);
 pendiente=null;accion='conflicto';node('drive-monitor').checked=true;node('drive-monitor').onchange();await avanzar(0);assert.equal(count(),7);await avanzar(20000);assert.equal(count(),7);
 accion='subida';await node('drive-monitor-now').onclick();await avanzar(0);assert.equal(count(),8);assert.equal(node('drive-monitor-status').dataset.tone,'success');
 console.log('Turnos Windows: sondeo, pausa, reanudación, conflicto, publicación y exclusión local correctos');
})().catch(e=>{console.error(e);process.exitCode=1;});
