'use strict';
(()=>{
 const $d=id=>document.getElementById(id);
 let ocupado=false,habilitado=false,conectado=false,auto=false,conflicto=false,temporizador;
 // Activación explícita: la antigua preferencia de respaldo no autoriza recuperar datos.
 const clave='skylanders-drive-sync-v1';
 try{auto=localStorage.getItem(clave)==='1';}catch{}
 function preferencia(v){auto=v;try{localStorage.setItem(clave,v?'1':'0');}catch{}acciones();}
 const botones=['drive-connect','drive-sync','drive-backup','drive-latest','drive-disconnect','drive-retry','drive-local'];
 function aviso(id,tone,titulo,detalle){
  const n=$d(id),c=el('div');n.dataset.tone=tone;c.append(el('strong',titulo));if(detalle)c.append(el('p',detalle));
  n.replaceChildren(icono({info:'info',success:'exito',error:'error',warning:'aviso'}[tone]),c);n.hidden=false;
 }
 function acciones(){
  $d('drive-connect').hidden=!habilitado||conectado;
  for(const id of ['drive-sync','drive-backup','drive-latest','drive-disconnect'])$d(id).hidden=!habilitado||!conectado;
  $d('drive-local').hidden=!conflicto;
  for(const id of botones)$d(id).disabled=ocupado;
  $d('drive-auto').disabled=ocupado||!conectado;$d('drive-auto').checked=auto;
 }
 async function consultar(){
  const s=await api('drive/status');habilitado=s.habilitado;conectado=s.conectado;
  if(!habilitado)aviso('drive-status','info','Inicia sesión con Google','El modo local no permite conectar Drive.');
  else if(conectado)aviso('drive-status','success','Drive conectado','Almacenamiento privado · Partidas.');
  else aviso('drive-status','info','Drive no conectado','Autoriza únicamente el almacenamiento privado de Skylanders.');
  acciones();
 }
 async function ejecutar(fn){
  if(ocupado)return;ocupado=true;acciones();$d('drive-result').hidden=true;
  try{await fn();}
  catch(e){
   if(e.status===412){conflicto=true;aviso('drive-result','warning','Sincronización en pausa','Hay cambios distintos o una partida sin origen verificable. Guarda la copia local y descarga la última de Drive para revisarlas. No se combinaron cambios.');return;}
   if(e.status===409){conectado=false;aviso('drive-status','info','Drive no conectado','Vuelve a autorizar el acceso.');}
   aviso('drive-result',e.status===404?'info':'error',e.status===404?'Aún no hay copias':e.status===409?'Conexión caducada':'No se pudo completar la operación',e.status===404?'Guarda primero una copia en Drive.':e.status===409?'Conecta Drive nuevamente.':'Revisa la conexión. Los cambios locales se conservan.');
  }finally{ocupado=false;acciones();}
 }
 function fecha(v){
  const f=new Date(v);$d('drive-last').textContent=Number.isNaN(f.getTime())?'Última partida comprobada.':'Última partida comprobada: '+f.toLocaleString('es-MX');
  $d('drive-last').hidden=false;
 }
 function libre(){return !busy&&!document.querySelector('dialog[open]');}
 async function sincronizar(manual=false){
  if(ocupado||!conectado||(!manual&&(!auto||conflicto||document.hidden||!navigator.onLine)))return;
  if(!libre()){if(manual)aviso('drive-result','info','Termina la edición','Cierra el diálogo o guarda los cambios antes de sincronizar.');return;}
  await ejecutar(async()=>{
   busy=true;
   try{
    aviso('drive-result','info','Sincronizando…','Comprobando las versiones local y remota.');
    const r=await api('drive/sync',{method:'POST'});
    conflicto=false;fecha(r.fecha);
    if(r.accion==='descarga'){
     try{await reload();if(view==='history')await cargarHistorial();}
     catch{aviso('drive-result','warning','Partida recuperada','Recarga la página para consultar los datos actualizados.');return;}
     notify('Colección actualizada desde Drive.',true);
    }
    aviso('drive-result','success',r.accion==='descarga'?'Progreso recuperado':r.accion==='subida'?'Cambios guardados en Drive':'Colección al día',r.accion==='descarga'?'Se conservó una copia local anterior.':'La versión local y la nube se han comprobado.');
   }finally{busy=false;}
  });
 }
 function programar(){clearTimeout(temporizador);temporizador=setTimeout(()=>sincronizar(),1500);}
 $d('drive-retry').onclick=()=>ejecutar(async()=>{await consultar();if(auto&&conectado&&!conflicto)programar();});
 $d('drive-connect').onclick=()=>ejecutar(async()=>{const r=await api('drive/connect',{method:'POST'});const u=new URL(r.url);if(u.origin!=='https://accounts.google.com')throw Error();location.assign(u.href);});
 $d('drive-disconnect').onclick=()=>ejecutar(async()=>{await api('drive/disconnect',{method:'POST'});preferencia(false);conflicto=false;$d('drive-last').hidden=true;await consultar();aviso('drive-result','info','Drive desconectado','Las copias guardadas permanecen en tu cuenta.');});
 $d('drive-sync').onclick=()=>sincronizar(true);
 $d('drive-backup').onclick=()=>ejecutar(async()=>{
  aviso('drive-result','info','Guardando copia…','Se comprueba el origen de la partida.');
  const r=await api('drive/backup',{method:'POST'});conflicto=false;fecha(r.fecha);
  aviso('drive-result','success',r.creado?'Copia guardada':'Esta copia ya existe','Tus registros e historial están respaldados en Drive.');
 });
 $d('drive-latest').onclick=()=>ejecutar(async()=>{
  aviso('drive-result','info','Descargando copia…','Se validará el archivo antes de descargarlo.');
  const g=await api('drive/latest');saveFile('skylanders-drive.sav',JSON.stringify(g,null,2),'application/json');
  aviso('drive-result','success','Copia preparada','Si deseas recuperarla, usa Recuperar colección y revisa las diferencias.');
 });
 $d('drive-local').onclick=()=>ejecutar(async()=>{
  const g=await api('save');saveFile('skylanders-local.sav',JSON.stringify(g,null,2),'application/json');
  aviso('drive-result','warning','Copia local preparada','Conserva las dos partidas. La sincronización sigue en pausa hasta revisar el conflicto.');
 });
 $d('drive-auto').onchange=()=>{preferencia($d('drive-auto').checked);if(auto){conflicto=false;programar();}};
 window.addEventListener('skylanders-collection-changed',programar);
 window.addEventListener('online',programar);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)programar();});
 setInterval(()=>sincronizar(),60000);
 const params=new URLSearchParams(location.search),resultado=params.get('drive');
 ejecutar(async()=>{await consultar();if(conectado&&auto)programar();if(resultado==='error')aviso('drive-result','error','No se autorizó Drive','Verifica el consentimiento, la cuenta y la URI de redirección.');else if(resultado==='connected'&&conectado)aviso('drive-result','success','Google Drive autorizado','Puedes sincronizar o guardar una copia privada.');});
 if(resultado){params.delete('drive');const q=params.toString();history.replaceState(null,'',location.pathname+(q?'?'+q:'')+location.hash);}
 for(const a of document.querySelectorAll('.profile-link'))a.addEventListener('click',()=>ejecutar(async()=>{await consultar();if(auto&&conectado&&!conflicto)programar();}));
})();
