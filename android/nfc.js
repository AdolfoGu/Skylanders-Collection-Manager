'use strict';
// Android únicamente. El lector USB y el catálogo web no cambian.
(()=>{
 const n=window.SkylandersNative,$n=id=>document.getElementById(id);
 const panel=$n('android-nfc-panel');
 if(!panel||!n)return;
 const estado=$n('android-nfc-status'),datos=$n('android-nfc-data'),iniciar=$n('android-nfc-start'),cancelar=$n('android-nfc-stop'),ajustes=$n('android-nfc-settings');
 const vista=$n('nfc-view'),perfil=$n('profile-view'),coleccion=$n('collection-views');
 let abierta=false,primerPlano=true,anterior='',pendiente=false;
 const enviar=a=>{try{n.nfcAccion(a);}catch{pintar({estado:'error',titulo:'Lector no disponible',detalle:'Comprueba la instalación de Android.',disponible:false,habilitado:false});}};
 function pintar(s){
  const leyendo=s.estado==='leyendo';
  const tono=s.estado==='detectado'?'success':s.estado==='error'?'error':['sin-nfc','desactivado','tiempo','pausado'].includes(s.estado)?'warning':'info';
  const c=el('div');c.append(el('strong',String(s.titulo||'Lector NFC')),el('p',String(s.detalle||'')));
  estado.dataset.tone=tono;estado.replaceChildren(icono({success:'exito',error:'error',warning:'aviso',info:'info'}[tono]),c);
  iniciar.hidden=!s.disponible||!s.habilitado||leyendo;
  iniciar.disabled=pendiente;
  iniciar.textContent=s.estado==='detectado'?'Escanear otra etiqueta':'Iniciar lectura';
  cancelar.hidden=!leyendo;
  ajustes.hidden=!s.disponible||s.habilitado;
  const r=s.estado==='detectado'?s.resultado:null;
  datos.hidden=!r;datos.replaceChildren();
  if(!r)return;
  const dl=el('dl');
  const fila=(k,v)=>{const d=el('div');d.append(el('dt',k),el('dd',String(v)));dl.append(d);};
  fila('UID',r.uid||'No disponible');
  fila('Longitud del UID',Number.isInteger(r.longitudUid)?r.longitudUid+' bytes':'No disponible');
  fila('Tecnologías',Array.isArray(r.tecnologias)&&r.tecnologias.length?r.tecnologias.join(', '):'No disponibles');
  if(typeof r.atqa==='string')fila('ATQA',r.atqa||'No disponible');
  if(typeof r.sak==='string')fila('SAK',r.sak);
  if(Number.isInteger(r.capacidad))fila('Capacidad MIFARE Classic',r.capacidad+' bytes');
  if(Number.isInteger(r.sectores))fila('Sectores',r.sectores);
  if(Number.isInteger(r.bloques))fila('Bloques',r.bloques);
  if(Number.isInteger(r.ultralight))fila('Tipo MIFARE Ultralight (Android)',r.ultralight);
  datos.append(dl,el('p','No se leyeron sectores protegidos ni se modificó tu colección.','muted'));
 }
 function render(force=false){
  if(!abierta)return;
  try{const raw=n.nfcEstado();if(force||raw!==anterior){anterior=raw;pintar(JSON.parse(raw));}}
  catch{pintar({estado:'error',titulo:'Lector no disponible',detalle:'Comprueba la instalación.',disponible:false,habilitado:false});}
 }
 function revisar(){
  const actual=primerPlano&&!document.hidden&&!vista.hidden&&perfil.hidden&&(!coleccion||!coleccion.hidden)&&!document.querySelector('dialog[open]');
  if(actual===abierta)return;
  abierta=actual;anterior='';
  if(abierta){enviar('estado');render(true);}
  else{pendiente=false;enviar('salir');}
 }
 iniciar.onclick=()=>{if(!abierta||pendiente||iniciar.hidden)return;pendiente=true;iniciar.disabled=true;enviar('iniciar');setTimeout(()=>{pendiente=false;render(true);},350);};
 cancelar.onclick=()=>{if(abierta){enviar('cancelar');}};
 ajustes.onclick=()=>{if(abierta&&!ajustes.hidden)enviar('ajustes');};
 const observador=new MutationObserver(revisar);
 for(const nodo of [vista,perfil,coleccion,...document.querySelectorAll('dialog')])if(nodo)observador.observe(nodo,{attributes:true,attributeFilter:['hidden','open']});
 window.addEventListener('skylanders-android-pause',()=>{primerPlano=false;revisar();});
 window.addEventListener('skylanders-android-resume',()=>{primerPlano=true;revisar();if(abierta){enviar('estado');render(true);}});
 document.addEventListener('visibilitychange',revisar);
 window.addEventListener('pagehide',()=>{abierta=false;enviar('salir');});
 setInterval(()=>{revisar();render();},250);
 setInterval(()=>{if(abierta)enviar('estado');},1000);
 revisar();
})();
