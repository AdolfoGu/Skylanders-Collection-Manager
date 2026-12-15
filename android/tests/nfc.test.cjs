const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('android/nfc.js','utf8');
function harness(initial='listo'){
 const ids=new Map(),events=new Map(),docEvents=new Map(),ticks=new Map(),timeouts=[],calls=[];
 let observer,dialog=false;
 class Node{
  constructor(tag,text){this.tag=tag;this.textContent=text||'';this.hidden=false;this.disabled=false;this.dataset={};this.children=[];}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
 }
 const get=id=>{if(!ids.has(id))ids.set(id,new Node('div'));return ids.get(id);};
 const data={estado:initial,titulo:initial,detalle:'Prueba',disponible:initial!=='sin-nfc',habilitado:!['sin-nfc','desactivado'].includes(initial),resultado:null};
 get('nfc-view').hidden=true;get('profile-view').hidden=true;
 const doc={hidden:false,getElementById:get,querySelector:()=>dialog?{}:null,querySelectorAll:()=>[],addEventListener:(e,f)=>docEvents.set(e,f)};
 const context={items:[],window:{SkylandersNative:{nfcEstado:()=>JSON.stringify(data),nfcAccion:a=>{calls.push(a);if(a==='iniciar')data.estado='leyendo';if(a==='salir'||a==='cancelar'){data.estado=data.habilitado?'listo':initial;data.resultado=null;}}},addEventListener:(e,f)=>events.set(e,f)},document:doc,el:(t,v)=>new Node(t,v),icono:()=>new Node('svg'),MutationObserver:class{constructor(fn){observer=fn;}observe(){}},setInterval:(f,ms)=>ticks.set(ms,f),setTimeout:f=>timeouts.push(f)};
 vm.runInNewContext(source,context);
 return {get,data,calls,doc,open:()=>{get('nfc-view').hidden=false;observer();},leave:()=>{get('nfc-view').hidden=true;observer();},profile:()=>{get('profile-view').hidden=false;observer();},dialog:()=>{dialog=true;observer();},event:e=>events.get(e)(),tick:()=>ticks.get(250)(),flush:()=>{while(timeouts.length)timeouts.shift()();}};
}
function start(h){h.open();h.get('android-nfc-start').onclick();h.flush();h.tick();}
{
 const h=harness('sin-nfc');h.open();assert.equal(h.get('android-nfc-start').hidden,true);assert.equal(h.get('android-nfc-settings').hidden,true);assert.equal(h.get('android-nfc-status').dataset.tone,'warning');
}
{
 const h=harness('desactivado');h.open();assert.equal(h.get('android-nfc-settings').hidden,false);h.get('android-nfc-settings').onclick();assert.ok(h.calls.includes('ajustes'));h.data.habilitado=true;h.data.estado='listo';h.tick();assert.equal(h.get('android-nfc-start').hidden,false);
}
{
 const h=harness();h.open();h.get('android-nfc-start').onclick();h.get('android-nfc-start').onclick();h.flush();h.tick();assert.equal(h.calls.filter(a=>a==='iniciar').length,1);assert.equal(h.get('android-nfc-stop').hidden,false);h.get('android-nfc-stop').onclick();h.tick();assert.equal(h.get('android-nfc-start').hidden,false);assert.equal(h.get('android-nfc-stop').hidden,true);
}
{
 const h=harness();start(h);h.data.estado='detectado';h.data.resultado={uid:'01020304',longitudUid:4,tecnologias:['NfcA','MifareClassic'],sak:'08',capacidad:1024};h.tick();assert.equal(h.get('android-nfc-data').hidden,false);assert.match(JSON.stringify(h.get('android-nfc-data')),/01020304/);assert.equal(h.get('android-nfc-status').dataset.tone,'success');assert.equal(h.get('android-nfc-start').textContent,'Escanear otra etiqueta');h.get('android-nfc-start').onclick();h.flush();h.tick();assert.equal(h.get('android-nfc-data').hidden,true);
}
{
 const h=harness();start(h);h.data.estado='tiempo';h.tick();assert.equal(h.get('android-nfc-status').dataset.tone,'warning');assert.equal(h.get('android-nfc-start').hidden,false);h.data.estado='error';h.tick();assert.equal(h.get('android-nfc-status').dataset.tone,'error');
}
{
 for(const action of ['leave','profile','dialog']){const h=harness();start(h);h[action]();assert.equal(h.calls.at(-1),'salir');}
}
{
 const h=harness();start(h);h.event('skylanders-android-pause');assert.equal(h.calls.at(-1),'salir');h.event('skylanders-android-resume');h.tick();assert.equal(h.calls.filter(a=>a==='iniciar').length,1);assert.equal(h.get('android-nfc-start').hidden,false);h.event('pagehide');assert.equal(h.calls.at(-1),'salir');
}
console.log('Android NFC: 7 escenarios simulados correctos');
