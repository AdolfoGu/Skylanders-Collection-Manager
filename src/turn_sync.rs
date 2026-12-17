//! Protocolo experimental compartido: turnos de un solo uso.
//! Un fallo ambiguo consume el turno; jamás repetir PATCH ni desbloquear por tiempo.
use super::*;
use crate::{monitor::Observacion,three_saves::{self,INICIAL,ACTUAL,ANTERIOR,Decision},save::Guardado};
use sha2::{Digest,Sha256};
use reqwest::{Client,Response,Method};
use serde_json::{json,Value};
use std::{collections::HashSet,time::Duration};
const API:&str="https://www.googleapis.com/drive/v3/files";
const UPLOAD:&str="https://www.googleapis.com/upload/drive/v3/files";
const CAMPOS:&str="id,name,appProperties,version,parents";
const RED:ApiError=(StatusCode::BAD_GATEWAY,"No se pudo confirmar la consulta de Drive.");
const REVISAR:ApiError=(StatusCode::PRECONDITION_FAILED,"Turno o revisión no verificable. Se conservan las partidas. No se reintenta una escritura ambigua.");
const CONECTAR:ApiError=(StatusCode::FORBIDDEN,"Vuelve a autorizar Google Drive.");
static OPERACION:tokio::sync::Mutex<()>=tokio::sync::Mutex::const_new(());
fn id(s:&str)->bool{!s.is_empty()&&s.len()<=100&&s.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'-'))}
fn hash(s:&str)->bool{s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f'))}
fn prop<'a>(f:&'a Observacion,k:&str)->Result<&'a str,ApiError>{f.entrada.propiedades.get(k).map(String::as_str).ok_or(REVISAR)}
fn revision(f:&Observacion)->Result<&str,ApiError>{let h=prop(f,"skyRevision")?;if !hash(h){return Err(REVISAR);}Ok(h)}
fn guardar(c:&Connection,k:&str,v:&str)->Result<(),ApiError>{
 c.execute("INSERT INTO metadata(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",params![k,v]).map_err(|_|INTERNAL)?;Ok(())
}
fn meta(c:&Connection,k:&str)->Result<Option<String>,ApiError>{c.query_row("SELECT value FROM metadata WHERE key=?1",[k],|r|r.get(0)).optional().map_err(|_|INTERNAL)}
#[derive(Clone,Serialize,Deserialize,PartialEq,Eq,Debug)]
#[serde(deny_unknown_fields)]
struct Punto{generacion:u64,revision:String,turno:String,reclamo:Option<String>}
impl Punto{
 fn valido(&self)->bool{hash(&self.revision)&&id(&self.turno)&&match &self.reclamo{None=>self.generacion==0,Some(x)=>self.generacion>0&&id(x)&&x!=&self.turno}}
}
#[derive(Clone,Serialize,Deserialize,PartialEq,Eq,Debug)]
#[serde(deny_unknown_fields)]
struct Base{punto:Punto,version:String}
#[derive(Clone,Serialize,Deserialize,PartialEq,Eq,Debug)]
#[serde(deny_unknown_fields)]
struct Reclamo{esquema:u32,grupo:String,origen:Punto,destino:Punto}
fn validar_reclamo(r:&Reclamo,grupo:&str,identificador:&str)->bool{
 r.esquema==1&&r.grupo==grupo&&r.origen.valido()&&r.destino.valido()&&r.origen.turno==identificador
 &&r.destino.reclamo.as_deref()==Some(identificador)&&r.origen.generacion.checked_add(1)==Some(r.destino.generacion)
 &&r.origen.turno!=r.destino.turno&&r.origen.revision!=r.destino.revision
}
#[derive(Clone)]
struct Roles{inicial:Observacion,actual:Observacion,anterior:Observacion,grupo:String}
impl Roles{
 fn leer(mut v:Vec<Observacion>)->Result<Self,ApiError>{
  if v.len()!=3{return Err(REVISAR);}
  let e:Vec<_>=v.iter().map(|x|x.entrada.clone()).collect();
  let a=three_saves::auditar("0".repeat(64),&e)?;
  if a.estado!="tres_detectadas"||a.duplicadas!=0||a.metadatos_invalidos!=0||a.legadas!=0||a.resoluciones!=0{return Err(REVISAR);}
  for f in &v{
   if !id(&f.entrada.id)||f.parents.len()!=1||!id(&f.parents[0])||f.version.is_empty()||!f.version.bytes().all(|b|b.is_ascii_digit())||prop(f,"skySchema")?!="2"{return Err(REVISAR);}
   revision(f)?;
  }
  if v.iter().any(|f|f.parents!=v[0].parents){return Err(REVISAR);}
  let mut sacar=|n:&str|->Result<Observacion,ApiError>{let i=v.iter().position(|f|f.entrada.name==n).ok_or(REVISAR)?;Ok(v.remove(i))};
  let inicial=sacar(INICIAL)?;let actual=sacar(ACTUAL)?;let anterior=sacar(ANTERIOR)?;
  let grupo=format!("{:x}",Sha256::digest(serde_json::to_vec(&[&inicial.entrada.id,&actual.entrada.id,&anterior.entrada.id,&inicial.parents[0]]).map_err(|_|INTERNAL)?));
  Ok(Self{inicial,actual,anterior,grupo})
 }
 fn clave(&self)->String{format!("drive_turn_base_v1_{}",self.grupo)}
 fn punto(&self)->Result<Option<Punto>,ApiError>{
  let p=&self.actual.entrada.propiedades;
  if !p.contains_key("skyTurn"){
   if p.contains_key("skyGen")||p.contains_key("skyClaim"){return Err(REVISAR);}
   return Ok(None);
  }
  let x=Punto{generacion:prop(&self.actual,"skyGen")?.parse().map_err(|_|REVISAR)?,revision:revision(&self.actual)?.into(),turno:prop(&self.actual,"skyTurn")?.into(),reclamo:p.get("skyClaim").cloned()};
  if !x.valido(){return Err(REVISAR);}Ok(Some(x))
 }
}
fn misma(a:&Observacion,b:&Observacion)->bool{a.entrada.id==b.entrada.id&&a.entrada.name==b.entrada.name&&a.version==b.version&&a.parents==b.parents&&a.entrada.propiedades==b.entrada.propiedades}
#[derive(Deserialize)]struct Pagina{files:Vec<Observacion>,#[serde(rename="nextPageToken")] siguiente:Option<String>,#[serde(default,rename="incompleteSearch")] incompleta:bool}
#[derive(Deserialize)]struct Ids{ids:Vec<String>}
#[derive(Deserialize)]struct Identidad{id:String,name:String}
struct Drive{c:Client,t:String}
impl Drive{
 fn nuevo(t:String)->Result<Self,ApiError>{
  if t.is_empty()||t.len()>8192{return Err(CONECTAR);}
  let c=Client::builder().https_only(true).redirect(reqwest::redirect::Policy::none()).retry(reqwest::retry::never()).connect_timeout(Duration::from_secs(12)).timeout(Duration::from_secs(35)).build().map_err(|_|RED)?;
  Ok(Self{c,t})
 }
 async fn ok(&self,r:reqwest::RequestBuilder)->Result<Response,ApiError>{
  let res=r.bearer_auth(&self.t).send().await.map_err(|_|RED)?;
  if matches!(res.status().as_u16(),401|403){return Err(CONECTAR);}
  res.error_for_status().map_err(|_|RED)
 }
 async fn roles(&self)->Result<Roles,ApiError>{
  let mut pagina=String::new();let mut vistas=HashSet::new();let mut v=Vec::new();
  for _ in 0..40{
   let mut req=self.c.get(API).query(&[("spaces","appDataFolder"),("q",three_saves::FILTRO),("fields","nextPageToken,incompleteSearch,files(id,name,appProperties,version,parents)"),("pageSize","100")]);
   if !pagina.is_empty(){req=req.query(&[("pageToken",pagina.as_str())]);}
   let p:Pagina=self.ok(req).await?.json().await.map_err(|_|RED)?;
   if p.incompleta{return Err(RED);}v.extend(p.files);if v.len()>3{return Err(REVISAR);}
   match p.siguiente{Some(s) if !s.is_empty()=>{if !vistas.insert(s.clone()){return Err(RED);}pagina=s;},_=>return Roles::leer(v)}
  }Err(RED)
 }
 async fn archivo(&self,id_:&str)->Result<Observacion,ApiError>{
  if !id(id_){return Err(REVISAR);}
  let a:Observacion=self.ok(self.c.get(format!("{API}/{id_}")).query(&[("fields",CAMPOS)])).await?.json().await.map_err(|_|RED)?;
  if a.entrada.id!=id_{return Err(REVISAR);}Ok(a)
 }
 async fn bytes(&self,id_:&str,limite:usize)->Result<Vec<u8>,ApiError>{
  if !id(id_){return Err(REVISAR);}
  let mut r=self.ok(self.c.get(format!("{API}/{id_}")).query(&[("alt","media")])).await?;
  if r.content_length().is_some_and(|n|n>limite as u64){return Err(REVISAR);}
  let mut b=Vec::new();while let Some(x)=r.chunk().await.map_err(|_|RED)?{if b.len()+x.len()>limite{return Err(REVISAR);}b.extend_from_slice(&x);}Ok(b)
 }
 async fn sav(&self,f:&Observacion)->Result<Guardado,ApiError>{
  if !misma(f,&self.archivo(&f.entrada.id).await?){return Err(RED);}
  let g:Guardado=serde_json::from_slice(&self.bytes(&f.entrada.id,save::LIMITE).await?).map_err(|_|REVISAR)?;
  save::validar(&g)?;if save::revision(&g)?!=revision(f)?{return Err(REVISAR);}
  if !misma(f,&self.archivo(&f.entrada.id).await?){return Err(RED);}Ok(g)
 }
 async fn reservar(&self)->Result<String,ApiError>{
  let v:Ids=self.ok(self.c.get(format!("{API}/generateIds")).query(&[("count","1"),("space","appDataFolder"),("type","files")])).await?.json().await.map_err(|_|RED)?;
  if v.ids.len()!=1||!id(&v.ids[0]){return Err(REVISAR);}Ok(v.ids[0].clone())
 }
 async fn marcador(&self,id_:&str)->Result<Option<Reclamo>,ApiError>{
  if !id(id_){return Err(REVISAR);}
  let res=self.c.get(format!("{API}/{id_}")).query(&[("fields","id,name")]).bearer_auth(&self.t).send().await.map_err(|_|RED)?;
  if res.status().as_u16()==404{return Ok(None);}
  if matches!(res.status().as_u16(),401|403){return Err(CONECTAR);}
  let f:Identidad=res.error_for_status().map_err(|_|RED)?.json().await.map_err(|_|RED)?;
  if f.id!=id_||f.name!=format!("skylanders-turn-v1-{id_}.json"){return Err(REVISAR);}
  let r:Reclamo=serde_json::from_slice(&self.bytes(id_,4096).await?).map_err(|_|REVISAR)?;Ok(Some(r))
 }
 async fn cadena(&self,grupo:&str,p:&Punto,base:Option<&Punto>)->Result<(),ApiError>{
  let mut actual=p.clone();let mut vistos=HashSet::new();
  for _ in 0..=500{
   if base==Some(&actual){return Ok(());}
   if let Some(b)=base{if actual.generacion<=b.generacion{return Err(REVISAR);}}
   let Some(id_)=actual.reclamo.as_deref() else {return if base.is_none()&&actual.generacion==0{Ok(())}else{Err(REVISAR)};};
   if !vistos.insert(id_.to_owned()){return Err(REVISAR);}
   let r=self.marcador(id_).await?.ok_or(REVISAR)?;
   if !validar_reclamo(&r,grupo,id_)||r.destino!=actual{return Err(REVISAR);}
   if base.is_none(){return Ok(());}actual=r.origen;
  }Err(REVISAR)
 }
 fn multipart(&self,method:Method,url:String,meta:Value,b:Vec<u8>,boundary:&str)->reqwest::RequestBuilder{
  let boundary=format!("sky-turn-{boundary}");
  let mut body=format!("--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{meta}\r\n--{boundary}\r\nContent-Type: application/json\r\n\r\n").into_bytes();
  body.extend(b);body.extend(format!("\r\n--{boundary}--\r\n").as_bytes());
  self.c.request(method,url).query(&[("uploadType","multipart"),("fields","id,name")]).header(reqwest::header::CONTENT_TYPE,format!("multipart/related; boundary={boundary}")).body(body)
 }
 async fn tomar(&self,r:&Reclamo)->Result<bool,ApiError>{
  let id_=&r.origen.turno;let nombre=format!("skylanders-turn-v1-{id_}.json");
  let meta=json!({"id":id_,"name":nombre,"parents":["appDataFolder"],"mimeType":"application/json"});
  let req=self.multipart(Method::POST,UPLOAD.into(),meta,serde_json::to_vec(r).map_err(|_|INTERNAL)?,&r.destino.turno);
  let res=req.bearer_auth(&self.t).send().await.map_err(|_|REVISAR)?;
  // Nunca reanudar un turno que ya existe, aunque su contenido coincida.
  if res.status().as_u16()==409{return Ok(false);}
  if !res.status().is_success(){return Err(REVISAR);}
  let f:Identidad=res.json().await.map_err(|_|REVISAR)?;
  if f.id!=*id_||f.name!=nombre||self.marcador(id_).await?.as_ref()!=Some(r){return Err(REVISAR);}
  Ok(true)
 }
 async fn reemplazar(&self,f:&Observacion,g:&Guardado,props:Value,boundary:&str)->Result<Observacion,ApiError>{
  let req=self.multipart(Method::PATCH,format!("{UPLOAD}/{}",f.entrada.id),json!({"appProperties":props}),serde_json::to_vec(g).map_err(|_|INTERNAL)?,boundary);
  let r=self.ok(req).await.map_err(|_|REVISAR)?;
  let x:Identidad=r.json().await.map_err(|_|REVISAR)?;
  if x.id!=f.entrada.id||x.name!=f.entrada.name{return Err(REVISAR);}
  let nuevo=self.archivo(&f.entrada.id).await?;
  if nuevo.entrada.name!=f.entrada.name||nuevo.parents!=f.parents||nuevo.version==f.version||revision(&nuevo)?!=save::revision(g)?{return Err(REVISAR);}
  self.sav(&nuevo).await?;Ok(nuevo)
 }
}
#[derive(Serialize)]
pub(crate) struct Resultado{pub estado:&'static str,pub revision_local:String,pub revision_oficial:String,pub generacion:u64}
fn resultado(c:&Connection,p:&Punto,estado:&'static str)->Result<Resultado,ApiError>{Ok(Resultado{estado,revision_local:save::revision(&save::capturar(c)?)?,revision_oficial:p.revision.clone(),generacion:p.generacion})}
fn registrar(c:&Connection,k:&str,p:&Punto,f:&Observacion)->Result<(),ApiError>{guardar(c,k,&serde_json::to_string(&Base{punto:p.clone(),version:f.version.clone()}).map_err(|_|INTERNAL)?)}
fn base(c:&Connection,k:&str)->Result<Option<Base>,ApiError>{
 let v=meta(c,k)?.map(|s|serde_json::from_str::<Base>(&s).map_err(|_|REVISAR)).transpose()?;
 if v.as_ref().is_some_and(|b|!b.punto.valido()){return Err(REVISAR);}Ok(v)
}
fn validar_base(b:Option<&Base>,p:&Punto)->Result<(),ApiError>{
 if b.is_some_and(|b|b.punto.generacion>p.generacion||(b.punto.generacion==p.generacion&&b.punto!=*p)){return Err(REVISAR);}Ok(())
}
// Solo el Windows de migración prepara la generación 0; diario previo a PATCH.
#[cfg(not(target_os="android"))]
pub(super) async fn preparar(db:&Db,token:String)->Result<Resultado,ApiError>{
 let _operacion=OPERACION.lock().await;let d=Drive::nuevo(token)?;let roles=d.roles().await?;
 if let Some(p)=roles.punto()?{
  d.cadena(&roles.grupo,&p,None).await?;d.sav(&roles.actual).await?;
  let c=db.lock().map_err(|_|INTERNAL)?;
  if save::revision(&save::capturar(&c)?)?!=p.revision{return resultado(&c,&p,"conflicto");}
  validar_base(base(&c,&roles.clave())?.as_ref(),&p)?;
  registrar(&c,&roles.clave(),&p,&roles.actual)?;return resultado(&c,&p,"igual");
 }
 let rev=revision(&roles.actual)?.to_owned();
 if revision(&roles.inicial)?!=rev||revision(&roles.anterior)?!=rev{return Err(REVISAR);}
 for f in [&roles.inicial,&roles.actual,&roles.anterior]{d.sav(f).await?;}
 let turno=d.reservar().await?;
 let p=Punto{generacion:0,revision:rev.clone(),turno:turno.clone(),reclamo:None};
 let k=format!("drive_turn_bootstrap_v1_{}",roles.grupo);
 {
  let c=db.lock().map_err(|_|INTERNAL)?;
  if save::revision(&save::capturar(&c)?)?!=rev||meta(&c,&k)?.is_some(){return Err(REVISAR);}
  let raw=meta(&c,"drive_three_saves_migration_v2")?.ok_or(REVISAR)?;
  let j:Value=serde_json::from_str(&raw).map_err(|_|REVISAR)?;
  if j.get("revision").and_then(Value::as_str)!=Some(rev.as_str())||j.get("carpeta").and_then(Value::as_str)!=Some(roles.actual.parents[0].as_str())
   ||j.get("ids")!=Some(&json!([roles.inicial.entrada.id,roles.actual.entrada.id,roles.anterior.entrada.id])){return Err(REVISAR);}
  c.execute("INSERT INTO metadata(key,value) VALUES(?1,?2)",params![k,turno]).map_err(|_|REVISAR)?;
 }
 if !misma(&roles.actual,&d.archivo(&roles.actual.entrada.id).await?){return Err(REVISAR);}
 let f:Observacion=d.ok(d.c.patch(format!("{API}/{}",roles.actual.entrada.id)).query(&[("fields",CAMPOS)]).json(&json!({"appProperties":{"skyTurn":p.turno,"skyGen":"0"}}))).await.map_err(|_|REVISAR)?.json().await.map_err(|_|REVISAR)?;
 let final_roles=d.roles().await?;
 if final_roles.grupo!=roles.grupo||final_roles.punto()?.as_ref()!=Some(&p)||!misma(&f,&final_roles.actual){return Err(REVISAR);}
 d.sav(&final_roles.actual).await?;
 let c=db.lock().map_err(|_|INTERNAL)?;
 if save::revision(&save::capturar(&c)?)?!=rev{return resultado(&c,&p,"conflicto");}
 registrar(&c,&roles.clave(),&p,&final_roles.actual)?;resultado(&c,&p,"igual")
}
pub(super) async fn sincronizar(db:&Db,token:String)->Result<Resultado,ApiError>{
 let _operacion=OPERACION.lock().await;let d=Drive::nuevo(token)?;let roles=d.roles().await?;
 if !misma(&roles.actual,&d.archivo(&roles.actual.entrada.id).await?){return Err(RED);}
 let Some(p)=roles.punto()? else{return Err((StatusCode::PRECONDITION_FAILED,"Prepara los turnos de escritura en Windows antes de sincronizar."));};
 let k=roles.clave();
 let (g,local,b)={let c=db.lock().map_err(|_|INTERNAL)?;let g=save::capturar(&c)?;save::validar(&g)?;let local=save::revision(&g)?;(g,local,base(&c,&k)?)};
 validar_base(b.as_ref(),&p)?;
 if b.as_ref().is_some_and(|b|b.punto==p&&b.version==roles.actual.version)&&local==p.revision{
  let c=db.lock().map_err(|_|INTERNAL)?;return resultado(&c,&p,"igual");
 }
 d.cadena(&roles.grupo,&p,b.as_ref().map(|b|&b.punto)).await?;
 let remoto=d.sav(&roles.actual).await?;
 let decision=three_saves::decidir(&local,b.as_ref().map(|b|b.punto.revision.as_str()),&p.revision);
 match decision{
  Decision::Igual=>{
   let c=db.lock().map_err(|_|INTERNAL)?;
   if save::revision(&save::capturar(&c)?)?!=local{return Err(RED);}
   registrar(&c,&k,&p,&roles.actual)?;resultado(&c,&p,"igual")
  },
  Decision::Conflicto=>{let c=db.lock().map_err(|_|INTERNAL)?;resultado(&c,&p,"conflicto")},
  Decision::Recibir=>{
   if !misma(&roles.actual,&d.archivo(&roles.actual.entrada.id).await?){return Err(RED);}
   let mut c=db.lock().map_err(|_|INTERNAL)?;
   let valor=serde_json::to_string(&Base{punto:p.clone(),version:roles.actual.version.clone()}).map_err(|_|INTERNAL)?;
   save::recibir_drive(&mut c,remoto,&local,&p.revision,&k,&valor).map_err(|_|REVISAR)?;
   resultado(&c,&p,"descarga")
  },
  Decision::Subir=>{
   // Un turno consumido sigue ocupado aun si el dueño se desconecta.
   if let Some(r)=d.marcador(&p.turno).await?{
    if !validar_reclamo(&r,&roles.grupo,&p.turno)||r.origen!=p{return Err(REVISAR);}
    let c=db.lock().map_err(|_|INTERNAL)?;return resultado(&c,&p,"turno_ocupado");
   }
   let siguiente=d.reservar().await?;
   let destino=Punto{generacion:p.generacion.checked_add(1).ok_or(REVISAR)?,revision:local.clone(),turno:siguiente.clone(),reclamo:Some(p.turno.clone())};
   let reclamo=Reclamo{esquema:1,grupo:roles.grupo.clone(),origen:p.clone(),destino:destino.clone()};
   if !validar_reclamo(&reclamo,&roles.grupo,&p.turno){return Err(REVISAR);}
   {let c=db.lock().map_err(|_|INTERNAL)?;if save::revision(&save::capturar(&c)?)?!=local{return Err(RED);}}
   if !d.tomar(&reclamo).await?{let c=db.lock().map_err(|_|INTERNAL)?;return resultado(&c,&p,"turno_ocupado");}
   // Desde aquí, ninguna ejecución posterior repite PATCH.
   let vivo=d.roles().await?;
   if vivo.grupo!=roles.grupo||vivo.punto()?.as_ref()!=Some(&p)||!misma(&vivo.actual,&roles.actual)||!misma(&vivo.inicial,&roles.inicial)||!misma(&vivo.anterior,&roles.anterior){return Err(REVISAR);}
   if !misma(&vivo.actual,&d.archivo(&vivo.actual.entrada.id).await?){return Err(REVISAR);}
   d.sav(&vivo.anterior).await?;
   // En la primera publicación anterior ya contiene exactamente la oficial.
   // No consumir una versión innecesaria ni exigir que Drive incremente un no-op.
   if revision(&vivo.anterior)?!=p.revision{
    d.reemplazar(&vivo.anterior,&remoto,json!({"skyRevision":p.revision}),&siguiente).await?;
   }
   if !misma(&vivo.actual,&d.archivo(&vivo.actual.entrada.id).await?){return Err(REVISAR);}
   let oficial=d.reemplazar(&vivo.actual,&g,json!({"skyRevision":destino.revision,"skyGen":destino.generacion.to_string(),"skyTurn":destino.turno,"skyClaim":p.turno}),&siguiente).await?;
   let final_roles=d.roles().await?;
   if final_roles.grupo!=roles.grupo||final_roles.punto()?.as_ref()!=Some(&destino)||!misma(&oficial,&final_roles.actual)||revision(&final_roles.anterior)?!=p.revision{return Err(REVISAR);}
   let c=db.lock().map_err(|_|INTERNAL)?;
   registrar(&c,&k,&destino,&oficial)?;resultado(&c,&destino,"subida")
  }
 }
}
#[cfg(not(target_os="android"))]
pub(super) async fn exportar(token:String)->Result<Guardado,ApiError>{
 let _operacion=OPERACION.lock().await;let d=Drive::nuevo(token)?;let roles=d.roles().await?;
 if let Some(p)=roles.punto()?{d.cadena(&roles.grupo,&p,None).await?;}
 d.sav(&roles.actual).await
}
#[cfg(target_os="android")]
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct SolicitudNativa{token:String}
#[cfg(target_os="android")]
pub(super) async fn nativo(State(db):State<Db>,Json(s):Json<SolicitudNativa>)->Result<Json<Resultado>,ApiError>{Ok(Json(sincronizar(&db,s.token).await?))}
#[cfg(test)]mod pruebas{
 use super::*;
 fn p(g:u64,r:char,t:&str,c:Option<&str>)->Punto{Punto{generacion:g,revision:r.to_string().repeat(64),turno:t.into(),reclamo:c.map(str::to_owned)}}
 #[test]fn turno_unico_y_linaje(){
  let a=p(0,'a',"t0",None);let b=p(1,'b',"t1",Some("t0"));
  let r=Reclamo{esquema:1,grupo:"grupo".into(),origen:a.clone(),destino:b.clone()};
  assert!(validar_reclamo(&r,"grupo","t0"));assert!(!validar_reclamo(&r,"otro","t0"));assert!(!validar_reclamo(&r,"grupo","t1"));
  let mut x=r.clone();x.destino.generacion=2;assert!(!validar_reclamo(&x,"grupo","t0"));
  x=r.clone();x.destino.turno="t0".into();assert!(!validar_reclamo(&x,"grupo","t0"));
  x=r.clone();x.destino.revision=a.revision;assert!(!validar_reclamo(&x,"grupo","t0"));
 }
 #[test]fn no_retroceder_base(){
  let b=Base{punto:p(1,'b',"t1",Some("t0")),version:"1".into()};
  assert!(validar_base(Some(&b),&p(0,'a',"t0",None)).is_err());
  assert!(validar_base(Some(&b),&p(1,'c',"t1",Some("t0"))).is_err());
  assert!(validar_base(Some(&b),&b.punto).is_ok());
 }
}
