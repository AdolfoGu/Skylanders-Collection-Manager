//! Inicialización manual e idempotente. Único Windows autorizado; Android solo verifica.
use super::*;
use crate::three_saves::{self,Entrada,INICIAL,ACTUAL,ANTERIOR};
use sha2::{Digest,Sha256};
use std::collections::BTreeMap;
const API:&str="https://www.googleapis.com/drive/v3/files";
const UPLOAD:&str="https://www.googleapis.com/upload/drive/v3/files";
const ROLES:[&str;3]=[INICIAL,ACTUAL,ANTERIOR];
const LIMITE:usize=32*1024*1024;
const CLAVE:&str="drive_three_saves_migration_v2";
const REVISAR:ApiError=(StatusCode::PRECONDITION_FAILED,"La migración requiere revisión. Conserva el respaldo y vuelve a auditar.");
fn digest(b:&[u8])->String{format!("{:x}",Sha256::digest(b))}
#[derive(Deserialize,Serialize,Clone)]
#[serde(deny_unknown_fields)]
struct Copia{id:String,nombre:String,propiedades:BTreeMap<String,String>,contenido:String}
#[derive(Deserialize,Serialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ArchivoMigracion{version:u32,revision:String,local:Guardado,legadas:Vec<Copia>}
#[derive(Deserialize,Serialize)]
#[serde(deny_unknown_fields)]
struct Diario{revision:String,respaldo:String,carpeta:String,ids:Vec<String>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Solicitud{respaldo:ArchivoMigracion,revision_android:String,confirmado:bool}
#[derive(Serialize)]
pub(crate) struct ResultadoMigracion{revision:String,verificados:usize,legadas:usize,retiradas:usize}
#[derive(Deserialize)]
struct Remoto{id:String,name:String,#[serde(default,rename="appProperties")] propiedades:BTreeMap<String,String>,#[serde(default)]parents:Vec<String>}
#[derive(Deserialize)]struct Pagina{files:Vec<Remoto>,#[serde(rename="nextPageToken")]siguiente:Option<String>,#[serde(default,rename="incompleteSearch")]incompleta:bool}
pub(super) fn es_rol(n:&str)->bool{ROLES.contains(&n)}
fn es_legada(n:&str)->bool{nombre_valido(n)||conflictos::es_resolucion(n)}
async fn enumerar(a:&Auth,k:&str,t:&str,q:&str)->Result<Vec<Remoto>,ApiError>{
 let c=cliente()?;let mut pagina=String::new();let mut v=Vec::new();let mut ids=HashSet::new();let mut paginas=HashSet::new();
 for _ in 0..40{
  let mut req=c.get(API).bearer_auth(t).query(&[("spaces","appDataFolder"),("q",q),("fields","nextPageToken,incompleteSearch,files(id,name,appProperties,parents)"),("pageSize","100")]);
  if !pagina.is_empty(){req=req.query(&[("pageToken",pagina.as_str())]);}
  let p:Pagina=comprobar(a,k,req.send().await.map_err(|_|FALLO)?)?.json().await.map_err(|_|FALLO)?;
  if p.incompleta{return Err(FALLO);}
  for f in p.files{if !id_valido(&f.id)||!ids.insert(f.id.clone()){return Err(REVISAR);}v.push(f);}
  match p.siguiente{Some(s) if !s.is_empty()=>{if !paginas.insert(s.clone()){return Err(FALLO);}pagina=s;},_=>{v.sort_by(|a,b|a.id.cmp(&b.id));return Ok(v);}}
 }
 Err(FALLO)
}
async fn inventario(a:&Auth,k:&str,t:&str)->Result<Vec<Remoto>,ApiError>{
 let v=enumerar(a,k,t,three_saves::FILTRO).await?;
 if v.iter().any(|f|!es_rol(&f.name)&&!es_legada(&f.name)){return Err(REVISAR);}Ok(v)
}
pub(super) async fn contenido(a:&Auth,k:&str,t:&str,id:&str,limite:usize)->Result<String,ApiError>{
 if !id_valido(id){return Err(INVALIDO);}
 let mut res=comprobar(a,k,cliente()?.get(format!("{API}/{id}")).bearer_auth(t).query(&[("alt","media")]).send().await.map_err(|_|FALLO)?)?;
 let mut b=Vec::new();while let Some(x)=res.chunk().await.map_err(|_|FALLO)?{if b.len()+x.len()>limite{return Err(INVALIDO);}b.extend_from_slice(&x);}
 String::from_utf8(b).map_err(|_|INVALIDO)
}
fn validar_copia(c:&Copia)->Result<(),ApiError>{
 if !id_valido(&c.id)||!es_legada(&c.nombre)||c.contenido.len()>save::LIMITE{return Err(INVALIDO);}
 if nombre_valido(&c.nombre){let g:Guardado=serde_json::from_str(&c.contenido).map_err(|_|INVALIDO)?;save::validar(&g)?;if nombre(&g)?!=c.nombre{return Err(INVALIDO);}}
 else if c.nombre!=format!("skylanders-resolution-v1-{}.json",digest(c.contenido.as_bytes())){return Err(INVALIDO);}
 Ok(())
}
pub(super) async fn verificar_auditoria(a:&Auth,k:&str,t:&str,entradas:&[Entrada])->Result<usize,ApiError>{
 let mut n=0;
 for e in entradas.iter().filter(|e|es_rol(&e.name)){
  let rev=e.propiedades.get("skyRevision").ok_or(REVISAR)?;
  let raw=contenido(a,k,t,&e.id,save::LIMITE).await?;
  let g:Guardado=serde_json::from_str(&raw).map_err(|_|INVALIDO)?;save::validar(&g)?;
  if &save::revision(&g)?!=rev{return Err(REVISAR);}n+=1;
 }
 Ok(n)
}
async fn copiar(a:&Auth,k:&str,t:&str,f:&Remoto)->Result<Copia,ApiError>{
 let c=Copia{id:f.id.clone(),nombre:f.name.clone(),propiedades:f.propiedades.clone(),contenido:contenido(a,k,t,&f.id,save::LIMITE).await?};
 validar_copia(&c)?;Ok(c)
}
fn local(a:&Auth,revision:&str)->Result<Guardado,ApiError>{
 let db=a.db.lock().map_err(|_|INTERNAL)?;let g=save::capturar(&db)?;save::validar(&g)?;
 if save::revision(&g)?!=revision{return Err(REVISAR);}Ok(g)
}
fn huella(r:&ArchivoMigracion)->Result<String,ApiError>{
 if r.version!=2||r.legadas.len()>4000{return Err(INVALIDO);}save::validar(&r.local)?;
 if save::revision(&r.local)?!=r.revision{return Err(INVALIDO);}
 let mut ids=HashSet::new();for c in &r.legadas{validar_copia(c)?;if !ids.insert(&c.id){return Err(INVALIDO);}}
 let bytes=serde_json::to_vec(r).map_err(|_|INVALIDO)?;if bytes.len()>LIMITE{return Err(INVALIDO);}Ok(digest(&bytes))
}
async fn revisar_legadas(a:&Auth,k:&str,t:&str,v:&[Remoto],r:&ArchivoMigracion,completo:bool)->Result<(),ApiError>{
 let antiguas:Vec<_>=v.iter().filter(|f|es_legada(&f.name)).collect();
 if completo&&antiguas.len()!=r.legadas.len(){return Err(REVISAR);}
 for f in antiguas{let c=r.legadas.iter().find(|c|c.id==f.id).ok_or(REVISAR)?;
  if f.name!=c.nombre||f.propiedades!=c.propiedades||contenido(a,k,t,&f.id,save::LIMITE).await?!=c.contenido{return Err(REVISAR);}
 }
 Ok(())
}
fn cargar_diario(a:&Auth)->Result<Option<Diario>,ApiError>{
 let db=a.db.lock().map_err(|_|INTERNAL)?;let s:Option<String>=db.query_row("SELECT value FROM metadata WHERE key=?1",[CLAVE],|r|r.get(0)).optional().map_err(|_|INTERNAL)?;
 s.map(|s|serde_json::from_str(&s).map_err(|_|REVISAR)).transpose()
}
fn guardar_diario(a:&Auth,d:&Diario)->Result<(),ApiError>{
 let db=a.db.lock().map_err(|_|INTERNAL)?;
 // Nunca reemplazar una reserva: otra pestaña/proceso debe reusar el diario.
 db.execute("INSERT INTO metadata(key,value) VALUES(?1,?2)",params![CLAVE,serde_json::to_string(d).map_err(|_|INTERNAL)?]).map_err(|_|REVISAR)?;Ok(())
}
#[derive(Deserialize)]struct Ids{ids:Vec<String>}
async fn preparar_diario(a:&Auth,k:&str,t:&str,v:&[Remoto],revision:&str,respaldo:&str)->Result<Diario,ApiError>{
 if let Some(d)=cargar_diario(a)?{
  if d.revision!=revision||d.respaldo!=respaldo||d.ids.len()!=3||!id_valido(&d.carpeta)||d.ids.iter().any(|s|!id_valido(s))||d.ids.iter().collect::<HashSet<_>>().len()!=3{return Err(REVISAR);}
  return Ok(d);
 }
 if v.iter().any(|f|es_rol(&f.name)){return Err(REVISAR);}
 let carpetas=enumerar(a,k,t,"name = 'Partidas' and mimeType = 'application/vnd.google-apps.folder' and 'appDataFolder' in parents").await?;
 // Migración de una cuenta existente; no crear otra carpeta ni elegir entre duplicadas.
 if carpetas.len()!=1{return Err(REVISAR);}
 let carpeta=carpetas[0].id.clone();
 let ids:Ids=comprobar(a,k,cliente()?.get(format!("{API}/generateIds")).bearer_auth(t).query(&[("count","3"),("space","appDataFolder"),("type","files")]).send().await.map_err(|_|FALLO)?)?.json().await.map_err(|_|FALLO)?;
 if ids.ids.len()!=3||ids.ids.iter().any(|s|!id_valido(s))||ids.ids.iter().collect::<HashSet<_>>().len()!=3{return Err(FALLO);}
 let d=Diario{revision:revision.into(),respaldo:respaldo.into(),carpeta,ids:ids.ids};guardar_diario(a,&d)?;Ok(d)
}
fn roles(v:&[Remoto],d:&Diario)->Result<Vec<bool>,ApiError>{
 let mut vistos=vec![false;3];
 for f in v.iter().filter(|f|es_rol(&f.name)){
  let i=ROLES.iter().position(|n|*n==f.name.as_str()).ok_or(REVISAR)?;
  if vistos[i]||f.id!=d.ids[i]||f.parents.len()!=1||f.parents[0]!=d.carpeta||f.propiedades.get("skyRevision")!=Some(&d.revision){return Err(REVISAR);}
  vistos[i]=true;
 }Ok(vistos)
}
async fn verificar_roles(a:&Auth,k:&str,t:&str,v:&[Remoto],d:&Diario)->Result<usize,ApiError>{
 let vistos=roles(v,d)?;
 for (i,existe) in vistos.iter().enumerate(){if *existe{
  let raw=contenido(a,k,t,&d.ids[i],save::LIMITE).await?;
  let g:Guardado=serde_json::from_str(&raw).map_err(|_|INVALIDO)?;save::validar(&g)?;
  if save::revision(&g)?!=d.revision{return Err(REVISAR);}
 }}
 Ok(vistos.iter().filter(|v|**v).count())
}
async fn crear(a:&Auth,k:&str,t:&str,d:&Diario,i:usize,g:&Guardado)->Result<(),ApiError>{
 let boundary=aleatorio();
 let meta=serde_json::json!({"id":d.ids[i],"name":ROLES[i],"parents":[d.carpeta],"mimeType":"application/json","appProperties":{"skyRevision":d.revision,"skySchema":"2"}});
 let mut body=format!("--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{meta}\r\n--{boundary}\r\nContent-Type: application/json\r\n\r\n").into_bytes();
 body.extend(serde_json::to_vec(g).map_err(|_|INTERNAL)?);body.extend(format!("\r\n--{boundary}--\r\n").as_bytes());
 let r=cliente()?.post(UPLOAD).bearer_auth(t).query(&[("uploadType","multipart"),("fields","id,name,appProperties,parents")]).header(reqwest::header::CONTENT_TYPE,format!("multipart/related; boundary={boundary}")).body(body).send().await.map_err(|_|FALLO)?;
 // 409 solo es un reintento potencial; la verificación completa decide, nunca el código por sí solo.
 if r.status().as_u16()==409{return Ok(());}
 let f:Remoto=comprobar(a,k,r)?.json().await.map_err(|_|FALLO)?;
 roles(&[f],d)?;Ok(())
}
pub(crate) async fn exportar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<ArchivoMigracion>,ApiError>{
 let _g=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let local={let db=a.db.lock().map_err(|_|INTERNAL)?;let g=save::capturar(&db)?;save::validar(&g)?;g};
 let revision=save::revision(&local)?;let v=inventario(&a,&k,&t).await?;
 let mut legadas=Vec::new();let mut total=0;
 for f in v.iter().filter(|f|es_legada(&f.name)){let c=copiar(&a,&k,&t,f).await?;total+=c.contenido.len();if total>LIMITE{return Err(INVALIDO);}legadas.push(c);}
 let r=ArchivoMigracion{version:2,revision,local,legadas};huella(&r)?;Ok(Json(r))
}
fn confirmar(q:&Solicitud)->Result<String,ApiError>{
 if !q.confirmado||q.revision_android.trim()!=q.respaldo.revision{return Err(REVISAR);}huella(&q.respaldo)
}
pub(crate) async fn inicializar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap,Json(q):Json<Solicitud>)->Result<Json<ResultadoMigracion>,ApiError>{
 let _g=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let hash=confirmar(&q)?;let g=local(&a,&q.respaldo.revision)?;let v=inventario(&a,&k,&t).await?;
 revisar_legadas(&a,&k,&t,&v,&q.respaldo,true).await?;
 let d=preparar_diario(&a,&k,&t,&v,&q.respaldo.revision,&hash).await?;
 verificar_roles(&a,&k,&t,&v,&d).await?;
 for i in 0..3{
  let v=inventario(&a,&k,&t).await?;let vistos=roles(&v,&d)?;
  local(&a,&d.revision)?;sesion(&a,&h)?;
  if !vistos[i]{crear(&a,&k,&t,&d,i,&g).await?;}
 }
 let v=inventario(&a,&k,&t).await?;
 let verificados=verificar_roles(&a,&k,&t,&v,&d).await?;
 if verificados!=3{return Err(REVISAR);}
 revisar_legadas(&a,&k,&t,&v,&q.respaldo,true).await?;local(&a,&d.revision)?;
 Ok(Json(ResultadoMigracion{revision:d.revision,verificados,legadas:q.respaldo.legadas.len(),retiradas:0}))
}
// Borrado permanente solo por una segunda acción explícita con el archivo externo
// original vuelto a seleccionar y la revisión de Android comprobada por el usuario.
pub(crate) async fn retirar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap,Json(q):Json<Solicitud>)->Result<Json<ResultadoMigracion>,ApiError>{
 let _g=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let hash=confirmar(&q)?;let d=cargar_diario(&a)?.ok_or(REVISAR)?;
 if d.revision!=q.respaldo.revision||d.respaldo!=hash||d.ids.len()!=3{return Err(REVISAR);}
 local(&a,&d.revision)?;let v=inventario(&a,&k,&t).await?;
 if verificar_roles(&a,&k,&t,&v,&d).await?!=3{return Err(REVISAR);}
 revisar_legadas(&a,&k,&t,&v,&q.respaldo,false).await?;
 let mut retiradas=0;
 for f in v.iter().filter(|f|es_legada(&f.name)){
  let c=q.respaldo.legadas.iter().find(|c|c.id==f.id).ok_or(REVISAR)?;
  let actual=inventario(&a,&k,&t).await?;
  if verificar_roles(&a,&k,&t,&actual,&d).await?!=3{return Err(REVISAR);}
  let actual_f=actual.iter().find(|x|x.id==f.id).ok_or(REVISAR)?;
  if actual_f.name!=c.nombre||actual_f.propiedades!=c.propiedades||contenido(&a,&k,&t,&f.id,save::LIMITE).await?!=c.contenido{return Err(REVISAR);}
  local(&a,&d.revision)?;sesion(&a,&h)?;
  let r=cliente()?.delete(format!("{API}/{}",f.id)).bearer_auth(&t).send().await.map_err(|_|FALLO)?;
  if r.status().as_u16()!=204{return Err(FALLO);}retiradas+=1;
 }
 let v=inventario(&a,&k,&t).await?;let verificados=verificar_roles(&a,&k,&t,&v,&d).await?;
 if verificados!=3||v.iter().any(|f|es_legada(&f.name)){return Err(REVISAR);}
 Ok(Json(ResultadoMigracion{revision:d.revision,verificados,legadas:0,retiradas}))
}
#[cfg(test)]mod pruebas{
 use super::*;
 fn d()->Diario{Diario{revision:"a".repeat(64),respaldo:"b".repeat(64),carpeta:"carpeta".into(),ids:vec!["i".into(),"a".into(),"p".into()]}}
 fn f(id:&str,n:&str)->Remoto{Remoto{id:id.into(),name:n.into(),propiedades:BTreeMap::from([("skyRevision".into(),"a".repeat(64))]),parents:vec!["carpeta".into()]}}
 #[test]fn roles_exactos_reintento(){let d=d();assert_eq!(roles(&[f("i",INICIAL)],&d).unwrap(),vec![true,false,false]);assert_eq!(roles(&[f("i",INICIAL),f("a",ACTUAL),f("p",ANTERIOR)],&d).unwrap(),vec![true,true,true]);assert!(roles(&[f("otro",INICIAL)],&d).is_err());assert!(roles(&[f("i",INICIAL),f("i",INICIAL)],&d).is_err());}
 #[test]fn no_acepta_otro_padre_o_revision(){let d=d();let mut x=f("a",ACTUAL);x.parents=vec!["otro".into()];assert!(roles(&[x],&d).is_err());let mut x=f("a",ACTUAL);x.propiedades.insert("skyRevision".into(),"b".repeat(64));assert!(roles(&[x],&d).is_err());}
}
