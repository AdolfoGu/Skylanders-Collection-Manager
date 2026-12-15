'use strict';
// Solo se empaqueta en Android. Las peticiones de datos no salen del proceso.
(()=>{
 const bridge=window.SkylandersNative;
 if(!bridge)throw Error('Motor Android no disponible.');
 const original=window.fetch.bind(window);
 window.fetch=async(input,opts={})=>{
  const url=new URL(typeof input==='string'?input:input.url,location.origin);
  if(url.origin!==location.origin)throw Error('Destino no permitido.');
  if(opts.signal?.aborted)throw new DOMException('Cancelado','AbortError');
  const method=(opts.method||'GET').toUpperCase();
  if(url.pathname==='/api/profile'&&method==='GET'){
   const s=JSON.parse(bridge.googleEstado());
   const perfil=s.vinculado?{modo:'google',nombre:s.nombre||s.email,email:s.email}:{modo:'local',nombre:'Colección en este dispositivo',email:null};
   return new Response(JSON.stringify(perfil),{headers:{'Content-Type':'application/json'}});
  }
  if(url.pathname==='/auth/logout'&&method==='POST'){
   const s=JSON.parse(bridge.googleEstado());
   if(s.ocupado)return new Response(null,{status:409});
   bridge.googleAccion('desconectar','');
   for(let i=0;i<30;i++){
    await new Promise(resolve=>setTimeout(resolve,100));
    const actual=JSON.parse(bridge.googleEstado());
    if(!actual.vinculado&&!actual.ocupado)return new Response(null,{status:204});
    if(actual.tono==='error')return new Response(null,{status:409});
   }
   return new Response(null,{status:409});
  }
  if(!url.pathname.startsWith('/api/'))return original(input,opts);
  const r=JSON.parse(bridge.request(method,url.pathname,typeof opts.body==='string'?opts.body:''));
  return new Response(r.status===204?null:r.body,{status:r.status,headers:{'Content-Type':'application/json'}});
 };
 window.SkylandersAndroid={
  guardar(nombre,contenido,tipo){if(!bridge.guardar(nombre,contenido,tipo))throw Error('No se pudo preparar el archivo.');},
  recibir(){this.recibirTexto(bridge.tomarPartida());},
  recibirTexto(texto){
   const input=document.getElementById('save-file');
   if(typeof texto!=='string'||!input||!document.getElementById('save-dialog').open||input.disabled)return;
   try{const datos=new DataTransfer();datos.items.add(new File([texto],'skylanders.sav',{type:'application/json'}));input.files=datos.files;input.dispatchEvent(new Event('change',{bubbles:true}));}
   catch{notify('No se pudo preparar el archivo seleccionado.');}
  }
 };
 document.addEventListener('DOMContentLoaded',()=>{
  const archivo=document.getElementById('save-file');
  archivo?.addEventListener('click',e=>{e.preventDefault();if(!archivo.disabled&&!bridge.abrir())notify('Ya hay una operación de archivos en curso.');});

 });
})();
