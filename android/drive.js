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
 autoText.append(crear('strong','Sincronización automática'),crear('small','Al abrir, modificar o volver a la aplicación. Recupera partidas compatibles sin confirmar.'));
 autoLabel.append(auto,autoText);
 const sync=boton('Sincronizar ahora',()=>sincronizar(true),'primary');
 const nota=crear('p','Las partidas compatibles se recuperan automáticamente si activas la sincronización. Las divergencias se conservan para revisión.','muted');
 acciones.replaceChildren(cuenta,autoLabel,sync,consultar,label,select,descargar,recuperar,nota);
 const desc=document.querySelector('#drive-accordion .profile-disclosure-body p');
 if(desc)desc.textContent='Vincula la misma cuenta de Windows. Mantén tu progreso actualizado con partidas privadas.';
 let anterior='',lista='',enCurso=false,estadoNativo=null,syncEnCurso=false,finalizando=false,ultimoSerial=0,primerPlano=true,intentoInicial=0,esperas=0;
 const ultima=$d('drive-last');
 const politica=politicaSync({ejecutar:()=>sincronizar(false),disponible:()=>!!estadoNativo?.vinculado&&!!estadoNativo?.auto&&primerPlano&&!document.hidden&&navigator.onLine,libre:()=>!estadoNativo?.ocupado&&!enCurso&&!syncEnCurso&&!busy&&!document.querySelector('dialog[open]')});
 function enviar(a,id=''){
  if(enCurso||busy||document.querySelector('dialog[open]'))return;
  enCurso=true;for(const b of acciones.querySelectorAll('button,select'))b.disabled=true;
  n.googleAccion(a,id);
  // Espera a que el hilo de interfaz nativo reciba la acción.
  setTimeout(()=>{enCurso=false;render(true);if(a==='auto-on')programar();},350);
 }
 function programar(){politica.programar();}
 function sincronizar(manual){
  const s=estadoNativo;
  if(!s||!s.vinculado||s.ocupado||enCurso||syncEnCurso||busy||document.querySelector('dialog[open]')){if(!manual)politica.terminar('omitida');return;}
  if(!manual&&(!s.auto||!primerPlano||document.hidden||!navigator.onLine)){politica.terminar('omitida');return;}
  if(manual)politica.manual();
  syncEnCurso=true;busy=true;enCurso=true;intentoInicial=Number(s.syncIntento)||0;esperas=0;
  try{n.googleAccion(manual?'sync':'sync-auto','');}
  catch{syncEnCurso=false;busy=false;enCurso=false;politica.terminar('error');return;}
  setTimeout(()=>{enCurso=false;render(true);},350);
 }
 async function terminarSync(s){
  if(!syncEnCurso||enCurso||s.ocupado||finalizando)return;
  // El puente se ejecuta en el hilo nativo: no asumir que 350 ms prueban recepción.
  if((Number(s.syncIntento)||0)===intentoInicial){
   if(++esperas<30)return;
   syncEnCurso=false;busy=false;politica.terminar('error');return;
  }
  finalizando=true;let cierre=s.syncResultado||'error';
  try{
   if(s.syncSerial!==ultimoSerial&&s.syncAccion==='descarga'){
    await reload();if(view==='history')await cargarHistorial();
    notify('Colección actualizada desde Drive.',true);
   }
  }catch{cierre='revision';notify('Partida recuperada. Vuelve a abrir la aplicación para consultar los datos.');}
  finally{ultimoSerial=s.syncSerial;syncEnCurso=false;finalizando=false;busy=false;politica.terminar(cierre);render(true);}
 }
 function render(force=false){
  let texto=n.googleEstado(),s;try{s=JSON.parse(texto);}catch{return;}
  estadoNativo=s;
  if(syncEnCurso&&!s.ocupado&&!enCurso)terminarSync(s);
  if(!force&&anterior===texto)return;anterior=texto;
  const vinc=!!s.vinculado,ocupado=!!s.ocupado||enCurso||syncEnCurso;
  cuenta.hidden=!vinc;
  cuenta.textContent=vinc?'Cuenta vinculada: '+s.email:'';
  conectar.hidden=vinc;conectar.disabled=ocupado;
  consultar.hidden=sync.hidden=autoLabel.hidden=!vinc;
  auto.checked=!!s.auto;
  const fecha=new Date(Number(s.ultimaSync));ultima.hidden=!vinc||!s.ultimaSync||Number.isNaN(fecha.getTime());
  if(!ultima.hidden)ultima.textContent='Última sincronización: '+fecha.toLocaleString('es-MX');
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
  const espera=politica.estado();
  aviso(s.tono,s.mensaje,s.detalle+(espera.pausa?' · Automático en pausa; usa Sincronizar ahora después de resolver.':espera.fallos?' · Reintento automático con espera progresiva.':''));resultado.hidden=true;
  auto.disabled=ocupado;
  if(!syncEnCurso)ultimoSerial=s.syncSerial;
 }
 select.onchange=()=>{render(true);};
 auto.onchange=()=>{const activar=auto.checked;enviar(activar?'auto-on':'auto-off');if(activar)programar();else politica.suspender();};
 render(true);setInterval(()=>render(),350);
 setInterval(()=>politica.programar(0),60000);
 window.addEventListener('skylanders-collection-changed',programar);
 window.addEventListener('online',programar);
 window.addEventListener('skylanders-android-resume',()=>{primerPlano=true;render(true);programar();});
 window.addEventListener('skylanders-android-pause',()=>{primerPlano=false;politica.suspender();});
 window.addEventListener('offline',()=>politica.suspender());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){render(true);programar();}else politica.suspender();});
 programar();
})();
