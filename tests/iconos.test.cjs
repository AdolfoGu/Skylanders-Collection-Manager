const assert=require('node:assert/strict');
const fs=require('node:fs');
const {trazosIconos,iconosElemento}=require('../web/icons.js');
const html=fs.readFileSync('web/index.html','utf8'),js=fs.readFileSync('web/app.js','utf8');
for(const nombre of Object.values(iconosElemento))assert.ok(trazosIconos[nombre]);
for(const nombre of ['resumen','catalogo','coleccion','faltantes','avance','editar','juego','estrella'])assert.match(trazosIconos[nombre],/^M|^m/);
const nav=html.match(/<nav id="nav">([\s\S]*?)<\/nav>/)[1];
const botones=nav.match(/<button[\s\S]*?<\/button>/g);
assert.equal(botones.length,10);
for(const b of botones){assert.match(b,/aria-hidden="true"/);assert.match(b,/<span>[^<]+<\/span>/);}
assert.ok(html.indexOf('icons.js?')<html.indexOf('app.js?'));
assert.ok(js.includes("etiquetaIcono($('viewmode')"));
assert.ok(js.includes("metric-icon"));
console.log('Iconos: navegación, elementos y controles correctos');
