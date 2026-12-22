const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('web/save.js','utf8');
function harness(android){
 const nodes=new Map(),events={},calls=[],files=[],clipboard=[];
 const node=(tag='',text='')=>({tag,textContent:text,hidden:false,disabled:false,checked:false,value:'',files:[],dataset:{},style:{},children:[],append(...v){this.children.push(...v);},prepend(v){this.children.unshift(v);},replaceChildren(...v){this.children=v;},addEventListener(){},showModal(){this.open=true;},close(){this.open=false;}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
 get('save-recovery-list').hidden=true;
 const report={sqlite_ok:true,coleccion_valida:true,advertencias_historial:0,revision:'a'.repeat(64),copias:[{id:4,estado:'danada',fecha:null},{id:3,estado:'verificada',fecha:'2026-12-21 12:00:00',piezas:43,movimientos:16},{id:2,estado:'legada',fecha:null,piezas:42,movimientos:15}]};
 const ctx={document:{getElementById:get},window:{SkylandersAndroid:android?{copiarRevision:r=>{clipboard.push(r);return true;}}:undefined,navigator:{clipboard:{writeText:async r=>{clipboard.push(r);}}},addEventListener:(k,v)=>events[k]=v},busy:false,el:node,icono:()=>node(),saveFile:(...args)=>files.push(args),reload:async()=>{},api:async(path,opts)=>{calls.push([path,opts]);if(path==='save/integrity')return report;return {formato:'skylanders-collection',version:1};}};
 vm.runInNewContext(source,ctx);
 return {get,events,calls,files,clipboard};
}
(async()=>{
 const web=harness(false);await web.get('save-integrity').onclick();
 assert.equal(web.get('save-integrity-result').dataset.tone,'warning');
 assert.equal(web.get('save-recovery-select').children[0].disabled,true);
 assert.equal(web.get('save-recovery-select').value,'3');
 assert.equal(web.get('save-integrity-result').children.length,2);
 assert.equal(web.get('save-integrity-metrics').children.length,4);
 assert.equal(web.get('save-revision-short').textContent,'aaaaaaaaaa…aaaaaa');
 assert.equal(web.get('save-revision-full').value,'a'.repeat(64));
 assert.equal(web.get('save-recovery-select').children[1].textContent,'Copia #3 · 43 piezas · 16 mov.');
 assert.ok(web.get('save-recovery-meta').textContent.includes('Verificada'));
 web.get('save-recovery-select').value='2';web.get('save-recovery-select').onchange();
 assert.ok(web.get('save-recovery-meta').textContent.includes('Legada'));
 web.get('save-recovery-select').value='3';
 await web.get('save-revision-copy').onclick();assert.equal(web.clipboard[0],'a'.repeat(64));assert.equal(web.get('save-revision-note').textContent,'Revisión copiada.');
 await web.get('save-previous').onclick();assert.equal(web.calls.at(-1)[0],'save/recovery/3');assert.equal(web.files.at(-1)[0],'skylanders-copia-3.sav');
 assert.equal(web.get('save-status').dataset.tone,'info');
 const android=harness(true);await android.get('save-integrity').onclick();await android.get('save-revision-copy').onclick();
 assert.equal(android.clipboard[0],'a'.repeat(64));assert.equal(android.get('save-revision-note').textContent,'');
 android.events['skylanders-revision-copy']({detail:{revision:'a'.repeat(64),ok:true}});assert.equal(android.get('save-revision-note').textContent,'Revisión copiada.');
 await android.get('save-download').onclick();assert.equal(android.get('save-status').dataset.tone,'info');assert.equal(android.get('save-download').disabled,true);
 await android.get('save-download').onclick();assert.equal(android.files.length,1);
 android.events['skylanders-file-result']({detail:'cancelado'});assert.equal(android.get('save-status').dataset.tone,'info');assert.equal(android.get('save-download').disabled,false);
 await android.get('save-download').onclick();android.events['skylanders-file-result']({detail:'error'});assert.equal(android.get('save-status').dataset.tone,'error');
 await android.get('save-download').onclick();android.events['skylanders-file-result']({detail:'guardado'});assert.equal(android.get('save-status').dataset.tone,'success');assert.equal(android.get('save-download').disabled,false);
 console.log('Integridad: copias dañadas, selección, descarga y resultados Android correctos');
})().catch(e=>{console.error(e);process.exitCode=1;});
