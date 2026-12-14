//! Primera integración de Drive: copias inmutables y autorización temporal.
use super::*;
use crate::save::{self,Guardado};
use std::{collections::HashMap,time::Instant};
const SCOPE:&str="https://www.googleapis.com/auth/drive.appdata";
const PREFIJO:&str="skylanders-v1-";
const CARPETA:&str="Partidas";
const MARCADOR:&str="drive_last_snapshot_v1";
const DIVERGENCIA:ApiError=(StatusCode::PRECONDITION_FAILED,"Hay una copia distinta en Drive. Revisa antes de continuar.");
const SIN_DRIVE:ApiError=(StatusCode::CONFLICT,"Conecta Google Drive para continuar.");
const FALLO:ApiError=(StatusCode::BAD_GATEWAY,"No se pudo completar la operación con Google Drive.");
const NO_COPIA:ApiError=(StatusCode::NOT_FOUND,"Aún no hay copias de Skylanders en Drive.");
const INVALIDO:ApiError=(StatusCode::BAD_REQUEST,"La copia de Drive no es válida.");
const MAX_SESIONES:usize=64;

struct Pendiente {state:String,verifier:String,nonce:String,vence:Instant}
struct Acceso {token:String,vence:Instant}
#[derive(Default)]
pub(super) struct Estado{pendientes:HashMap<String,Pendiente>,accesos:HashMap<String,Acceso>}
impl Estado {
 pub(super) fn quitar(&mut self,k:&str){self.pendientes.remove(k);self.accesos.remove(k);}
 fn limpiar(&mut self){let ahora=Instant::now();self.pendientes.retain(|_,p|p.vence>ahora);self.accesos.retain(|_,p|p.vence>ahora);}
}
#[derive(Serialize)]
pub(crate) struct EstadoPublico{habilitado:bool,conectado:bool}
#[derive(Serialize)]
pub(crate) struct Enlace{url:String}
#[derive(Deserialize)]
struct RespuestaToken{access_token:String,id_token:String,expires_in:u64,scope:String,token_type:String}
#[derive(Deserialize)]
struct Archivo{id:String,name:String,#[serde(default,rename="createdTime")] fecha:String}
#[derive(Deserialize)]
struct Lista{files:Vec<Archivo>,#[serde(rename="nextPageToken")] siguiente:Option<String>}
#[derive(Serialize)]
pub(crate) struct Resultado{creado:bool,fecha:String}
fn sesion(a:&Auth,h:&HeaderMap)->Result<String,ApiError>{
 if a.config.is_none(){return Err(PROHIBIDO);}
 if a.sesion(h)?.is_none(){return Err(NO_AUTORIZADO);}
 Ok(hash(&cookie(h,SESION).ok_or(NO_AUTORIZADO)?))
}
fn cliente()->Result<reqwest::Client,ApiError>{
 reqwest::Client::builder().timeout(Duration::from_secs(45)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|FALLO)
}
fn permiso(scope:&str)->bool{
 scope.split_ascii_whitespace().any(|s|s==SCOPE||s=="https://www.googleapis.com/auth/drive.appfolder")
 &&!scope.split_ascii_whitespace().any(|s|s.starts_with("https://www.googleapis.com/auth/drive")&&s!=SCOPE&&s!="https://www.googleapis.com/auth/drive.appfolder")
}
fn nombre_valido(n:&str)->bool{
 n.strip_prefix(PREFIJO).and_then(|s|s.strip_suffix(".sav")).is_some_and(|s|s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f')))
}
fn id_valido(id:&str)->bool{!id.is_empty()&&id.len()<=200&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-')}
fn nombre(g:&Guardado)->Result<String,ApiError>{Ok(format!("{PREFIJO}{}.sav",save::revision(g)?))}
fn tomar_token(a:&Auth,h:&HeaderMap)->Result<(String,String),ApiError>{
 let k=sesion(a,h)?;let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();
 let t=d.accesos.get(&k).ok_or(SIN_DRIVE)?.token.clone();Ok((k,t))
}
fn comprobar(a:&Auth,k:&str,r:reqwest::Response)->Result<reqwest::Response,ApiError>{
 if r.status()==reqwest::StatusCode::UNAUTHORIZED{
  a.drive.lock().map_err(|_|INTERNAL)?.accesos.remove(k);return Err(SIN_DRIVE);
 }
 r.error_for_status().map_err(|_|FALLO)
}
pub(crate) async fn estado(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<EstadoPublico>,ApiError>{
 if a.config.is_none(){return Ok(Json(EstadoPublico{habilitado:false,conectado:false}));}
 let k=sesion(&a,&h)?;let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();
 Ok(Json(EstadoPublico{habilitado:true,conectado:d.accesos.contains_key(&k)}))
}
pub(crate) async fn conectar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Enlace>,ApiError>{
 let k=sesion(&a,&h)?;let conf=a.config.as_ref().ok_or(PROHIBIDO)?;
 let state=aleatorio();let verifier=aleatorio();let nonce=aleatorio();
 let mut url=reqwest::Url::parse("https://accounts.google.com/o/oauth2/v2/auth").map_err(|_|INTERNAL)?;
 url.query_pairs_mut().append_pair("client_id",&conf.id).append_pair("redirect_uri",&format!("{}/auth/drive/callback",conf.origen))
 .append_pair("response_type","code").append_pair("scope",&format!("openid email {SCOPE}"))
 .append_pair("state",&state).append_pair("nonce",&nonce).append_pair("code_challenge",&hash(&verifier))
 .append_pair("code_challenge_method","S256").append_pair("prompt","consent select_account")
 .append_pair("access_type","online").append_pair("login_hint",&conf.email);
 let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();
 if d.pendientes.len()>=MAX_SESIONES&&!d.pendientes.contains_key(&k){return Err((StatusCode::TOO_MANY_REQUESTS,"Demasiadas conexiones pendientes."));}
 d.pendientes.insert(k,Pendiente{state:hash(&state),verifier,nonce,vence:Instant::now()+Duration::from_secs(600)});
 Ok(Json(Enlace{url:url.to_string()}))
}
async fn autorizar(a:&Auth,h:&HeaderMap,q:Callback)->Result<(),ApiError>{
 let k=sesion(a,h)?;let conf=a.config.as_ref().ok_or(PROHIBIDO)?;
 let s=q.state.filter(|v|token_valido(v)).ok_or(INVALIDO)?;
 let p={let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();
  if !d.pendientes.get(&k).is_some_and(|p|p.state==hash(&s)){return Err(INVALIDO);}
  d.pendientes.remove(&k).ok_or(INVALIDO)?
 };
 let code=q.code.filter(|s|!s.is_empty()&&s.len()<4096).ok_or(INVALIDO)?;
 let c=cliente()?;
 let redirect=format!("{}/auth/drive/callback",conf.origen);
 let t:RespuestaToken=c.post("https://oauth2.googleapis.com/token").form(&[
 ("client_id",conf.id.as_str()),("client_secret",conf.secreto.as_str()),("code",code.as_str()),
 ("grant_type","authorization_code"),("redirect_uri",redirect.as_str()),("code_verifier",p.verifier.as_str())
 ]).send().await.map_err(|_|FALLO)?.error_for_status().map_err(|_|FALLO)?.json().await.map_err(|_|FALLO)?;
 if !permiso(&t.scope)||!t.token_type.eq_ignore_ascii_case("Bearer")||t.access_token.is_empty()||t.expires_in<=60{return Err(PROHIBIDO);}
 let identidad=verificar_id_token(conf,&c,&t.id_token).await?;
 if !identidad_permitida(&identidad,conf,&p.nonce){return Err(PROHIBIDO);}
 // La cuenta de Drive debe ser exactamente la vinculada a la colección.
 {let db=a.db.lock().map_err(|_|INTERNAL)?;
  let owner:Option<String>=db.query_row("SELECT sub FROM auth_owner WHERE singleton=1",[],|r|r.get(0)).optional().map_err(|_|INTERNAL)?;
  if owner.as_deref()!=Some(identidad.sub.as_str()){return Err(PROHIBIDO);}
 }
 // No conservar credenciales de Drive si la sesión local se cerró durante OAuth.
 if sesion(a,h)?!=k{return Err(NO_AUTORIZADO);}
 let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();
 if d.accesos.len()>=MAX_SESIONES&&!d.accesos.contains_key(&k){return Err((StatusCode::TOO_MANY_REQUESTS,"Demasiadas sesiones de Drive."));}
 d.accesos.insert(k,Acceso{token:t.access_token,vence:Instant::now()+Duration::from_secs(t.expires_in.min(3600)-60)});
 Ok(())
}
pub(crate) async fn callback(Extension(a):Extension<Arc<Auth>>,h:HeaderMap,Query(q):Query<Callback>)->Response{
 let destino=if autorizar(&a,&h,q).await.is_ok(){"/profile?drive=connected"}else{"/profile?drive=error"};
 Redirect::to(destino).into_response()
}
pub(crate) async fn desconectar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<StatusCode,ApiError>{
 let k=sesion(&a,&h)?;a.drive.lock().map_err(|_|INTERNAL)?.quitar(&k);Ok(StatusCode::NO_CONTENT)
}
// No se envían nombres de archivo arbitrarios ni se accede al espacio general de Drive.
async fn buscar_tipo(a:&Auth,k:&str,t:&str,filtro:&str,orden:&str,aceptar:impl Fn(&Archivo)->bool)->Result<Option<Archivo>,ApiError>{
 let c=cliente()?;let mut pagina=String::new();
 for _ in 0..20{
  let mut req=c.get("https://www.googleapis.com/drive/v3/files").bearer_auth(t).query(&[
   ("spaces","appDataFolder"),("q",filtro),("fields","nextPageToken,files(id,name,createdTime)"),
   ("orderBy",orden),("pageSize","100")
  ]);
  if !pagina.is_empty(){req=req.query(&[("pageToken",pagina.as_str())]);}
  let lista:Lista=comprobar(a,k,req.send().await.map_err(|_|FALLO)?)?.json().await.map_err(|_|FALLO)?;
  if let Some(f)=lista.files.into_iter().find(|f|id_valido(&f.id)&&aceptar(f)){return Ok(Some(f));}
  match lista.siguiente{Some(p) if !p.is_empty()=>pagina=p,_=>return Ok(None)}
 }
 Err(FALLO)
}
async fn buscar(a:&Auth,k:&str,t:&str,filtro:&str)->Result<Option<Archivo>,ApiError>{
 buscar_tipo(a,k,t,filtro,"createdTime desc,name desc",|f|nombre_valido(&f.name)).await
}
async fn carpeta(a:&Auth,k:&str,t:&str)->Result<String,ApiError>{
 let filtro=format!("name = '{CARPETA}' and mimeType = 'application/vnd.google-apps.folder' and 'appDataFolder' in parents");
 if let Some(f)=buscar_tipo(a,k,t,&filtro,"createdTime asc",|f|f.name==CARPETA).await?{return Ok(f.id);}
 let r=cliente()?.post("https://www.googleapis.com/drive/v3/files").bearer_auth(t)
 .query(&[("fields","id,name,createdTime")])
 .json(&serde_json::json!({"name":CARPETA,"mimeType":"application/vnd.google-apps.folder","parents":["appDataFolder"]}))
 .send().await.map_err(|_|FALLO)?;
 let f:Archivo=comprobar(a,k,r)?.json().await.map_err(|_|FALLO)?;
 if f.name!=CARPETA||!id_valido(&f.id){return Err(FALLO);}
 Ok(f.id)
}
// La última copia conocida no forma parte del SAV ni de las credenciales.
fn ultima_conocida(c:&Connection)->Result<Option<String>,ApiError>{
 c.query_row("SELECT value FROM metadata WHERE key=?1",[MARCADOR],|r|r.get(0)).optional().map_err(|_|INTERNAL)
}
fn recordar(c:&Connection,n:&str)->Result<(),ApiError>{
 c.execute("INSERT INTO metadata(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",params![MARCADOR,n]).map_err(|_|INTERNAL)?;Ok(())
}
fn permite_auto(local:&str,remota:Option<&str>,conocida:Option<&str>)->bool{
 remota==Some(local)||match remota{Some(r)=>conocida==Some(r),None=>conocida.is_none()}
}
async fn guardar(a:&Auth,h:&HeaderMap,auto:bool)->Result<Json<Resultado>,ApiError>{
 // Serializa las operaciones de esta instalación; otros equipos conservan copias independientes.
 let _guardia=a.drive_operacion.lock().await;
 let (k,t)=tomar_token(a,h)?;
 let (n,bytes,conocida)={let c=a.db.lock().map_err(|_|INTERNAL)?;let g=save::capturar(&c)?;save::validar(&g)?;(nombre(&g)?,serde_json::to_vec(&g).map_err(|_|INTERNAL)?,ultima_conocida(&c)?)};
 let remota=buscar(a,&k,&t,"name contains 'skylanders-v1-'").await?;
 if auto&&!permite_auto(&n,remota.as_ref().map(|f|f.name.as_str()),conocida.as_deref()){return Err(DIVERGENCIA);}
 let folder=carpeta(a,&k,&t).await?;
 // Los respaldos de RC1 siguen consultables; las nuevas partidas se escriben en Partidas.
 if let Some(f)=buscar(a,&k,&t,&format!("name = '{n}' and '{folder}' in parents")).await?{
  if remota.as_ref().is_some_and(|r|r.name==n){let c=a.db.lock().map_err(|_|INTERNAL)?;recordar(&c,&n)?;}
  else if auto{return Err(DIVERGENCIA);}
  return Ok(Json(Resultado{creado:false,fecha:f.fecha}));
 }
 // Una copia idéntica en la raíz antigua se conserva y se replica una vez en Partidas.
 if sesion(a,h)?!=k{return Err(NO_AUTORIZADO);}
 tomar_token(a,h)?;
 // Vuelve a comprobar el remoto justo antes de subir en automático.
 if auto{
  let actual=buscar(a,&k,&t,"name contains 'skylanders-v1-'").await?;
  if !permite_auto(&n,actual.as_ref().map(|f|f.name.as_str()),conocida.as_deref()){return Err(DIVERGENCIA);}
 }
 let boundary=aleatorio();
 let meta=serde_json::json!({"name":n,"parents":[folder],"mimeType":"application/json"});
 let mut body=format!("--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{meta}\r\n--{boundary}\r\nContent-Type: application/json\r\n\r\n").into_bytes();
 body.extend(bytes);body.extend(format!("\r\n--{boundary}--\r\n").as_bytes());
 let res=cliente()?.post("https://www.googleapis.com/upload/drive/v3/files").bearer_auth(t)
 .query(&[("uploadType","multipart"),("fields","id,name,createdTime")])
 .header(reqwest::header::CONTENT_TYPE,format!("multipart/related; boundary={boundary}")).body(body).send().await.map_err(|_|FALLO)?;
 let f:Archivo=comprobar(a,&k,res)?.json().await.map_err(|_|FALLO)?;
 if f.name!=n||!id_valido(&f.id){return Err(FALLO);}
 {let c=a.db.lock().map_err(|_|INTERNAL)?;recordar(&c,&n)?;}
 Ok(Json(Resultado{creado:true,fecha:f.fecha}))
}
pub(crate) async fn subir(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Resultado>,ApiError>{
 guardar(&a,&h,false).await
}
pub(crate) async fn automatico(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Resultado>,ApiError>{
 guardar(&a,&h,true).await
}
pub(crate) async fn ultima(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Guardado>,ApiError>{
 let (k,t)=tomar_token(&a,&h)?;
 let f=buscar(&a,&k,&t,"name contains 'skylanders-v1-'").await?.ok_or(NO_COPIA)?;
 let res=cliente()?.get(format!("https://www.googleapis.com/drive/v3/files/{}",f.id)).bearer_auth(t).query(&[("alt","media")]).send().await.map_err(|_|FALLO)?;
 let mut res=comprobar(&a,&k,res)?;let mut bytes=Vec::new();
 if res.content_length().is_some_and(|n|n>save::LIMITE as u64){return Err(INVALIDO);}
 while let Some(chunk)=res.chunk().await.map_err(|_|FALLO)?{
  if bytes.len()+chunk.len()>save::LIMITE{return Err(INVALIDO);}
  bytes.extend_from_slice(&chunk);
 }
 let g:Guardado=serde_json::from_slice(&bytes).map_err(|_|INVALIDO)?;
 save::validar(&g)?;
 if nombre(&g)?!=f.name{return Err(INVALIDO);}
 Ok(Json(g))
}
#[cfg(test)]
mod pruebas{
 use super::*;
 #[test]fn permisos_minimos(){
  assert!(permiso(&format!("openid email {SCOPE}")));
  assert!(!permiso("openid email"));
  assert!(!permiso(&format!("{SCOPE} https://www.googleapis.com/auth/drive")));
 }
 #[test]fn respaldo_automatico_no_pisa_remoto(){
  assert!(permite_auto("a",None,None));
  assert!(permite_auto("a",Some("a"),None));
  assert!(permite_auto("b",Some("a"),Some("a")));
  assert!(!permite_auto("b",Some("a"),None));
  assert!(!permite_auto("b",Some("c"),Some("a")));
  assert!(!permite_auto("b",None,Some("a")));
 }
 #[test]fn formatos(){assert!(nombre_valido(&format!("{PREFIJO}{}.sav","a".repeat(64))));assert!(!nombre_valido("otro.sav"));assert!(!id_valido("../x"));}
 #[test]fn desconexion_y_expiracion(){
  let mut d=Estado::default();let ahora=Instant::now();
  d.accesos.insert("a".into(),Acceso{token:"prueba".into(),vence:ahora});
  d.accesos.insert("b".into(),Acceso{token:"prueba".into(),vence:ahora+Duration::from_secs(60)});
  d.limpiar();assert!(!d.accesos.contains_key("a"));d.quitar("b");assert!(d.accesos.is_empty());
 }
}
