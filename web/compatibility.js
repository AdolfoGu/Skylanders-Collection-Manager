'use strict';
// Compatibilidad de referencia en consolas; no sustituye pruebas físicas.
const JUEGOS=["Spyro's Adventure","Giants","Swap Force","Trap Team","SuperChargers","Imaginators"];
const SIGLAS=["SSA","SG","SSF","STT","SSC","SI"];
const ESTADOS={si:"Compatible",limitado:"Uso limitado",no:"No compatible",pendiente:"Por verificar"};
const normalizaJuego=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const debut=[
 "Bash|Boomer|Camo|Chop Chop|Cynder|Dino-Rang|Double Trouble|Drill Sergeant|Drobot|Eruptor|Flameslinger|Ghost Roaster|Gill Grunt|Hex|Ignitor|Lightning Rod|Prism Break|Slam Bam|Sonic Boom|Spyro|Stealth Elf|Stump Smash|Sunburn|Terrafin|Trigger Happy|Voodood|Warnado|Wham-Shell|Whirlwind|Wrecking Ball|Zap|Zook",
 "Tree Rex|Crusher|Bouncer|Swarm|Hot Head|Eye-Brawl|Ninjini|Thumpback|Chill|Flashwing|Fright Rider|Hot Dog|Jet-Vac|Pop Fizz|Shroomboom|Sprocket",
 "Blast Zone|Boom Jet|Doom Stone|Fire Kraken|Freeze Blade|Free Ranger|Grilla Drilla|Hoot Loop|Magna Charge|Night Shift|Rattle Shake|Rubble Rouser|Spy Rise|Stink Bomb|Trap Shadow|Wash Buckler|Bumble Blast|Countdown|Dune Bug|Fryno|Grim Creeper|Pop Thorn|Punk Shock|Rip Tide|Riptide|Roller Brawl|Scorp|Scratch|Slobber Tooth|Smolderdash|Star Strike|Wind Up"
].flatMap((s,j)=>s.split('|').map(n=>[normalizaJuego(n),j])).sort((a,b)=>b[0].length-a[0].length);
const contiene=(n,s)=>(' '+n+' ').includes(' '+s+' ');
const noLanzados=['heartbreaker buckshot','air acorn','earth rune','fire angel','light angel','tech pyramid'];
const mini1=['trigger snappy','gill runt','terrabite','whisper elf'];
const mini2=['eye small','mini jini','thumpling','barkley'];
function compatibilidad(i){
 const n=normalizaJuego(i.name),c=normalizaJuego(i.category),s=normalizaJuego(i.series),serie=JUEGOS.findIndex(j=>normalizaJuego(j)===s);
 let estados=Array(6).fill('pendiente'),nota='Revisar el artículo exacto antes de usarlo.',plataforma='';
 const desde=(j)=>estados=JUEGOS.map((_,k)=>k<j?'no':'si');
 const lista=(si,limitado=[])=>estados=JUEGOS.map((_,k)=>si.includes(k)?'si':limitado.includes(k)?'limitado':'no');
 const resultado=()=>({estados,nota,plataforma});
 if(serie===5&&noLanzados.includes(n)){nota='Artículo sin lanzamiento comercial; compatibilidad física no confirmada.';return resultado();}
 if(c==='portales de poder'||String(i.source_cell??'').startsWith('catalog:portal:')){
   const k=String(i.source_cell??'').replace('catalog:portal:','');
   if(!k||!k.includes('-')||serie<0)return resultado();
   if(k.endsWith('-3ds')){estados[serie]='si';plataforma='Nintendo 3DS';nota='Confirmado para su juego de origen en 3DS. Otros juegos y uso por USB pendientes de revisión.';return resultado();}
   if(k.endsWith('-x360'))plataforma='Xbox 360 exclusivamente';
   else if(k.endsWith('-xone'))plataforma='Xbox One exclusivamente';
   else if(k.endsWith('-usb')||k.endsWith('-wireless')||k.endsWith('-glow'))plataforma='PS3 / PS4 / Wii / Wii U, según juego; no Xbox';
   else return resultado();
   if(serie===3)lista([0,1,2,3,4,5]);
   else if(serie===2||serie===4||serie===5)lista([0,1,2,4,5]);
   else if(serie===0||serie===1)lista([0,1],[4,5]);
   if(k.endsWith('-xone')){estados[0]='no';estados[1]='no';}
   nota=serie===3?'Portal con ranura para trampas.':serie<2?'En SuperChargers e Imaginators hay restricciones de funciones y espacio.':'Sin compatibilidad con Trap Team.';
   nota+=' La edición del juego debe existir en la consola. Switch utiliza lector NFC integrado, no portal USB.';
   if(k.endsWith('-wireless'))nota+=' Requiere receptor inalámbrico correspondiente.';
   return resultado();
 }
 const nintendo=['bowser','donkey kong','clown cruiser','barrel blaster'].some(x=>contiene(n,x));
 if(nintendo)plataforma='Solo sistemas Nintendo compatibles; no PlayStation ni Xbox.';
 if(c.includes('crystal trap')||c.includes('trappable villain')||(serie===3&&c.includes('trap')&&!c.includes('master'))){
   lista([3],[4,5]);nota='Captura de villanos en Trap Team; funciones reducidas en juegos posteriores, con ranura para trampas. En Imaginators, carreras.';return resultado();
 }
 if(c.includes('creation crystal')||c.includes('imaginite chest')||c.includes('sensei')){desde(5);nota='Contenido exclusivo de Imaginators.';return resultado();}
 if(c.includes('vehicle')||c.includes('troph')||(serie===4&&contiene(n,'trophy'))){lista([4],[5]);nota='Vehículos y trofeos: uso de carreras en Imaginators; no en la campaña.';if(nintendo)nota+=' Restricción Nintendo.';return resultado();}
 if(c.includes('sidekick')||c.includes('mini')){
   const a=mini1.some(x=>contiene(n,x)),b=mini2.some(x=>contiene(n,x));
   lista([3,4,5],a?[0,1,2]:b?[1,2]:[]);
   nota='Los mini y sidekicks compatibles con juegos anteriores funcionan como ayudantes; desde Trap Team son jugables.';return resultado();
 }
 if(c.includes('magic item')||c.includes('expansion')||c.includes('adventure pack')||c.includes('level pack')){
   if(serie<0)return resultado();
   estados=JUEGOS.map((_,k)=>k<serie?'no':'limitado');
   nota='Accesorio: efectos, recompensas o niveles según juego. No implica desbloquear el mismo nivel en todas las generaciones.';return resultado();
 }
 if(!/skylander|variant|elite|sensei|giant|swap force|trap master|supercharger|lightcore|core|series/.test(c))return resultado();
 if(serie===5){desde(5);nota='Figura de Imaginators; no funciona en títulos anteriores.';return resultado();}
 const elite=s==='eon s elite'||c.includes('elite');
 if(serie===4&&!elite){desde(4);nota='SuperCharger rediseñado o nuevo: no funciona como su figura original en títulos anteriores.';return resultado();}
 if(serie===0){desde(0);nota='Figura original: compatible con los juegos posteriores; habilidades adicionales pueden variar.';return resultado();}
 if(serie<0&&!elite)return resultado();
 const base=debut.find(([nombre])=>contiene(n,nombre));
 if(elite){if(base){desde(base[1]);nota='Eon’s Elite: compatibilidad del personaje original; mejoras exclusivas en juegos compatibles.';}return resultado();}
 if(base&&base[1]<=serie){desde(base[1]);nota='Compatibilidad del personaje original; poderes de reedición y LightCore no están disponibles en todos los juegos.';}
 else {
   // La generación de venta no siempre coincide con el debut.
   estados=JUEGOS.map((_,k)=>k<serie?'pendiente':'si');
   nota='Compatible desde su generación. Debut anterior pendiente de confirmar para esta variante.';
 }
 return resultado();
}
// Distingue la colección de lanzamiento del uso en otros juegos.
function coincideJuego(i,filtro){
 if(!filtro)return true;
 if(filtro.startsWith('origen:'))return i.series===filtro.slice(7);
 if(filtro.startsWith('compatible:')){
   const indice=JUEGOS.indexOf(filtro.slice(11));
   return indice>=0&&['si','limitado'].includes(compatibilidad(i).estados[indice]);
 }
 return false;
}
if(typeof module!=='undefined'&&module.exports)module.exports={compatibilidad,coincideJuego,JUEGOS,SIGLAS,ESTADOS};
