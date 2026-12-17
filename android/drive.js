'use strict';
// Variante Android: sincronización nativa y recuperación manual de respaldo.
(()=>{
 const n=window.SkylandersNative,$d=id=>document.getElementById(id);
 const estado=$d('drive-status'),resultado=$d('drive-result');
 const acciones=document.querySelector('#drive-accordion .drive-actions');
 if(!n||!acciones)return;
 const crear=(tag,t,cls)=>el(tag,t,cls);
 function boton(t,fn,cls='secondary'){const b=crear('button',t,cls);b.type='button';b.onclick=fn;return b;}
 function aviso(t,m,d){
  estado.dataset.tone=t;const c=crear('div');c.append(crear('strong',m));if(d)c.append(crear('p',d));
  estado.replaceChildren(icono({success:'exito',warning:'aviso',error:'error',info:'info'}[t]||'info'),c);estado.hidden=false;
 }
 const cuenta=crear('p','','muted');cuenta.hidden=true;
 const conectar=$d('android-account-connect');
 conectar.onclick=()=>location.assign('/login');
 const consultar=boton('Consultar partidas de Drive',()=>enviar('listar'),'primary');
 const label=crear('label','Partidas históricas');label.htmlFor='android-drive-select';
 const select=crear('select');select.id='android-drive-select';select.setAttribute('aria-label','Partida histórica de Drive');
 const descargar=boton('Verificar partida seleccionada',()=>enviar('descargar',select.value));
 const recuperar=boton('Revisar recuperación',()=>{
  if(busy||document.querySelector('dialog[open]')){notify('Cierra la edición antes de recuperar.');return;}
  $d('save-open').click();
  if(!$d('save-dialog').open)return;
  const texto=n.googlePartida(select.value);
  if(typeof texto!=='string'){$d('save-dialog').close();notify('Vuelve a verificar la partida.');return;}
  window.SkylandersAndroid.recibirTexto(texto);
  render(true);
 },'primary');
 const autoLabel=crear('label',undefined,'drive-auto'),auto=crear('input'),autoText=crear('span');
 auto.type='checkbox';auto.id='android-drive-auto';autoLabel.htmlFor=auto.id;
 autoText.append(crear('strong','Protocolo anterior deshabilitado'),crear('small','Usa la sincronización por turnos.'));
 autoLabel.append(auto,autoText);
 const sync=boton('Auditar partidas',()=>enviar('sync'),'primary');
 const nota=crear('p','Conserva tu respaldo local. La sincronización mantiene tres SAV; si hay conflicto no reemplaza tus cambios.','muted');
 const monitorLabel=crear('label',undefined,'drive-auto'),monitorCheck=crear('input'),monitorText=crear('span');
 monitorCheck.type='checkbox';monitorCheck.id='android-monitor';monitorLabel.htmlFor=monitorCheck.id;monitorText.append(crear('strong','Sincronización automática (5 s)'),crear('small','Publicación por turno exclusivo; si hay conflicto se conservan ambas partidas.'));monitorLabel.append(monitorCheck,monitorText);
 const monitorNow=boton('Sincronizar ahora',()=>{if(monitorOn){cadencia?.resolver();cadencia?.reanudar();}else if(!espera&&!estadoNativo?.ocupado&&!busy&&!document.querySelector('dialog[open]'))comprobarOficial();});
 acciones.replaceChildren(cuenta,autoLabel,sync,consultar,label,select,descargar,recuperar,nota,monitorLabel,monitorNow);
 let monitorOn=false,estadoNativo=null,primerPlano=true,espera=null,secuencia=0,refrescarPendiente=false,revisionMostrada=null;
 const prefTurno='skylanders-turn-sync-v1';try{monitorOn=localStorage.getItem(prefTurno)==='1';}catch{}
 const cadencia=typeof crearCadenciaSync==='function'?crearCadenciaSync({ejecutar:comprobarOficial,disponible:()=>monitorOn&&!!estadoNativo?.vinculado&&primerPlano&&!document.hidden&&navigator.onLine,libre:()=>!espera&&!enCurso&&!estadoNativo?.ocupado&&!busy&&!document.querySelector('dialog[open]')}):null;
 function comprobarOficial(){
  if(espera||enCurso||estadoNativo?.ocupado||!estadoNativo?.vinculado)return Promise.resolve('error');
  const ticket=Date.now()+'-'+(++secuencia);
  return new Promise(resolve=>{
   espera={ticket,resolve,limite:Date.now()+150000};
   try{n.googleAccion('turn-sync',ticket);}catch{espera=null;resolve('error');}
  });
 }
 monitorCheck.onchange=()=>{monitorOn=monitorCheck.checked;try{localStorage.setItem(prefTurno,monitorOn?'1':'0');}catch{}if(monitorOn){cadencia?.resolver();cadencia?.reanudar();}else cadencia?.suspender();};
 function monitorEstado(s){
  estadoNativo=s;
  if(!s.vinculado){monitorOn=false;cadencia?.suspender();try{localStorage.removeItem(prefTurno);}catch{}}
  monitorCheck.checked=monitorOn;monitorCheck.disabled=!s.vinculado||!cadencia;
  monitorLabel.hidden=monitorNow.hidden=!s.vinculado;
  if(espera&&((s.monitorTicket===espera.ticket&&!s.ocupado&&s.monitorResultado)||Date.now()>espera.limite)){
   const w=espera;espera=null;const resultado=s.monitorTicket===w.ticket?s.monitorResultado:'error';
   const p=s.monitor,host=$d('drive-monitor-status'),c=crear('div');
   if(resultado==='ok'&&p?.revision_oficial){const titulos={igual:'Partida oficial coincide',subida:'Partida publicada',descarga:'Colección actualizada',conflicto:'Conflicto: conserva ambas partidas',turno_ocupado:'Turno ocupado; esperando revisión'};c.append(crear('strong',titulos[p.estado]||'Revisión pendiente'),crear('p','Local: '+p.revision_local+' · Oficial verificada: '+p.revision_oficial+' · Generación: '+p.generacion));host.dataset.tone=['igual','subida','descarga'].includes(p.estado)?'success':'warning';if(p.estado==='descarga'||(revisionMostrada!==null&&revisionMostrada!==p.revision_local))refrescarPendiente=true;revisionMostrada=p.revision_local;}
   else{c.append(crear('strong','Comprobación no completada'),crear('p','Revisa conexión, autorización o estructura de tres partidas. No se cambiaron datos.'));host.dataset.tone='warning';}
   host.replaceChildren(icono(host.dataset.tone==='success'?'exito':'aviso'),c);host.hidden=false;w.resolve(resultado==='ok'&&p?.estado==='conflicto'?'conflicto':resultado||'error');
  }
 }
 const desc=document.querySelector('#drive-accordion .profile-disclosure-body p');
 if(desc)desc.textContent='Vincula la misma cuenta de Windows. Prepara los turnos desde Windows y verifica ambas colecciones antes de editar.';
 let anterior='',lista='',enCurso=false;
 const ultima=$d('drive-last');
 function enviar(a,id=''){
  if(enCurso||busy||document.querySelector('dialog[open]'))return;
  enCurso=true;for(const b of acciones.querySelectorAll('button,select'))b.disabled=true;
  n.googleAccion(a,id);
  // Espera a que el hilo de interfaz nativo reciba la acción.
  setTimeout(()=>{enCurso=false;render(true);},350);
 }
 function render(force=false){
  let texto=n.googleEstado(),s;try{s=JSON.parse(texto);}catch{return;}
  monitorEstado(s);
  if(!force&&anterior===texto)return;anterior=texto;
  const vinc=!!s.vinculado,ocupado=!!s.ocupado||enCurso;
  cuenta.hidden=!vinc;
  cuenta.textContent=vinc?'Cuenta vinculada: '+s.email:'';
  conectar.hidden=vinc;conectar.disabled=ocupado;
  consultar.hidden=sync.hidden=!vinc;autoLabel.hidden=true;
  auto.checked=false;
  ultima.hidden=true;
  const a=Array.isArray(s.archivos)?s.archivos:[],hash=JSON.stringify(a);
  if(hash!==lista){
   lista=hash;const previo=select.value;select.replaceChildren();
   const inicial=crear('option','Selecciona una partida');inicial.value='';select.append(inicial);
   for(const f of a){const d=new Date(f.fecha);const op=crear('option',(Number.isNaN(d.getTime())?'Fecha desconocida':d.toLocaleString('es-MX'))+' · '+f.name.slice('skylanders-v1-'.length,'skylanders-v1-'.length+12));op.value=f.id;select.append(op);}
   select.value=a.some(f=>f.id===previo)?previo:'';
  }
  label.hidden=select.hidden=descargar.hidden=!vinc||!a.length;
  recuperar.hidden=!vinc||!s.partida||s.partidaId!==select.value;
  for(const b of acciones.querySelectorAll('button,select'))b.disabled=ocupado;
  descargar.disabled=ocupado||!select.value;monitorNow.disabled=ocupado||!!espera;
  aviso(s.tono,s.mensaje,s.detalle);resultado.hidden=true;
  const r=s.auditoria;
  if(vinc&&r?.revision_local){
   const c=crear('div');c.append(crear('strong','Auditoría: '+r.estado),crear('p','SAV antiguos: '+r.legadas+' · Coincidencias de nombre hash: '+r.coincidencias+' · Resoluciones: '+r.resoluciones+' · Duplicados: '+r.duplicadas+' · Metadatos inválidos: '+r.metadatos_invalidos+' · Roles inicial/actual/anterior: '+r.inicial+'/'+r.actual+'/'+r.anterior+' · Contenido verificado: '+(r.roles_verificados||0)+'/3. Revisión oficial: '+(r.revision_oficial||'sin inicializar')+'. Coincide con local: '+(r.coincide_oficial?'sí':'no')+'. Revisión local: '+r.revision_local+'. Protocolo legado deshabilitado.'));
   resultado.dataset.tone='warning';resultado.replaceChildren(icono('aviso'),c);resultado.hidden=false;
  }
  auto.disabled=true;
 }
 select.onchange=()=>{render(true);};
 auto.onchange=()=>{auto.checked=false;};
 render(true);if(monitorOn)cadencia?.reanudar();setInterval(async()=>{render();if(refrescarPendiente&&!busy&&!document.querySelector('dialog[open]')){refrescarPendiente=false;busy=true;try{await reload();if(view==='history')await cargarHistorial();}catch{refrescarPendiente=true;}finally{busy=false;}}},350);
 window.addEventListener('skylanders-collection-changed',()=>cadencia?.solicitar());
 window.addEventListener('skylanders-android-resume',()=>{primerPlano=true;render(true);if(monitorOn)cadencia?.reanudar();});
 window.addEventListener('skylanders-android-pause',()=>{primerPlano=false;cadencia?.suspender();});
 window.addEventListener('offline',()=>cadencia?.suspender());
 window.addEventListener('online',()=>{if(monitorOn)cadencia?.reanudar();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cadencia?.suspender();else{render(true);if(monitorOn)cadencia?.reanudar();}});
})();
