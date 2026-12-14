const assert=require('node:assert/strict');
const {compatibilidad,coincideJuego}=require('../web/compatibility.js');
const casos=[
 ["Dark Spyro","Spyro's Adventure","In-Game Variants","",["si","si","si","si","si","si"]],
 ["Tidal Wave Gill Grunt","Trap Team","Skylanders","",["si","si","si","si","si","si"]],
 ["Sure Shot Shroomboom","Swap Force","Skylanders","",["no","si","si","si","si","si"]],
 ["Wash Buckler","Swap Force","Skylanders","",["no","no","si","si","si","si"]],
 ["Super Shot Stealth Elf","SuperChargers","Skylanders","",["no","no","no","no","si","si"]],
 ["Dark Bowser","SuperChargers","Skylanders","",["no","no","no","no","si","si"]],
 ["Dark Barrel Blaster","SuperChargers","Vehicles","",["no","no","no","no","si","limitado"]],
 ["King Pen","Imaginators","Skylanders","",["no","no","no","no","no","si"]],
 ["Air Trap","Trap Team","Traptanium Crystal Traps","",["no","no","no","si","limitado","limitado"]],
 ["Fire Crystal","Imaginators","Creation Crystals","",["no","no","no","no","no","si"]],
 ["Gill Runt","Trap Team","Minis","",["limitado","limitado","limitado","si","si","si"]],
 ["Portal","Trap Team","Portales de poder","catalog:portal:trap-usb",["si","si","si","si","si","si"]],
 ["Portal","Trap Team","Portales de poder","catalog:portal:trap-xone",["no","no","si","si","si","si"]],
 ["Portal","Swap Force","Portales de poder","catalog:portal:swap-x360",["si","si","si","no","si","si"]],
 ["Portal","Giants","Portales de poder","catalog:portal:giants-3ds",["pendiente","si","pendiente","pendiente","pendiente","pendiente"]],
 ["Heartbreaker Buckshot","Imaginators","Skylanders","",Array(6).fill("pendiente")],
 ["Sin identificar","Otro","Otro","",Array(6).fill("pendiente")]
];
for(const [name,series,category,source_cell,esperado] of casos)assert.deepEqual(compatibilidad({name,series,category,source_cell}).estados,esperado,name);
assert.match(compatibilidad({name:"Dark Barrel Blaster",series:"SuperChargers",category:"Vehicles"}).plataforma,/Nintendo/);
assert.match(compatibilidad({name:"Portal",series:"Trap Team",category:"Portales de poder",source_cell:"catalog:portal:trap-xone"}).plataforma,/Xbox One exclusivamente/);
// La generación de origen y la compatibilidad son filtros distintos.
const articulos=[
 {name:'Bash',series:"Spyro's Adventure",category:'Skylanders'},
 {name:'Tree Rex',series:'Giants',category:'Skylanders'},
 {name:'Wash Buckler',series:'Swap Force',category:'Skylanders'},
 {name:'King Pen',series:'Imaginators',category:'Skylanders'},
 {name:'Portal',series:'Swap Force',category:'Portales de poder',source_cell:'catalog:portal:swap-x360'},
 {name:'Air Trap',series:'Trap Team',category:'Traptanium Crystal Traps'},
 {name:'Eon’s Elite Bash',series:"Eon's Elite",category:"Eon's Elite"}
];
const filtra=f=>articulos.filter(i=>coincideJuego(i,f)).map(i=>i.name);
assert.deepEqual(filtra('origen:Swap Force'),['Wash Buckler','Portal']);
assert.deepEqual(filtra('compatible:Swap Force'),['Bash','Tree Rex','Wash Buckler','Portal','Eon’s Elite Bash']);
assert.deepEqual(filtra('origen:Imaginators'),['King Pen']);
assert.deepEqual(filtra("origen:Eon's Elite"),['Eon’s Elite Bash']);
assert.deepEqual(filtra('compatible:Trap Team'),['Bash','Tree Rex','Wash Buckler','Air Trap','Eon’s Elite Bash']);
assert.ok(filtra('compatible:SuperChargers').includes('Air Trap'));
assert.equal(filtra('').length,articulos.length);
assert.deepEqual(filtra('compatible:Desconocido'),[]);
console.log('27 comprobaciones correctas');
