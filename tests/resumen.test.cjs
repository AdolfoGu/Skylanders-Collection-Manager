const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('web/index.html','utf8');
const js=fs.readFileSync('web/app.js','utf8');
const inicio=html.indexOf('<section id="summary-view"'),fin=html.indexOf('<section id="catalog">');
assert.ok(inicio>=0&&fin>inicio);
const resumen=html.slice(inicio,fin);
assert.match(resumen,/id="summary-view"[^>]*hidden/);
for(const id of ['metrics','progress','element-progress'])assert.ok(resumen.includes('id="'+id+'"'));
assert.match(html,/data-view="summary"/);
// Comprueba la navegación sin red ni navegador.
const nodos=new Map();
function nodo(id){if(!nodos.has(id))nodos.set(id,{value:'',hidden:false,textContent:'',classList:{toggle(){}},setAttribute(){},removeAttribute(){},addEventListener(){}});return nodos.get(id);}
const ctx=vm.createContext({document:{getElementById:nodo,querySelectorAll:()=>[]},fetch:()=>new Promise(()=>{})});
vm.runInContext(js,ctx);
vm.runInContext("render=()=>{};cargarHistorial=()=>{};setView('summary');",ctx);
assert.equal(nodo('summary-view').hidden,false);
assert.equal(nodo('nfc-view').hidden,true);
assert.equal(nodo('catalog').hidden,true);
assert.equal(nodo('history').hidden,true);
assert.equal(nodo('add').hidden,true);
assert.equal(nodo('heading').textContent,'Resumen de colección');
for(const vista of ['all','owned','missing','duplicates','portals','wishlist','unreleased']){
 vm.runInContext("setView("+JSON.stringify(vista)+")",ctx);
 assert.equal(nodo('summary-view').hidden,true,vista);
 assert.equal(nodo('catalog').hidden,false,vista);
 assert.equal(nodo('history').hidden,true,vista);
 assert.equal(nodo('add').hidden,false,vista);
}
vm.runInContext("setView('history')",ctx);
assert.equal(nodo('summary-view').hidden,true);
assert.equal(nodo('catalog').hidden,true);
assert.equal(nodo('history').hidden,false);
vm.runInContext("setView('nfc')",ctx);
assert.equal(nodo('nfc-view').hidden,false);
assert.equal(nodo('summary-view').hidden,true);
assert.equal(nodo('catalog').hidden,true);
console.log('Resumen: indicadores separados y navegación correcta');

// Ambas facetas son independientes y deben combinarse antes de paginar.
const {coincideJuego}=require('../web/compatibility.js');
ctx.coincideJuego=coincideJuego;
ctx.elementoDe=()=> 'Agua';
vm.runInContext("view='all';items=[{name:'Bash',series:\"Spyro's Adventure\"},{name:'Tree Rex',series:'Giants'},{name:'King Pen',series:'Imaginators'}].map(i=>({...i,category:'Skylanders',source_cell:''}));",ctx);
nodo('series').value='origen:Giants';
nodo('compatible').value='compatible:Imaginators';
assert.equal(vm.runInContext('filtered().map(i=>i.name).join()',ctx),'Tree Rex');
nodo('compatible').value="compatible:Spyro's Adventure";
assert.equal(vm.runInContext('filtered().length',ctx),0);
vm.runInContext('clearFilters()',ctx);
assert.equal(vm.runInContext('filtered().length',ctx),3);
