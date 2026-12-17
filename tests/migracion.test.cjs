const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync('web/drive.js','utf8'),html=fs.readFileSync('web/index.html','utf8'),server=fs.readFileSync('src/auth/drive/migracion.rs','utf8');
for(const id of ['drive-migration','migration-dialog','migration-export','migration-file','migration-revision','migration-confirm','migration-retire-confirm','migration-init','migration-retire'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
assert.match(html,/id="migration-init"[^>]*disabled/);assert.match(html,/id="migration-retire"[^>]*disabled/);
assert.ok(server.includes('generateIds')&&server.includes('guardar_diario(a,&d)?')&&server.includes('revisar_legadas(&a,&k,&t,&v,&q.respaldo,true)'));
assert.ok(!server.slice(server.indexOf('pub(crate) async fn inicializar'),server.indexOf('pub(crate) async fn retirar')).includes('.delete('));
const nodes=new Map(),calls=[],files=[];const rev='a'.repeat(64),respaldo={version:2,revision:rev,local:{},legadas:[{}]};
function node(id){if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,checked:false,dataset:{},value:'',files:[],open:false,append(){},replaceChildren(){},addEventListener(){},showModal(){this.open=true;},close(){this.open=false;}});return nodes.get(id);}
const ctx=vm.createContext({document:{getElementById:node,querySelector:()=>node('migration-dialog').open?{}:null,querySelectorAll:()=>[],addEventListener(){},hidden:false},localStorage:{getItem:()=>null,setItem(){}},window:{addEventListener(){}},navigator:{onLine:true},location:{search:'',pathname:'/profile',hash:''},URLSearchParams,URL,Date,Number,console,busy:false,view:'all',el:(tag,t)=>({textContent:t,append(){}}),icono:()=>({}),api:async(path,opts)=>{
 calls.push([path,opts]);
 if(path==='drive/status')return {habilitado:true,conectado:true};
 if(path==='drive/migration/export')return respaldo;
 if(path==='drive/migration/init'||path==='drive/migration/retire'){const q=JSON.parse(opts.body);assert.equal(q.confirmado,true);assert.equal(q.revision_android,rev);assert.equal(q.respaldo.version,2);return {verificados:3,legadas:path.endsWith('init')?1:0,retiradas:path.endsWith('init')?0:1};}
 throw Error(path);
},saveFile:(n,c)=>files.push([n,c]),setTimeout(){},clearTimeout(){},setInterval(){},history:{replaceState(){}}});
vm.runInContext(js,ctx);
const turn=()=>new Promise(r=>setImmediate(r));
(async()=>{
 await turn();node('drive-migration').onclick();assert.equal(node('migration-dialog').open,true);
 assert.equal(node('migration-init').disabled,true);assert.equal(node('migration-retire').disabled,true);
 await node('migration-init').onclick();await node('migration-retire').onclick();assert.equal(calls.length,1);
 await node('migration-export').onclick();assert.equal(files.length,1);assert.equal(JSON.parse(files[0][1]).revision,rev);assert.equal(calls.length,2);
 node('migration-file').files=[{size:100,text:async()=>JSON.stringify(respaldo)}];node('migration-file').onchange();
 node('migration-revision').value='b'.repeat(64);node('migration-revision').oninput();node('migration-confirm').checked=true;node('migration-confirm').onchange();
 await node('migration-init').onclick();assert.equal(calls.length,2,'La revisión de Android debe coincidir con respaldo');
 node('migration-revision').value=rev;node('migration-revision').oninput();node('migration-confirm').checked=true;node('migration-confirm').onchange();
 assert.equal(node('migration-init').disabled,false);assert.equal(node('migration-retire').disabled,true);
 await node('migration-retire').onclick();assert.equal(calls.length,2);
 await node('migration-init').onclick();assert.equal(calls.filter(c=>c[0]==='drive/migration/init').length,1);assert.equal(node('migration-retire').disabled,true);
 node('migration-confirm').checked=true;node('migration-confirm').onchange();node('migration-retire-confirm').checked=true;node('migration-retire-confirm').onchange();
 await node('migration-retire').onclick();assert.equal(calls.filter(c=>c[0]==='drive/migration/retire').length,1);assert.equal(node('migration-init').disabled,true);
 console.log('Migración: exportación, revisión coincidente, dos confirmaciones, inicialización y retiro explícitos correctos');
})().catch(e=>{console.error(e);process.exitCode=1;});
