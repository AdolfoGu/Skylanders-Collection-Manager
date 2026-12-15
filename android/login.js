'use strict';
// Acceso local explícito o vinculación nativa. No contiene OAuth web ni tokens.
(()=>{
 const n=window.SkylandersNative,$=id=>document.getElementById(id);
 const conectar=$('android-login-google'),local=$('android-login-local'),confirmar=$('android-login-confirm'),cancelar=$('android-login-cancel'),aviso=$('android-login-status'),correo=$('android-login-email');
 let pendiente=false,anterior='',reconociendo=false;
 function leer(){try{return JSON.parse(n.googleEstado());}catch{return null;}}
 function render(){
  const s=leer();
  if(!s){conectar.disabled=true;confirmar.hidden=cancelar.hidden=true;local.disabled=false;aviso.textContent='Google no está disponible. Puedes continuar en modo local.';return;}
  if(s.vinculado){if(!reconociendo){reconociendo=true;location.replace('/');}return;}
  const candidato=!!s.candidato,ocupado=!!s.ocupado||pendiente;
  conectar.hidden=candidato;conectar.disabled=ocupado;
  confirmar.hidden=cancelar.hidden=!candidato;confirmar.disabled=cancelar.disabled=ocupado;
  local.disabled=ocupado||candidato;
  correo.hidden=!candidato;correo.textContent=candidato?'Cuenta seleccionada: '+s.candidato:'';
  const mensaje=[s.mensaje,s.detalle].filter(Boolean).join('. ');
  if(mensaje!==anterior){aviso.textContent=mensaje;anterior=mensaje;}
  aviso.dataset.tone=s.tono||'info';
 }
 function enviar(a){
  if(pendiente||reconociendo)return;
  pendiente=true;render();
  try{n.googleAccion(a,'');}catch{aviso.textContent='No se pudo iniciar Google. Inténtalo de nuevo.';}
  setTimeout(()=>{pendiente=false;render();},350);
 }
 conectar.onclick=()=>enviar('conectar');
 confirmar.onclick=()=>enviar('confirmar');
 cancelar.onclick=()=>enviar('cancelar');
 local.onclick=()=>{if(!local.disabled&&!reconociendo){reconociendo=true;location.replace('/');}};
 render();setInterval(render,350);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
})();
