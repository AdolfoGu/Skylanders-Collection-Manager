const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(process.argv[2]||'android/login.js','utf8');
function harness(initial={},fail=false){
 const nodes=new Map(),actions=[],routes=[],timeouts=[];let tick;
 const state={vinculado:false,candidato:'',ocupado:false,mensaje:'Google Drive no conectado',detalle:'Vincula la misma cuenta.',tono:'info',...initial};
 const el=id=>{if(!nodes.has(id))nodes.set(id,{dataset:{},hidden:false,disabled:false,textContent:''});return nodes.get(id);};
 const context={window:{SkylandersNative:{googleEstado(){if(fail)throw Error();return JSON.stringify(state);},googleAccion(a){actions.push(a);}}},document:{getElementById:el,addEventListener(){}},location:{replace:p=>routes.push(p)},setInterval(fn){tick=fn;},setTimeout(fn){timeouts.push(fn);}};
 vm.runInNewContext(source,context);return {state,actions,routes,el:id=>el('android-login-'+id),tick:()=>tick(),flush:()=>{while(timeouts.length)timeouts.shift()();}};
}
{
 const h=harness();assert.equal(h.el('google').hidden,false);assert.equal(h.el('confirm').hidden,true);assert.deepEqual(h.routes,[]);h.el('local').onclick();assert.deepEqual(h.routes,['/']);
}
{
 const h=harness();h.el('google').onclick();h.el('google').onclick();assert.deepEqual(h.actions,['conectar']);assert.equal(h.el('local').disabled,true);h.state.candidato='coleccion@example.test';h.flush();assert.equal(h.el('confirm').hidden,false);assert.equal(h.el('local').disabled,true);assert.match(h.el('email').textContent,/coleccion@example.test/);assert.deepEqual(h.routes,[]);h.el('confirm').onclick();assert.deepEqual(h.actions,['conectar','confirmar']);h.state.vinculado=true;h.state.candidato='';h.flush();h.tick();assert.deepEqual(h.routes,['/']);
}
{
 const h=harness({candidato:'coleccion@example.test'});h.el('cancel').onclick();h.state.candidato='';h.state.mensaje='Vinculación cancelada';h.flush();assert.equal(h.el('local').disabled,false);assert.match(h.el('status').textContent,/cancelada/);assert.deepEqual(h.routes,[]);
}
{
 const h=harness({vinculado:true});h.tick();assert.deepEqual(h.routes,['/']);
}
{
 const h=harness({},true);assert.equal(h.el('google').disabled,true);assert.equal(h.el('local').disabled,false);assert.match(h.el('status').textContent,/no está disponible/);
}
{
 const h=harness({tono:'error',mensaje:'No se pudo autorizar Google'});assert.match(h.el('status').textContent,/No se pudo autorizar/);assert.equal(h.el('google').disabled,false);assert.deepEqual(h.routes,[]);
}
console.log('Android login: 6 escenarios simulados correctos');
