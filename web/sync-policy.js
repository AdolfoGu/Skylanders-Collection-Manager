'use strict';
// Coordinación de intentos, no decide el linaje ni modifica el inventario.
function politicaSync({ejecutar,disponible,libre,ahora=()=>Date.now(),esperar=setTimeout,cancelar=clearTimeout}){
 const RETRASOS=[5000,15000,30000,60000,120000];
 let pendiente=false,ocupado=false,pausa='',fallos=0,hasta=0,timer=null;
 function limpiar(){if(timer!==null){cancelar(timer);timer=null;}}
 function programar(ms=1500){
  pendiente=true;planificar(ms);
 }
 function planificar(ms){
  limpiar();
  if(!pendiente||ocupado||pausa||!disponible())return;
  timer=esperar(()=>{timer=null;intentar();},Math.max(ms,hasta-ahora(),0));
 }
 function intentar(){
  if(!pendiente||ocupado||pausa||!disponible())return;
  if(ahora()<hasta){planificar(0);return;}
  if(!libre()){planificar(2000);return;}
  pendiente=false;ocupado=true;
  try{const resultado=ejecutar();if(resultado&&typeof resultado.catch==='function')resultado.catch(()=>{if(ocupado)terminar('error');});}catch{terminar('error');}
 }
 function terminar(resultado){
  ocupado=false;
  if(resultado==='ok'){fallos=0;hasta=0;pausa='';}
  else if(resultado==='conflicto'||resultado==='autorizacion'||resultado==='revision'){
   pendiente=true;pausa=resultado;
  }else if(resultado==='error'){
   pendiente=true;hasta=ahora()+RETRASOS[Math.min(fallos++,RETRASOS.length-1)];
  }else{pendiente=true;}
  if(pendiente)planificar(2000);
 }
 // Manual no reenvía una escritura anterior: siempre solicita un plan nuevo.
 function manual(){
  limpiar();pausa='';fallos=0;hasta=0;
  pendiente=false;ocupado=true;
 }
 function suspender(){limpiar();}
 function reiniciar(){limpiar();pendiente=false;ocupado=false;pausa='';fallos=0;hasta=0;}
 return {programar,terminar,manual,suspender,reiniciar,estado:()=>({pendiente,ocupado,pausa,fallos,hasta})};
}
if(typeof module!=='undefined'&&module.exports)module.exports={politicaSync};
