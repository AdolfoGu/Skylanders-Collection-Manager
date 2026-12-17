'use strict';
// RC1.3: temporización compartida. No realiza escrituras ni cambia el estado de Drive.
// Cada ejecución debe implementar un protocolo que proteja la revisión oficial.
(function(root){
 const INTERVALO=5000,DEBOUNCE=250,REINTENTOS=[5000,15000,30000,60000,120000];
 function crearCadenciaSync({ejecutar,disponible,libre,ahora=()=>Date.now(),esperar=(f,ms)=>setTimeout(f,ms),cancelar=id=>clearTimeout(id)}){
  let activo=false,ocupado=false,pendiente=false,pausa=null,fallos=0,reintento=0,timer=null,vence=0;
  function quitar(){if(timer!==null)cancelar(timer);timer=null;vence=0;}
  function planificar(ms){
   if(!activo||ocupado||pausa||!disponible()){quitar();return;}
   const objetivo=Math.max(ahora()+ms,reintento);
   if(timer!==null&&vence<=objetivo)return;
   quitar();vence=objetivo;
   timer=esperar(()=>{timer=null;vence=0;return ciclo();},Math.max(0,objetivo-ahora()));
  }
  async function ciclo(){
   if(!activo||ocupado||pausa||!disponible())return;
   if(ahora()<reintento){planificar(0);return;}
   if(!libre()){pendiente=true;planificar(INTERVALO);return;}
   ocupado=true;pendiente=false;
   let resultado;
   try{resultado=await ejecutar();}catch{resultado='error';}
   finally{ocupado=false;}
   if(resultado==='ok'){fallos=0;reintento=0;}
   else if(['conflicto','autorizacion','revision'].includes(resultado)){pausa=resultado;pendiente=true;quitar();return;}
   else {pendiente=true;reintento=ahora()+REINTENTOS[Math.min(fallos,REINTENTOS.length-1)];fallos=Math.min(fallos+1,REINTENTOS.length);}
   planificar(pendiente?DEBOUNCE:INTERVALO);
  }
  function solicitar(){pendiente=true;planificar(DEBOUNCE);}
  function reanudar(){activo=true;planificar(0);}
  function suspender(){activo=false;quitar();}
  // Solo tras una resolución o revisión explícita; volver a primer plano no elimina una pausa.
  function resolver(){pausa=null;fallos=0;reintento=0;solicitar();}
  function estado(){return {activo,ocupado,pendiente,pausa,fallos,reintento};}
  return {solicitar,reanudar,suspender,resolver,estado};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={crearCadenciaSync,INTERVALO};
 else root.crearCadenciaSync=crearCadenciaSync;
})(typeof globalThis!=='undefined'?globalThis:this);
