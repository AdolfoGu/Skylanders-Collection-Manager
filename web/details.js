'use strict';
// Descripciones breves del personaje; las variantes heredan su identidad.
const perfiles={
 'Bash':'Dragón de roca que rueda y golpea con su poderosa cola.',
 'Boomer':'Trol experto en explosivos y dinamita.',
 'Camo':'Dragón vegetal que utiliza plantas y frutos explosivos.',
 'Chop Chop':'Caballero esquelético arkeyano armado con espada y escudo.',
 'Cynder':'Dragona que combate con rayos espectrales y poderes de las sombras.',
 'Spyro':'Dragón púrpura que utiliza bolas de fuego, embestidas y vuelo.',
 'Gill Grunt':'Guerrero acuático que combate con arpón y chorros de agua.',
 'Trigger Happy':'Gremlin que dispara monedas de oro con sus armas.',
 'Drobot':'Dragón con armadura mecánica y ataques láser.',
 'Drill Sergeant':'Robot de combate armado con taladros.',
 'Prism Break':'Guerrero de roca que utiliza rayos de energía y cristales.',
 'Terrafin':'Tiburón terrestre que se sumerge bajo el suelo y ataca a sus enemigos.',
 'Dino-Rang':'Dinosaurio que utiliza bumeranes como armas.',
 'Eruptor':'Criatura de lava que lanza proyectiles y provoca erupciones.',
 'Flameslinger':'Arquero que utiliza flechas de fuego.',
 'Ignitor':'Caballero de fuego que combate con su espada.',
 'Sunburn':'Híbrido de dragón y fénix.',
 'Ghost Roaster':'Espíritu que utiliza poderes fantasmales.',
 'Hex':'Hechicera de poderes oscuros y ataques mágicos.',
 'Wrecking Ball':'Criatura que ataca con su lengua y puede rodar contra enemigos.',
 'Voodood':'Orco guerrero del elemento Magia.',
 'Double Trouble':'Hechicero que crea duplicados y emplea energía mágica.',
 'Warnado':'Tortuga que utiliza remolinos de aire.',
 'Whirlwind':'Híbrido de dragón y unicornio con poderes aéreos.',
 'Zap':'Dragón acuático con poderes eléctricos.',
 'Wham-Shell':'Guerrero crustáceo del elemento Agua.',
 'Slam Bam':'Criatura de cuatro brazos que utiliza poderes de hielo.',
 'Sonic Boom':'Criatura alada que utiliza ataques sónicos y huevos.',
 'Lightning Rod':'Guerrero de las nubes que utiliza rayos.',
 'Stealth Elf':'Elfa ninja especializada en ataques rápidos y sigilo.',
 'Stump Smash':'Guerrero vegetal con grandes brazos de madera.',
 'Zook':'Combatiente vegetal que utiliza un lanzaproyectiles.',
 'Flashwing':'Dragona de cristal del elemento Tierra.',
 'Jet-Vac':'Guerrero alado que utiliza un dispositivo de succión.',
 'Pop Fizz':'Alquimista que utiliza pociones para atacar y transformarse.',
 'Hot Dog':'Perro con poderes de fuego.',
 'Fright Rider':'Jinete esquelético que combate con una lanza sobre su montura.',
 'Bumble Blast':'Criatura con forma de colmena que utiliza abejas.',
 'Countdown':'Personaje robótico de aspecto explosivo.',
 'Roller Brawl':'Vampira patinadora que combate a gran velocidad.',
 'Wind Up':'Robot de juguete accionado por cuerda.',
 'Blackout':'Dragón oscuro del elemento Oscuridad.',
 'Chopper':'Pequeño dinosaurio equipado con un traje mecánico.',
 'Cobra Cadabra':'Cobra que se desplaza en una cesta y emplea magia.',
 'Echo':'Dragona acuática con rasgos de caballito de mar.',
 'Fist Bump':'Panda de roca del elemento Tierra.',
 'Grave Clobber':'Antiguo villano con aspecto de momia de piedra; regresa como Sensei en Imaginators.',
 'Hood Sickle':'Antiguo villano de aspecto espectral que regresa como Sensei.',
 'Wolfgang':'Hombre lobo músico que regresa como Sensei.',
 'Pain-Yatta':'Piñata viviente que utiliza una enorme paleta como arma.',
 'Dr. Krankcase':'Científico de aspecto mecánico, antiguo villano y posteriormente Sensei.',
 'Bad Juju':'Hechicera espectral que aparece como villana y posteriormente Sensei.',
 'Blaster-Tron':'Robot del elemento Luz que regresa como Sensei.'
};
const normalizaFicha=v=>String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const nombresFicha=Object.entries(perfiles).map(([n,d])=>[normalizaFicha(n),d]).sort((a,b)=>b[0].length-a[0].length);
function descripcionFicha(i,esPortal=false,noLanzado=false){
 const n=normalizaFicha(i.name),c=normalizaFicha(i.category),s=normalizaFicha(i.series);
 const contiene=x=>(' '+n+' ').includes(' '+x+' ');
 if(noLanzado)return 'Referencia del catálogo sin lanzamiento comercial oficial.';
 if(esPortal){
  const k=String(i.source_cell??'');
  if(k.startsWith('catalog:portal:trap-'))return 'Portal Traptanium con ranura para trampas. Lee las figuras y accesorios compatibles con su plataforma.';
  if(k.endsWith('-3ds'))return 'Portal portátil para la edición de Nintendo 3DS. Permite reconocer figuras compatibles.';
  if(k.endsWith('-wireless'))return 'Portal inalámbrico que requiere su receptor para reconocer las figuras.';
  if(k.endsWith('-glow'))return 'Variante luminiscente del Portal of Power de Giants.';
  return 'Portal of Power que comunica las figuras físicas con el videojuego mediante su lector.';
 }
 if(/creation crystal/.test(c))return 'Cristal de creación que permite diseñar y guardar un Imaginator de su elemento.';
 if(/trappable villain/.test(c))return 'Trampa especial asociada a una variante de villano de Trap Team.';
 if(/crystal trap|traptanium trap/.test(c))return 'Trampa de Traptanium que permite capturar villanos del elemento correspondiente en Trap Team.';
 if(/vehicle/.test(c))return 'Vehículo físico de SuperChargers utilizado en las modalidades de conducción compatibles.';
 if(/troph/.test(c)||contiene('trophy'))return 'Trofeo que desbloquea contenido de carreras en los juegos compatibles.';
 if(/imaginite chest/.test(c)||contiene('imaginite chest'))return 'Cofre que desbloquea piezas de personalización para Imaginators.';
 if(/magic item|battle item|adventure pack|level pack|location piece|expansion/.test(c))return 'Accesorio que puede activar efectos, recompensas o contenido adicional según el juego.';
 if(/cyos|3d printed/.test(c)||contiene('cyos'))return 'Figura física de un personaje personalizado de Imaginators.';
 if(/sidekick|mini/.test(c))return 'Versión pequeña de un Skylander; puede actuar como ayudante o personaje jugable según el juego.';
 const personaje=/skylander|variant|elite|sensei|giant|swap force|trap master|supercharger|lightcore|core|series/.test(c);
 if(!personaje)return '';
 const base=nombresFicha.find(([nombre])=>contiene(nombre));
 if(base)return base[1];
 if(/sensei/.test(c)||s==='imaginators'&&/skylander/.test(c))return 'Sensei que entrena a los Imaginators y desbloquea técnicas de combate.';
 if(/trap master/.test(c))return 'Trap Master equipado con armas de Traptanium.';
 if(/swap force/.test(c))return 'Figura de la familia SWAP Force, con mitades intercambiables.';
 if(/giant/.test(c))return 'Figura gigante con habilidades especiales en Skylanders Giants.';
 if(/lightcore/.test(c)||contiene('lightcore'))return 'Edición LightCore que se ilumina al colocarla en un portal compatible.';
 if(s==='superchargers'&&/skylander|supercharger/.test(c))return 'Figura de SuperChargers, diseñada para combinarse con vehículos compatibles.';
 return '';
}
// La ficha solo muestra información del catálogo y el estado de colección.
function datosFicha(i,elemento,esPortal=false,noLanzado=false){
 const texto=v=>String(v??'').trim()||'Sin registrar';
 return {
  estado:noLanzado?'No lanzado':i.quantity>0?'En mi colección':esPortal?'Accesorio sin adquirir':'Faltante',
  catalogo:[['Colección',texto(i.series)],['Categoría',texto(i.category)],['Elemento',texto(elemento)]],
  descripcion:descripcionFicha(i,esPortal,noLanzado)
 };
}
if(typeof module!=='undefined'&&module.exports)module.exports={datosFicha,descripcionFicha};
