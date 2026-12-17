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
 autoText.append(crear('strong','Sincronización suspendida'),crear('small','Migración pendiente. No se crean ni reemplazan partidas.'));
 autoLabel.append(auto,autoText);
 const sync=boton('Auditar partidas',()=>enviar('sync'),'primary');
 const nota=crear('p','Auditoría de solo lectura. Descarga un respaldo local antes de migrar. No se crean ni eliminan SAV.','muted');
 acciones.replaceChildren(cuenta,autoLabel,sync,consultar,label,select,descargar,recuperar,nota);
 const desc=document.querySelector('#drive-accordion .profile-disclosure-body p');
 if(desc)desc.textContent='Vincula la misma cuenta de Windows. Compara las partidas antes de migrar.';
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
  if(!force&&anterior===texto)return;anterior=texto;
  const vinc=!!s.vinculado,ocupado=!!s.ocupado||enCurso;
  cuenta.hidden=!vinc;
  cuenta.textContent=vinc?'Cuenta vinculada: '+s.email:'';
  conectar.hidden=vinc;conectar.disabled=ocupado;
  consultar.hidden=sync.hidden=autoLabel.hidden=!vinc;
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
  descargar.disabled=ocupado||!select.value;
  aviso(s.tono,s.mensaje,s.detalle);resultado.hidden=true;
  const r=s.auditoria;
  if(vinc&&r?.revision_local){
   const c=crear('div');c.append(crear('strong','Auditoría: '+r.estado),crear('p','SAV antiguos: '+r.legadas+' · Coincidencias de nombre hash: '+r.coincidencias+' · Resoluciones: '+r.resoluciones+' · Duplicados: '+r.duplicadas+' · Metadatos inválidos: '+r.metadatos_invalidos+' · Roles inicial/actual/anterior: '+r.inicial+'/'+r.actual+'/'+r.anterior+' · Contenido verificado: '+(r.roles_verificados||0)+'/3. Revisión oficial: '+(r.revision_oficial||'sin inicializar')+'. Coincide con local: '+(r.coincide_oficial?'sí':'no')+'. Revisión local: '+r.revision_local+'. Escritura suspendida.'));
   resultado.dataset.tone='warning';resultado.replaceChildren(icono('aviso'),c);resultado.hidden=false;
  }
  auto.disabled=true;
 }
 select.onchange=()=>{render(true);};
 auto.onchange=()=>{auto.checked=false;};
 render(true);setInterval(()=>render(),350);
 window.addEventListener('skylanders-android-resume',()=>render(true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render(true);});
})();
