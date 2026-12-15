'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const web=fs.readFileSync('web/theme.js','utf8'),android=fs.readFileSync('android/theme.js','utf8');
function harness({stored=null,dark=false,bridge=true,throws=false}={}){
 const calls=[],events=new Map(),docEvents=new Map(),observers=[],buttons=new Map(),mediaEvents=new Map();
 let theme,storedValue=stored;
 const root={dataset:{}};
 Object.defineProperty(root.dataset,'theme',{get:()=>theme,set:v=>{if(v!==theme){theme=v;observers.forEach(cb=>cb());}}});
 const toggle={setAttribute(){},querySelector(){return null;},addEventListener:(name,fn)=>buttons.set(name,fn)};
 const media={matches:dark,addEventListener:(name,fn)=>mediaEvents.set(name,fn)};
 const window={matchMedia:()=>media,addEventListener:(name,fn)=>events.set(name,fn)};
 if(bridge)window.SkylandersNative={tema:v=>{if(throws)throw Error('native');calls.push(v);}};
 const document={documentElement:root,querySelectorAll:()=>[toggle],addEventListener:(name,fn)=>docEvents.set(name,fn)};
 const context={window,document,localStorage:{getItem:()=>storedValue,setItem:(_,v)=>storedValue=v},MutationObserver:class{constructor(fn){this.fn=fn;}observe(target,opt){assert.equal(target,root);assert.equal(opt.attributeFilter.join(','),'data-theme');observers.push(this.fn);}}};
 vm.runInNewContext(web+'\n'+android,context);
 docEvents.get('DOMContentLoaded')();
 return {calls,root,media,click:()=>buttons.get('click')(),change:()=>mediaEvents.get('change')(),resume:()=>events.get('skylanders-android-resume')(),stored:()=>storedValue};
}
{
 const h=harness({stored:'light',dark:true});assert.equal(h.calls[0],'light');
 h.click();assert.equal(h.calls.at(-1),'dark');assert.equal(h.stored(),'dark');
 h.click();assert.equal(h.calls.at(-1),'light');
}
{
 const h=harness({stored:'dark'});assert.equal(h.calls[0],'dark');
 h.resume();assert.equal(h.calls.at(-1),'dark');
}
{
 const h=harness({dark:false});assert.equal(h.calls[0],'light');
 h.media.matches=true;h.change();assert.equal(h.calls.at(-1),'dark');
 h.click();h.media.matches=true;h.change();assert.equal(h.calls.at(-1),'light');
}
{
 const h=harness();const count=h.calls.length;h.root.dataset.theme='invalid';assert.equal(h.calls.length,count);
}
{
 const h=harness({bridge:false});h.click();assert.equal(h.root.dataset.theme,'dark');assert.equal(h.calls.length,0);
}
{
 const h=harness({throws:true});h.click();assert.equal(h.root.dataset.theme,'dark');
}
console.log('Android tema: 6 escenarios simulados correctos');
