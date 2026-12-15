'use strict';
// Se agrega al theme.js empaquetado, después de aplicar el tema ATLAS.
// La versión web original no se modifica.
(()=>{
 const native=window.SkylandersNative;
 if(!native||typeof native.tema!=='function')return;
 const raiz=document.documentElement;
 function sincronizar(){
  const tema=raiz.dataset.theme;
  if(tema!=='light'&&tema!=='dark')return;
  try{native.tema(tema);}catch{}
 }
 new MutationObserver(sincronizar).observe(raiz,{attributes:true,attributeFilter:['data-theme']});
 sincronizar();
 window.addEventListener('skylanders-android-resume',sincronizar);
})();
