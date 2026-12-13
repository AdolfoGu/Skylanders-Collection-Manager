'use strict';
const $=id=>document.getElementById(id);let items=[],view='all',page=1,mode='cards',editing=null,busy=false;let size=60;let marketEstimates=new Map(),marketItem=null,marketBusy=false;let autoState={enabled:false,mappings:[]},autoBusy=false,autoCandidates=[];
const titles={all:'Catálogo de figuras',owned:'Mi colección',missing:'Mis faltantes',wishlist:'Lista de deseos',duplicates:'Figuras duplicadas',history:'Historial de cambios'};
const money=n=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(n/100);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
async function api(path,options={}){const r=await fetch('/api/'+path,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});if(!r.ok)throw Error(await r.text()||'Error de conexión');return r.status===204?null:r.json();}
function notify(s=''){$('notice').textContent=s;}
async function reload(){const [inventory,estimates,status]=await Promise.all([api('items'),api('market'),api('auto')]);items=inventory;marketEstimates=new Map(estimates.map(e=>[e.item_id,e]));autoState=status;render();renderAutoStatus();}
function fillSelect(id,values){const s=$(id),v=s.value,first=s.options[0];s.replaceChildren(first,...values.map(x=>{let o=el('option',x);o.value=x;return o;}));s.value=values.includes(v)?v:'';}

function valuation(i){const e=marketEstimates.get(i.id);if(e?.market_cents!=null)return {cents:e.market_cents,label:e.kind==='sale'?'Ventas registradas':e.kind==='provider'?'PriceCharting · guía USD/MXN':'Guía de precios',count:e.sample_count};return i.value_cents>0?{cents:i.value_cents,label:'Manual',count:0}:{cents:null,label:'Sin valoración',count:0};}
function valueLabel(i){const v=valuation(i);return v.cents==null?v.label:money(v.cents)+' · '+v.label;}
function financialSummary(){
  const owned=items.filter(i=>i.quantity>0),missing=items.filter(i=>i.quantity===0);
  const known=owned.filter(i=>valuation(i).cents!=null),pricedMissing=missing.filter(i=>valuation(i).cents!=null);
  const paid=owned.filter(i=>i.purchase_cents>0),both=known.filter(i=>i.purchase_cents>0);
  const total=known.reduce((s,i)=>s+valuation(i).cents*i.quantity,0);
  const missingTotal=pricedMissing.reduce((s,i)=>s+valuation(i).cents,0);
  const invested=paid.reduce((s,i)=>s+i.purchase_cents*i.quantity,0);
  const delta=both.reduce((s,i)=>s+(valuation(i).cents-i.purchase_cents)*i.quantity,0);
  const market=owned.filter(i=>marketEstimates.get(i.id)?.market_cents!=null).length;
  const rows=[['Valor conocido',known.length?money(total):'Sin valoración',known.length+' de '+owned.length+' artículos; '+market+' con referencias de mercado'],
    ['Inversión registrada',paid.length?money(invested):'Sin datos',paid.length+' de '+owned.length+' con costo registrado'],
    ['Variación potencial',both.length?money(delta):'Sin datos',both.length+' artículos con costo y valoración'],
    ['Costo de faltantes conocido',pricedMissing.length?money(missingTotal):'Sin valoración',pricedMissing.length+' de '+missing.length+' faltantes; subtotal, una unidad por artículo']];
  $('finance-metrics').replaceChildren(...rows.map(([t,v,s])=>{const d=el('div',undefined,'metric');d.append(el('span',t),el('strong',v),el('small',s));return d;}));
  return [known.length?money(total):'Sin valoración',known.length+'/'+owned.length+' valorados'];
}
const marketKinds={sale:'Venta realizada',guide:'Guía de precios',listing:'Anuncio en venta'};
const currentCondition=i=>i.condition.trim()||'Sin especificar';
const currentPackaging=i=>i.packaging.trim()||'Sin especificar';
function safeReference(url){try{const u=new URL(url);return u.protocol==='https:'?u.href:null;}catch{return null;}}
function marketLink(label,url){const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
async function openMarket(i){
  marketItem=i;const f=$('market-form');f.reset();
  $('market-title').textContent=i.name;
  $('market-match').textContent=i.series+' · '+i.category+' · Estado: '+currentCondition(i)+' · Empaque: '+currentPackaging(i);
  f.elements.condition.value=currentCondition(i);f.elements.packaging.value=currentPackaging(i);
  f.elements.observed_date.max=localDate();f.elements.observed_date.value=localDate();
  updateFx();$('market-error').textContent='';$('market-rows').replaceChildren();
  const q=encodeURIComponent('Skylanders '+i.name+' '+i.series);
  $('market-links').replaceChildren(
    marketLink('eBay · vendidos','https://www.ebay.com/sch/i.html?_nkw='+q+'&LH_Sold=1&LH_Complete=1'),
    marketLink('PriceCharting · buscar','https://www.pricecharting.com/search-products?q='+q+'&type=prices'),
    marketLink('Mercado Libre · anuncios','https://listado.mercadolibre.com.mx/'+encodeURIComponent('skylanders '+i.name)));
  if(!$('market-dialog').open)$('market-dialog').showModal();
  await refreshMarket(i.id);await renderAutoItem(i.id);
}
async function refreshMarket(id){
  try{const rows=await api('items/'+id+'/market');if(!marketItem||marketItem.id!==id)return;
    const v=valuation(marketItem),e=marketEstimates.get(id);
    $('market-current').textContent='Valor unitario: '+valueLabel(marketItem)+(v.count?' ('+v.count+' referencias)':'')+
      (e?.listing_cents!=null?' · Anuncios (mediana): '+money(e.listing_cents)+'; no incluidos en el valor':'');
    const host=$('market-rows');host.replaceChildren();
    if(!rows.length){host.append(el('p','Aún no hay referencias registradas.','muted'));return;}
    for(const r of rows){
      const box=el('div',undefined,'market-row');const d=el('div');
      const status=!r.active?'Excluida':(r.condition.trim().toLowerCase()!==currentCondition(marketItem).toLowerCase()||r.packaging.trim().toLowerCase()!==currentPackaging(marketItem).toLowerCase())?'No comparable por estado/empaque':(Date.parse(r.observed_date)<Date.now()-181*86400000)?'Antigua':'Registrada';
      d.append(el('strong',money(r.mxn_cents)+' · '+marketKinds[r.kind]),el('small',r.source+' · '+r.observed_date+' · '+status),el('small',r.currency+' '+(r.original_cents/100).toFixed(2)+' · TC '+(r.fx_micros/1000000)+' · '+r.condition+' / '+r.packaging));
      const url=safeReference(r.url);if(url)d.append(marketLink('Abrir evidencia',url));
      box.append(d);
      if(r.active)box.append(button('Excluir',async()=>{if(marketBusy||!confirm('¿Excluir esta referencia del cálculo? El registro se conserva.'))return;marketBusy=true;try{await api('items/'+id+'/market/'+r.id,{method:'DELETE'});await reload();await refreshMarket(id);}catch(err){$('market-error').textContent=err.message;}finally{marketBusy=false;}},'secondary'));
      host.append(box);
    }
  }catch(err){$('market-error').textContent=err.message;}
}
function updateFx(){const f=$('market-form').elements;f.fx.disabled=f.currency.value==='MXN';if(f.fx.disabled)f.fx.value='1';else if(f.fx.value==='1')f.fx.value='';}
$('market-form').elements.currency.onchange=updateFx;
$('market-close').onclick=()=>$('market-dialog').close();
$('market-form').addEventListener('submit',async ev=>{
  ev.preventDefault();if(marketBusy||!marketItem)return;
  const f=ev.target.elements,id=marketItem.id;
  const data={kind:f.kind.value,source:f.source.value.trim(),url:f.url.value.trim(),observed_date:f.observed_date.value,currency:f.currency.value,original_cents:Math.round(Number(f.amount.value)*100),fx_micros:Math.round(Number(f.fx.value)*1000000),condition:f.condition.value.trim(),packaging:f.packaging.value.trim()};
  if(!safeReference(data.url)||!Number.isSafeInteger(data.original_cents)||!Number.isSafeInteger(data.fx_micros)||data.fx_micros<=0){$('market-error').textContent='Revisa el enlace HTTPS, precio y tipo de cambio.';return;}
  marketBusy=true;$('market-error').textContent='';$('market-save').disabled=true;
  try{await api('items/'+id+'/market',{method:'POST',body:JSON.stringify(data)});await reload();if(marketItem?.id===id){f.url.value='';f.amount.value='';await refreshMarket(id);}notify('Referencia guardada.');}
  catch(err){$('market-error').textContent=err.message;}finally{marketBusy=false;$('market-save').disabled=false;}
});


const basisNames={loose:'Sin empaque (Loose)',cib:'Completo (CIB)',new:'Sellado (New)'};
const mapped=id=>autoState.mappings.find(m=>m.item_id===id);
function renderAutoStatus(){
 const valid=autoState.mappings.filter(m=>m.valid).length;
 $('auto-status').textContent=(autoState.enabled?'Proveedor configurado':'Sin clave de PriceCharting: configuración opcional en .env')+' · '+valid+' de '+items.length+' vinculados y vigentes';
 $('auto-refresh-all').disabled=!autoState.enabled||!valid||autoBusy;
 $('auto-purge').disabled=!autoState.mappings.length||autoBusy;
}
function autoControls(){for(const id of ['auto-search','auto-bind','auto-refresh','market-close'])$(id).disabled=autoBusy||((id!=='market-close')&&!autoState.enabled);$('auto-refresh').disabled=autoBusy||!autoState.enabled||!mapped(marketItem?.id)?.valid;$('auto-bind').disabled=autoBusy||!autoState.enabled||!autoCandidates.length;renderAutoStatus();}
async function renderAutoItem(id){
 if(marketItem?.id!==id)return;
 const m=mapped(id);
 $('auto-item-status').textContent=m?(m.valid?'Vinculado: ':'Requiere confirmar de nuevo: ')+m.product_name+' · '+basisNames[m.basis]:'Sin vinculación. Busca y confirma la variante exacta.';
 if(m)$('auto-basis').value=m.basis;
 autoCandidates=[];$('auto-candidates').replaceChildren();$('auto-error').textContent='';autoControls();
 const host=$('auto-quotes');host.replaceChildren();
 if(!autoState.enabled)return;
 try{
 const rows=await api('items/'+id+'/auto');if(marketItem?.id!==id)return;
 for(const r of rows.slice(0,30)){
 const d=el('div',undefined,'market-row'),left=el('div');
 left.append(el('strong',money(r.mxn_cents)+' · '+basisNames[r.basis]),el('small',r.observed_date+' · USD '+(r.usd_cents/100).toFixed(2)+' · TC '+(r.fx_micros/1e6)+' ('+r.fx_date+', Frankfurter)'),marketLink('PriceCharting','https://www.pricecharting.com/game/'+encodeURIComponent(r.product_id)));d.append(left);host.append(d);
 }
 }catch(e){$('auto-error').textContent=e.message;}
}
$('auto-search').onclick=async()=>{
 if(autoBusy||!marketItem)return;const id=marketItem.id;autoBusy=true;autoControls();$('auto-error').textContent='';
 try{autoCandidates=await api('items/'+id+'/auto/search',{method:'POST'});const host=$('auto-candidates');host.replaceChildren();
 for(const c of autoCandidates){const label=c.product_name+' · ID '+c.product_id;const o=el('option',label);o.value=c.product_id;host.append(o);}
 if(!autoCandidates.length)$('auto-error').textContent='No se encontraron candidatos Skylanders. No se asignó ningún precio.';
 }catch(e){autoCandidates=[];$('auto-candidates').replaceChildren();$('auto-error').textContent=e.message;}finally{autoBusy=false;autoControls();}
};
$('auto-bind').onclick=async()=>{
 if(autoBusy||!marketItem)return;const c=autoCandidates.find(c=>c.product_id===$('auto-candidates').value);if(!c)return;const basis=$('auto-basis').value;
 if(!confirm('Confirma que '+c.product_name+' (ID '+c.product_id+') corresponde exactamente a '+marketItem.name+' / '+marketItem.series+' y que '+basisNames[basis]+' es la referencia correcta.'))return;
 const id=marketItem.id;autoBusy=true;autoControls();$('auto-error').textContent='';
 try{await api('items/'+id+'/auto',{method:'PUT',body:JSON.stringify({product_id:c.product_id,basis})});await reload();await refreshMarket(id);await renderAutoItem(id);notify('Referencia automática actualizada.');}
 catch(e){$('auto-error').textContent=e.message;}finally{autoBusy=false;autoControls();}
};
$('auto-refresh').onclick=async()=>{
 if(autoBusy||!marketItem)return;const id=marketItem.id;autoBusy=true;autoControls();$('auto-error').textContent='';
 try{await api('items/'+id+'/auto',{method:'POST'});await reload();await refreshMarket(id);await renderAutoItem(id);notify('Precio actualizado.');}
 catch(e){$('auto-error').textContent=e.message;}finally{autoBusy=false;autoControls();}
};
$('auto-refresh-all').onclick=async()=>{
 if(autoBusy||!autoState.enabled)return;
 const scope=$('auto-scope').value;
 const ids=autoState.mappings.filter(m=>m.valid&& (scope==='all'||items.some(i=>i.id===m.item_id&&i.quantity>0))).map(m=>m.item_id);
 if(!ids.length){notify('No hay figuras vinculadas en este grupo.');return;}
 if(!confirm('Actualizar '+ids.length+' referencias de PriceCharting? Mantén esta página abierta.'))return;
 autoBusy=true;autoControls();let ok=0,failed=0;
 try{
 for(let n=0;n<ids.length;n++){
 $('auto-progress').textContent='Actualizando '+(n+1)+'/'+ids.length+' · '+ok+' correctas, '+failed+' errores';
 try{await api('items/'+ids[n]+'/auto',{method:'POST'});ok++;}catch(e){failed++;$('auto-progress').textContent=e.message;break;}
 }
 await reload();$('auto-progress').textContent=ok+' actualizadas · '+failed+' errores · '+(ids.length-ok-failed)+' sin consultar. Los precios anteriores se conservaron.';
 }catch(e){notify(e.message);}finally{autoBusy=false;autoControls();}
};
$('auto-purge').onclick=async()=>{
 if(autoBusy||!confirm('¿Eliminar todas las vinculaciones y precios obtenidos por PriceCharting? No se modifican figuras ni referencias manuales.'))return;
 autoBusy=true;autoControls();try{await api('auto',{method:'DELETE'});await reload();notify('Datos de PriceCharting eliminados. Elimina también sus copias de respaldo si terminó la suscripción.');}catch(e){notify(e.message);}finally{autoBusy=false;autoControls();}
};

function metrics(){const own=items.filter(i=>i.quantity>0),qty=own.reduce((a,i)=>a+i.quantity,0),[val,coverage]=financialSummary();$('metrics').replaceChildren(...[['Catálogo',items.length,'artículos'],['Mi colección',own.length,`${qty} piezas físicas`],['Faltantes',items.length-own.length,'por conseguir'],['Avance',items.length?(own.length/items.length*100).toFixed(2)+'%':'0%','de la colección'],['Valor estimado',val,coverage]].map(([t,v,s])=>{let d=el('div',undefined,'metric');d.append(el('span',t),el('strong',v),el('small',s));return d;}));let groups=new Map();items.forEach(i=>{let g=groups.get(i.series)||[0,0];g[1]++;g[0]+=i.quantity>0?1:0;groups.set(i.series,g);});$('progress').replaceChildren(...Array.from(groups,([n,[a,b]])=>{let d=el('div'),line=el('div',undefined,'progress-line'),p=el('progress');line.append(el('span',n),el('strong',`${a}/${b} · ${(a/b*100).toFixed(1)}%`));p.max=b;p.value=a;p.setAttribute('aria-label',n);d.append(line,p);return d;}));}
const norm=x=>x.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const matchesView=i=>view==='all'||view==='owned'&&i.quantity>0||view==='missing'&&i.quantity===0||view==='wishlist'&&i.wishlist||view==='duplicates'&&i.quantity>1;
function filtered(){let q=norm($('search').value.trim()),s=$('series').value,c=$('category').value,p=$('priority').value;let a=items.filter(i=>matchesView(i)&&(!s||i.series===s)&&(!c||i.category===c)&&(!p||i.priority===p)&&(!q||norm([i.name,i.series,i.category,i.notes,i.location].join(' ')).includes(q)));const order=$('sort').value;if(order==='name')a.sort((x,y)=>x.name.localeCompare(y.name,'es'));if(order==='value')a.sort((x,y)=>(valuation(y).cents??-1)-(valuation(x).cents??-1));if(order==='priority'){const rank={Alta:3,Normal:2,Baja:1};a.sort((x,y)=>(rank[y.priority]||0)-(rank[x.priority]||0));}return a;}
function picture(i){if(!i.image)return el('span','◇','placeholder');let img=el('img');img.src='/images/'+encodeURIComponent(i.image)+'?v=0.1.1';img.alt=i.name;img.loading='lazy';img.addEventListener('error',()=>img.replaceWith(el('span','◇','placeholder')));return img;}
async function patch(i,change){if(busy)return;busy=true;try{await api('items/'+i.id,{method:'PUT',body:JSON.stringify({...i,...change})});await reload();notify('Cambios guardados.');}catch(e){notify(e.message);}finally{busy=false;}}
function card(i){let d=el('article',undefined,'item'),fig=el('div',undefined,'figure'),body=el('div',undefined,'item-body'),ctrl=el('div',undefined,'item-controls');fig.append(picture(i),el('span',i.quantity?`✓ Tengo · ${i.quantity}`:'Faltante','pill'+(i.quantity?' owned':'')));body.append(el('span',i.series,'series-label'),el('h3',i.name),el('small',i.category+(i.priority==='Alta'?' · Prioridad alta':'')));ctrl.append(button(i.quantity?'Quitar':'＋ Tengo',()=>{if(i.quantity>1){edit(i);return;}patch(i,{quantity:i.quantity?0:1});},i.quantity?'secondary':'primary'),button('Editar',()=>edit(i),'secondary'),button(i.wishlist?'★':'☆',()=>patch(i,{wishlist:!i.wishlist}),'star'+(i.wishlist?' selected':'')));ctrl.lastChild.setAttribute('aria-label','Lista de deseos: '+i.name);body.append(el('small',valueLabel(i),'market-value'));ctrl.append(button('Valorar',()=>openMarket(i),'secondary'));d.append(fig,body,ctrl);return d;}
function table(rows){let wrap=el('div',undefined,'table-wrap'),t=el('table'),h=el('thead'),hr=el('tr'),b=el('tbody');['Artículo','Colección','Categoría','Cantidad','Valor unitario','Acciones'].forEach(v=>hr.append(el('th',v)));h.append(hr);rows.forEach(i=>{let tr=el('tr'),n=el('td');n.append(picture(i),document.createTextNode(i.name));tr.append(n,...[i.series,i.category,i.quantity,valueLabel(i)].map(v=>el('td',String(v))));let a=el('td');a.append(button('Editar',()=>edit(i)),button('Valorar',()=>openMarket(i),'secondary'));tr.append(a);b.append(tr);});t.append(h,b);wrap.append(t);return wrap;}
function render(){metrics();let series=[...new Set(items.map(i=>i.series))],cats=[...new Set(items.map(i=>i.category))].sort();fillSelect('series',series);fillSelect('category',cats);for(let [id,vs] of [['series-list',series],['category-list',cats]])$(id).replaceChildren(...vs.map(v=>{let o=el('option');o.value=v;return o;}));let a=filtered(),total=items.filter(i=>matchesView(i)).length,limit=size||Math.max(1,a.length),pages=Math.max(1,Math.ceil(a.length/limit));page=Math.max(1,Math.min(page,pages));let start=(page-1)*limit,batch=a.slice(start,start+limit);$('result').textContent=`${a.length} de ${total} artículos · ${batch.length?start+1:0}–${start+batch.length} visibles`;$('page').textContent=$('page-bottom').textContent=`${page} / ${pages}`;for(let id of ['prev','prev-bottom'])$(id).disabled=page<=1;for(let id of ['next','next-bottom'])$(id).disabled=page>=pages;$('pagination-bottom').hidden=pages===1;$('items').replaceChildren(...(batch.length?(mode==='cards'?batch.map(card):[table(batch)]):[el('div','No hay artículos que coincidan con los filtros.','empty')]));}
async function history(){try{let rows=await api('history'),wrap=el('div',undefined,'table-wrap'),t=el('table'),h=el('tr');['Fecha (UTC)','Acción','Artículo','Cantidad anterior','Cantidad nueva'].forEach(v=>h.append(el('th',v)));t.append(h);rows.forEach(r=>{let tr=el('tr');[r.created_at,r.action,r.name,r.previous_quantity,r.quantity].forEach(v=>tr.append(el('td',String(v))));t.append(tr);});$('history').replaceChildren(rows.length?wrap:el('p','Aún no hay movimientos registrados.','empty'));wrap.append(t);}catch(e){notify(e.message);}}
function clearFilters(){for(let id of ['search','series','category','priority'])$(id).value='';page=1;}
function setView(v){view=v;clearFilters();$('heading').textContent=titles[v];document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));$('catalog').hidden=v==='history';$('history').hidden=v!=='history';if(v==='history')history();else render();}
const empty={id:0,name:'',series:'',category:'Skylanders',source_cell:'',image:'',quantity:0,condition:'',packaging:'',notes:'',priority:'Normal',purchase_cents:0,value_cents:0,location:'',wishlist:false};
function edit(i){editing=i||null;let v=i||empty,f=$('form');$('edit-title').textContent=i?i.name:'Nuevo artículo';for(let k of ['name','series','category','quantity','condition','packaging','notes','priority','location'])f.elements[k].value=v[k];f.elements.purchase.value=v.purchase_cents/100;f.elements.value.value=v.value_cents/100;f.elements.wishlist.checked=v.wishlist;$('delete').hidden=!i;$('form-error').textContent='';$('editor').showModal();}
$('form').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;let f=$('form').elements,i={...(editing||empty)};for(let k of ['name','series','category','condition','packaging','notes','priority','location'])i[k]=f[k].value.trim();i.quantity=Number(f.quantity.value);i.purchase_cents=Math.round(Number(f.purchase.value)*100);i.value_cents=Math.round(Number(f.value.value)*100);i.wishlist=f.wishlist.checked;try{await api(editing?'items/'+i.id:'items',{method:editing?'PUT':'POST',body:JSON.stringify(i)});$('editor').close();await reload();if(view==='history')history();notify('Artículo guardado correctamente.');}catch(e){$('form-error').textContent=e.message;}finally{busy=false;}});
$('delete').onclick=async()=>{if(!editing||busy||!confirm('¿Eliminar este artículo del catálogo? No se puede deshacer.'))return;busy=true;try{await api('items/'+editing.id,{method:'DELETE'});$('editor').close();await reload();notify('Artículo eliminado.');}catch(e){$('form-error').textContent=e.message;}finally{busy=false;}};
function saveFile(name,content,type){let url=URL.createObjectURL(new Blob([content],{type})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('backup').onclick=async()=>{try{saveFile('skylanders-respaldo.json',JSON.stringify(await api('backup'),null,2),'application/json');}catch(e){notify(e.message);}};
$('export').onclick=()=>{let keys=['id','name','series','category','quantity','condition','packaging','notes','priority','purchase_cents','value_cents','location','wishlist'];const quote=v=>'"'+String(v).replace(/^[\s]*[=+@-]/,"'$&").replace(/"/g,'""')+'"';saveFile('skylanders-inventario.csv','\ufeff'+[keys.join(','),...(view==='history'?items:filtered()).map(i=>keys.map(k=>quote(i[k])).join(','))].join('\r\n'),'text/csv;charset=utf-8');};
$('nav').addEventListener('click',e=>{let b=e.target.closest('button[data-view]');if(b)setView(b.dataset.view);});$('add').onclick=()=>edit(null);$('close').onclick=()=>$('editor').close();$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};$('prev-bottom').onclick=()=>{page--;render();$('catalog').scrollIntoView({block:'start'});};$('next-bottom').onclick=()=>{page++;render();$('catalog').scrollIntoView({block:'start'});};$('clear-filters').onclick=()=>{clearFilters();render();};$('page-size').onchange=()=>{size=Number($('page-size').value);page=1;render();};$('viewmode').onclick=()=>{mode=mode==='cards'?'table':'cards';$('viewmode').textContent=mode==='cards'?'☷ Tabla':'▦ Tarjetas';render();};for(let id of ['search','series','category','priority','sort'])$(id).addEventListener(id==='search'?'input':'change',()=>{page=1;render();});reload().catch(e=>notify('No se pudo cargar el inventario: '+e.message));
