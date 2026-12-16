const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('web/sync-policy.js','utf8')+'\n'+fs.readFileSync('web/drive.js','utf8');
const nodes=new Map(),events={},calls=[];
function node(id){if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,checked:false,dataset:{},append(){},replaceChildren(...c){this.children=c;},addEventListener(){}});return nodes.get(id);}
let fail=true,connected=true;
const ctx=vm.createContext({
 document:{getElementById:node,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},hidden:false},
 localStorage:{getItem:()=>null,setItem(){}},window:{addEventListener:(k,v)=>events[k]=v},navigator:{onLine:true},
 location:{search:'',pathname:'/profile',hash:''},URLSearchParams,URL,Date,Number,console,busy:false,view:'all',
 el:(tag,t)=>({textContent:t,append(){}}),icono:()=>({}),
 api:async(path)=>{calls.push(path);if(path==='drive/status'){if(fail)throw {status:502};return {habilitado:true,conectado:connected,persistente:connected};}if(path==='drive/disconnect'){connected=false;return null;}throw Error(path);},
 setTimeout(){},clearTimeout(){},setInterval(){},history:{replaceState(){}}
});
vm.runInContext(code,ctx);
const turn=()=>new Promise(r=>setImmediate(r));
(async()=>{
 await turn();assert.equal(node('drive-status').dataset.tone,'warning');assert.equal(node('drive-sync').hidden,true);
 fail=false;await events.online();assert.equal(node('drive-status').dataset.tone,'success');assert.equal(node('drive-sync').hidden,false);
 await node('drive-disconnect').onclick();assert.equal(node('drive-connect').hidden,false);assert.equal(node('drive-sync').hidden,true);
 assert.deepEqual(calls,['drive/status','drive/status','drive/disconnect','drive/status']);
 console.log('Drive: error transitorio, reintento y desconexión correctos');
})().catch(e=>{console.error(e);process.exitCode=1});
