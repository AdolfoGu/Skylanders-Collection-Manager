const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('android/nfc.js','utf8');
const {leerIdentidadNfc,identificarNfc,identidadesNfc}=require('../../web/nfc.js');
const bash={id:4,name:'Bash',series:"Spyro's Adventure",quantity:2};
function harness(records,identidad={personaje:4,variante:0},motivo='leida'){
 const nodes=new Map(),timers=new Map(),actions=[],dialogs=[],fichas=[],notices=[];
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
 const context={items:records,busy:false,leerIdentidadNfc,identificarNfc,collectible:i=>!i.excluido,elementoDe:()=> 'Tierra',picture:()=>new Node('img'),button:(label,fn)=>{const b=new Node('button',label);b.onclick=fn;return b;},abrirFicha:i=>fichas.push(i.id),abrirCantidad:i=>{dialogs.push(i.quantity);get('quantity-dialog').open=true;},notify:t=>notices.push(t),window:{SkylandersNative:{nfcEstado:()=>JSON.stringify(state),nfcAccion:a=>actions.push(a)},addEventListener(){}},document:{hidden:false,getElementById:get,querySelector:()=>get('quantity-dialog').open?{}:null,querySelectorAll:()=>[],addEventListener(){}},el:(t,v)=>new Node(t,v),icono:()=>new Node('svg'),MutationObserver:class{constructor(f){observer=f;}observe(){}},setInterval:(f,ms)=>timers.set(ms,f),setTimeout(){}};
 vm.runInNewContext(source,context);
 function buttons(n=get('android-nfc-identity')){return n.children.flatMap(x=>[...(x.tag==='button'?[x]:[]),...buttons(x)]);}
 return {get,context,buttons,dialogs,fichas,actions,notices,plus:()=>plus,tick:()=>timers.get(250)(),observer:()=>observer()};
}
assert.equal(identidadesNfc.length,43);
{
 const h=harness([bash]);assert.deepEqual(h.buttons().map(b=>b.textContent),['Ver ficha','Registrar adquisición']);assert.deepEqual(h.dialogs,[]);
 h.buttons()[0].onclick();assert.deepEqual(h.fichas,[4]);h.buttons()[1].onclick();assert.deepEqual(h.dialogs,[2]);assert.equal(h.plus(),1);assert.equal(bash.quantity,2);
 h.observer();assert.equal(h.get('android-nfc-identity').hidden,true);assert.equal(h.actions.at(-1),'salir');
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
console.log('Android identidad: 8 escenarios simulados correctos');
