const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('web/theme.js','utf8');
function cargar({saved=null,dark=false,blocked=false}={}){
 let storage=saved;const listeners={},sys={},win={},btn={attrs:{},events:{},label:{},setAttribute(k,v){this.attrs[k]=v},querySelector(){return this.label},addEventListener(k,v){this.events[k]=v}};
 const root={dataset:{}},media={matches:dark,addEventListener(k,v){sys[k]=v}};
 const document={documentElement:root,querySelectorAll:()=>[btn],addEventListener(k,v){listeners[k]=v}};
 const localStorage={getItem(){if(blocked)throw Error();return storage},setItem(k,v){if(blocked)throw Error();storage=v}};
 vm.runInNewContext(code,{document,localStorage,window:{matchMedia:()=>media,addEventListener(k,v){win[k]=v}}});
 listeners.DOMContentLoaded();
 return {root,btn,media,sys,win,stored:()=>storage};
}
let a=cargar();assert.equal(a.root.dataset.theme,'light');a.btn.events.click();assert.equal(a.root.dataset.theme,'dark');assert.equal(a.stored(),'dark');assert.equal(a.btn.attrs['aria-pressed'],'true');assert.equal(a.btn.label.textContent,'Tema claro');
let b=cargar({saved:a.stored()});assert.equal(b.root.dataset.theme,'dark');b.btn.events.click();assert.equal(b.stored(),'light');
let c=cargar({dark:true});assert.equal(c.root.dataset.theme,'dark');c.media.matches=false;c.sys.change();assert.equal(c.root.dataset.theme,'light');
let d=cargar({blocked:true});d.btn.events.click();assert.equal(d.root.dataset.theme,'dark');
for(const path of ['web/index.html','web/login.html']){const h=fs.readFileSync(path,'utf8');assert.match(h,/data-theme-toggle/);assert.match(h,/src="\/theme.js\?/);assert.ok(h.indexOf('/theme.js?')<h.indexOf('rel="stylesheet"'));}
const js=fs.readFileSync('web/app.js','utf8');// El cero también requiere confirmación antes de escribir un movimiento.
for(const quantity of [0,1,12]){
 const calls=[];
 const boton=vm.runInNewContext('('+js.slice(js.indexOf('function botonCantidad'),js.indexOf('function card')).trim()+')',{
   button:(label,click,cls)=>({label,click,cls,setAttribute(){}}),
   abrirCantidad:i=>calls.push(i.quantity)
 })({name:'Bash',quantity});
 assert.equal(boton.label,String(quantity));
 assert.match(boton.cls,/quantity-compact/);
 assert.deepEqual(calls,[]);
 boton.click();
 assert.deepEqual(calls,[quantity]);
}
assert.ok(js.includes('quantity-compact'));
const css=fs.readFileSync('web/style.css','utf8');assert.ok(css.includes('white-space:nowrap;flex-wrap:nowrap'));assert.ok(css.includes(':root[data-theme="dark"] .figure'));
console.log('Temas: preferencia, recarga, controles y cantidad compacta correctos');


const atlas=fs.readFileSync('web/index.html','utf8');
const routes=fs.readFileSync('src/main.rs','utf8');
assert.match(routes,/route\("\/profile",[^\n]*?include_str!\("\.\.\/web\/index\.html"\)/);
assert.match(atlas,/id="profile-view"[^>]*hidden/);
assert.match(atlas,/id="profile-identity" hidden/);
assert.equal((atlas.match(/href="\/profile"/g)||[]).length,2);
assert.match(atlas,/src="profile\.js\?/);
assert.doesNotMatch(js,/function history\(/);
assert.doesNotMatch(css,/#nav \[data-view="portals"\]/);
