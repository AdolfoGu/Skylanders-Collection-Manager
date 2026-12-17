//! Elección explícita de partida; los respaldos anteriores permanecen inmutables.
use super::*;
use sha2::{Digest,Sha256};
const PREF:&str="skylanders-resolution-v1-";
const MAX:usize=4000;
fn digest(b:&[u8])->String{format!("{:x}",Sha256::digest(b))}
pub(super) fn es_resolucion(n:&str)->bool{
 n.strip_prefix(PREF).and_then(|s|s.strip_suffix(".json")).is_some_and(|s|s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f')))
}
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct Resolucion{version:u32,elegida:String,cubiertas:BTreeSet<String>}
fn huella(v:&[Archivo])->Result<String,ApiError>{
 let mut datos:Vec<_>=v.iter().map(|f|(&f.id,&f.name,&f.fecha,f.propiedades.get(PADRE))).collect();
 datos.sort();
 Ok(digest(&serde_json::to_vec(&datos).map_err(|_|INTERNAL)?))
}
fn aplicar_resolucion(v:&[Archivo],m:&Archivo,r:&Resolucion)->Result<Vec<Archivo>,ApiError>{
 if r.version!=1||r.cubiertas.len()>MAX||!r.cubiertas.contains(&r.elegida)||r.cubiertas.contains(&m.id)||!r.cubiertas.iter().all(|id|id_valido(id)){return Err(DIVERGENCIA);}
 let ids:BTreeSet<_>=v.iter().map(|f|f.id.clone()).collect();
 if !r.cubiertas.is_subset(&ids){return Err(DIVERGENCIA);}
 if v.iter().any(|f|es_resolucion(&f.name)&&f.id!=m.id&&!r.cubiertas.contains(&f.id)){return Err(DIVERGENCIA);}
 let mut elegida=v.iter().find(|f|f.id==r.elegida&&nombre_valido(&f.name)).cloned().ok_or(DIVERGENCIA)?;
 elegida.propiedades.remove(PADRE);
 let mut activas:Vec<_>=v.iter().filter(|f|nombre_valido(&f.name)&&!r.cubiertas.contains(&f.id)).cloned().collect();
 if activas.iter().any(|f|!f.propiedades.contains_key(PADRE)){return Err(DIVERGENCIA);}
 activas.push(elegida);
 Ok(activas)
}
async fn leer_resolucion(a:&Auth,k:&str,t:&str,f:&Archivo)->Result<Resolucion,ApiError>{
 let res=cliente()?.get(format!("https://www.googleapis.com/drive/v3/files/{}",f.id)).bearer_auth(t).query(&[("alt","media")]).send().await.map_err(|_|FALLO)?;
 let mut res=comprobar(a,k,res)?;let mut b=Vec::new();
 while let Some(chunk)=res.chunk().await.map_err(|_|FALLO)?{
  if b.len()+chunk.len()>1024*1024{return Err(INVALIDO);}b.extend_from_slice(&chunk);
 }
 if f.name!=format!("{PREF}{}.json",digest(&b)){return Err(INVALIDO);}
 serde_json::from_slice(&b).map_err(|_|INVALIDO)
}
pub(super) async fn activas(a:&Auth,k:&str,t:&str,v:&[Archivo])->Result<Vec<Archivo>,ApiError>{
 let Some(m)=v.iter().find(|f|es_resolucion(&f.name))else{return Ok(v.to_vec());};
 let r=leer_resolucion(a,k,t,m).await?;
 aplicar_resolucion(v,m,&r)
}
#[derive(Serialize)]
pub(crate) struct Opcion{id:String,revision:String,fecha:String}
#[derive(Serialize)]
pub(crate) struct Opciones{local:save::ResumenPartida,revision_local:String,huella:String,partidas:Vec<Opcion>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Seleccion{revision_local:String,huella:String,id:String}
#[derive(Serialize)]
pub(crate) struct Comparacion{local:save::ResumenPartida,remota:save::ResumenPartida,total:usize,diferencias:Vec<save::Diferencia>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Confirmacion{seleccion:Seleccion,conservar:String,confirmado:bool}
fn seleccionar<'a>(v:&'a [Archivo],s:&Seleccion)->Result<&'a Archivo,ApiError>{
 if huella(v)?!=s.huella{return Err(DIVERGENCIA);}
 v.iter().find(|f|f.id==s.id&&nombre_valido(&f.name)).ok_or(INVALIDO)
}
pub(crate) async fn opciones(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Opciones>,ApiError>{
 let _guardia=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let v=listar(&a,&k,&t).await?;let huella=huella(&v)?;
 let mut vistos=HashSet::new();
 let partidas=v.iter().filter(|f|nombre_valido(&f.name)&&vistos.insert(f.name.clone())).map(|f|Opcion{id:f.id.clone(),revision:f.name.clone(),fecha:f.fecha.clone()}).collect();
 let db=a.db.lock().map_err(|_|INTERNAL)?;let g=save::capturar(&db)?;save::validar(&g)?;
 Ok(Json(Opciones{local:save::resumen(&g),revision_local:nombre(&g)?,huella,partidas}))
}
pub(crate) async fn comparar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap,Json(s):Json<Seleccion>)->Result<Json<Comparacion>,ApiError>{
 let _guardia=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let v=listar(&a,&k,&t).await?;let f=seleccionar(&v,&s)?;let remoto=descargar(&a,&k,&t,f).await?;
 let db=a.db.lock().map_err(|_|INTERNAL)?;let local=save::capturar(&db)?;local_actual(&db,&s.revision_local)?;
 let (total,diferencias)=save::diferencias(&local,&remoto);
 Ok(Json(Comparacion{local:save::resumen(&local),remota:save::resumen(&remoto),total,diferencias}))
}
// Exporta exclusivamente la partida comparada, nunca modifica la nube.
pub(crate) async fn exportar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap,Json(s):Json<Seleccion>)->Result<Json<Guardado>,ApiError>{
 let _guardia=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let v=listar(&a,&k,&t).await?;let f=seleccionar(&v,&s)?;let remoto=descargar(&a,&k,&t,f).await?;
 let db=a.db.lock().map_err(|_|INTERNAL)?;local_actual(&db,&s.revision_local)?;Ok(Json(remoto))
}
pub(crate) async fn resolver(Extension(a):Extension<Arc<Auth>>,h:HeaderMap,Json(_q):Json<Confirmacion>)->Result<Json<Sincronizacion>,ApiError>{sesion(&a,&h)?;Err(crate::three_saves::PAUSA)}
#[cfg(test)]
mod pruebas{
 use super::*;
 fn f(id:&str,c:char,p:Option<&str>)->Archivo{
  Archivo{id:id.into(),name:format!("{PREFIJO}{}.sav",c.to_string().repeat(64)),fecha:"2026-12-14T00:00:00Z".into(),propiedades:p.map(|s|HashMap::from([(PADRE.into(),s.into())])).unwrap_or_default()}
 }
 fn m(id:&str)->Archivo{Archivo{id:id.into(),name:format!("{PREF}{}.json","a".repeat(64)),fecha:"2026-12-14T00:01:00Z".into(),propiedades:HashMap::new()}}
 #[test]fn conserva_archivos_y_permite_descendientes(){
  let a=f("a",'a',None);let b=f("b",'b',Some(&a.name));let c=f("c",'c',Some(&a.name));let m=m("m");
  let r=Resolucion{version:1,elegida:"b".into(),cubiertas:["a","b","c"].into_iter().map(str::to_owned).collect()};
  let v=vec![m.clone(),c.clone(),b.clone(),a.clone()];
  assert!(cadena(&v[1..]).is_err());
  let act=aplicar_resolucion(&v,&m,&r).unwrap();
  assert_eq!(act.len(),1);assert_eq!(act[0].name,b.name);assert_eq!(v.len(),4);
  let mut d=f("d",'d',Some(&b.name));d.fecha="2026-12-14T00:02:00Z".into();let mut v=v;v.insert(0,d.clone());
  let act=aplicar_resolucion(&v,&m,&r).unwrap();assert_eq!(cadena(&act).unwrap().punta.unwrap().name,d.name);
 }
 #[test]fn nueva_rama_o_resolucion_simultanea_no_se_oculta(){
  let a=f("a",'a',None);let b=f("b",'b',Some(&a.name));let marcador=m("m");
  let r=Resolucion{version:1,elegida:"b".into(),cubiertas:["a","b"].into_iter().map(str::to_owned).collect()};
  let v=vec![marcador.clone(),b.clone(),a.clone(),m("otro")];
  assert!(aplicar_resolucion(&v,&marcador,&r).is_err());
  let v=vec![marcador.clone(),b.clone(),a.clone(),f("c",'c',None)];
  assert!(aplicar_resolucion(&v,&marcador,&r).is_err());
  assert!(aplicar_resolucion(&[marcador.clone(),b.clone()],&marcador,&r).is_err());
 }
 #[test]fn huella_independiente_del_orden_y_detecta_cambios(){
  let a=f("a",'a',None);let b=f("b",'b',Some(&a.name));
  assert_eq!(huella(&[a.clone(),b.clone()]).unwrap(),huella(&[b,a.clone()]).unwrap());
  assert_ne!(huella(&[a.clone()]).unwrap(),huella(&[a,f("c",'c',None)]).unwrap());
 }
}
