const assert=require('node:assert/strict');
const {elementoDe}=require('../web/elements.js');
const casos=[
 ['Dark Spyro','In-Game Variants','Magia'],
 ['Dark King Pen','In-Game Variant','Agua'],
 ['Dark Golden Queen','In-Game Variant Villain Sensei','Tierra'],
 ['Dark Barrel Blaster','In-Game Variant Vehicles','Tecnología'],
 ['Dark Clown Cruiser','In-Game Variant Vehicles','Aire'],
 ['Birthday Bash Big Bubble Pop Fizz','In-Game Variant','Magia'],
 ['Legendary Bone Bash Roller Brawl','In-Game Variant','Muertos'],
 ['Grave Clobber','Villain Sensei','Agua'],
 ['Tae Kwon Crow','Villain Sensei','Fuego'],
 ['Hood Sickle','Villain Sensei','Oscuridad'],
 ['Legendary Light Fanged','Variant Creation Crystals','Luz'],
 ['Ultimate Kaos Trap (Dark Edition Variant)','Traptanium Crystal Trap Variants','Kaos'],
 ['Outlaw Brawl and Chain','Trappable Villain Variants','Agua'],
 ['Red Hot Tussle Sprout','Trappable Villain Variants','Tierra'],
 ['Sky Diamond','Magic Items','Sin elemento'],
 ['Kaos Trophy','Magic Items','Sin elemento'],
 ['Portal of Power','Portales de poder','Sin elemento'],
 ['Nombre no reconocido','Skylanders','Pendiente de clasificar'],
 ['Zook','Eon’s Elite SuperChargers','Vida'],
 ['Voodood','Eon’s Elite SuperChargers','Magia'],
 ['Snowderdash','Chase Variants','Fuego'],
 ['Dec-Ember (Employee Edition)','Chase Variant','Fuego']
];
for(const [name,category,esperado] of casos)assert.equal(elementoDe({name,category,source_cell:''}),esperado,name);
console.log(casos.length+' casos correctos');
