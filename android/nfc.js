'use strict';
// Android únicamente. El lector USB y el catálogo web no cambian.
(()=>{
 const n=window.SkylandersNative,$n=id=>document.getElementById(id);
 const panel=$n('android-nfc-panel');
 if(!panel||!n)return;
 const estado=$n('android-nfc-status'),datos=$n('android-nfc-data'),iniciar=$n('android-nfc-start'),cancelar=$n('android-nfc-stop'),ajustes=$n('android-nfc-settings');
 const vista=$n('nfc-view'),perfil=$n('profile-view'),coleccion=$n('collection-views'),identidad=$n('android-nfc-identity');
 let abierta=false,enVista=false,primerPlano=true,anterior='',pendiente=false,revisionCatalogo=null,ultimoEstado='';
 const enviar=a=>{try{n.nfcAccion(a);}catch{pintar({estado:'error',titulo:'Lector no disponible',detalle:'Comprueba la instalación de Android.',disponible:false,habilitado:false});}};
 function pintar(s){
  ultimoEstado=s.estado;
  const leyendo=s.estado==='leyendo';
  const tono=s.estado==='detectado'?'success':s.estado==='error'?'error':['sin-nfc','desactivado','tiempo','pausado'].includes(s.estado)?'warning':'info';
  const c=el('div');c.append(el('strong',String(s.titulo||'Lector NFC')),el('p',String(s.detalle||'')));
  estado.dataset.tone=tono;estado.dataset.mode=s.estado;estado.replaceChildren(icono(['listo','leyendo'].includes(s.estado)?'nfc':{success:'exito',error:'error',warning:'aviso',info:'info'}[tono]),c);
  iniciar.hidden=!s.disponible||!s.habilitado||leyendo;
  iniciar.disabled=pendiente;
  iniciar.textContent=s.estado==='detectado'?'Escanear otra etiqueta':'Iniciar lectura NFC';
  cancelar.hidden=!leyendo;
  ajustes.hidden=!s.disponible||s.habilitado;
  const r=s.estado==='detectado'?s.resultado:null;
  datos.hidden=!r;datos.replaceChildren();$n('android-nfc-details').hidden=!r;
  identidad.hidden=!r;identidad.replaceChildren();
  if(!r)return;
  mostrarIdentidad(r);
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
  datos.append(dl,el('p','Solo se consultó la identidad. No se escribieron etiquetas ni se modificó tu colección por escanear.','muted'));
 }
 function mostrarIdentidad(r){
  const bloque=el('div',undefined,'nfc-identity-result');
  identidad.append(bloque);
  if(r.identidadEstado!=='leida'){
   const mensajes={'no-compatible':'El teléfono no expone MIFARE Classic 1K compatible. Puedes usar el JSON del portal USB.','sin-acceso':'No se pudo acceder al encabezado. Intenta otra vez o usa el portal USB.','retirada':'La figura se retiró antes de completar la lectura. Vuelve a escanear.','invalida':'El encabezado no superó las comprobaciones de integridad. No se asignará ninguna figura.'};
   bloque.append(el('h3','Identidad no comprobada'),el('p',mensajes[r.identidadEstado]||'No se dispone de una identidad digital verificada.','muted'));return;
  }
  let d,resultado;
  try{d=leerIdentidadNfc(JSON.stringify(r.identidad));resultado=identificarNfc(d,items);}
  catch{bloque.append(el('h3','Identidad no válida'),el('p','No se asignó ninguna figura.','muted'));return;}
  bloque.append(el('p','Personaje: '+d.personaje+' · Variante: '+d.variante,'muted'));
  if(!resultado.referencia){bloque.append(el('h3','Identidad aún no catalogada'),el('p','La identidad digital se leyó correctamente, pero el diccionario no contiene este par. No se asignará una figura incorrecta.','muted'));return;}
  bloque.append(el('h3',resultado.referencia));
  if(!resultado.coincidencias.length){bloque.append(el('p','La referencia no tiene una coincidencia exacta en el catálogo.','muted'));return;}
  const avisoSwap=resultado.parcial?'Se leyó una mitad SWAP Force. Verifica que la figura completa (parte superior e inferior) corresponda al personaje y a la edición seleccionados antes de registrar la adquisición.'+(resultado.dudosa?' Esta variante también requiere comprobación visual.':''):'';
  if(avisoSwap||resultado.dudosa){
   const aviso=el('div',undefined,'atlas-feedback'),texto=el('div');
   aviso.dataset.tone='warning';
   texto.append(el('strong',avisoSwap?'Verifica la figura completa':'Variante por comprobar'),el('p',avisoSwap||'Variante documentada con dudas. Consulta la ficha, pero no se habilita adquisición NFC.'));
   aviso.append(icono('aviso'),texto);bloque.append(aviso);
  }
  bloque.append(el('p',resultado.coincidencias.length>1?'Hay varias coincidencias. Compara la edición física y elige el registro correcto.':'Comprueba la figura y su edición. El código digital no demuestra autenticidad.','muted'));
  for(const i of resultado.coincidencias){
   const tarjeta=el('div',undefined,'nfc-identified-card');
   const cuerpo=el('div',undefined,'nfc-identified-body');
   cuerpo.append(el('strong',i.name),el('p',i.series+' · '+elementoDe(i),'muted'),el('p',i.quantity+' en colección','muted'));
   const acciones=el('div',undefined,'nfc-actions');
   function actual(){
    if(!abierta||pendiente||ultimoEstado!=='detectado'||busy||document.querySelector('dialog[open]'))return null;
    return items.find(x=>x.id===i.id&&x.name===i.name&&x.series===i.series)||null;
   }
   acciones.append(button('Ver ficha',()=>{const x=actual();if(x)abrirFicha(x);else notify('Espera a que termine la operación o vuelve a escanear.');},'secondary','juego'));
   if(collectible(i)&&(!resultado.dudosa||resultado.parcial)){
    const agregar=button('Registrar adquisición',()=>{
     const x=actual();if(!x||!collectible(x)||x.quantity>=10000){notify('No se puede registrar ahora. Comprueba la cantidad o vuelve a escanear.');return;}
     // Reutiliza el diálogo y el POST de movimiento existentes. No escribe por escanear.
     abrirCantidad(x,avisoSwap);
     if($n('quantity-dialog').open)$n('quantity-plus').click();
    },'primary','cantidad');
    acciones.append(agregar);
   }
   tarjeta.append(picture(i),cuerpo,acciones);bloque.append(tarjeta);
  }
 }
 function render(force=false){
  if(!abierta)return;
  try{const raw=n.nfcEstado();if(force||raw!==anterior||revisionCatalogo!==items){anterior=raw;revisionCatalogo=items;pintar(JSON.parse(raw));}}
  catch{pintar({estado:'error',titulo:'Lector no disponible',detalle:'Comprueba la instalación.',disponible:false,habilitado:false});}
 }
 function limpiarResultado(){
  identidad.hidden=true;identidad.replaceChildren();datos.hidden=true;datos.replaceChildren();$n('android-nfc-details').hidden=true;
 }
 function abandonar(){
  abierta=false;enVista=false;pendiente=false;anterior='';ultimoEstado='';
  limpiarResultado();enviar('salir');
 }
 function revisar(){
  const dentro=primerPlano&&!document.hidden&&!vista.hidden&&perfil.hidden&&(!coleccion||!coleccion.hidden);
  if(!dentro){if(enVista)abandonar();return;}
  enVista=true;
  const modal=!!document.querySelector('dialog[open]');
  if(modal){
   if(abierta){
    abierta=false;anterior='';pendiente=false;
    // Una etiqueta detectada ya detuvo el lector nativo. Conservar su resultado.
    // Una búsqueda aún activa sí se cancela para evitar lecturas bajo un modal.
    if(ultimoEstado!=='detectado'){ultimoEstado='';limpiarResultado();enviar('salir');}
   }
   return;
  }
  if(!abierta){abierta=true;anterior='';enviar('estado');render(true);}
 }
 iniciar.onclick=()=>{if(!abierta||pendiente||iniciar.hidden)return;pendiente=true;iniciar.disabled=true;enviar('iniciar');setTimeout(()=>{pendiente=false;render(true);},350);};
 cancelar.onclick=()=>{if(abierta){enviar('cancelar');}};
 ajustes.onclick=()=>{if(abierta&&!ajustes.hidden)enviar('ajustes');};
 const observador=new MutationObserver(revisar);
 for(const nodo of [vista,perfil,coleccion,...document.querySelectorAll('dialog')])if(nodo)observador.observe(nodo,{attributes:true,attributeFilter:['hidden','open']});
 window.addEventListener('skylanders-android-pause',()=>{primerPlano=false;revisar();});
 window.addEventListener('skylanders-android-resume',()=>{primerPlano=true;revisar();if(abierta){enviar('estado');render(true);}});
 document.addEventListener('visibilitychange',revisar);
 window.addEventListener('pagehide',abandonar);
 setInterval(()=>{revisar();render();},250);
 setInterval(()=>{if(abierta)enviar('estado');},1000);
 revisar();
})();
