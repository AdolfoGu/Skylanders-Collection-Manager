'use strict';
// Identidad local independiente de SQLite y SAV. No se envían datos.
(()=>{
 const KEY='skylanders-profile-v1', MAX=8*1024*1024, PHOTO_MAX=300000;
 const $=id=>document.getElementById(id);
 const dlg=$('profile-edit-dialog'), form=$('profile-edit-form'), input=$('profile-photo-file');
 const save=$('profile-edit-save'), choose=$('profile-photo-choose'), remove=$('profile-photo-remove');
 const name=$('profile-name'), error=$('profile-edit-error'), status=$('profile-identity-status');
 const defaultProfile=()=>({name:'',photo:''});
 function validPhoto(value){return typeof value==='string'&&value.length<=PHOTO_MAX&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);}
 function normalize(value){
  if(!value||typeof value!=='object')return defaultProfile();
  return {name:typeof value.name==='string'?value.name.trim().slice(0,60):'',photo:validPhoto(value.photo)?value.photo:''};
 }
 function read(){try{return normalize(JSON.parse(localStorage.getItem(KEY)));}catch{return defaultProfile();}}
 let current=read(),draft='',ticket=0,busy=false;
 function avatar(el,photo){if(photo){el.src=photo;el.hidden=false;}else{el.removeAttribute('src');el.hidden=true;}}
 function render(){ $('profile-status').textContent=current.name||'Colección local';avatar($('profile-photo'),current.photo); }
 function message(text){error.textContent=text;error.hidden=!text;}
 function preview(){avatar($('profile-photo-preview'),draft);remove.disabled=busy||!draft;choose.disabled=busy;save.disabled=busy;}
 function finish(t,photo,err){
  if(t!==ticket||!dlg.open)return;
  busy=false;
  if(validPhoto(photo)){draft=photo;message('');}
  else if(err)message(err);
  preview();
 }
 async function browserPhoto(file,t){
  let bitmap;
  try{
   if(file.size>MAX||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Selecciona JPG, PNG o WebP de hasta 8 MB.');
   bitmap=await createImageBitmap(file);
   if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40000000)throw Error('La imagen tiene dimensiones demasiado grandes.');
   const c=document.createElement('canvas');c.width=c.height=256;
   const ctx=c.getContext('2d');if(!ctx)throw Error('No se pudo preparar la foto.');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);
   const side=Math.min(bitmap.width,bitmap.height);
   ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,256,256);
   const photo=c.toDataURL('image/jpeg',0.85);
   if(!validPhoto(photo))throw Error('No se pudo preparar la foto.');
   finish(t,photo,'');
  }catch(e){finish(t,'',e instanceof Error&&e.message?e.message:'No se pudo leer la imagen.');}
  finally{bitmap?.close();}
 }
 $('profile-edit').onclick=()=>{
  current=read();render();draft=current.photo;name.value=current.name;input.value='';
  busy=false;ticket++;message('');preview();dlg.showModal();name.focus();
 };
 choose.onclick=()=>{
  message('');
  if(window.SkylandersAndroid?.elegirFoto){
   const t=++ticket;busy=true;preview();
   try{if(!window.SkylandersAndroid.elegirFoto(t))finish(t,'','Ya hay una operación de archivos en curso.');}
   catch{finish(t,'','No se pudo abrir el selector de fotos.');}
  }else{input.value='';input.click();}
 };
 input.addEventListener('change',()=>{const file=input.files?.[0];if(!file||!dlg.open)return;const t=++ticket;busy=true;message('');preview();void browserPhoto(file,t);});
 window.addEventListener('skylanders-profile-photo',e=>{const d=e.detail;if(d)finish(d.ticket,d.photo,d.error);});
 remove.onclick=()=>{draft='';message('');preview();};
 function close(){dlg.close();}
 $('profile-edit-cancel').onclick=close;$('profile-edit-close').onclick=close;
 dlg.addEventListener('close',()=>{ticket++;busy=false;draft='';input.value='';name.value='';message('');preview();$('profile-edit').focus();});
 form.addEventListener('submit',e=>{
  e.preventDefault();if(busy)return;
  const next=normalize({name:name.value,photo:draft});
  try{localStorage.setItem(KEY,JSON.stringify(next));}
  catch{message('No se pudo guardar el perfil. Revisa el almacenamiento disponible.');return;}
  current=next;render();status.textContent='Perfil actualizado.';status.hidden=false;close();
 });
 window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){current=read();render();}});
 render();
})();
