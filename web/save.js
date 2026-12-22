'use strict';
// Avisos claros, con estado semántico y mensajes controlados.
function mensajeGuardado(error,operacion){
 const status=error?.status;
 if(status===403)return ['Acceso local requerido','Abre la aplicación desde este dispositivo.'];
 if(status===409)return ['La colección cambió','Revisa el archivo otra vez antes de recuperar.'];
 if(status===404&&operacion==='previous')return ['Aún no hay una copia previa','Se creará automáticamente al recuperar una colección distinta.'];
 if(status===413||error?.codigo==='tamano')return ['Archivo demasiado grande','Selecciona un archivo de hasta 16 MB.'];
 if(status===422&&operacion==='previous')return ['Copia dañada','Selecciona otra copia de recuperación. No se modificó la colección.'];
 if(status===422&&operacion==='restore')return ['Copia de seguridad no disponible','La colección actual no pudo respaldarse. No se reemplazaron los datos.'];
 if((status===400||status===422||status===415)&&operacion==='preview')return ['Archivo no compatible','Selecciona un SAV válido generado por esta aplicación.'];
 if(error?.codigo==='archivo')return ['Selecciona un archivo','Elige un SAV de hasta 16 MB.'];
 if(error?.codigo==='utf8')return ['Archivo no válido','El archivo debe usar texto UTF-8 válido.'];
 if(status===500||status===503)return ['Almacenamiento no disponible','Revisa el espacio libre y la disponibilidad de la colección. No repitas una importación sin revisar el archivo otra vez.'];
 if(error?.codigo==='json')return ['Archivo no válido','El contenido no es JSON. Selecciona un SAV generado por la aplicación.'];
 return ['No se pudo completar la operación','Comprueba la conexión con la aplicación e inténtalo nuevamente.'];
}
if(typeof module!=='undefined'&&module.exports)module.exports={mensajeGuardado};
else (()=>{
 const $s=id=>document.getElementById(id);
 const dialog=$s('save-dialog'),archivo=$s('save-file'),confirmar=$s('save-confirm');
 let pendiente=null,revision=null,ocupado=false,descargando=false,esperandoAndroid=false,revisando=false;
 function aviso(n,tone,titulo='',detalle=''){
   n.hidden=!titulo;n.replaceChildren();if(!titulo)return;
   n.dataset.tone=tone;
   const cuerpo=el('div');cuerpo.append(el('strong',titulo));if(detalle)cuerpo.append(el('p',detalle));
   n.append(icono({success:'exito',warning:'aviso',error:'error',info:'info'}[tone]),cuerpo);
 }
 const estado=(tone,t,d)=>aviso($s('save-status'),tone,t,d);
 const error=(e,op)=>aviso($s('save-error'),'error',...mensajeGuardado(e,op));
 function limpiar(){
   pendiente=null;revision=null;confirmar.checked=false;$s('save-confirm-area').hidden=true;
   $s('save-preview').replaceChildren();aviso($s('save-error'),'error');$s('save-restore').disabled=true;
 }
 function bloquear(v){
   ocupado=v;archivo.disabled=v;$s('save-close').disabled=v;$s('save-check').disabled=v;confirmar.disabled=v;
   $s('save-check').textContent=v?'Procesando…':'Revisar archivo';
   $s('save-restore').disabled=v||!revision||revision.sin_cambios||!confirmar.checked;
 }
 function botonesDescarga(v){
   descargando=v;
   for(const id of ['save-download','save-previous','save-integrity','save-recovery-select'])$s(id).disabled=v||revisando;
 }
 async function descargar(ruta,nombre){
   if(descargando||revisando||ocupado||busy)return;botonesDescarga(true);
   estado('info','Preparando archivo','Se está generando una copia de tu colección.');
   try{
     const g=await api(ruta);
     if(window.SkylandersAndroid)esperandoAndroid=true;
     saveFile(nombre,JSON.stringify(g),'application/json');
     if(esperandoAndroid)estado('info','Elige dónde guardar','El resultado se confirmará cuando Android termine de escribir.');
     else estado('info','Descarga solicitada','Comprueba el archivo en las descargas de tu navegador.');
   }catch(e){esperandoAndroid=false;estado(e.status===404?'info':'error',...mensajeGuardado(e,ruta==='save'?'download':'previous'));}
   finally{if(!esperandoAndroid)botonesDescarga(false);}
 }
 window.addEventListener('skylanders-file-result',e=>{
   if(!esperandoAndroid)return;
   esperandoAndroid=false;botonesDescarga(false);
   const resultado=e.detail;
   if(resultado==='guardado')estado('success','Archivo guardado','La escritura del archivo terminó correctamente.');
   else if(resultado==='cancelado')estado('info','Guardado cancelado','No se modificó la colección.');
   else estado('error','No se pudo guardar el archivo','Revisa espacio libre y permisos. El archivo de destino puede haber quedado incompleto.');
 });
 $s('save-download').onclick=()=>descargar('save','skylanders.sav');
 $s('save-previous').onclick=()=>{
   const id=$s('save-recovery-select').value;
   if(!$s('save-recovery-list').hidden&&!/^[1-9][0-9]*$/.test(id)){estado('warning','Copia no disponible','Selecciona una copia válida.');return;}
   if(!$s('save-recovery-list').hidden&&/^[1-9][0-9]*$/.test(id))return descargar('save/recovery/'+id,'skylanders-copia-'+id+'.sav');
   return descargar('save/previous','skylanders-copia-previa.sav');
 };
 async function revisarIntegridad(){
   if(revisando||descargando||ocupado||busy)return;
   revisando=true;botonesDescarga(false);
   const resultado=$s('save-integrity-result'),lista=$s('save-recovery-list'),selector=$s('save-recovery-select');
   lista.hidden=true;selector.replaceChildren();
   aviso(resultado,'info','Revisando integridad','No se modificará la colección.');
   try{
     const r=await api('save/integrity');
     const correctas=r.sqlite_ok&&r.coleccion_valida;
     const avisos=r.advertencias_historial;
     const danadas=r.copias.filter(c=>c.estado==='danada').length;
     const detalle='SQLite: '+(r.sqlite_ok?'correcto':'revisión necesaria')+' · Partida: '+(r.coleccion_valida?'válida':'no válida')+' · Historial: '+(avisos===null?'no comprobado':avisos+' advertencias')+' · Copias dañadas: '+danadas+'.';
     aviso(resultado,correctas&&!avisos&&!danadas?'success':'warning',correctas&&!avisos&&!danadas?'Integridad comprobada':'Revisión recomendada',detalle);
     if(r.revision){const p=el('p','Revisión: '+r.revision,'muted');p.style.overflowWrap='anywhere';resultado.append(p);}
     for(const c of r.copias){
       const etiqueta='Copia #'+c.id+' · '+(c.fecha?c.fecha+' UTC':'sin fecha')+' · '+(c.estado==='danada'?'Dañada':c.piezas+' piezas / '+c.movimientos+' movimientos · '+(c.estado==='verificada'?'Verificada':'Legada, sin huella original'));
       const o=el('option',etiqueta);o.value=String(c.id);o.disabled=c.estado==='danada';selector.append(o);
     }
     const primera=r.copias.find(c=>c.estado!=='danada');
     selector.value=primera?String(primera.id):'';
     lista.hidden=r.copias.length===0;
     $s('save-recovery-note').textContent=primera?'Elige una copia disponible y pulsa Descargar copia previa. No se modifica la colección.':'No hay copias válidas disponibles. Conserva tus archivos externos.';
   }catch(e){aviso(resultado,'error',...mensajeGuardado(e,'integrity'));}
   finally{revisando=false;botonesDescarga(false);}
 }
 $s('save-integrity').onclick=revisarIntegridad;
 $s('save-open').onclick=()=>{if(busy||ocupado||descargando||revisando)return;limpiar();archivo.value='';dialog.showModal();};
 $s('save-close').onclick=()=>{if(!ocupado)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(ocupado)e.preventDefault();});
 dialog.addEventListener('close',limpiar);
 archivo.onchange=limpiar;
 confirmar.onchange=()=>bloquear(false);
 $s('save-warning').prepend(icono('aviso'));
 $s('save-check').onclick=async()=>{
   if(ocupado)return;limpiar();bloquear(true);
   try{
     const f=archivo.files[0];if(!f)throw {codigo:'archivo'};if(f.size>16*1024*1024)throw {codigo:'tamano'};
     let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}catch{throw {codigo:'utf8'};}
     let g;try{g=JSON.parse(raw);}catch{throw {codigo:'json'};}
     // Validar texto original para que Rust detecte campos repetidos, sin normalizarlos con JSON.stringify.
     const p=await api('save/preview',{method:'POST',body:raw});
     pendiente=g;revision=p;
     const host=$s('save-preview'),resumen=el('div',undefined,'atlas-feedback');
     aviso(resumen,p.sin_cambios?'success':'info',p.sin_cambios?'Tu colección está al día':'Archivo validado',p.sin_cambios?'El archivo coincide con tu colección actual. No necesitas recuperarlo.':'Revisa las diferencias antes de confirmar la recuperación.');
     host.append(resumen);
     const dl=el('dl',undefined,'save-preview-grid');
     for(const [nombre,valor] of [['Registros actuales',p.actual],['Registros del archivo',p.entrante],['Nuevos',p.nuevos],['Eliminados',p.eliminados],['Modificados',p.modificados],['Artículos adquiridos (incluye accesorios)',p.adquiridos],['Piezas físicas',p.piezas],['Movimientos',p.movimientos]]){
       const d=el('div');d.append(el('dt',nombre),el('dd',String(valor)));dl.append(d);
     }
     host.append(dl);
     if(p.advertencias_historial>0){const warning=el('div',undefined,'atlas-feedback');aviso(warning,'warning','Historial con advertencias',p.advertencias_historial+' inconsistencias detectadas. Revisa la partida antes de decidir. No se corregirán ni eliminarán movimientos.');host.append(warning);}
     $s('save-confirm-area').hidden=p.sin_cambios;
   }catch(e){error(e,'preview');}
   finally{bloquear(false);}
 };
 $s('save-restore').onclick=async()=>{
   if(ocupado||busy||!pendiente||!revision||!confirmar.checked||revision.sin_cambios)return;
   bloquear(true);busy=true;
   let aplicado=false;
   try{
     await api('save/restore',{method:'POST',body:JSON.stringify({guardado:pendiente,revision:revision.revision,revision_archivo:revision.revision_archivo,confirmado:true})});aplicado=true;
     await reload();$s('save-recovery-list').hidden=true;$s('save-integrity-result').hidden=true;dialog.close();estado('success','Partida importada','Puedes descargar la copia previa de seguridad.');
   }catch(e){
     if(aplicado){dialog.close();estado('success','Partida importada','Recarga la página para actualizar la vista.');}
     else{revision=null;confirmar.checked=false;error(e,'restore');}
   }finally{busy=false;bloquear(false);}
 };
})();
