'use strict';
// Solo se empaqueta en Android. Las peticiones de datos no salen del proceso.
(()=>{
 const bridge=window.SkylandersNative;
 if(!bridge)throw Error('Motor Android no disponible.');
 const original=window.fetch.bind(window);
 window.fetch=async(input,opts={})=>{
  const url=new URL(typeof input==='string'?input:input.url,location.origin);
  if(url.origin!==location.origin)throw Error('Destino no permitido.');
  if(!url.pathname.startsWith('/api/'))return original(input,opts);
  if(opts.signal?.aborted)throw new DOMException('Cancelado','AbortError');
  const method=(opts.method||'GET').toUpperCase();
  const r=JSON.parse(bridge.request(method,url.pathname,typeof opts.body==='string'?opts.body:''));
  return new Response(r.status===204?null:r.body,{status:r.status,headers:{'Content-Type':'application/json'}});
 };
 window.SkylandersAndroid={
  guardar(nombre,contenido,tipo){if(!bridge.guardar(nombre,contenido,tipo))throw Error('No se pudo preparar el archivo.');}
 };
 document.addEventListener('DOMContentLoaded',()=>{
  const drive=document.getElementById('drive-accordion');
  if(drive){drive.hidden=true;const panel=drive.closest('section');panel?.setAttribute('aria-label','Google Drive: pendiente de integración Android');}
  const s=document.getElementById('drive-status');
  if(s){new MutationObserver(()=>{const title=s.querySelector('strong');if(title&&title.textContent!=='Google Drive · próximamente'){title.textContent='Google Drive · próximamente';const p=s.querySelector('p');if(p)p.textContent='Por ahora puedes transferir tus partidas mediante SAV.';}}).observe(s,{childList:true,subtree:true});}
 });
})();
