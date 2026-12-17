'use strict';
(()=>{
 const $d=id=>document.getElementById(id);
 let ocupado=false,habilitado=false,conectado=false,auto=false,conflicto=false,temporizador,estadoPendiente=false;
 // Activación explícita: la antigua preferencia de respaldo no autoriza recuperar datos.
 const clave='skylanders-drive-sync-v1';
 // No activar el protocolo anterior durante la migración.
 auto=false;
 function preferencia(v){auto=v;try{localStorage.setItem(clave,v?'1':'0');}catch{}acciones();}
 const monitorCheck=$d('drive-monitor');let monitorOn=false,monitorando=false;
 const prefTurno='skylanders-turn-sync-v1';
 try{monitorOn=localStorage.getItem(prefTurno)==='1';}catch{}
 const cadencia=typeof crearCadenciaSync==='function'?crearCadenciaSync({ejecutar:comprobarOficial,disponible:()=>monitorOn&&conectado&&!document.hidden&&navigator.onLine,libre:()=>!ocupado&&!monitorando&&libre()}):null;
 const botones=['drive-connect','drive-sync','drive-backup','drive-latest','drive-disconnect','drive-retry','drive-local','drive-conflicts','drive-probe','drive-migration','drive-lock-probe','drive-turn-prepare','drive-turn-export'];
 function aviso(id,tone,titulo,detalle){
  const n=$d(id),c=el('div');n.dataset.tone=tone;c.append(el('strong',titulo));if(detalle)c.append(el('p',detalle));
  n.replaceChildren(icono({info:'info',success:'exito',error:'error',warning:'aviso'}[tone]),c);n.hidden=false;
 }
 function acciones(){
  $d('drive-connect').hidden=!habilitado||conectado;
  for(const id of ['drive-sync','drive-backup','drive-latest','drive-disconnect','drive-conflicts'])$d(id).hidden=!habilitado||!conectado;
  $d('drive-local').hidden=!habilitado;
  $d('drive-backup').hidden=true;$d('drive-latest').hidden=true;$d('drive-probe').hidden=true;$d('drive-migration').hidden=!conectado;$d('drive-lock-probe').hidden=!conectado;$d('drive-lock-probe').disabled=ocupado||monitorando;
  for(const id of botones)$d(id).disabled=ocupado;
  $d('drive-auto').disabled=true;$d('drive-auto').checked=false;
  $d('drive-turn-export').hidden=!conectado;$d('drive-turn-prepare').hidden=!conectado;$d('drive-turn-prepare').disabled=ocupado||monitorando;
  monitorCheck.disabled=!conectado||!cadencia;monitorCheck.checked=monitorOn;$d('drive-monitor-now').hidden=!conectado;$d('drive-monitor-now').disabled=monitorando||ocupado;
 }
 async function consultar(){
  estadoPendiente=true;
  const s=await api('drive/status');habilitado=s.habilitado;conectado=s.conectado;estadoPendiente=false;
  if(!habilitado)aviso('drive-status','info','Inicia sesión con Google','El modo local no permite conectar Drive.');
  else if(conectado)aviso('drive-status','success','Drive conectado',s.persistente?'Autorización guardada · renovación automática · Partidas privadas.':'Almacenamiento privado · Partidas.');
  else aviso('drive-status','info','Drive no conectado','Autoriza únicamente el almacenamiento privado de Skylanders.');
  acciones();if(monitorOn&&conectado)cadencia?.reanudar();
 }
 async function ejecutar(fn){
  if(ocupado)return;ocupado=true;acciones();$d('drive-result').hidden=true;
  try{await fn();}
  catch(e){
   if(estadoPendiente){conectado=false;aviso('drive-status','warning','No se pudo comprobar Drive','La autorización guardada no se elimina por errores de conexión. Reintenta cuando tengas internet.');}
   if(e.status===412){conflicto=true;aviso('drive-result','warning','Sincronización en pausa','La revisión no está disponible o existen partidas incompatibles. Abre Revisar partidas para comparar y descargar respaldos.');return;}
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
  if(!manual||ocupado||!conectado||!libre())return;
  await ejecutar(async()=>{
   aviso('drive-result','info','Auditando partidas…','Solo lectura; no modifica la colección.');
   const r=await api('drive/sync',{method:'POST'});
   aviso('drive-result','warning','Auditoría: '+r.estado,'SAV antiguos: '+r.legadas+' · Coincidencias de nombre hash: '+r.coincidencias+' · Resoluciones: '+r.resoluciones+' · Duplicados: '+r.duplicadas+' · Metadatos inválidos: '+r.metadatos_invalidos+' · Roles inicial/actual/anterior: '+r.inicial+'/'+r.actual+'/'+r.anterior+' · Contenido verificado: '+(r.roles_verificados||0)+'/3. Revisión oficial: '+(r.revision_oficial||'sin inicializar')+'. Coincide con local: '+(r.coincide_oficial?'sí':'no')+'. Revisión local: '+r.revision_local+'. Protocolo legado deshabilitado.');
  });
 }
 function programar(){} // No programar operaciones legadas.
 async function comprobarOficial(){
  if(ocupado||monitorando||!conectado||!libre())return 'error';
  monitorando=true;acciones();
  try{
   const p=await api('drive/turn-sync',{method:'POST'});
   const titulos={igual:'Partida oficial coincide',subida:'Partida publicada',descarga:'Colección actualizada',turno_ocupado:'Turno ocupado; esperando revisión',conflicto:'Conflicto: conserva ambas partidas',distinta:'Partidas diferentes'};
   aviso('drive-monitor-status',['igual','subida','descarga'].includes(p.estado)?'success':'warning',titulos[p.estado]||'Revisión pendiente','Local: '+p.revision_local+' · Oficial verificada: '+p.revision_oficial+' · Generación: '+p.generacion+(p.estado==='turno_ocupado'?'. No se vuelve a escribir en un turno consumido.':''));
   if(p.estado==='descarga'||(revisionMostrada!==null&&revisionMostrada!==p.revision_local))refrescarPendiente=true;
   revisionMostrada=p.revision_local;
   return p.estado==='conflicto'?'conflicto':'ok';
  }catch(e){aviso('drive-monitor-status','warning','Comprobación no completada',e.status===412?'Revisa que existan exactamente tres partidas sin legados.':'Revisa conexión o autorización. Se conservan los datos.');
   return e.status===412?'revision':[401,403,409].includes(e.status)?'autorizacion':'error';
  }finally{monitorando=false;acciones();}
 }
 let refrescarPendiente=false,revisionMostrada=null;
 function preferirTurnos(v){monitorOn=v;try{localStorage.setItem(prefTurno,v?'1':'0');}catch{}}
 monitorCheck.onchange=()=>{preferirTurnos(monitorCheck.checked);if(monitorOn){cadencia?.resolver();cadencia?.reanudar();}else cadencia?.suspender();acciones();};
 $d('drive-turn-export').onclick=()=>{if(ocupado||monitorando||!conectado||!libre())return;return ejecutar(async()=>{
  const g=await api('drive/turn-export');saveFile('Partida-oficial-verificada.sav',JSON.stringify(g,null,2),'application/json');
  aviso('drive-result','success','Partida oficial exportada','Guárdala junto con tus respaldos locales. No se modificó la colección ni Drive.');
 });};
 $d('drive-turn-prepare').onclick=()=>{if(ocupado||monitorando||!conectado||!libre())return;return ejecutar(async()=>{
  const r=await api('drive/turn-prepare',{method:'POST'});
  aviso('drive-result',r.estado==='igual'?'success':'warning',r.estado==='igual'?'Turnos preparados':'Revisa la colección local','Generación '+r.generacion+' · Oficial: '+r.revision_oficial+'. Antes de editar, activa y comprueba sincronización en ambos dispositivos.');
 });};
 setInterval(async()=>{if(refrescarPendiente&&!busy&&!document.querySelector('dialog[open]')){refrescarPendiente=false;busy=true;try{await reload();if(view==='history')await cargarHistorial();}catch{refrescarPendiente=true;}finally{busy=false;}}},1000);
 $d('drive-monitor-now').onclick=async()=>{if(monitorando||cadencia?.estado().ocupado||!libre())return;if(monitorOn){cadencia.resolver();cadencia.reanudar();}else await comprobarOficial();};
 window.addEventListener('skylanders-collection-changed',()=>cadencia?.solicitar());
 window.addEventListener('offline',()=>cadencia?.suspender());
 window.addEventListener('online',()=>{if(monitorOn)cadencia?.reanudar();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cadencia?.suspender();else if(monitorOn)cadencia?.reanudar();});
 $d('drive-probe').onclick=()=>ejecutar(async()=>{
  if(!conectado||!libre())return;
  aviso('drive-result','info','Comprobando protección de escritura','Se utiliza un JSON sintético temporal, no una partida.');
  const r=await api('drive/protocol-probe',{method:'POST'});
  aviso('drive-result',r.resultado==='rechazo_obsoleto_observado'&&r.limpieza?'info':'warning','Prueba: '+r.resultado,'Archivo temporal eliminado: '+(r.limpieza?'sí':'no')+'. No se habilitan escrituras de SAV.');
 });
 $d('drive-lock-probe').onclick=()=>{if(ocupado||monitorando||!conectado||!libre())return;return ejecutar(async()=>{
  aviso('drive-result','info','Probando exclusión de escritura','Dos solicitudes compiten por un solo ID de JSON temporal. No se modifican partidas.');
  const r=await api('drive/lock-probe',{method:'POST'});
  aviso('drive-result',r.resultado==='exclusion_observada'&&r.limpieza?'success':'warning','Prueba: '+r.resultado,'Solicitud A: '+(r.solicitud_a??'sin respuesta')+' · Solicitud B: '+(r.solicitud_b??'sin respuesta')+' · Archivo temporal eliminado: '+(r.limpieza?'sí':'no')+'. No se habilitaron escrituras de SAV.');
 });};
 // Migración manual: el archivo se vuelve a seleccionar desde Descargas para cada escritura.
 const mig=$d('migration-dialog'),migFile=$d('migration-file'),migRev=$d('migration-revision'),migConfirm=$d('migration-confirm'),migRetire=$d('migration-retire-confirm');
 let migrando=false;
 function controlesMigracion(){
  for(const id of ['migration-close','migration-export','migration-file','migration-revision','migration-confirm','migration-retire-confirm'])$d(id).disabled=migrando;
  $d('migration-init').disabled=migrando||!migConfirm.checked||!migFile.files?.length||!/^[a-f0-9]{64}$/.test(migRev.value.trim());
  $d('migration-retire').disabled=$d('migration-init').disabled||!migRetire.checked;
 }
 function abrirMigracion(){if(ocupado||monitorando||!conectado||!libre()||migrando)return;
  migFile.value='';migRev.value='';migConfirm.checked=false;migRetire.checked=false;
  aviso('migration-feedback','info','Tres partidas oficiales','Primero guarda el respaldo de todas las partidas existentes. No registres movimientos hasta terminar.');
  controlesMigracion();mig.showModal();
 }
 async function operacionMigracion(tipo){
  if(migrando||ocupado||!conectado||busy||!mig.open)return;
  if(tipo!=='export'&&($d('migration-init').disabled||(tipo==='retire'&&$d('migration-retire').disabled)))return;
  migrando=true;busy=true;controlesMigracion();
  try{
   if(tipo==='export'){
    aviso('migration-feedback','info','Verificando copias antiguas','Solo lectura. Espera el archivo descargado.');
    const r=await api('drive/migration/export');
    saveFile('skylanders-respaldo-migracion.json',JSON.stringify(r),'application/json');
    aviso('migration-feedback','success','Respaldo descargable preparado','Copias antiguas verificadas: '+r.legadas.length+'. Guarda el archivo fuera de Drive y vuelve a seleccionarlo. Revisión local: '+r.revision);
   }else{
    const file=migFile.files[0];if(!file||file.size>32*1024*1024||!migConfirm.checked||(tipo==='retire'&&!migRetire.checked))throw Error('Confirmación requerida.');
    const r=JSON.parse(await file.text());if(migRev.value.trim()!==r.revision)throw Error('La revisión Android no coincide.');
    aviso('migration-feedback','info',tipo==='init'?'Inicializando tres SAV':'Retirando copias antiguas','Se verifica el respaldo y cada archivo; la sincronización sigue suspendida.');
    const result=await api('drive/migration/'+tipo,{method:'POST',body:JSON.stringify({respaldo:r,revision_android:migRev.value.trim(),confirmado:true})});
    migConfirm.checked=false;migRetire.checked=false;
    aviso('migration-feedback','success',tipo==='init'?'Tres SAV inicializados':'Migración completada','Archivos verificados: '+result.verificados+'/3 · Legados restantes: '+result.legadas+' · Retirados en esta operación: '+result.retiradas+'. '+(tipo==='init'?'Audita Android antes de retirar los antiguos.':'Conserva el respaldo externo. Sincronización todavía suspendida.'));
   }
  }catch(e){migConfirm.checked=false;migRetire.checked=false;aviso('migration-feedback','warning','Operación no completada','Conserva el mismo respaldo. No se habilitó sincronización. Audita y revisa antes de reintentar. '+(e.message||''));}
  finally{migrando=false;busy=false;controlesMigracion();}
 }
 $d('drive-migration').onclick=abrirMigracion;
 $d('migration-close').onclick=()=>{if(!migrando)mig.close();};
 mig.addEventListener('cancel',e=>{if(migrando)e.preventDefault();});
 migFile.onchange=()=>{migConfirm.checked=false;migRetire.checked=false;controlesMigracion();};
 migRev.oninput=()=>{migConfirm.checked=false;migRetire.checked=false;controlesMigracion();};
 migConfirm.onchange=controlesMigracion;migRetire.onchange=controlesMigracion;
 $d('migration-export').onclick=()=>operacionMigracion('export');
 $d('migration-init').onclick=()=>operacionMigracion('init');
 $d('migration-retire').onclick=()=>operacionMigracion('retire');
 $d('drive-retry').onclick=()=>ejecutar(async()=>{await consultar();if(auto&&conectado&&!conflicto)programar();});
 $d('drive-connect').onclick=()=>ejecutar(async()=>{const r=await api('drive/connect',{method:'POST'});const u=new URL(r.url);if(u.origin!=='https://accounts.google.com')throw Error();location.assign(u.href);});
 $d('drive-disconnect').onclick=()=>ejecutar(async()=>{await api('drive/disconnect',{method:'POST'});preferirTurnos(false);cadencia?.suspender();preferencia(false);conflicto=false;$d('drive-last').hidden=true;await consultar();aviso('drive-result','info','Drive desconectado','Se retiró la autorización de esta instalación. Las partidas siguen en tu cuenta.');});
 $d('drive-sync').onclick=()=>sincronizar(true);
 // Las rutas antiguas están bloqueadas también en el servidor.
 $d('drive-backup').onclick=null;$d('drive-latest').onclick=null;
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
  $d('conflict-apply').textContent=elegida==='local'?'Descargar esta colección':elegida==='remota'?'Descargar partida de Drive':'Descargar respaldo';
  $d('conflict-apply').disabled=revisando||!revisado||!seleccion||!confirmar.checked||!eleccion();
 }
 function errorRevision(e){
  limpiarEleccion();
  aviso('conflict-feedback','warning',e.status===412?'Las partidas cambiaron':'No se pudo completar la revisión',e.status===412?'Cierra y vuelve a abrir Revisar partidas. No se modifican archivos de Drive.':'Comprueba tu conexión y autorización. Puedes cerrar y volver a intentarlo.');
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
  aviso('conflict-feedback','info','Preparando respaldo…','No se modifica ninguna colección ni partida.');
  try{
   const g=conservar==='local'?await api('save'):await api('drive/conflicts/export',{method:'POST',body:JSON.stringify(seleccion)});
   saveFile(conservar==='local'?'skylanders-local.sav':'skylanders-drive-revisada.sav',JSON.stringify(g,null,2),'application/json');
   aviso('conflict-feedback','success','Respaldo preparado','La partida permanece intacta.');
  }catch(e){errorRevision(e);}
  finally{busy=false;revisando=false;controlesRevision();acciones();}
 };
 $d('drive-auto').onchange=()=>{$d('drive-auto').checked=false;};
 // Los movimientos permanecen locales durante la migración.
 async function revisarConexion(){
  if(ocupado||document.hidden||!navigator.onLine||!libre())return;
  if(estadoPendiente){await ejecutar(async()=>{await consultar();if(auto&&conectado&&!conflicto)programar();});}
  else if(conectado)programar();
 }
 window.addEventListener('online',revisarConexion);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)revisarConexion();});
 setInterval(()=>{if(estadoPendiente)revisarConexion();},60000);
 const params=new URLSearchParams(location.search),resultado=params.get('drive');
 ejecutar(async()=>{await consultar();if(conectado&&auto)programar();if(resultado==='error')aviso('drive-result','error','No se autorizó Drive','Verifica el consentimiento, la cuenta y la URI de redirección.');else if(resultado==='connected'&&conectado)aviso('drive-result','success','Google Drive autorizado','La autorización se conserva en esta instalación. Puedes auditar tus partidas sin modificarlas.');});
 if(resultado){params.delete('drive');const q=params.toString();history.replaceState(null,'',location.pathname+(q?'?'+q:'')+location.hash);}
 for(const a of document.querySelectorAll('.profile-link'))a.addEventListener('click',()=>ejecutar(async()=>{await consultar();if(auto&&conectado&&!conflicto)programar();}));
})();
