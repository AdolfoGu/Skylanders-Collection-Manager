'use strict';
// El perfil comparte el documento de Atlas. El catálogo permanece montado
// para conservar la página, los filtros y el modo de visualización.
let posicionAnterior=0;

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
 $('heading').focus({preventScroll:true});
 window.scrollTo(0,0);
}

function salirPerfil(destino=view){
 if($('profile-view').hidden)return;
 if(location.pathname==='/profile')window.history.replaceState(null,'','/');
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
$('profile-view').querySelector('[data-section="summary"]').onclick=()=>salirPerfil('summary');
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
