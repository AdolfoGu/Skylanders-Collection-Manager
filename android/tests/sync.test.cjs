const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('web/sync-policy.js','utf8')+'\n'+fs.readFileSync('android/drive.js','utf8');
function harness(auto=true){
 const ids=new Map(),events=new Map(),docEvents=new Map(),timeouts=new Map(),intervals=new Map(),calls=[],notices=[];
 let next=0,dialog=false,reloads=0,manualRestore=0,demorar=false,rechazar=false,peticionPendiente='';
 const state={vinculado:true,auto,ocupado:false,syncSerial:0,syncAccion:'',syncIntento:0,syncResultado:'',syncPeticion:'',syncAceptada:false,ultimaSync:'',archivos:[],tono:'info',mensaje:'Drive conectado',email:'prueba@example.test'};
 class Node{
  constructor(tag,text){this.tag=tag;this.textContent=text||'';this.children=[];this.dataset={};this.value='';this.hidden=false;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(){}
  querySelectorAll(){return this.children.flatMap(n=>[...(['button','select'].includes(n.tag)?[n]:[]),...n.querySelectorAll()]);}
  click(){manualRestore++;}
 }
 const acciones=new Node('div'),desc=new Node('p');
 const get=id=>{if(!ids.has(id))ids.set(id,new Node('div'));return ids.get(id);};
 const context={window:{SkylandersNative:{googleEstado:()=>JSON.stringify(state),googleAccion(a,id){calls.push(a);if(a==='auto-on'||a==='auto-off')state.auto=a==='auto-on';else if(a==='sync'||a==='sync-auto'){if(demorar){peticionPendiente=id;return;}state.syncPeticion=id;state.syncAceptada=!rechazar;if(!rechazar){state.ocupado=true;state.syncIntento++;state.syncResultado='en-curso';}}}},addEventListener:(e,f)=>events.set(e,f)},document:{hidden:false,getElementById:get,querySelector:q=>q==='dialog[open]'?(dialog?{}:null):q.includes('.drive-actions')?acciones:desc,addEventListener:(e,f)=>docEvents.set(e,f)},el:(t,v)=>new Node(t,v),icono:()=>new Node('svg'),location:{assign(){}},navigator:{onLine:true},busy:false,view:'all',reload:async()=>{reloads++;},cargarHistorial:async()=>{},notify:s=>notices.push(s),setTimeout:(f,ms)=>{const k=++next;timeouts.set(k,{f,ms});return k;},clearTimeout:k=>timeouts.delete(k),setInterval:(f,ms)=>intervals.set(ms,f)};
 vm.runInNewContext(src,context);
 return {state,calls,notices,context,acciones,demorar:v=>demorar=v,rechazar:v=>rechazar=v,aceptar:()=>{state.syncPeticion=peticionPendiente;state.syncAceptada=true;state.ocupado=true;state.syncIntento++;state.syncResultado='en-curso';},open:v=>{dialog=v;},fire:e=>events.get(e)(),tick:ms=>intervals.get(ms)(),timeout:ms=>{for(const [k,t] of [...timeouts])if(t.ms===ms){timeouts.delete(k);t.f();}},reloads:()=>reloads,manualRestore:()=>manualRestore};
}
async function finish(h,accion){h.state.ocupado=false;h.state.syncAccion=accion;h.state.syncResultado='ok';h.state.syncSerial++;h.state.ultimaSync='1797300000000';h.timeout(350);h.tick(350);await Promise.resolve();await Promise.resolve();}
(async()=>{
 {const h=harness(false);h.timeout(1500);h.tick(60000);assert.deepEqual(h.calls,[]);const box=h.acciones.children[1].children[0];box.checked=true;box.onchange();h.timeout(350);h.timeout(1500);assert.deepEqual(h.calls,['auto-on','sync-auto']);}
 {const h=harness();h.timeout(1500);assert.deepEqual(h.calls,['sync-auto']);assert.equal(h.context.busy,true);h.tick(60000);assert.equal(h.calls.length,1);await finish(h,'descarga');assert.equal(h.reloads(),1);assert.equal(h.manualRestore(),0);assert.equal(h.context.busy,false);assert.equal(h.notices.length,1);}
 {const h=harness();h.open(true);h.timeout(1500);h.tick(60000);h.timeout(0);assert.deepEqual(h.calls,[]);h.open(false);h.timeout(2000);assert.deepEqual(h.calls,['sync-auto']);}
 {const h=harness();h.fire('skylanders-android-pause');h.timeout(1500);h.tick(60000);assert.deepEqual(h.calls,[]);h.fire('skylanders-android-resume');h.timeout(1500);assert.deepEqual(h.calls,['sync-auto']);}
 {const h=harness();h.context.navigator.onLine=false;h.timeout(1500);h.fire('skylanders-collection-changed');h.timeout(1500);assert.deepEqual(h.calls,[]);h.context.navigator.onLine=true;h.fire('online');h.timeout(1500);assert.deepEqual(h.calls,['sync-auto']);await finish(h,'subida');assert.equal(h.reloads(),0);}
 {const h=harness();h.timeout(1500);await finish(h,'igual');h.fire('skylanders-collection-changed');h.fire('skylanders-collection-changed');h.timeout(1500);assert.deepEqual(h.calls,['sync-auto','sync-auto']);}
 {const h=harness();h.timeout(1500);h.state.ocupado=false;h.state.tono='warning';h.state.syncResultado='conflicto';h.state.mensaje='Sincronización en pausa';h.timeout(350);h.tick(350);assert.equal(h.reloads(),0);assert.equal(h.context.busy,false);assert.equal(h.manualRestore(),0);h.tick(60000);h.fire('online');h.timeout(1500);assert.deepEqual(h.calls,['sync-auto']);const sync=h.acciones.children[2];sync.onclick();assert.deepEqual(h.calls,['sync-auto','sync']);}
 {const h=harness();h.demorar(true);h.timeout(1500);h.timeout(350);h.tick(350);h.tick(60000);assert.equal(h.context.busy,true);assert.deepEqual(h.calls,['sync-auto']);h.aceptar();h.tick(350);await finish(h,'descarga');assert.equal(h.context.busy,false);assert.equal(h.reloads(),1);}
 {const h=harness();h.rechazar(true);h.timeout(1500);h.timeout(350);h.tick(350);assert.equal(h.context.busy,false);assert.equal(h.reloads(),0);h.rechazar(false);h.timeout(2000);assert.deepEqual(h.calls,['sync-auto','sync-auto']);}
 console.log('Android sync: 9 escenarios simulados correctos (incluye acuse, rechazo, pausa y reanudación manual)');
})().catch(e=>{console.error(e);process.exitCode=1;});
