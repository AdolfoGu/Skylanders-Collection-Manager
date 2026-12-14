'use strict';
// Presenta los datos existentes sin inventar características ni precios.
function datosFicha(i,elemento,esPortal=false,noLanzado=false){
 const texto=v=>String(v??'').trim()||'Sin registrar';
 const cantidad=Number.isInteger(i.quantity)&&i.quantity>=0?i.quantity:0;
 const costo=Number.isSafeInteger(i.purchase_cents)&&i.purchase_cents>0
   ?new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(i.purchase_cents/100)
   :'Sin registrar';
 return {
  estado:noLanzado?'No lanzado':cantidad>0?'En mi colección':esPortal?'Accesorio sin adquirir':'Faltante',
  catalogo:[['Colección',texto(i.series)],['Categoría',texto(i.category)],['Elemento',texto(elemento)],['ID de inventario',texto(i.id)]],
  inventario:[['Cantidad',String(cantidad)],['Estado físico',texto(i.condition)],['Empaque',texto(i.packaging)],['Prioridad',texto(i.priority)],['Ubicación',texto(i.location)],['Precio de compra unitario',costo],['Lista de deseos',i.wishlist?'Sí':'No']],
  notas:texto(i.notes)
 };
}
if(typeof module!=='undefined'&&module.exports)module.exports={datosFicha};
