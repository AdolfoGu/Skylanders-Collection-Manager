'use strict';
(()=>{
 const $d=id=>document.getElementById(id);
 let ocupado=false,habilitado=false,conectado=false,auto=false,conflicto=false,temporizador;
 const clave='skylanders-drive-auto-v1';
 try{auto=localStorage.getItem(clave)==='1';}catch{}
 function preferencia(v){auto=v;try{localStorage.setItem(clave,v?'1':'0');}catch{}acciones();}
 $d('drive-auto').checked=auto;
 const botones=['drive-connect','drive-backup','drive-latest','drive-disconnect','drive-retry'];
 function aviso(id,tone,titulo,detalle){
  const n=$d(id),c=el('div');n.dataset.tone=tone;c.append(el('strong',titulo));if(detalle)c.append(el('p',detalle));
  n.replaceChildren(icono({info:'info',success:'exito',error:'error',warning:'aviso'}[tone]),c);n.hidden=false;
 }
 function acciones(){
  $d('drive-connect').hidden=!habilitado||conectado;
  for(const id of ['drive-backup','drive-latest','drive-disconnect'])$d(id).hidden=!habilitado||!conectado;
  for(const id of botones)$d(id).disabled=ocupado;
  $d('drive-auto').disabled=ocupado||!conectado;
  $d('drive-auto').checked=auto;
 }
 async function consultar(){
  const s=await api('drive/status');habilitado=s.habilitado;conectado=s.conectado;
  if(!habilitado)aviso('drive-status','info','Inicia sesión con Google','El modo local no permite conectar Drive.');
  else if(conectado)aviso('drive-status','success','Drive conectado','Autorización temporal activa. Tus partidas se guardan en la carpeta privada Partidas.');
  else aviso('drive-status','info','Drive no conectado','Autoriza únicamente el almacenamiento privado de Skylanders.');
  acciones();
 }
 async function ejecutar(fn){
  if(ocupado)return;ocupado=true;acciones();$d('drive-result').hidden=true;
  try{await fn();}
  catch(e){
   if(e.status===412){conflicto=true;aviso('drive-result','warning','Hay una versión distinta en Drive','El respaldo automático se detuvo. Descarga la última copia y revisa las diferencias antes de decidir.');return;}
   if(e.status===409){conectado=false;aviso('drive-status','info','Drive no conectado','Vuelve a autorizar el acceso.');}
   aviso('drive-result',e.status===404?'info':'error',e.status===404?'Aún no hay copias':e.status===409?'Conexión caducada':'No se pudo completar la operación',e.status===404?'Guarda primero una copia en Drive.':e.status===409?'Conecta Drive nuevamente.':'Revisa la conexión y la configuración de Google Drive. Tu colección local permanece intacta.');
  }finally{ocupado=false;acciones();}
 }
 $d('drive-retry').onclick=()=>ejecutar(consultar);
 $d('drive-connect').onclick=()=>ejecutar(async()=>{const r=await api('drive/connect',{method:'POST'});const u=new URL(r.url);if(u.origin!=='https://accounts.google.com')throw Error();location.assign(u.href);});
 $d('drive-disconnect').onclick=()=>ejecutar(async()=>{await api('drive/disconnect',{method:'POST'});preferencia(false);await consultar();aviso('drive-result','info','Drive desconectado','Las copias guardadas permanecen en tu cuenta.');});
 $d('drive-backup').onclick=()=>ejecutar(async()=>{aviso('drive-result','info','Guardando copia…','No se reemplazarán archivos existentes.');const r=await api('drive/backup',{method:'POST'});conflicto=false;aviso('drive-result','success',r.creado?'Copia guardada':'Esta copia ya existe','Tus registros e historial están respaldados en Drive.');});
 $d('drive-latest').onclick=()=>ejecutar(async()=>{aviso('drive-result','info','Descargando copia…','Se validará el archivo antes de descargarlo.');const g=await api('drive/latest');saveFile('skylanders-drive.sav',JSON.stringify(g,null,2),'application/json');aviso('drive-result','success','Copia preparada','Si deseas recuperarla, usa Recuperar colección y revisa las diferencias.');});
 // La preferencia es local; cada intento se comprueba en el servidor.
 async function automatico(){
  if(!auto||!conectado||ocupado||conflicto||document.hidden||!navigator.onLine)return;
  await ejecutar(async()=>{
   const r=await api('drive/automatic',{method:'POST'});
   aviso('drive-result','success',r.creado?'Partida guardada automáticamente':'Respaldo al día','Se conserva tu copia privada. No se han importado cambios de otros equipos.');
  });
 }
 function programar(){
  clearTimeout(temporizador);
  temporizador=setTimeout(automatico,1500);
 }
 $d('drive-auto').onchange=()=>{preferencia($d('drive-auto').checked);conflicto=false;if(auto)programar();};
 window.addEventListener('skylanders-collection-changed',programar);
 window.addEventListener('online',programar);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)programar();});
 setInterval(automatico,60000);
 const params=new URLSearchParams(location.search),resultado=params.get('drive');
 ejecutar(async()=>{await consultar();if(conectado&&auto)programar();if(resultado==='error')aviso('drive-result','error','No se autorizó Drive','Verifica el consentimiento, la cuenta y la URI de redirección.');else if(resultado==='connected'&&conectado)aviso('drive-result','success','Google Drive autorizado','Puedes guardar una copia privada.');});
 if(resultado){params.delete('drive');const q=params.toString();history.replaceState(null,'',location.pathname+(q?'?'+q:'')+location.hash);}
 // Refresca el estado al volver al perfil.
 for(const a of document.querySelectorAll('.profile-link'))a.addEventListener('click',()=>ejecutar(consultar));
})();
