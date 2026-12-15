'use strict';
// Avisos claros, con estado semántico y mensajes controlados.
function mensajeGuardado(error,operacion){
 const status=error?.status;
 if(status===401)return ['Sesión caducada','Inicia sesión nuevamente.'];
 if(status===403)return ['Acceso no autorizado','Comprueba tu sesión e inténtalo de nuevo.'];
 if(status===409)return ['La colección cambió','Revisa el archivo otra vez antes de recuperar.'];
 if(status===404&&operacion==='previous')return ['Aún no hay una copia previa','Se creará automáticamente al recuperar una colección distinta.'];
 if(status===413)return ['Archivo demasiado grande','Selecciona un archivo de hasta 16 MB.'];
 if((status===400||status===422||status===415)&&operacion==='preview')return ['Archivo no compatible','Selecciona un SAV válido generado por esta aplicación.'];
 if(error?.codigo==='archivo')return ['Selecciona un archivo','Elige un SAV de hasta 16 MB.'];
 if(error?.codigo==='json')return ['Archivo no válido','El contenido no es JSON. Selecciona un SAV generado por la aplicación.'];
 return ['No se pudo completar la operación','Comprueba la conexión con la aplicación e inténtalo nuevamente.'];
}
if(typeof module!=='undefined'&&module.exports)module.exports={mensajeGuardado};
else (()=>{
 const $s=id=>document.getElementById(id);
 const dialog=$s('save-dialog'),archivo=$s('save-file'),confirmar=$s('save-confirm');
 let pendiente=null,revision=null,ocupado=false,descargando=false;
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
 async function descargar(ruta,nombre){
   if(descargando)return;descargando=true;
   for(const id of ['save-download','save-previous'])$s(id).disabled=true;
   estado('info','Preparando archivo','Se está generando una copia de tu colección.');
   try{const g=await api(ruta);saveFile(nombre,JSON.stringify(g,null,2),'application/json');estado('success','Archivo preparado',window.SkylandersAndroid?'Elige el destino en el selector de Android.':'Revisa las descargas de tu navegador. Guárdalo en un lugar privado.');}
   catch(e){estado(e.status===404?'info':'error',...mensajeGuardado(e,ruta==='save/previous'?'previous':'download'));}
   finally{descargando=false;for(const id of ['save-download','save-previous'])$s(id).disabled=false;}
 }
 $s('save-download').onclick=()=>descargar('save','skylanders.sav');
 $s('save-previous').onclick=()=>descargar('save/previous','skylanders-copia-previa.sav');
 $s('save-open').onclick=()=>{if(busy||ocupado)return;limpiar();archivo.value='';dialog.showModal();};
 $s('save-close').onclick=()=>{if(!ocupado)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(ocupado)e.preventDefault();});
 dialog.addEventListener('close',limpiar);
 archivo.onchange=limpiar;
 confirmar.onchange=()=>bloquear(false);
 $s('save-warning').prepend(icono('aviso'));
 $s('save-check').onclick=async()=>{
   if(ocupado)return;limpiar();bloquear(true);
   try{
     const f=archivo.files[0];if(!f||f.size>16*1024*1024)throw {codigo:'archivo'};
     let g;try{g=JSON.parse(await f.text());}catch{throw {codigo:'json'};}
     const p=await api('save/preview',{method:'POST',body:JSON.stringify(g)});
     pendiente=g;revision=p;
     const host=$s('save-preview'),resumen=el('div',undefined,'atlas-feedback');
     aviso(resumen,p.sin_cambios?'success':'info',p.sin_cambios?'Tu colección está al día':'Archivo validado',p.sin_cambios?'El archivo coincide con tu colección actual. No necesitas recuperarlo.':'Revisa las diferencias antes de confirmar la recuperación.');
     host.append(resumen);
     const dl=el('dl',undefined,'save-preview-grid');
     for(const [nombre,valor] of [['Registros actuales',p.actual],['Registros del archivo',p.entrante],['Nuevos',p.nuevos],['Eliminados',p.eliminados],['Modificados',p.modificados],['Artículos adquiridos (incluye accesorios)',p.adquiridos],['Piezas físicas',p.piezas],['Movimientos',p.movimientos]]){
       const d=el('div');d.append(el('dt',nombre),el('dd',String(valor)));dl.append(d);
     }
     host.append(dl);$s('save-confirm-area').hidden=p.sin_cambios;
   }catch(e){error(e,'preview');}
   finally{bloquear(false);}
 };
 $s('save-restore').onclick=async()=>{
   if(ocupado||busy||!pendiente||!revision||!confirmar.checked||revision.sin_cambios)return;
   bloquear(true);busy=true;
   let aplicado=false;
   try{
     await api('save/restore',{method:'POST',body:JSON.stringify({guardado:pendiente,revision:revision.revision,revision_archivo:revision.revision_archivo,confirmado:true})});aplicado=true;
     await reload();dialog.close();estado('success','Colección recuperada','Puedes descargar la copia previa de seguridad.');
   }catch(e){
     if(aplicado){dialog.close();estado('success','Colección recuperada','Recarga la página para actualizar la vista.');}
     else{revision=null;confirmar.checked=false;error(e,'restore');}
   }finally{busy=false;bloquear(false);}
 };
})();
