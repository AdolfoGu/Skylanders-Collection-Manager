const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('android/nfc.js','utf8');
const {leerIdentidadNfc,identificarNfc,identidadesNfc}=require('../../web/nfc.js');
const bash={id:4,name:'Bash',series:"Spyro's Adventure",quantity:2};
function harness(records,identidad={personaje:4,variante:0},motivo='leida'){
 const nodes=new Map(),timers=new Map(),actions=[],dialogs=[],fichas=[],notices=[],warnings=[];
 class Node{
  constructor(tag,text){this.tag=tag;this.textContent=text||'';this.hidden=false;this.dataset={};this.children=[];this.open=false;}
  append(...n){this.children.push(...n);}
  replaceChildren(...n){this.children=n;}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Node('div'));return nodes.get(id);};
 get('profile-view').hidden=true;
 const state={estado:'detectado',titulo:'Etiqueta detectada',detalle:'Prueba',disponible:true,habilitado:true,resultado:{uid:'01020304',longitudUid:4,tecnologias:['MifareClassic'],identidadEstado:motivo,identidad}};
 let observer,plus=0;
 get('quantity-plus').click=()=>{plus++;};
 const context={items:records,busy:false,leerIdentidadNfc,identificarNfc,collectible:i=>!i.excluido,elementoDe:()=> 'Tierra',picture:()=>new Node('img'),button:(label,fn)=>{const b=new Node('button',label);b.onclick=fn;return b;},abrirFicha:i=>{fichas.push(i.id);get('compat-dialog').open=true;},abrirCantidad:(i,aviso)=>{dialogs.push(i.quantity);warnings.push(aviso);get('quantity-dialog').open=true;},notify:t=>notices.push(t),window:{SkylandersNative:{nfcEstado:()=>JSON.stringify(state),nfcAccion:a=>{actions.push(a);if(a==='salir'||a==='iniciar'){state.estado=a==='salir'?'listo':'leyendo';state.resultado=null;}}},addEventListener(){}},document:{hidden:false,getElementById:get,querySelector:()=>get('quantity-dialog').open||get('compat-dialog').open?{}:null,querySelectorAll:()=>[get('quantity-dialog'),get('compat-dialog')],addEventListener(){}},el:(t,v)=>new Node(t,v),icono:()=>new Node('svg'),MutationObserver:class{constructor(f){observer=f;}observe(){}},setInterval:(f,ms)=>timers.set(ms,f),setTimeout:f=>f()};
 vm.runInNewContext(source,context);
 function buttons(n=get('android-nfc-identity')){return n.children.flatMap(x=>[...(x.tag==='button'?[x]:[]),...buttons(x)]);}
 return {get,context,buttons,dialogs,fichas,actions,notices,warnings,plus:()=>plus,tick:()=>timers.get(250)(),observer:()=>observer(),close:id=>{get(id).open=false;observer();}};
}
assert.ok(identidadesNfc.length>600);
{
 const h=harness([bash]);assert.deepEqual(h.buttons().map(b=>b.textContent),['Ver ficha','Registrar adquisición']);assert.deepEqual(h.dialogs,[]);
 h.buttons()[0].onclick();assert.deepEqual(h.fichas,[4]);h.observer();assert.equal(h.get('android-nfc-identity').hidden,false);assert.ok(!h.actions.includes('salir'));
 h.close('compat-dialog');assert.equal(h.buttons().length,2);assert.match(JSON.stringify(h.get('android-nfc-identity')),/Bash/);
 h.buttons()[1].onclick();assert.deepEqual(h.dialogs,[2]);assert.equal(h.plus(),1);assert.equal(bash.quantity,2);
 h.observer();assert.equal(h.get('android-nfc-identity').hidden,false);assert.ok(!h.actions.includes('salir'));
 h.close('quantity-dialog');assert.match(JSON.stringify(h.get('android-nfc-identity')),/2 en colección/);assert.equal(h.plus(),1);
}
{
 const h=harness([bash],{personaje:65000,variante:9});assert.equal(h.buttons().length,0);assert.match(JSON.stringify(h.get('android-nfc-identity')),/aún no catalogada/);
}
{
 const h=harness([bash],{personaje:4,variante:0},'no-compatible');assert.equal(h.buttons().length,0);assert.match(JSON.stringify(h.get('android-nfc-identity')),/no comprobada/);
}
{
 const h=harness([]);assert.equal(h.buttons().length,0);assert.match(JSON.stringify(h.get('android-nfc-identity')),/sin coincidencia|no tiene una coincidencia/);
}
{
 const h=harness([bash,{...bash,id:44}]);assert.equal(h.buttons().length,4);assert.match(JSON.stringify(h.get('android-nfc-identity')),/varias coincidencias/);assert.deepEqual(h.dialogs,[]);
}
{
 const h=harness([{...bash,excluido:true}]);assert.deepEqual(h.buttons().map(b=>b.textContent),['Ver ficha']);
}
{
 const h=harness([bash]);h.context.items=[{...bash,quantity:8}];h.tick();assert.match(JSON.stringify(h.get('android-nfc-identity')),/8 en colección/);h.context.busy=true;h.buttons()[1].onclick();assert.equal(h.dialogs.length,0);h.context.busy=false;h.buttons()[1].onclick();assert.deepEqual(h.dialogs,[8]);assert.equal(h.plus(),1);
}
{
 const h=harness([bash],{personaje:-1,variante:0});assert.equal(h.buttons().length,0);assert.match(JSON.stringify(h.get('android-nfc-identity')),/no válida/);
}
{
 for(const personaje of [1000,2000]){
  const h=harness([{id:40,name:'Boom Jet',series:'Swap Force',quantity:1}],{personaje,variante:8192});
  assert.deepEqual(h.buttons().map(b=>b.textContent),['Ver ficha','Registrar adquisición']);
  assert.match(JSON.stringify(h.get('android-nfc-identity')),/Verifica la figura completa/);
  h.buttons()[1].onclick();h.observer();assert.deepEqual(h.dialogs,[1]);assert.equal(h.plus(),1);
  assert.match(h.warnings[0],/parte superior e inferior/);
  h.close('quantity-dialog');assert.equal(h.buttons().length,2);
 }
}
{
 const h=harness([{id:41,name:'Doom Stone Gold & Bronze',series:'Swap Force',quantity:0}],{personaje:1003,variante:8214});
 h.buttons()[1].onclick();assert.match(h.warnings[0],/comprobación visual/);
}
{
 const h=harness([{id:42,name:'Chain Reaction (Orange?)',series:'Imaginators',quantity:0}],{personaje:626,variante:20513});
 assert.deepEqual(h.buttons().map(b=>b.textContent),['Ver ficha']);
}
{
 const h=harness([bash]);h.buttons()[1].onclick();h.observer();h.context.busy=true;h.close('quantity-dialog');
 h.context.items=[{...bash,quantity:3}];h.context.busy=false;h.tick();
 assert.match(JSON.stringify(h.get('android-nfc-identity')),/3 en colección/);
 assert.equal(h.plus(),1);assert.deepEqual(h.dialogs,[2]);
 h.buttons()[1].onclick();assert.deepEqual(h.dialogs,[2,3]);assert.equal(h.plus(),2);
}
{
 const h=harness([bash]);h.buttons()[0].onclick();h.observer();
 h.get('profile-view').hidden=false;h.observer();assert.equal(h.actions.at(-1),'salir');assert.equal(h.get('android-nfc-identity').hidden,true);
 h.close('compat-dialog');h.get('profile-view').hidden=true;h.observer();assert.equal(h.buttons().length,0);
}
{
 const h=harness([bash]);h.buttons()[0].onclick();h.observer();h.close('compat-dialog');
 h.get('android-nfc-start').onclick();h.tick();assert.equal(h.actions.at(-1),'iniciar');assert.equal(h.get('android-nfc-identity').hidden,true);
}
console.log('Android identidad: 14 escenarios simulados correctos');
