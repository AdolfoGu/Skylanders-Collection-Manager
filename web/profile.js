'use strict';
const $p=id=>document.getElementById(id);
async function cargarPerfil(){
 try{
  const r=await fetch('/api/profile',{cache:'no-store'});
  if(r.status===401){location.assign('/login');return;}
  if(!r.ok)throw Error();
  const p=await r.json();
  $p('profile-status').textContent=p.modo==='google'?'Cuenta de Google vinculada.':'Modo local: configura Google para proteger tu colección.';
  $p('profile-name').textContent=p.nombre;$p('profile-email').textContent=p.email||'No vinculado';
  $p('profile-data').hidden=false;$p('profile-logout').hidden=p.modo!=='google';
 }catch{ $p('profile-status').textContent='No se pudo consultar el perfil.'; }
}
$p('profile-logout').onclick=async()=>{
 const b=$p('profile-logout');b.disabled=true;
 try{const r=await fetch('/auth/logout',{method:'POST'});if(!r.ok&&r.status!==401)throw Error();location.replace('/login');}
 catch{$p('profile-status').textContent='No se pudo cerrar la sesión.';b.disabled=false;}
};
cargarPerfil();
