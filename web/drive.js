'use strict';
(()=>{
 const $d=id=>document.getElementById(id);
 let ocupado=false,habilitado=false,conectado=false,auto=false,conflicto=false,estadoPendiente=false;
 // Activación explícita: la antigua preferencia de respaldo no autoriza recuperar datos.
 const clave='skylanders-drive-sync-v1';
 try{auto=localStorage.getItem(clave)==='1';}catch{}
 function preferencia(v){auto=v;try{localStorage.setItem(clave,v?'1':'0');}catch{}if(!v)politica.suspender();acciones();}
 const botones=['drive-connect','drive-sync','drive-backup','drive-latest','drive-disconnect','drive-retry','drive-local','drive-conflicts'];
 function aviso(id,tone,titulo,detalle){
  const n=$d(id),c=el('div');n.dataset.tone=tone;c.append(el('strong',titulo));if(detalle)c.append(el('p',detalle));
  n.replaceChildren(icono({info:'info',success:'exito',error:'error',warning:'aviso'}[tone]),c);n.hidden=false;
 }
 function acciones(){
  $d('drive-connect').hidden=!habilitado||conectado;
  for(const id of ['drive-sync','drive-backup','drive-latest','drive-disconnect','drive-conflicts'])$d(id).hidden=!habilitado||!conectado;
  $d('drive-local').hidden=!conflicto;
  for(const id of botones)$d(id).disabled=ocupado;
  $d('drive-auto').disabled=ocupado||!conectado;$d('drive-auto').checked=auto;
 }
 async function consultar(){
  estadoPendiente=true;
  const s=await api('drive/status');habilitado=s.habilitado;conectado=s.conectado;estadoPendiente=false;
  if(!habilitado)aviso('drive-status','info','Inicia sesión con Google','El modo local no permite conectar Drive.');
  else if(conectado)aviso('drive-status','success','Drive conectado',s.persistente?'Autorización guardada · renovación automática · Partidas privadas.':'Almacenamiento privado · Partidas.');
  else aviso('drive-status','info','Drive no conectado','Autoriza únicamente el almacenamiento privado de Skylanders.');
  acciones();
 }
 async function ejecutar(fn){
  if(ocupado)return;ocupado=true;acciones();$d('drive-result').hidden=true;
  try{await fn();}
  catch(e){
   if(estadoPendiente){conectado=false;aviso('drive-status','warning','No se pudo comprobar Drive','La autorización guardada no se elimina por errores de conexión. Reintenta cuando tengas internet.');}
   if(e.status===412){conflicto=true;aviso('drive-result','warning','Sincronización en pausa','Hay cambios distintos o una partida sin origen verificable. Abre Revisar partidas para comparar y elegir qué versión conservar.');return;}
   if(e.status===409){conectado=false;aviso('drive-status','info','Drive no conectado','Vuelve a autorizar el acceso.');}
   aviso('drive-result',e.status===404?'info':'error',e.status===404?'Aún no hay copias':e.status===409?'Conexión caducada':'No se pudo completar la operación',e.status===404?'Guarda primero una copia en Drive.':e.status===409?'Conecta Drive nuevamente.':'Revisa la conexión. Los cambios locales se conservan.');
  }finally{ocupado=false;acciones();}
 }
 function fecha(v){
  const f=new Date(v);$d('drive-last').textContent=Number.isNaN(f.getTime())?'Última partida comprobada.':'Última partida comprobada: '+f.toLocaleString('es-MX');
  $d('drive-last').hidden=false;
 }
 function libre(){return !busy&&!document.querySelector('dialog[open]');}
 const politica=politicaSync({ejecutar:()=>sincronizar(false),disponible:()=>auto&&!conflicto&&!document.hidden&&navigator.onLine&&(conectado||estadoPendiente),libre:()=>!ocupado&&libre()});
 async function sincronizar(manual=false){
  if(ocupado||(!conectado&&!estadoPendiente)||(!manual&&(!auto||conflicto||document.hidden||!navigator.onLine))){if(!manual)politica.terminar('omitida');return;}
  if(!libre()){if(manual)aviso('drive-result','info','Termina la edición','Cierra el diálogo o guarda los cambios antes de sincronizar.');else politica.terminar('omitida');return;}
  if(manual)politica.manual();
  let cierre='error';
  await ejecutar(async()=>{
   busy=true;
   try{
    if(estadoPendiente)await consultar();
    if(!conectado){cierre='autorizacion';return;}
    aviso('drive-result','info','Sincronizando…','Comprobando las versiones local y remota.');
    const r=await api('drive/sync',{method:'POST'});
    conflicto=false;cierre='ok';fecha(r.fecha);
    if(r.accion==='descarga'){
     try{await reload();if(view==='history')await cargarHistorial();}
     catch{cierre='revision';aviso('drive-result','warning','Partida recuperada','Recarga la página para consultar los datos actualizados.');return;}
     notify('Colección actualizada desde Drive.',true);
    }
    aviso('drive-result','success',r.accion==='descarga'?'Progreso recuperado':r.accion==='subida'?'Cambios guardados en Drive':'Colección al día',r.accion==='descarga'?'Se conservó una copia local anterior.':'La versión local y la nube se han comprobado.');
   }catch(e){
    cierre=e.status===412?'conflicto':[401,403,409].includes(e.status)?'autorizacion':e.status===400?'revision':'error';throw e;
   }finally{busy=false;}
  });
  politica.terminar(cierre);
  if(cierre==='error')aviso('drive-result','warning','Sincronización pendiente',auto?'Los cambios locales se conservan. Se comprobarán las partidas nuevamente con espera progresiva.':'Los cambios locales se conservan. Pulsa Sincronizar ahora al recuperar la conexión.');
 }
 function programar(){politica.programar();}
 $d('drive-retry').onclick=()=>ejecutar(async()=>{await consultar();if(auto&&conectado&&!conflicto){politica.reiniciar();programar();}});
 $d('drive-connect').onclick=()=>ejecutar(async()=>{const r=await api('drive/connect',{method:'POST'});const u=new URL(r.url);if(u.origin!=='https://accounts.google.com')throw Error();location.assign(u.href);});
 $d('drive-disconnect').onclick=()=>ejecutar(async()=>{await api('drive/disconnect',{method:'POST'});preferencia(false);politica.reiniciar();conflicto=false;$d('drive-last').hidden=true;await consultar();aviso('drive-result','info','Drive desconectado','Se retiró la autorización de esta instalación. Las partidas siguen en tu cuenta.');});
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
 // Revisión explícita: el diálogo no modifica nada hasta confirmar.
 const dialogo=$d('conflict-dialog'),selector=$d('conflict-select'),confirmar=$d('conflict-confirm');
 let opciones=null,seleccion=null,revisado=false,revisando=false;
 function eleccion(){return document.querySelector('input[name="conflict-choice"]:checked')?.value;}
 function limpiarEleccion(){
  revisado=false;confirmar.checked=false;
  for(const radio of document.querySelectorAll('input[name="conflict-choice"]'))radio.checked=false;
  $d('conflict-details').hidden=true;
 }
 function controlesRevision(){
  selector.disabled=revisando||!opciones?.partidas.length;
  for(const id of ['conflict-close','conflict-cancel'])$d(id).disabled=revisando;
  confirmar.disabled=revisando;
  for(const radio of document.querySelectorAll('input[name="conflict-choice"]'))radio.disabled=revisando;
  const elegida=eleccion();
  $d('conflict-apply').textContent=elegida==='local'?'Conservar esta colección':elegida==='remota'?'Recuperar partida de Drive':'Confirmar partida';
  $d('conflict-apply').disabled=revisando||!revisado||!seleccion||!confirmar.checked||!eleccion();
 }
 function errorRevision(e){
  limpiarEleccion();
  aviso('conflict-feedback','warning',e.status===412?'Las partidas cambiaron':'No se pudo completar la revisión',e.status===412?'Cierra y vuelve a abrir Revisar partidas. Puede haberse guardado una copia de seguridad; no se borran partidas.':'Comprueba tu conexión y autorización. Puedes cerrar y volver a intentarlo.');
 }
 function pintarComparacion(r){
  // Las tarjetas son radios nativos: selección accesible sin duplicar controles.
  for(const [id,s] of [['local',r.local],['remota',r.remota]]){
   const host=$d('conflict-stats-'+id);
   const total=el('span',String(s.adquiridos),'conflict-total');
   const caption=el('span','Artículos adquiridos (incluye accesorios)','conflict-total-label');
   const details=el('span',undefined,'conflict-meta');
   for(const [label,v] of [['Registros',s.registros],['Piezas físicas',s.piezas],['Movimientos',s.movimientos]]){
    const row=el('span',undefined,'conflict-meta-row');row.append(el('span',label),el('strong',String(v)));details.append(row);
   }
   host.replaceChildren(total,caption,details);
  }
  $d('conflict-count').textContent=r.total===0?'No hay diferencias en los registros; el historial puede ser distinto.':r.total+' registros distintos. Se muestran hasta 100; también pueden diferir notas, clasificación y otros campos.';
  const table=el('table'),thead=el('thead'),head=el('tr');
  for(const label of ['Artículo','Aquí','Drive'])head.append(el('th',label));
  thead.append(head);table.append(thead);const body=el('tbody');
  for(const x of r.diferencias){const row=el('tr');for(const v of [x.nombre,x.local??'No existe',x.remota??'No existe'])row.append(el('td',String(v)));body.append(row);}
  table.append(body);$d('conflict-diffs').replaceChildren(table);
  $d('conflict-diffs').hidden=r.diferencias.length===0;
  $d('conflict-details').hidden=false;
 }
 async function comparar(){
  if(revisando||!opciones||!selector.value)return;
  limpiarEleccion();seleccion=null;revisando=true;controlesRevision();
  try{
   const s={revision_local:opciones.revision_local,huella:opciones.huella,id:selector.value};
   const r=await api('drive/conflicts/compare',{method:'POST',body:JSON.stringify(s)});
   seleccion=s;pintarComparacion(r);revisado=true;$d('conflict-feedback').hidden=true;
  }catch(e){errorRevision(e);}
  finally{revisando=false;controlesRevision();}
 }
 $d('drive-conflicts').onclick=async()=>{
  if(ocupado||!conectado||!libre()||revisando)return;
  opciones=null;seleccion=null;limpiarEleccion();selector.replaceChildren();revisando=true;controlesRevision();
  aviso('conflict-feedback','info','Consultando partidas…','No se realizan cambios.');
  dialogo.showModal();
  try{
   opciones=await api('drive/conflicts');
   const vacio=el('option','Selecciona una partida');vacio.value='';selector.append(vacio);
   for(const p of opciones.partidas){const f=new Date(p.fecha);const o=el('option',(Number.isNaN(f.getTime())?'Fecha no disponible':f.toLocaleString('es-MX'))+' · '+p.revision.slice(14,26));o.value=p.id;selector.append(o);}
   aviso('conflict-feedback','info',opciones.partidas.length?'Elige una partida para comparar':'Aún no hay partidas en Drive',opciones.partidas.length?'Las copias anteriores siguen disponibles.':'Guarda una copia antes de revisar.');
  }catch(e){errorRevision(e);}
  finally{revisando=false;controlesRevision();}
 };
 selector.onchange=()=>{limpiarEleccion();seleccion=null;if(selector.value)comparar();else controlesRevision();};
 confirmar.onchange=controlesRevision;
 for(const radio of document.querySelectorAll('input[name="conflict-choice"]'))radio.onchange=()=>{confirmar.checked=false;controlesRevision();};
 for(const id of ['conflict-close','conflict-cancel'])$d(id).onclick=()=>{if(!revisando)dialogo.close();};
 dialogo.addEventListener('cancel',e=>{if(revisando)e.preventDefault();});
 $d('conflict-apply').onclick=async()=>{
  if(revisando||busy||!revisado||!seleccion||!confirmar.checked||!eleccion())return;
  const conservar=eleccion();revisando=true;busy=true;controlesRevision();
  aviso('conflict-feedback','info','Guardando elección…','Se preservan ambas partidas antes de cambiar la referencia.');
  try{
   const r=await api('drive/conflicts/resolve',{method:'POST',body:JSON.stringify({seleccion,conservar,confirmado:true})});
   conflicto=false;politica.reiniciar();fecha(r.fecha);
   dialogo.close();
   try{await reload();if(view==='history')await cargarHistorial();}
   catch{aviso('drive-result','warning','Partida confirmada','Recarga la página para ver los datos.');return;}
   aviso('drive-result','success','Partida confirmada','La versión elegida es la referencia. Las demás siguen disponibles en Revisar partidas.');
  }catch(e){conflicto=true;errorRevision(e);}
  finally{busy=false;revisando=false;controlesRevision();acciones();}
 };
 $d('drive-auto').onchange=()=>{preferencia($d('drive-auto').checked);if(auto)programar();};
 window.addEventListener('skylanders-collection-changed',programar);
 function revisarConexion(){if(auto)programar();else if(estadoPendiente&&!ocupado&&!document.hidden&&navigator.onLine&&libre())return ejecutar(consultar);}
 window.addEventListener('online',revisarConexion);
 window.addEventListener('offline',()=>politica.suspender());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)revisarConexion();else politica.suspender();});
 setInterval(()=>{if(auto)politica.programar(0);else if(estadoPendiente)revisarConexion();},60000);
 const params=new URLSearchParams(location.search),resultado=params.get('drive');
 ejecutar(async()=>{await consultar();if(conectado&&auto)programar();if(resultado==='error')aviso('drive-result','error','No se autorizó Drive','Verifica el consentimiento, la cuenta y la URI de redirección.');else if(resultado==='connected'&&conectado)aviso('drive-result','success','Google Drive autorizado','La autorización se conserva en esta instalación. Puedes sincronizar tus partidas.');});
 if(auto)programar();
 if(resultado){params.delete('drive');const q=params.toString();history.replaceState(null,'',location.pathname+(q?'?'+q:'')+location.hash);}
 for(const a of document.querySelectorAll('.profile-link'))a.addEventListener('click',()=>ejecutar(async()=>{await consultar();if(auto&&conectado&&!conflicto)programar();}));
})();
