'use strict';
const $=id=>document.getElementById(id);let items=[],view='all',page=1,mode='cards',editing=null,busy=false;let size=60;
const titles={nfc:'Identificar figura',summary:'Resumen de colección',all:'Catálogo',owned:'Mi colección',missing:'Mis faltantes',wishlist:'Lista de deseos',duplicates:'Figuras duplicadas',history:'Historial de cambios',portals:'Portales de poder',unreleased:'Artículos no lanzados'};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn,cls,ico)=>{const b=el('button',text,cls);b.type='button';if(ico)etiquetaIcono(b,text,ico);b.addEventListener('click',fn);return b;};
async function api(path,options={}){const r=await fetch('/api/'+path,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});if(r.status===401){location.assign('/login');throw Error('Sesión caducada.');}if(!r.ok){const e=Error(await r.text()||'Error de conexión');e.status=r.status;throw e;}if(options.method&&['POST','PUT','DELETE'].includes(options.method)&&(/^(items(?:\/|$)|save\/restore$)/).test(path)&&typeof window!=='undefined')window.dispatchEvent(new Event('skylanders-collection-changed'));return r.status===204?null:r.json();}
let noticeTimer;
function notify(s='',success=false){
 const node=$('notice');
 node.textContent=s;
 node.classList.toggle('success',success);
 if(noticeTimer)clearTimeout(noticeTimer);
 if(success)noticeTimer=setTimeout(()=>notify(),3500);
}
async function reload(){
 items=await api('items');
 render();
 if(!$('profile-view').hidden)actualizarProgresoPerfil();
}
function fillSelect(id,values){const s=$(id),v=s.value,first=s.options[0];s.replaceChildren(first,...values.map(x=>{let o=el('option',x);o.value=x;return o;}));s.value=values.includes(v)?v:'';}
const portal=i=>i.category==='Portales de poder'||i.source_cell.startsWith('catalog:portal:');
const unreleased=i=>i.series==='Imaginators'&&['Heartbreaker Buckshot','Air Acorn','Earth Rune','Fire Angel','Light Angel','Tech Pyramid'].includes(i.name);
const collectible=i=>!portal(i)&&!unreleased(i);
function metrics(){const catalog=items.filter(collectible),own=catalog.filter(i=>i.quantity>0),qty=own.reduce((a,i)=>a+i.quantity,0);const porcentaje=catalog.length?100*own.length/catalog.length:0;
 $('arc').setAttribute('stroke-dasharray',porcentaje+' 100');
 $('percent').textContent=Number(porcentaje.toFixed(2))+'%';
 $('owned-total').textContent=own.length+' de '+catalog.length+' en tu colección';
 $('extras').textContent=(catalog.length-own.length)+' faltantes · '+(qty-own.length)+' piezas extra';
 $('metrics').replaceChildren(...[['Catálogo coleccionable',catalog.length,items.filter(unreleased).length+' no lanzados aparte'],['Mi colección',own.length,`${qty} piezas físicas`],['Faltantes',catalog.length-own.length,'por conseguir'],['Avance',catalog.length?(own.length/catalog.length*100).toFixed(2)+'%':'0%','de la colección']].map(([t,v,s],k)=>{let d=el('div',undefined,'metric'),label=el('span',t),marca=el('div',undefined,'metric-icon');marca.append(icono(['catalogo','coleccion','faltantes','avance'][k]));d.append(marca,label,el('strong',v),el('small',s));return d;}));const gruposElemento=new Map();catalog.forEach(i=>{const e=elementoDe(i),g=gruposElemento.get(e)||[0,0];g[1]++;g[0]+=i.quantity>0?1:0;gruposElemento.set(e,g);});$('element-progress').replaceChildren(...ELEMENTOS.filter(e=>gruposElemento.has(e)).map(e=>{const [a,b]=gruposElemento.get(e),d=el('div'),line=el('div',undefined,'progress-line'),p=el('progress');line.append(etiquetaIcono(el('span'),e,iconosElemento[e]||'elemento'),el('strong',a+'/'+b+' · '+(a/b*100).toFixed(1)+'%'));p.max=b;p.value=a;p.setAttribute('aria-label',e);d.append(line,p);return d;}));let groups=new Map();catalog.forEach(i=>{let g=groups.get(i.series)||[0,0];g[1]++;g[0]+=i.quantity>0?1:0;groups.set(i.series,g);});$('progress').replaceChildren(...Array.from(groups,([n,[a,b]])=>{let d=el('div'),line=el('div',undefined,'progress-line'),p=el('progress');line.append(el('span',n),el('strong',`${a}/${b} · ${(a/b*100).toFixed(1)}%`));p.max=b;p.value=a;p.setAttribute('aria-label',n);d.append(line,p);return d;}));}
const norm=x=>x.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const matchesView=i=>view==='portals'?portal(i):view==='unreleased'?unreleased(i):view==='all'?collectible(i):view==='missing'?collectible(i)&&i.quantity===0:view==='owned'?i.quantity>0:view==='wishlist'?i.wishlist:view==='duplicates'?i.quantity>1:false;
function filtered(){let q=norm($('search').value.trim()),s=$('series').value,c=$('category').value,p=$('priority').value,e=$('element').value;let a=items.filter(i=>matchesView(i)&&coincideJuego(i,s)&&coincideJuego(i,$('compatible').value)&&(!c||i.category===c)&&(!p||i.priority===p)&&(!e||elementoDe(i)===e)&&(!q||norm([i.name,i.series,i.category,elementoDe(i),i.notes,i.location].join(' ')).includes(q)));const order=$('sort').value;if(order==='name')a.sort((x,y)=>x.name.localeCompare(y.name,'es'));if(order==='priority'){const rank={Alta:3,Normal:2,Baja:1};a.sort((x,y)=>(rank[y.priority]||0)-(rank[x.priority]||0));}return a;}
const portalImages={"catalog:portal:swap-usb":{"file":"portal-swap-usb.jpg","fallback":"/assets/portal-swap.svg","source":"https://sclcollectibles.com/products/portal-ssf-wii-wii-u-ps3-ps4"},"catalog:portal:swap-x360":{"file":"portal-swap-x360.jpg","fallback":"/assets/portal-swap.svg","source":"https://sclcollectibles.com/products/portal-ssf-xbox-360"},"catalog:portal:swap-xone":{"file":"portal-swap-xone.jpg","fallback":"/assets/portal-swap.svg","source":"https://sclcollectibles.com/products/portal-ssf-xbox-one"},"catalog:portal:trap-usb":{"file":"portal-trap-usb.jpg","fallback":"/assets/portal-trap.svg","source":"https://sclcollectibles.com/products/portal-stt-wii-wii-u-ps3-ps4"},"catalog:portal:trap-x360":{"file":"portal-trap-x360.jpg","fallback":"/assets/portal-trap.svg","source":"https://sclcollectibles.com/products/portal-stt-xbox-360"},"catalog:portal:trap-xone":{"file":"portal-trap-xone.jpg","fallback":"/assets/portal-trap.svg","source":"https://sclcollectibles.com/products/portal-stt-xbox-one"},"catalog:portal:spyro-x360":{"file":"portal-spyro-x360.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-ssa-xbox-360"},"catalog:portal:spyro-3ds":{"file":"portal-spyro-3ds.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-ssa-3ds"},"catalog:portal:spyro-wireless":{"file":"portal-spyro-wireless.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-ssa-wireless-ps3"},"catalog:portal:giants-x360":{"file":"portal-giants-x360.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-sg-xbox-360"},"catalog:portal:giants-usb":{"file":"portal-giants-usb.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-sg-wii-wii-u-ps3"},"catalog:portal:giants-3ds":{"file":"portal-giants-3ds.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-sg-3ds"},"catalog:portal:giants-glow":{"file":"portal-giants-glow.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/glow-in-the-dark-portal-sg-wii-wii-u-ps3"},"catalog:portal:swap-3ds":{"file":"portal-swap-3ds.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-ssf-3ds"},"catalog:portal:super-usb":{"file":"portal-super-usb.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-ssc-wii-wii-u-ps3-ps4"},"catalog:portal:super-x360":{"file":"portal-super-x360.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-ssc-xbox-360"},"catalog:portal:super-xone":{"file":"portal-super-xone.jpg","fallback":"/assets/portal-generic.svg","source":"https://sclcollectibles.com/products/portal-ssc-xbox-one"},"catalog:portal:imag-usb":{"file":"portal-imag-usb.jpg","fallback":"/assets/portal-swap.svg","source":"https://sclcollectibles.com/products/portal-si-wii-wii-u-ps3-ps4"},"catalog:portal:imag-x360":{"file":"portal-imag-x360.jpg","fallback":"/assets/portal-swap.svg","source":"https://sclcollectibles.com/products/portal-si-xbox-360"},"catalog:portal:imag-xone":{"file":"portal-imag-xone.jpg","fallback":"/assets/portal-swap.svg","source":"https://sclcollectibles.com/products/portal-si-xbox-one"}};
function picture(i){
 const p=portalImages[i.source_cell];if(!i.image&&!p)return el('span','◇','placeholder');
 const img=el('img');img.alt=i.name;img.loading='lazy';
 if(i.image){img.src='/images/'+encodeURIComponent(i.image)+'?v=0.1.1';img.addEventListener('error',()=>img.replaceWith(el('span','◇','placeholder')));}
 else{img.src='/images/'+p.file+'?v=0.2.1-rc1';img.addEventListener('error',()=>{img.alt=i.name+' — ilustración orientativa';img.src=p.fallback;},{once:true});}
 return img;
}
async function patch(i,change){if(busy)return;busy=true;try{await api('items/'+i.id,{method:'PUT',body:JSON.stringify({...i,...change})});await reload();notify('Cambios guardados.',true);}catch(e){notify(e.message);}finally{busy=false;}}

// Ficha breve del artículo y su compatibilidad.
function filasFicha(id,filas){
 $(id).replaceChildren(...filas.map(([nombre,valor])=>{
  const d=el('div',undefined,'detail-field');
  d.append(el('dt',nombre),el('dd',valor));return d;
 }));
}
function abrirFicha(i,irCompatibilidad=false){
 const info=compatibilidad(i),datos=datosFicha(i,elementoDe(i),portal(i),unreleased(i)),modal=$('compat-dialog');
 $('compat-title').textContent=i.name;
 $('detail-status').textContent=datos.estado;
 $('detail-status').className='pill'+(i.quantity>0&&!unreleased(i)?' owned':'');
 const imagen=picture(i);if(imagen.tagName==='IMG')imagen.loading='eager';
 $('detail-image').replaceChildren(imagen);
 filasFicha('detail-catalog',datos.catalogo);
 $('detail-description').textContent=datos.descripcion||'Descripción específica pendiente de verificar.';
 $('compat-platform').textContent=info.plataforma||'Consulta para consolas compatibles con cada juego.';
 $('compat-note').textContent=info.nota;
 $('compat-rows').replaceChildren(...JUEGOS.map((j,k)=>{
   const row=el('div',undefined,'compat-row');
   row.append(el('span',j),el('strong',ESTADOS[info.estados[k]],'compat-'+info.estados[k]));return row;
 }));
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
 if(irCompatibilidad)$('detail-compat-heading').focus();
 else $('compat-title').focus({preventScroll:true});
}
$('compat-close').onclick=()=>$('compat-dialog').close();
function fichaCompatibilidad(i){abrirFicha(i,true);}
function enlaceFicha(i){
 const b=button(i.name,()=>abrirFicha(i),'detail-link');
 b.setAttribute('aria-label','Ver ficha de '+i.name);
 return b;
}


// Cambia piezas sin enviar ni sobrescribir los demás datos.
let articuloMovimiento=null;
async function cambiarCantidad(i,cambio){
 if(busy)return;
 busy=true;
 const modal=$('quantity-dialog'),desdeModal=modal.open;
 $('quantity-save').disabled=true;$('quantity-close').disabled=true;
 $('quantity-error').textContent='';
 try{
   await api('items/'+i.id+'/movements',{method:'POST',body:JSON.stringify({cantidad_anterior:i.quantity,cambio})});
   if(desdeModal)modal.close();
   await reload();notify('Cantidad actualizada.',true);
 }catch(e){
   if(desdeModal)$('quantity-error').textContent=e.message;
   else notify(e.message);
 }finally{busy=false;$('quantity-save').disabled=false;$('quantity-close').disabled=false;}
}
function resumenMovimiento(){
 const i=articuloMovimiento;if(!i)return;
 const input=$('quantity-target'),n=input.valueAsNumber;
 const valido=input.value!==''&&Number.isInteger(n)&&n>=0&&n<=10000;
 $('quantity-preview').textContent=!valido?'Introduce una cantidad entre 0 y 10000.':n===i.quantity?'Sin cambios.':(n>i.quantity?'Entrada: +':'Salida: ')+(n-i.quantity)+' pieza(s).';
 $('quantity-save').disabled=busy||!valido||n===i.quantity;
}
async function abrirCantidad(i,avisoNfc=''){if(busy)return;
 articuloMovimiento=i;$('quantity-title').textContent=i.name;
 $('quantity-current').textContent='Cantidad actual: '+i.quantity+' · Duplicados: '+Math.max(0,i.quantity-1);
 const aviso=$('quantity-nfc-warning');
 aviso.hidden=!avisoNfc;aviso.replaceChildren();
 if(avisoNfc)aviso.append(icono('aviso'),el('div',avisoNfc));
 $('quantity-target').value=i.quantity;
 $('quantity-error').textContent='';
 $('quantity-history').replaceChildren(el('p','Cargando movimientos…','muted'));
 $('quantity-dialog').showModal();resumenMovimiento();
 try{
   const h=await api('items/'+i.id+'/movements');
   if(!h||articuloMovimiento!==i||!$('quantity-dialog').open)return;
   const rows=h.filter(r=>r.previous_quantity!==r.quantity);
   $('quantity-history').replaceChildren(...(rows.length?rows.slice(0,20).map(r=>{
     const d=el('div',undefined,'movement-row');d.append(el('span',r.action+' · '+r.created_at+' UTC'),el('strong',r.previous_quantity+' → '+r.quantity));return d;
   }):[el('p','Sin movimientos registrados.','muted')]));
 }catch(e){if(articuloMovimiento===i&&$('quantity-dialog').open)$('quantity-history').textContent='No se pudo consultar el historial.';}
}
$('quantity-target').oninput=resumenMovimiento;
for(const [id,delta] of [['quantity-minus',-1],['quantity-plus',1]])$(id).onclick=()=>{
 const f=$('quantity-target'),n=Number.isInteger(f.valueAsNumber)?f.valueAsNumber:articuloMovimiento.quantity;
 f.value=Math.min(10000,Math.max(0,n+delta));resumenMovimiento();
};
$('quantity-close').onclick=()=>{if(!busy)$('quantity-dialog').close();};
$('quantity-dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('quantity-form').addEventListener('submit',e=>{
 e.preventDefault();if(busy||!articuloMovimiento||!e.target.reportValidity())return;
 const i=articuloMovimiento,n=$('quantity-target').valueAsNumber;
 if(Number.isInteger(n)&&n>=0&&n<=10000&&n!==i.quantity)cambiarCantidad(i,n-i.quantity);
});
function botonCantidad(i){
 const b=button(String(i.quantity),()=>abrirCantidad(i),'secondary quantity-compact','cantidad');
 b.title='Cambiar cantidad de '+i.name+' ('+i.quantity+' piezas)';
 b.setAttribute('aria-label',b.title);
 return b;
}
function card(i){
 const d=el('article',undefined,'item'),fig=el('div',undefined,'figure');
 const body=el('div',undefined,'item-body'),ctrl=el('div',undefined,'item-controls');
 function accion(nombre,fn,ico,cls='secondary'){
  const b=button('',fn,cls,ico);
  b.title=nombre;
  b.setAttribute('aria-label',nombre+' · '+i.name);
  return b;
 }
 const foto=button('',()=>abrirFicha(i),'figure-open');
 foto.setAttribute('aria-label','Ver ficha de '+i.name);
 foto.append(picture(i));
 const wish=accion('Lista de deseos',()=>patch(i,{wishlist:!i.wishlist}),'estrella','star'+(i.wishlist?' selected':''));
 wish.setAttribute('aria-pressed',String(i.wishlist));
 const estado=view==='duplicates'?i.quantity+' en total · '+(i.quantity-1)+' extra':
   unreleased(i)?'No lanzado':i.quantity?'✓ En colección':'Faltante';
 fig.append(foto,wish,el('span',estado,'pill'+(i.quantity?' owned':'')));
 const nombre=el('h3'),e=elementoDe(i);
 nombre.append(enlaceFicha(i));
 const meta=etiquetaIcono(el('small',undefined,'element-label'),e+' · '+i.category,iconosElemento[e]||'elemento');
 meta.dataset.element=e;
 body.append(el('span',i.series,'series-label'),nombre,meta);
 if(i.priority==='Alta'||view==='wishlist')body.append(el('small','Prioridad '+i.priority));
 if(portal(i))body.append(el('small','Confirma la plataforma en la etiqueta inferior.'));
 ctrl.append(botonCantidad(i),accion('Editar',()=>edit(i),'editar'),accion('Compatibilidad',()=>fichaCompatibilidad(i),'juego'));
 d.append(fig,body,ctrl);
 return d;
}
function table(rows){let wrap=el('div',undefined,'table-wrap'),t=el('table'),h=el('thead'),hr=el('tr'),b=el('tbody');['Artículo','Colección','Categoría','Elemento','Cantidad','Acciones'].forEach(v=>hr.append(el('th',v)));h.append(hr);rows.forEach(i=>{let tr=el('tr'),n=el('td');n.append(picture(i),enlaceFicha(i));tr.append(n,...[i.series,i.category,elementoDe(i),i.quantity].map(v=>el('td',String(v))));let a=el('td');a.append(botonCantidad(i),button('Editar',()=>edit(i),'secondary','editar'),button('Compatibilidad',()=>fichaCompatibilidad(i),'secondary','juego'));tr.append(a);b.append(tr);});t.append(h,b);wrap.append(t);return wrap;}
// El origen y la compatibilidad se pueden combinar.
function llenarFiltroJuego(series){
 const select=$('series'),anterior=select.value;
 const opcion=(texto,valor)=>{const o=el('option',texto);o.value=valor;return o;};
 const origen=el('optgroup');origen.label='Juego de origen / colección';
 const compat=el('optgroup');compat.label='Compatible con (incluye uso limitado)';
 const orden=[...JUEGOS.filter(j=>series.includes(j)),...series.filter(j=>!JUEGOS.includes(j)).sort((a,b)=>a.localeCompare(b,'es'))];
 for(const j of orden)origen.append(opcion(j,'origen:'+j));
 for(const j of JUEGOS)compat.append(opcion('Compatible: '+j,'compatible:'+j));
 select.replaceChildren(opcion('Todos los orígenes',''),origen);
 const destino=$('compatible'),previo=destino.value;
 destino.replaceChildren(opcion('Cualquier juego',''),compat);
 destino.value=previo;
 select.value=Array.from(select.options).some(o=>o.value===anterior)?anterior:'';
}
function render(){if(view==='summary'){metrics();return;}if(view==='history'||view==='nfc')return;const subset=items.filter(matchesView);let series=[...new Set(subset.map(i=>i.series))],cats=[...new Set(subset.map(i=>i.category))].sort();llenarFiltroJuego(series);fillSelect('category',cats);fillSelect('element',ELEMENTOS.filter(e=>subset.some(i=>elementoDe(i)===e)));for(let [id,vs] of [['series-list',[...new Set(items.map(i=>i.series))]],['category-list',[...new Set(items.map(i=>i.category))].sort()]])$(id).replaceChildren(...vs.map(v=>{let o=el('option');o.value=v;return o;}));let a=filtered(),total=items.filter(i=>matchesView(i)).length,limit=size||Math.max(1,a.length),pages=Math.max(1,Math.ceil(a.length/limit));page=Math.max(1,Math.min(page,pages));let start=(page-1)*limit,batch=a.slice(start,start+limit);const activos=['series','compatible','category','element','priority'].filter(id=>$(id).value).length;
 $('filter-label').textContent=activos?'Filtros ('+activos+')':'Filtros';
 $('apply').textContent='Ver '+a.length+' resultados';
 $('result').textContent=`${a.length} de ${total} artículos · ${batch.length?start+1:0}–${start+batch.length} visibles`+(view==='duplicates'?' · '+a.reduce((s,i)=>s+Math.max(0,i.quantity-1),0)+' piezas adicionales':'');$('page').textContent=$('page-bottom').textContent=`${page} / ${pages}`;for(let id of ['prev','prev-bottom'])$(id).disabled=page<=1;for(let id of ['next','next-bottom'])$(id).disabled=page>=pages;$('pagination-bottom').hidden=pages===1;$('items').replaceChildren(...(batch.length?(mode==='cards'?batch.map(card):[table(batch)]):[el('div','No hay artículos que coincidan con los filtros.','empty')]));}
async function cargarHistorial(){try{let rows=await api('history'),wrap=el('div',undefined,'table-wrap'),t=el('table'),h=el('tr');['Fecha (UTC)','Acción','Artículo','Cantidad anterior','Cantidad nueva'].forEach(v=>h.append(el('th',v)));t.append(h);rows.forEach(r=>{let tr=el('tr');[r.created_at,r.action,r.name,r.previous_quantity,r.quantity].forEach(v=>tr.append(el('td',String(v))));t.append(tr);});$('history').replaceChildren(rows.length?wrap:el('p','Aún no hay movimientos registrados.','empty'));wrap.append(t);}catch(e){notify(e.message);}}
function clearFilters(){for(let id of ['search','series','compatible','category','priority','element'])$(id).value='';$('sort').value=view==='wishlist'?'priority':'catalog';page=1;}
function setView(v){if(!Object.hasOwn(titles,v))return;view=v;notify();clearFilters();$('catalog-note').textContent=v==='unreleased'?'Referencias históricas: no forman parte de los faltantes ni del porcentaje de avance.':v==='portals'?'Accesorios por familia de plataforma; no cuentan en el avance de las figuras. Fotografías de referencia locales si están disponibles; en otro caso, ilustraciones orientativas.':v==='duplicates'?'Cada artículo muestra su cantidad total. Las piezas adicionales a la primera son duplicados.': '';$('heading').textContent=titles[v];$('view-description').textContent=v==='summary'?'Consulta el avance general, por colección y por elemento.':v==='nfc'?'Consulta una identidad digital sin modificar tus figuras.':'Organiza, descubre y completa tu colección.';document.querySelectorAll('nav button').forEach(b=>{const activo=b.dataset.view===v;b.classList.toggle('active',activo);if(activo)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});$('summary-view').hidden=v!=='summary';$('nfc-view').hidden=v!=='nfc';$('catalog').hidden=v==='history'||v==='summary'||v==='nfc';$('history').hidden=v!=='history';$('add').hidden=v==='summary'||v==='nfc';if(v==='history')cargarHistorial();else render();}
const empty={id:0,name:'',series:'',category:'Skylanders',source_cell:'',image:'',quantity:0,condition:'',packaging:'',notes:'',priority:'Normal',purchase_cents:0,value_cents:0,location:'',wishlist:false};
function edit(i){if(busy)return;editing=i||null;let v=i||empty,f=$('form');$('edit-title').textContent=i?i.name:'Nuevo artículo';for(let k of ['name','series','category','quantity','condition','packaging','notes','priority','location'])f.elements[k].value=v[k];f.elements.purchase.value=v.purchase_cents/100;f.elements.wishlist.checked=v.wishlist;$('delete').hidden=!i;$('form-error').textContent='';$('delete-confirm').hidden=true;$('delete').disabled=false;$('editor').showModal();}
$('form').addEventListener('submit',async e=>{e.preventDefault();if(busy||!$('delete-confirm').hidden)return;busy=true;let f=$('form').elements,i={...(editing||empty)};for(let k of ['name','series','category','condition','packaging','notes','priority','location'])i[k]=f[k].value.trim();i.quantity=Number(f.quantity.value);i.purchase_cents=Math.round(Number(f.purchase.value)*100);i.wishlist=f.wishlist.checked;try{await api(editing?'items/'+i.id:'items',{method:editing?'PUT':'POST',body:JSON.stringify(i)});$('editor').close();await reload();if(view==='history')cargarHistorial();notify('Artículo guardado correctamente.',true);}catch(e){$('form-error').textContent=e.message;}finally{busy=false;}});
// Confirmación dentro del editor: no apila diálogos ni usa avisos del navegador.
$('delete').onclick=()=>{
 if(!editing||busy)return;
 $('delete-confirm-text').textContent='Se eliminará '+editing.name+' del catálogo. Para retirar únicamente piezas, cambia su cantidad a cero.';
 $('delete-confirm').hidden=false;$('delete').disabled=true;$('delete-cancel').focus();
};
$('delete-cancel').onclick=()=>{if(busy)return;$('delete-confirm').hidden=true;$('delete').disabled=false;$('delete').focus();};
$('delete-accept').onclick=async()=>{
 if(!editing||busy||$('delete-confirm').hidden)return;
 const id=editing.id;busy=true;$('delete-accept').disabled=true;$('delete-cancel').disabled=true;$('close').disabled=true;
 try{await api('items/'+id,{method:'DELETE'});$('editor').close();await reload();notify('Artículo eliminado.',true);}
 catch(e){$('form-error').textContent='No se pudo eliminar el artículo. Inténtalo de nuevo.';}
 finally{busy=false;$('delete-accept').disabled=false;$('delete-cancel').disabled=false;$('close').disabled=false;}
};
$('editor').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
function saveFile(name,content,type){if(typeof window!=='undefined'&&window.SkylandersAndroid){window.SkylandersAndroid.guardar(name,content,type);return;}let url=URL.createObjectURL(new Blob([content],{type})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('backup').onclick=async()=>{try{saveFile('skylanders-respaldo.json',JSON.stringify(await api('backup'),null,2),'application/json');}catch(e){notify(e.message);}};
$('export').onclick=()=>{let keys=['id','name','series','category','quantity','condition','packaging','notes','priority','purchase_cents','location','wishlist'];const quote=v=>'"'+String(v).replace(/^[\s]*[=+@-]/,"'$&").replace(/"/g,'""')+'"';saveFile('skylanders-inventario.csv','\ufeff'+[keys.join(','),...(['summary','history','nfc'].includes(view)?items:filtered()).map(i=>keys.map(k=>quote(i[k])).join(','))].join('\r\n'),'text/csv;charset=utf-8');};

// Consulta local: no modifica la colección ni envía datos al lector.
$('nfc-form').addEventListener('submit',e=>{
 e.preventDefault();
 const host=$('nfc-result');host.replaceChildren();
 try{
   const datos=leerIdentidadNfc($('nfc-input').value);
   const r=identificarNfc(datos,items);
   host.append(el('p','Personaje: '+datos.personaje+' · Variante: '+datos.variante,'muted'));
   if(!r.referencia){host.append(el('p','Identidad aún no incluida en la tabla de referencia. No se asignó ninguna figura.'));return;}
   host.append(el('h3',r.referencia));
   if(r.parcial||r.dudosa)host.append(el('p',r.parcial?'Se detectó una mitad SWAP Force; no confirma la figura completa.':'La variante requiere comprobación adicional.','muted'));
   if(!r.coincidencias.length){host.append(el('p','Referencia conocida, pero sin coincidencia exacta en el inventario.'));return;}
   host.append(el('p','Coincidencia digital; verifica el aspecto físico y la edición. Algunas variantes comparten identidad.','muted'));
   for(const i of r.coincidencias){const d=el('div',undefined,'nfc-match');d.append(picture(i),el('strong',i.name+' · '+i.quantity+' en colección'),button('Ver ficha',()=>abrirFicha(i),'secondary','juego'));host.append(d);}
 }catch(err){host.append(el('p','No se pudo interpretar la identidad. Copia únicamente el JSON del lector.'));}
});

for(const id of ['nav','dock','sections']){
 $(id).addEventListener('click',e=>{
  const b=e.target.closest('button[data-view]');
  if(!b)return;
  $('explore').close();
  if(!$('profile-view').hidden){
   salirPerfil(b.dataset.view);
   return;
  }
  setView(b.dataset.view);
  $('heading').focus({preventScroll:true});
  window.scrollTo(0,0);
 });
}
for(const id of ['tools','filters','explore']){
 $(id+'-open').onclick=()=>{
  if(id==='explore')$('sections').replaceChildren(...Array.from($('nav').children,b=>b.cloneNode(true)));
  $(id).showModal();
 };
}
$('tools').addEventListener('click',e=>{
 if(e.target.closest('#export,#backup,#add'))$('tools').close();
},true);
$('add').onclick=()=>edit(null);$('close').onclick=()=>$('editor').close();$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};$('prev-bottom').onclick=()=>{page--;render();$('catalog').scrollIntoView({block:'start'});};$('next-bottom').onclick=()=>{page++;render();$('catalog').scrollIntoView({block:'start'});};$('clear-filters').onclick=()=>{clearFilters();render();};$('page-size').onchange=()=>{size=Number($('page-size').value);page=1;render();};$('viewmode').onclick=()=>{mode=mode==='cards'?'table':'cards';$('viewmode').title=mode==='cards'?'Tabla':'Tarjetas';$('viewmode').setAttribute('aria-label',$('viewmode').title);etiquetaIcono($('viewmode'),mode==='cards'?'Tabla':'Tarjetas',mode==='cards'?'tabla':'catalogo');render();};for(let id of ['search','series','compatible','category','priority','element','sort'])$(id).addEventListener(id==='search'?'input':'change',()=>{page=1;render();});reload().catch(e=>{
 $('profile-count').textContent='Colección no disponible.';
 notify('No se pudo cargar el inventario: '+e.message);
});
