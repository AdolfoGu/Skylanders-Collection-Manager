const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('web/profile-identity.js','utf8'),html=fs.readFileSync('web/index.html','utf8');
function harness(initial=null,fail=false){
 let storage=initial;const nodes=new Map(),events={};
 const node=()=>({hidden:false,disabled:false,value:'',open:false,events:{},addEventListener(k,f){this.events[k]=f},removeAttribute(k){delete this[k]},focus(){},showModal(){this.open=true},close(){this.open=false;this.events.close()},click(){this.clicked=true}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
 vm.runInNewContext(code,{document:{getElementById:get},localStorage:{getItem(){return storage},setItem(k,v){assert.equal(k,'skylanders-profile-v1');if(fail)throw Error();storage=v}},window:{addEventListener(k,f){events[k]=f},SkylandersAndroid:{elegirFoto(t){events.ticket=t;return true}}}});
 return {get,events,stored:()=>storage,submit(){get('profile-edit-form').events.submit({preventDefault(){}})}};
}
const pic='data:image/jpeg;base64,YWJj';
let a=harness();assert.equal(a.get('profile-status').textContent,'Colección local');
a.get('profile-edit').onclick();a.get('profile-name').value='  Portal Master  ';a.get('profile-photo-choose').onclick();assert.equal(a.get('profile-edit-save').disabled,true);
a.events['skylanders-profile-photo']({detail:{ticket:a.events.ticket,photo:pic,error:''}});a.submit();
assert.equal(a.get('profile-status').textContent,'Portal Master');assert.equal(a.get('profile-photo').src,pic);
let b=harness(a.stored());assert.equal(b.get('profile-status').textContent,'Portal Master');assert.equal(b.get('profile-photo').src,pic);
b.get('profile-edit').onclick();b.get('profile-name').value='Cancelado';b.get('profile-photo-remove').onclick();b.get('profile-edit-cancel').onclick();assert.equal(b.get('profile-status').textContent,'Portal Master');assert.equal(b.get('profile-photo').src,pic);
b.get('profile-edit').onclick();b.get('profile-photo-remove').onclick();b.submit();assert.equal(b.get('profile-photo').hidden,true);
let c=harness(null,true);c.get('profile-edit').onclick();c.get('profile-name').value='No guardado';c.submit();assert.equal(c.get('profile-edit-dialog').open,true);assert.equal(c.get('profile-edit-error').hidden,false);assert.equal(c.get('profile-status').textContent,'Colección local');
let d=harness(JSON.stringify({name:'<script>',photo:'https://example.org/photo'}));assert.equal(d.get('profile-status').textContent,'<script>');assert.equal(d.get('profile-photo').hidden,true);
d.get('profile-edit').onclick();d.get('profile-photo-choose').onclick();const stale=d.events.ticket;d.get('profile-edit-cancel').onclick();d.get('profile-edit').onclick();d.events['skylanders-profile-photo']({detail:{ticket:stale,photo:pic}});assert.equal(d.get('profile-photo-preview').hidden,true);
for(const id of ['profile-edit-dialog','profile-name','profile-photo-preview','profile-edit-save'])assert.ok(html.includes('id="'+id+'"'));
assert.doesNotMatch(code,/fetch\(|innerHTML\s*=/);
console.log('Perfil local: nombre, foto simulada, persistencia, cancelación, error y respuesta tardía correctos');
