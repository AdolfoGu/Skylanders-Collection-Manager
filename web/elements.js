'use strict';
// Correspondencias por personaje y familia de artículo; las variantes heredan el elemento.
const ELEMENTOS = ["Aire","Agua","Tierra","Fuego","Vida","Muertos","Magia","Tecnología","Luz","Oscuridad","Kaos","Sin elemento","Pendiente de clasificar"];
const personajes = {"Aire":"Lightning Rod|Sonic Boom|Warnado|Whirlwind|Swarm|Jet-Vac|Boom Jet|Free Ranger|Pop Thorn|Scratch|Blades|Fling Kong|Gusto|Thunderbolt|Breeze|Pet Vac|Stormblade|Air Strike|Wild Storm|Bad Juju","Agua":"Gill Grunt|Gill Runt|Slam Bam|Wham-Shell|Zap|Thumpback|Thumpling|Chill|Freeze Blade|Wash Buckler|Punk Shock|Rip Tide|Riptide|Lob-Star|Snap Shot|Echo|Flip Wreck|Dive-Clops|King Pen|Tidepool|Grave Clobber","Tierra":"Bash|Dino-Rang|Prism Break|Terrafin|Terrabite|Crusher|Flashwing|Doom Stone|Rubble Rouser|Scorp|Slobber Tooth|Head Rush|Wallop|Fist Bump|Rocky Roll|Bop|Smash Hit|Barbella|Tri-Tip|Golden Queen","Fuego":"Eruptor|Weeruptor|Flameslinger|Ignitor|Sunburn|Hot Head|Hot Dog|Blast Zone|Fire Kraken|Fryno|Small Fry|Smolderdash|Ka-Boom|Wildfire|Torch|Trail Blazer|Spitfire|Hammer Slam Bowser|Ember|Flarewolf|Flare Wolf|Tae Kwon Crow","Vida":"Camo|Stealth Elf|Whisper Elf|Stump Smash|Zook|Tree Rex|Barkley|Shroomboom|Bumble Blast|Grilla Drilla|Stink Bomb|Zoo Lou|Bushwhack|Tuff Luck|Food Fight|High Five|Thrillipede|Turbo Charge Donkey Kong|Ambush|Boom Bloom|Crash Bandicoot|Chompy Mage","Muertos":"Chop Chop|Cynder|Ghost Roaster|Hex|Eye-Brawl|Eye Small|Fright Rider|Night Shift|Rattle Shake|Grim Creeper|Roller Brawl|Krypt King|Short Cut|Bat Spin|Funny Bone|Hijinx|Fiesta|Chopscotch|Pit Boss|Wolfgang","Magia":"Spyro|Double Trouble|Voodood|Wrecking Ball|Ninjini|Mini Jini|Pop Fizz|Hoot Loop|Trap Shadow|Dune Bug|Star Strike|Blastermind|Enigma|Cobra Cadabra|Deja Vu|Spry|Splat|Buckshot|Mysticat|Pain-Yatta","Tecnología":"Boomer|Drill Sergeant|Drobot|Drobit|Trigger Happy|Trigger Snappy|Bouncer|Sprocket|Magna Charge|Spy Rise|Countdown|Wind Up|Gearshift|Jawbreaker|Chopper|Tread Head|High Volt|Chain Reaction|Ro-Bow|Dr. Krankcase|Dr. Neo Cortex","Luz":"Knight Light|Spotlight|Astroblast|Aurora|Blaster-Tron","Oscuridad":"Knight Mare|Blackout|Nightfall|Starcast|Hood Sickle","Kaos":"Kaos"};
const vehiculos = {"Aire":"Sky Slicer|Jet Stream|Clown Cruiser","Agua":"Dive Bomber|Reef Ripper","Tierra":"Thump Truck|Shark Tank","Fuego":"Hot Streak|Burn-Cycle","Vida":"Buzz Wing|Stealth Stinger","Muertos":"Crypt Crusher|Tomb Buggy","Magia":"Splatter Splasher|Soda Skimmer","Tecnología":"Shield Striker|Gold Rusher|Barrel Blaster","Luz":"Sun Runner","Oscuridad":"Sea Shadow"};
const especiales = {"birthday bash big bubble pop fizz":"Magia","bone bash roller brawl":"Muertos","legendary bone bash roller brawl":"Muertos","bronze bone bash roller brawl":"Muertos","snowderdash":"Fuego","dec ember employee edition":"Fuego","outlaw brawl and chain":"Agua","rebel lob goblin":"Luz","red hot tussle sprout":"Tierra","riot shield shredder":"Vida","steamed broccoli guy":"Vida","steampunk shrednaught":"Tecnología"};
const prefijos = {air:'Aire',water:'Agua',earth:'Tierra',fire:'Fuego',life:'Vida',undead:'Muertos',magic:'Magia',tech:'Tecnología',light:'Luz',dark:'Oscuridad',kaos:'Kaos'};
function normalizaElemento(s){return String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
function preparaGrupo(grupo){return Object.entries(grupo).flatMap(([elemento,nombres])=>nombres.split('|').map(nombre=>[normalizaElemento(nombre),elemento])).sort((a,b)=>b[0].length-a[0].length);}
const nombresPersonajes=preparaGrupo(personajes),nombresVehiculos=preparaGrupo(vehiculos);
function porNombre(nombre,grupo){
  const coincidencias=grupo.filter(([base])=>(' '+nombre+' ').includes(' '+base+' '));
  if(!coincidencias.length)return 'Pendiente de clasificar';
  // Si hay dos nombres de igual longitud con distinto elemento, no adivinar.
  const [base,elemento]=coincidencias[0];
  return coincidencias.some(([otro,e])=>otro.length===base.length&&e!==elemento)?'Pendiente de clasificar':elemento;
}
function elementoDe(i){
  const nombre=normalizaElemento(i.name),cat=normalizaElemento(i.category);
  if(cat==='portales de poder'||String(i.source_cell??'').startsWith('catalog:portal:')||cat.startsWith('magic items'))return 'Sin elemento';
  if(cat.includes('trappable villain variants'))return especiales[nombre]??'Pendiente de clasificar';
  if(cat.includes('crystal trap')||cat.includes('creation crystals')){
    if(nombre.split(' ').includes('kaos'))return 'Kaos';
    const encontrados=Object.keys(prefijos).filter(e=>(' '+nombre+' ').includes(' '+e+' '));
    return encontrados.length===1?prefijos[encontrados[0]]:'Pendiente de clasificar';
  }
  if(cat.includes('vehicles'))return porNombre(nombre,nombresVehiculos);
  if(/skylanders|variant|villain sensei|eon s elite/.test(cat))return especiales[nombre]??porNombre(nombre,nombresPersonajes);
  return 'Pendiente de clasificar';
}
if(typeof module!=='undefined'&&module.exports)module.exports={elementoDe,ELEMENTOS};
