'use strict';
// El perfil comparte el documento de Atlas. El catálogo permanece montado
// para conservar la página, los filtros y el modo de visualización.
let posicionAnterior=0;
let consultaPerfil;

function actualizarProgresoPerfil(){
 const catalogo=items.filter(collectible);
 const propias=catalogo.filter(i=>i.quantity>0);
 const extras=propias.reduce((sum,i)=>sum+i.quantity-1,0);
 $('profile-count').textContent=propias.length+' de '+catalogo.length+' coleccionables';
 const barra=$('profile-progress');
 barra.max=catalogo.length||1;
 barra.value=propias.length;
 barra.hidden=false;
 $('profile-extra').textContent=(catalogo.length-propias.length)+' faltantes · '+extras+' piezas extra';
}

function ocultarIdentidad(){
 consultaPerfil?.abort();
 $('profile-identity').open=false;
 $('profile-identity').hidden=true;
 $('profile-name').textContent='';
 $('profile-email').textContent='';
 $('profile-logout').hidden=true;
}
async function cargarPerfil(){
 ocultarIdentidad();
 $('profile-retry').hidden=true;
 $('profile-status').textContent='Consultando perfil…';
 consultaPerfil=new AbortController();
 const {signal}=consultaPerfil;
 try{
  const r=await fetch('/api/profile',{cache:'no-store',signal});
  if(r.status===401){location.assign('/login');return;}
  if(!r.ok)throw Error();
  const p=await r.json();
  if(signal.aborted)return;
  const google=p.modo==='google';
  $('profile-status').textContent=google?'Cuenta de Google vinculada':'Modo local · Acceso sin Google';
  $('profile-name').textContent=p.nombre;
  $('profile-email').textContent=p.email||'No vinculado';
  $('profile-identity').hidden=false;
  $('profile-logout').hidden=!google;
 }catch{
  if(signal.aborted)return;
  $('profile-status').textContent='No se pudo consultar el perfil.';
  $('profile-retry').hidden=false;
 }
}

function mostrarPerfil(){
 if(!$('profile-view').hidden)return;
 posicionAnterior=window.scrollY;
 $('collection-views').hidden=true;
 $('profile-view').hidden=false;
 $('tools-open').hidden=true;
 $('heading').textContent='Mi perfil';
 document.title='Mi perfil | Skylanders';
 $('profile-return').textContent=view==='all'?'Volver al catálogo':'Volver a '+titles[view];
 for(const b of document.querySelectorAll('nav button[data-view]')){
  b.classList.remove('active');
  b.removeAttribute('aria-current');
 }
 for(const a of document.querySelectorAll('.profile-link'))a.setAttribute('aria-current','page');
 if(items.length||!$('profile-progress').hidden)actualizarProgresoPerfil();
 cargarPerfil();
 $('heading').focus({preventScroll:true});
 window.scrollTo(0,0);
}

function salirPerfil(destino=view){
 if($('profile-view').hidden)return;
 if(location.pathname==='/profile')window.history.replaceState(null,'','/');
 ocultarIdentidad();
 $('profile-view').hidden=true;
 $('collection-views').hidden=false;
 $('tools-open').hidden=false;
 document.title='Skylanders | Collection Manager';
 for(const a of document.querySelectorAll('.profile-link'))a.removeAttribute('aria-current');
 const regresar=destino===view;
 if(regresar){
  $('heading').textContent=titles[view];
  for(const b of document.querySelectorAll('nav button[data-view]')){
   if(b.dataset.view===view){b.classList.add('active');b.setAttribute('aria-current','page');}
  }
 }else setView(destino);
 $('heading').focus({preventScroll:true});
 window.scrollTo(0,regresar?posicionAnterior:0);
}

for(const a of document.querySelectorAll('.profile-link')){
 a.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  e.preventDefault();
  if(location.pathname!=='/profile')window.history.pushState(null,'','/profile');
  mostrarPerfil();
 });
}
window.addEventListener('popstate',()=>location.pathname==='/profile'?mostrarPerfil():salirPerfil());
$('profile-return').onclick=()=>salirPerfil();
$('profile-retry').onclick=cargarPerfil;
$('profile-backup').onclick=()=>$('backup').click();
$('profile-view').querySelector('[data-section="summary"]').onclick=()=>salirPerfil('summary');
// Confirmación accesible de cierre de sesión en Atlas.
const logoutDialog=$('logout-dialog');
let cerrandoSesion=false;
$('profile-logout').onclick=()=>{
 if(cerrandoSesion||logoutDialog.open)return;
 $('logout-error').hidden=true;$('logout-error').replaceChildren();logoutDialog.showModal();
};
for(const id of ['logout-close','logout-cancel'])$(id).onclick=()=>{if(!cerrandoSesion)logoutDialog.close();};
logoutDialog.addEventListener('cancel',e=>{if(cerrandoSesion)e.preventDefault();});
$('logout-accept').onclick=async()=>{
 if(cerrandoSesion||!logoutDialog.open)return;
 cerrandoSesion=true;
 for(const id of ['logout-close','logout-cancel','logout-accept'])$(id).disabled=true;
 $('logout-error').hidden=true;
 try{
  const r=await fetch('/auth/logout',{method:'POST'});
  if(!r.ok&&r.status!==401)throw Error();
  location.replace('/login');
 }catch{
  const n=$('logout-error');n.dataset.tone='error';n.replaceChildren(icono('error'),el('div','No se pudo cerrar la sesión. Inténtalo de nuevo.'));n.hidden=false;
  cerrandoSesion=false;
  for(const id of ['logout-close','logout-cancel','logout-accept'])$(id).disabled=false;
 }
};
const opcionesTema=document.querySelectorAll('[data-choice]');
function actualizarTemaPerfil(){
 for(const b of opcionesTema)b.setAttribute('aria-pressed',String(b.dataset.choice===document.documentElement.dataset.theme));
}
for(const b of opcionesTema)b.onclick=()=>{
 if(b.dataset.choice!==document.documentElement.dataset.theme)document.querySelector('[data-theme-toggle]').click();
};
new MutationObserver(actualizarTemaPerfil).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
actualizarTemaPerfil();
if(location.pathname==='/profile')mostrarPerfil();
