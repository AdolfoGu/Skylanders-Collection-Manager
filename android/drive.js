'use strict';
// Variante Android empaquetada en lugar de drive.js de Windows. Solo lectura.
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
 const confirmar=boton('Confirmar esta cuenta',()=>enviar('confirmar'),'primary');
 const cancelar=boton('Cancelar vinculación',()=>enviar('cancelar'));
 const conectar=boton('Vincular cuenta de Google',()=>enviar('conectar'),'primary');
 const consultar=boton('Consultar partidas de Drive',()=>enviar('listar'),'primary');
 const desvincular=boton('Desvincular Google Drive',()=>enviar('desconectar'));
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
 const nota=crear('p','Consulta y recuperación manual. No se suben cambios ni se selecciona automáticamente una partida principal.','muted');
 acciones.replaceChildren(cuenta,conectar,confirmar,cancelar,consultar,label,select,descargar,recuperar,desvincular,nota);
 const desc=document.querySelector('#drive-accordion .profile-disclosure-body p');
 if(desc)desc.textContent='Vincula la misma cuenta que usas en Windows. Puedes recuperar una partida privada previa revisión.';
 let anterior='',lista='',enCurso=false;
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
  const vinc=!!s.vinculado,candidato=!!s.candidato,ocupado=!!s.ocupado||enCurso;
  cuenta.hidden=!(vinc||candidato);
  cuenta.textContent=candidato?'Cuenta seleccionada: '+s.candidato:vinc?'Cuenta vinculada: '+s.email:'';
  conectar.hidden=vinc||candidato;confirmar.hidden=!candidato;cancelar.hidden=!candidato;
  consultar.hidden=!vinc;desvincular.hidden=!vinc;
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
 }
 select.onchange=()=>{render(true);};
 render(true);setInterval(()=>{if(!$d('profile-view').hidden)render();},350);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render(true);});
})();
