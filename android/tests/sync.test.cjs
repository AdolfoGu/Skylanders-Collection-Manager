const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('android/drive.js','utf8');
function harness(auto=true){
 const ids=new Map(),events=new Map(),docEvents=new Map(),timeouts=new Map(),intervals=new Map(),calls=[],notices=[];
 let next=0,dialog=false,reloads=0,manualRestore=0;
 const state={vinculado:true,auto,ocupado:false,syncSerial:0,syncAccion:'',ultimaSync:'',archivos:[],tono:'info',mensaje:'Drive conectado',email:'prueba@example.test'};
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
 const context={window:{SkylandersNative:{googleEstado:()=>JSON.stringify(state),googleAccion(a,id){calls.push(a);if(a==='sync'||a==='turn-sync')state.ocupado=true;if(a==='turn-sync'){state.monitorTicket=id;state.monitorResultado='';}}},addEventListener:(e,f)=>events.set(e,f)},document:{hidden:false,getElementById:get,querySelector:q=>q==='dialog[open]'?(dialog?{}:null):q.includes('.drive-actions')?acciones:desc,addEventListener:(e,f)=>docEvents.set(e,f)},el:(t,v)=>new Node(t,v),icono:()=>new Node('svg'),location:{assign(){}},navigator:{onLine:true},busy:false,view:'all',reload:async()=>{reloads++;},cargarHistorial:async()=>{},notify:s=>notices.push(s),setTimeout:(f,ms)=>{const k=++next;timeouts.set(k,{f,ms});return k;},clearTimeout:k=>timeouts.delete(k),setInterval:(f,ms)=>intervals.set(ms,f)};
 vm.runInNewContext(src,context);
 return {state,calls,notices,context,acciones,get,open:v=>{dialog=v;},fire:e=>events.get(e)(),tick:ms=>intervals.get(ms)(),timeout:ms=>{for(const [k,t] of [...timeouts])if(t.ms===ms){timeouts.delete(k);t.f();}},reloads:()=>reloads,manualRestore:()=>manualRestore};
}
(async()=>{
 {const h=harness(true);assert.deepEqual(h.calls,[]);assert.equal(h.acciones.children[1].children[0].checked,false);assert.equal(h.acciones.children[1].children[0].disabled,true);assert.equal(h.acciones.children[2].textContent,'Auditar partidas');}
 {const h=harness();h.acciones.children[2].onclick();assert.deepEqual(h.calls,['sync']);h.state.ocupado=false;h.state.auditoria={estado:'migracion',legadas:8,coincidencias:1,resoluciones:0,duplicadas:0,metadatos_invalidos:0,inicial:0,actual:0,anterior:0,revision_local:'a'.repeat(64)};h.timeout(350);h.tick(350);assert.equal(h.reloads(),0);assert.equal(h.manualRestore(),0);}
 {const h=harness();h.open(true);h.acciones.children[2].onclick();assert.deepEqual(h.calls,[]);}
 {const h=harness();h.acciones.children[1].children[0].checked=true;h.acciones.children[1].children[0].onchange();assert.equal(h.acciones.children[1].children[0].checked,false);assert.deepEqual(h.calls,[]);}
 {const h=harness();h.acciones.children[2].onclick();h.state.ocupado=false;h.state.auditoria={estado:'tres_detectadas',legadas:7,coincidencias:0,resoluciones:0,duplicadas:0,metadatos_invalidos:0,inicial:1,actual:1,anterior:1,revision_local:'a'.repeat(64),revision_oficial:'a'.repeat(64),coincide_oficial:true,roles_verificados:3};h.timeout(350);h.tick(350);assert.deepEqual(h.calls,['sync']);assert.equal(h.reloads(),0);}
 {const h=harness();const sync=h.acciones.children[h.acciones.children.length-1];
  sync.onclick();sync.onclick();assert.deepEqual(h.calls,['turn-sync']);assert.ok(h.state.monitorTicket);
  h.state.ocupado=false;h.state.monitorResultado='ok';h.state.monitor={estado:'subida',revision_local:'b'.repeat(64),revision_oficial:'b'.repeat(64),generacion:1};await h.tick(350);
  assert.equal(h.get('drive-monitor-status').dataset.tone,'success');assert.equal(h.reloads(),0);
  sync.onclick();assert.deepEqual(h.calls,['turn-sync','turn-sync']);
  h.state.ocupado=false;h.state.monitorResultado='ok';h.state.monitor={estado:'descarga',revision_local:'c'.repeat(64),revision_oficial:'c'.repeat(64),generacion:2};await h.tick(350);assert.equal(h.reloads(),1);
 }
 console.log('Android: auditoría, ticket nativo, exclusión manual y actualización de colección correctos');
})().catch(e=>{console.error(e);process.exitCode=1;});
