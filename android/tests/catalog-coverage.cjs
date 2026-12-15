'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {identidadesNfc,identificarNfc,auditarNfc}=require('../../web/nfc.js');
const fixture=[{"id":1,"name":"Bash","series":"Spyro's Adventure","quantity":2},{"id":2,"name":"Series 2 Bash","series":"Giants"},{"id":3,"name":"Granite Crusher","series":"Giants"},{"id":4,"name":"Tree Rex","series":"Giants"},{"id":5,"name":"Magic Pyramid","series":"Imaginators"},{"id":6,"name":"Boom Jet","series":"Swap Force"},{"id":7,"name":"Bash","series":"Giants"}];
for(const [p,v,id] of [[4,0,1],[4,6145,2],[102,5634,3],[112,4614,4],[680,20996,5],[1000,8192,6]])assert.ok(identificarNfc({personaje:p,variante:v},fixture).coincidencias.some(i=>i.id===id));
assert.equal(identificarNfc({personaje:4,variante:0},fixture).coincidencias.length,1);
assert.equal(identificarNfc({personaje:1000,variante:8192},fixture).parcial,true);
assert.equal(identificarNfc({personaje:65000,variante:9},fixture).referencia,null);
assert.equal(new Set(identidadesNfc.map(([p,v])=>p+':'+v)).size,identidadesNfc.length);
assert.equal(auditarNfc(fixture).total,fixture.length);
console.log('NFC catálogo: pruebas de coincidencia estricta y auditoría correctas');
if(process.argv[2]){
 const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
 if(!Array.isArray(input)||input.some(i=>!Number.isInteger(i.id)||typeof i.name!=='string'||typeof i.series!=='string')||new Set(input.map(i=>i.id)).size!==input.length)throw Error('Catálogo inválido');
 const report=auditarNfc(input.map(({id,name,series})=>({id,name,series})));
 console.log('NFC: '+report.pares+' pares; catálogo '+report.total+' registros');
 for(const [g,c] of Object.entries(report.series))console.log(g+': '+c.completa+' completa, '+c.parcial+' parcial, '+c.dudosa+' dudosa, '+c.sinIdentidad+' sin correspondencia / '+c.total);
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
}
