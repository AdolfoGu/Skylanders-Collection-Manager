'use strict';
// Preferencia visual del navegador, compartida entre acceso, perfil y catálogo.
(()=>{
 const clave='skylanders-theme';
 const raiz=document.documentElement;
 const sistema=window.matchMedia('(prefers-color-scheme: dark)');
 function guardado(){try{const v=localStorage.getItem(clave);return v==='dark'||v==='light'?v:null;}catch{return null;}}
 let preferencia=guardado();
 function aplicar(){
   const oscuro=(preferencia|| (sistema.matches?'dark':'light'))==='dark';
   raiz.dataset.theme=oscuro?'dark':'light';
   for(const b of document.querySelectorAll('[data-theme-toggle]')){
     b.setAttribute('aria-pressed',String(oscuro));
     b.setAttribute('title',oscuro?'Cambiar a tema claro':'Cambiar a tema oscuro');
     const texto=b.querySelector('[data-theme-label]');
     if(texto)texto.textContent=oscuro?'Tema claro':'Tema oscuro';
   }
 }
 aplicar();
 document.addEventListener('DOMContentLoaded',()=>{
   for(const b of document.querySelectorAll('[data-theme-toggle]')){
     b.addEventListener('click',()=>{
       preferencia=raiz.dataset.theme==='dark'?'light':'dark';
       try{localStorage.setItem(clave,preferencia);}catch{}
       aplicar();
     });
   }
   aplicar();
 });
 sistema.addEventListener('change',()=>{if(!preferencia)aplicar();});
 window.addEventListener('storage',e=>{if(e.key===clave||e.key===null){preferencia=guardado();aplicar();}});
})();
