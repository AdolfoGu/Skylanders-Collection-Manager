const assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('web/index.html','utf8'),css=fs.readFileSync('web/style.css','utf8');
function bloque(id){const m=html.match(new RegExp('<details id="'+id+'">([\\s\\S]*?)</details>'));assert.ok(m,id+' cerrado inicialmente');return m[1];}
const drive=bloque('drive-accordion'),save=bloque('save-accordion');
for(const s of [drive,save]){assert.match(s,/^\s*<summary class="profile-disclosure-heading">/);assert.equal((s.match(/<summary\b/g)||[]).length,1);assert.doesNotMatch(s.slice(0,s.indexOf('</summary>')),/<(?:button|input|a)\b/);}
for(const id of ['drive-auto','drive-connect','drive-sync','drive-backup','drive-latest','drive-disconnect','drive-conflicts','drive-local','drive-retry'])assert.ok(drive.includes('id="'+id+'"'),id);
for(const id of ['save-download','save-open','profile-backup','save-previous'])assert.ok(save.includes('id="'+id+'"'),id);
for(const id of ['drive-status','drive-result','drive-last','save-status']){assert.ok(!drive.includes('id="'+id+'"')&&!save.includes('id="'+id+'"'),id+' fuera del desplegable');assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);}
assert.match(html,/<\/details>\s*<div id="drive-status"[^>]*role="status"/);
assert.match(html,/<\/details>\s*<div id="save-status"[^>]*role="status"/);
assert.ok(css.includes('.profile-disclosure>details:not([open])~.atlas-feedback[data-tone="success"] p'));
assert.ok(css.includes('.profile-disclosure-heading:focus-visible'));
assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
console.log('Acordeones: estructura, controles, avisos visibles y foco correctos');
