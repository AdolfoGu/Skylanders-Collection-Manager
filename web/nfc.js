'use strict';
// Pares de identidad documentados; no confundir con el ID interno de SQLite.
const identidadesNfc=[[0,0,"Whirlwind","Spyro's Adventure"],[1,0,"Sonic Boom","Spyro's Adventure"],[2,0,"Warnado","Spyro's Adventure"],[3,0,"Lightning Rod","Spyro's Adventure"],[4,0,"Bash","Spyro's Adventure"],[5,0,"Terrafin","Spyro's Adventure"],[6,0,"Dino-Rang","Spyro's Adventure"],[7,0,"Prism Break","Spyro's Adventure"],[8,0,"Sunburn","Spyro's Adventure"],[9,0,"Eruptor","Spyro's Adventure"],[10,0,"Ignitor","Spyro's Adventure"],[11,0,"Flameslinger","Spyro's Adventure"],[12,0,"Zap","Spyro's Adventure"],[13,0,"Wham-Shell","Spyro's Adventure"],[14,0,"Gill Grunt","Spyro's Adventure"],[15,0,"Slam Bam","Spyro's Adventure"],[16,0,"Spyro","Spyro's Adventure"],[17,0,"Voodood","Spyro's Adventure"],[18,0,"Double Trouble","Spyro's Adventure"],[19,0,"Trigger Happy","Spyro's Adventure"],[20,0,"Drobot","Spyro's Adventure"],[21,0,"Drill Sergeant","Spyro's Adventure"],[22,0,"Boomer","Spyro's Adventure"],[23,0,"Wrecking Ball","Spyro's Adventure"],[24,0,"Camo","Spyro's Adventure"],[25,0,"Zook","Spyro's Adventure"],[26,0,"Stealth Elf","Spyro's Adventure"],[27,0,"Stump Smash","Spyro's Adventure"],[28,0,"Dark Spyro","Spyro's Adventure"],[29,0,"Hex","Spyro's Adventure"],[30,0,"Chop Chop","Spyro's Adventure"],[31,0,"Ghost Roaster","Spyro's Adventure"],[32,0,"Cynder","Spyro's Adventure"],[404,0,"Legendary Bash","Spyro's Adventure"],[416,0,"Legendary Spyro","Spyro's Adventure"],[419,0,"Legendary Trigger Happy","Spyro's Adventure"],[430,0,"Legendary Chop Chop","Spyro's Adventure"],[112,4614,"Tree Rex","Giants"],[112,5634,"Gnarly Tree Rex","Giants"],[101,4614,"Swarm","Giants"],[102,4614,"Crusher","Giants"],[3412,16640,"Spitfire","SuperChargers"],[3412,17666,"Dark Spitfire","SuperChargers"]];
function leerIdentidadNfc(texto){
 const datos=JSON.parse(texto);
 if(!datos||Array.isArray(datos)||Object.keys(datos).sort().join(',')!=='personaje,variante'||![datos.personaje,datos.variante].every(n=>Number.isInteger(n)&&n>=0&&n<=65535))throw Error('Identidad inválida. Se requieren personaje y variante entre 0 y 65535.');
 return {personaje:datos.personaje,variante:datos.variante};
}
function identificarNfc(datos,items){
 const referencia=identidadesNfc.find(([p,v])=>p===datos.personaje&&v===datos.variante);
 if(!referencia)return {referencia:null,coincidencias:[]};
 const norm=s=>String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
 const coincidencias=items.filter(i=>norm(i.name)===norm(referencia[2])&&norm(i.series)===norm(referencia[3]));
 return {referencia:referencia[2]+' · '+referencia[3],coincidencias};
}
if(typeof module!=='undefined'&&module.exports)module.exports={leerIdentidadNfc,identificarNfc,identidadesNfc};
