'use strict';
// Recuperación manual, con vista previa y comprobación de revisión en el servidor.
(()=>{
 const $s=id=>document.getElementById(id);
 const dialog=$s('save-dialog'),archivo=$s('save-file'),confirmar=$s('save-confirm');
 let pendiente=null,revision=null,ocupado=false;
 function estado(s=''){$s('save-status').textContent=s;}
 function limpiar(){
   pendiente=null;revision=null;confirmar.checked=false;$s('save-confirm-area').hidden=true;
   $s('save-preview').replaceChildren();$s('save-error').textContent='';$s('save-restore').disabled=true;
 }
 function bloquear(v){
   ocupado=v;archivo.disabled=v;$s('save-close').disabled=v;$s('save-check').disabled=v;confirmar.disabled=v;
   $s('save-restore').disabled=v||!revision||revision.sin_cambios||!confirmar.checked;
 }
 async function descargar(ruta,nombre){
   estado('Preparando archivo…');
   try{const g=await api(ruta);saveFile(nombre,JSON.stringify(g,null,2),'application/json');estado('Archivo descargado. Guárdalo en un lugar privado.');}
   catch(e){estado(e.message);}
 }
 $s('save-download').onclick=()=>descargar('save','skylanders.sav');
 $s('save-previous').onclick=()=>descargar('save/previous','skylanders-copia-previa.sav');
 $s('save-open').onclick=()=>{if(busy||ocupado)return;limpiar();archivo.value='';dialog.showModal();};
 $s('save-close').onclick=()=>{if(!ocupado)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(ocupado)e.preventDefault();});
 dialog.addEventListener('close',limpiar);
 archivo.onchange=limpiar;
 confirmar.onchange=()=>bloquear(false);
 $s('save-check').onclick=async()=>{
   if(ocupado)return;limpiar();bloquear(true);
   try{
     const f=archivo.files[0];if(!f||f.size>16*1024*1024)throw Error('Selecciona un archivo de hasta 16 MB.');
     let g;try{g=JSON.parse(await f.text());}catch{throw Error('El archivo no contiene JSON válido.');}
     const p=await api('save/preview',{method:'POST',body:JSON.stringify(g)});
     pendiente=g;revision=p;
     const host=$s('save-preview');
     host.append(el('h3',p.sin_cambios?'La colección ya coincide':'Cambios previstos'));
     const dl=el('dl',undefined,'save-preview-grid');
     for(const [nombre,valor] of [['Registros actuales',p.actual],['Registros del archivo',p.entrante],['Nuevos',p.nuevos],['Eliminados',p.eliminados],['Modificados',p.modificados],['Artículos adquiridos (incluye accesorios)',p.adquiridos],['Piezas físicas',p.piezas],['Movimientos',p.movimientos]]){
       const d=el('div');d.append(el('dt',nombre),el('dd',String(valor)));dl.append(d);
     }
     host.append(dl);$s('save-confirm-area').hidden=p.sin_cambios;
   }catch(e){$s('save-error').textContent=e.message;}
   finally{bloquear(false);}
 };
 $s('save-restore').onclick=async()=>{
   if(ocupado||busy||!pendiente||!revision||!confirmar.checked||revision.sin_cambios)return;
   bloquear(true);busy=true;
   let aplicado=false;
   try{
     await api('save/restore',{method:'POST',body:JSON.stringify({guardado:pendiente,revision:revision.revision,revision_archivo:revision.revision_archivo,confirmado:true})});aplicado=true;
     await reload();dialog.close();estado('Colección recuperada. Puedes descargar la copia previa.');
   }catch(e){
     if(aplicado){dialog.close();estado('Colección recuperada. Recarga la página para actualizar la vista.');}
     else{revision=null;confirmar.checked=false;$s('save-error').textContent=e.message+' Revisa el archivo nuevamente.';}
   }finally{busy=false;bloquear(false);}
 };
})();
