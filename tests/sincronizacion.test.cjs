const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync('web/drive.js','utf8'),html=fs.readFileSync('web/index.html','utf8');
for(const id of ['drive-auto','drive-sync','drive-local','drive-last','drive-result'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
function entorno({auto=false,abierto=false,fallo=false}={}){
 const nodes=new Map(),llamadas=[],eventos={},timers=[];
 function nodo(id){if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,checked:false,dataset:{},append(){},replaceChildren(){},addEventListener(){}});return nodes.get(id);}
 let recargas=0,avisos=0;const storage=new Map([['skylanders-drive-auto-v1','1']]);
 if(auto)storage.set('skylanders-drive-sync-v1','1');
 const ctx=vm.createContext({
  document:{getElementById:nodo,querySelector:()=>abierto?{}:null,querySelectorAll:()=>[],addEventListener(){},hidden:false},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  window:{addEventListener:(k,v)=>eventos[k]=v},navigator:{onLine:true},location:{search:'',pathname:'/profile',hash:''},
  URLSearchParams,URL,Date,Number,console,busy:false,view:'all',
  el:(tag,t)=>({textContent:t,append(){}}),icono:()=>({}),
  api:async(path,opts)=>{llamadas.push([path,opts?.method]);if(path==='drive/status')return {habilitado:true,conectado:true};if(path==='drive/sync'){if(fallo)throw {status:412};return {estado:'migracion',legadas:8,coincidencias:1,resoluciones:0,duplicadas:0,metadatos_invalidos:0,inicial:0,actual:0,anterior:0,revision_local:'a'.repeat(64),escritura_habilitada:false};}if(path==='drive/lock-probe')return {resultado:'exclusion_observada',solicitud_a:200,solicitud_b:409,limpieza:true,escritura_sav_habilitada:false};if(path==='drive/protocol-probe')return {resultado:'sin_etag_fuerte',limpieza:true,escritura_sav_habilitada:false};throw Error(path);},
  reload:async()=>{recargas++;},notify:()=>{avisos++;},cargarHistorial:async()=>{},
  setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout(){},setInterval(){},history:{replaceState(){}}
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
 assert.equal(a.llamadas.filter(x=>x[0]==='drive/sync').length,1);assert.equal(a.recargas(),0);assert.equal(a.avisos(),0);assert.equal(a.nodo('drive-result').dataset.tone,'warning');
 assert.equal(a.ctx.busy,false);
 let b=entorno({abierto:true});await turn();await b.nodo('drive-sync').onclick();
 assert.equal(b.llamadas.filter(x=>x[0]==='drive/sync').length,0);
 let c=entorno({fallo:true});await turn();await c.nodo('drive-sync').onclick();
 assert.equal(c.recargas(),0);assert.equal(c.nodo('drive-local').hidden,false);assert.equal(c.ctx.busy,false);
 let d=entorno({auto:true});await turn();assert.equal(d.timers.length,0);assert.equal(d.nodo('drive-auto').checked,false);assert.equal(d.nodo('drive-auto').disabled,true);
 await d.nodo('drive-probe').onclick();assert.equal(d.llamadas.filter(x=>x[0]==='drive/protocol-probe').length,1);assert.equal(d.recargas(),0);
 await d.nodo('drive-lock-probe').onclick();assert.equal(d.llamadas.filter(x=>x[0]==='drive/lock-probe').length,1);assert.equal(d.nodo('drive-result').dataset.tone,'success');assert.equal(d.recargas(),0);
 console.log('Migración Windows: auditoría, diálogo abierto, error, pausa de automático y prueba aislada correctos');
})().catch(e=>{console.error(e);process.exitCode=1});
