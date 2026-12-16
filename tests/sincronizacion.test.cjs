const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync('web/sync-policy.js','utf8')+'\n'+fs.readFileSync('web/drive.js','utf8'),html=fs.readFileSync('web/index.html','utf8');
for(const id of ['drive-auto','drive-sync','drive-local','drive-last','drive-result'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
function entorno({auto=false,abierto=false,fallo=false}={}){
 const nodes=new Map(),llamadas=[],eventos={},timers=[];let nextTimer=0;
 function nodo(id){if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,checked:false,dataset:{},append(){},replaceChildren(){},addEventListener(){}});return nodes.get(id);}
 let recargas=0,avisos=0;const storage=new Map([['skylanders-drive-auto-v1','1']]);
 if(auto)storage.set('skylanders-drive-sync-v1','1');
 const ctx=vm.createContext({
  document:{getElementById:nodo,querySelector:()=>abierto?{}:null,querySelectorAll:()=>[],addEventListener(){},hidden:false},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  window:{addEventListener:(k,v)=>eventos[k]=v},navigator:{onLine:true},location:{search:'',pathname:'/profile',hash:''},
  URLSearchParams,URL,Date,Number,console,busy:false,view:'all',
  el:(tag,t)=>({textContent:t,append(){}}),icono:()=>({}),
  api:async(path,opts)=>{llamadas.push([path,opts?.method]);if(path==='drive/status')return {habilitado:true,conectado:true};if(path==='drive/sync'){if(fallo)throw {status:412};return {accion:'descarga',fecha:'2026-12-14T00:00:00Z'};}throw Error(path);},
  reload:async()=>{recargas++;},notify:()=>{avisos++;},cargarHistorial:async()=>{},
  setTimeout:f=>{const id=++nextTimer;timers.push({id,f});return id;},clearTimeout(id){const i=timers.findIndex(t=>t.id===id);if(i>=0)timers.splice(i,1);},setInterval(){},history:{replaceState(){}}
 });
 vm.runInContext(js,ctx);
 return {nodo,llamadas,timers,storage,ctx,recargas:()=>recargas,avisos:()=>avisos};
}
const turn=()=>new Promise(r=>setImmediate(r));
(async()=>{
 let a=entorno();await turn();
 assert.equal(a.nodo('drive-auto').checked,false,'No migrar consentimiento anterior');
 assert.equal(a.timers.length,0);
 await a.nodo('drive-sync').onclick();
 assert.equal(a.llamadas.filter(x=>x[0]==='drive/sync').length,1);assert.equal(a.recargas(),1);assert.equal(a.avisos(),1);
 assert.equal(a.ctx.busy,false);
 let b=entorno({abierto:true});await turn();await b.nodo('drive-sync').onclick();
 assert.equal(b.llamadas.filter(x=>x[0]==='drive/sync').length,0);
 let c=entorno({fallo:true});await turn();await c.nodo('drive-sync').onclick();
 assert.equal(c.recargas(),0);assert.equal(c.nodo('drive-local').hidden,false);assert.equal(c.ctx.busy,false);
 let d=entorno({auto:true});await turn();assert.equal(d.timers.length,1);
 d.timers.shift().f();await turn();assert.equal(d.recargas(),1);
 console.log('Sincronización: consentimiento, recuperación, diálogo abierto y divergencia correctos');
})().catch(e=>{console.error(e);process.exitCode=1});
