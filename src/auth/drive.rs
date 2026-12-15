//! Sincronización conservadora mediante partidas inmutables y cadena de revisiones.
use super::*;
use crate::save::{self,Guardado};
use std::{collections::{HashMap,HashSet,BTreeSet},time::Instant};
pub(crate) mod conflictos;
mod credencial;
const SCOPE:&str="https://www.googleapis.com/auth/drive.appdata";
const PREFIJO:&str="skylanders-v1-";
const CARPETA:&str="Partidas";
const MARCADOR:&str="drive_last_snapshot_v1";
const RAIZ:&str="root";
const PADRE:&str="skyParent";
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
pub(crate) struct EstadoPublico{habilitado:bool,conectado:bool,persistente:bool}
#[derive(Serialize)]
pub(crate) struct Enlace{url:String}
#[derive(Deserialize)]
struct RespuestaToken{access_token:String,id_token:String,expires_in:u64,scope:String,token_type:String,refresh_token:Option<String>}
#[derive(Deserialize)]
#[derive(Clone)]
struct Archivo{id:String,name:String,#[serde(default,rename="createdTime")] fecha:String,#[serde(default,rename="appProperties")] propiedades:HashMap<String,String>}
#[derive(Deserialize)]
struct Lista{files:Vec<Archivo>,#[serde(rename="nextPageToken")] siguiente:Option<String>,#[serde(default,rename="incompleteSearch")] incompleta:bool}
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
async fn tomar_token(a:&Auth,h:&HeaderMap)->Result<(String,String),ApiError>{
 let _guardia=a.drive_credencial.lock().await;
 let k=sesion(a,h)?;
 {let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();
  if let Some(t)=d.accesos.get(&k){return Ok((k,t.token.clone()));}}
 let conf=a.config.as_ref().ok_or(PROHIBIDO)?;
 let (sub,refresh)={let c=a.db.lock().map_err(|_|INTERNAL)?;credencial::leer(&c,conf)?.ok_or(SIN_DRIVE)?};
 let t=match credencial::renovar(conf,&refresh).await{
  Ok(t)=>t,
  Err(e) if e==SIN_DRIVE=>{
   let c=a.db.lock().map_err(|_|INTERNAL)?;credencial::borrar(&c)?;
   a.drive.lock().map_err(|_|INTERNAL)?.accesos.clear();return Err(e);
  },Err(e)=>return Err(e)
 };
 if sesion(a,h)?!=k{return Err(NO_AUTORIZADO);}
 if let Some(nuevo)=t.refresh_token.as_deref(){
  let c=a.db.lock().map_err(|_|INTERNAL)?;credencial::guardar(&c,conf,&sub,nuevo)?;
 }
 let token=t.access_token;
 let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();
 if d.accesos.len()>=MAX_SESIONES&&!d.accesos.contains_key(&k){return Err((StatusCode::TOO_MANY_REQUESTS,"Demasiadas sesiones de Drive."));}
 d.accesos.insert(k.clone(),Acceso{token:token.clone(),vence:Instant::now()+Duration::from_secs(t.expires_in.min(3600)-60)});
 Ok((k,token))
}
fn comprobar(a:&Auth,k:&str,r:reqwest::Response)->Result<reqwest::Response,ApiError>{
 if r.status()==reqwest::StatusCode::UNAUTHORIZED{
  a.drive.lock().map_err(|_|INTERNAL)?.accesos.remove(k);return Err(FALLO);
 }
 r.error_for_status().map_err(|_|FALLO)
}
pub(crate) async fn estado(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<EstadoPublico>,ApiError>{
 if a.config.is_none(){return Ok(Json(EstadoPublico{habilitado:false,conectado:false,persistente:false}));}
 sesion(&a,&h)?;
 let conectado=match tomar_token(&a,&h).await{Ok(_)=>true,Err(e) if e==SIN_DRIVE=>false,Err(e)=>return Err(e)};
 let persistente={let c=a.db.lock().map_err(|_|INTERNAL)?;credencial::existe(&c,a.config.as_ref().ok_or(PROHIBIDO)?)?};
 Ok(Json(EstadoPublico{habilitado:true,conectado,persistente}))
}
pub(crate) async fn conectar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Enlace>,ApiError>{
 let k=sesion(&a,&h)?;let conf=a.config.as_ref().ok_or(PROHIBIDO)?;
 let state=aleatorio();let verifier=aleatorio();let nonce=aleatorio();
 let mut url=reqwest::Url::parse("https://accounts.google.com/o/oauth2/v2/auth").map_err(|_|INTERNAL)?;
 url.query_pairs_mut().append_pair("client_id",&conf.id).append_pair("redirect_uri",&format!("{}/auth/drive/callback",conf.origen))
 .append_pair("response_type","code").append_pair("scope",&format!("openid email {SCOPE}"))
 .append_pair("state",&state).append_pair("nonce",&nonce).append_pair("code_challenge",&hash(&verifier))
 .append_pair("code_challenge_method","S256").append_pair("prompt","consent select_account")
 .append_pair("access_type","offline").append_pair("login_hint",&conf.email);
 let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();
 if d.pendientes.len()>=MAX_SESIONES&&!d.pendientes.contains_key(&k){return Err((StatusCode::TOO_MANY_REQUESTS,"Demasiadas conexiones pendientes."));}
 d.pendientes.insert(k,Pendiente{state:hash(&state),verifier,nonce,vence:Instant::now()+Duration::from_secs(600)});
 Ok(Json(Enlace{url:url.to_string()}))
}
async fn autorizar(a:&Auth,h:&HeaderMap,q:Callback)->Result<(),ApiError>{
 let _operacion=a.drive_operacion.lock().await;
 let _credencial=a.drive_credencial.lock().await;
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
 {let db=a.db.lock().map_err(|_|INTERNAL)?;
  if let Some(refresh)=t.refresh_token.as_deref(){credencial::guardar(&db,conf,&identidad.sub,refresh)?;}
  else if credencial::leer(&db,conf)?.is_none(){return Err(SIN_DRIVE);}
 }
 let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.limpiar();d.accesos.clear();
 if d.accesos.len()>=MAX_SESIONES&&!d.accesos.contains_key(&k){return Err((StatusCode::TOO_MANY_REQUESTS,"Demasiadas sesiones de Drive."));}
 d.accesos.insert(k,Acceso{token:t.access_token,vence:Instant::now()+Duration::from_secs(t.expires_in.min(3600)-60)});
 Ok(())
}
pub(crate) async fn callback(Extension(a):Extension<Arc<Auth>>,h:HeaderMap,Query(q):Query<Callback>)->Response{
 let destino=if autorizar(&a,&h,q).await.is_ok(){"/profile?drive=connected"}else{"/profile?drive=error"};
 Redirect::to(destino).into_response()
}
pub(crate) async fn desconectar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<StatusCode,ApiError>{
 let _operacion=a.drive_operacion.lock().await;let _credencial=a.drive_credencial.lock().await;
 sesion(&a,&h)?;
 {let c=a.db.lock().map_err(|_|INTERNAL)?;credencial::borrar(&c)?;}
 let mut d=a.drive.lock().map_err(|_|INTERNAL)?;d.accesos.clear();d.pendientes.clear();Ok(StatusCode::NO_CONTENT)
}
// No se envían nombres de archivo arbitrarios ni se accede al espacio general de Drive.
async fn buscar_tipo(a:&Auth,k:&str,t:&str,filtro:&str,orden:&str,aceptar:impl Fn(&Archivo)->bool)->Result<Option<Archivo>,ApiError>{
 let c=cliente()?;let mut pagina=String::new();
 for _ in 0..20{
  let mut req=c.get("https://www.googleapis.com/drive/v3/files").bearer_auth(t).query(&[
   ("spaces","appDataFolder"),("q",filtro),("fields","nextPageToken,incompleteSearch,files(id,name,createdTime,appProperties)"),
   ("orderBy",orden),("pageSize","100")
  ]);
  if !pagina.is_empty(){req=req.query(&[("pageToken",pagina.as_str())]);}
  let lista:Lista=comprobar(a,k,req.send().await.map_err(|_|FALLO)?)?.json().await.map_err(|_|FALLO)?;
  if lista.incompleta{return Err(FALLO);}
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
// Se inspeccionan todas las partidas, no solo la más reciente por fecha.
// Una búsqueda incompleta o demasiado grande nunca permite escribir ni recuperar.
async fn listar(a:&Auth,k:&str,t:&str)->Result<Vec<Archivo>,ApiError>{
 let c=cliente()?;let mut pagina=String::new();let mut archivos=Vec::new();
 for _ in 0..40{
  let mut req=c.get("https://www.googleapis.com/drive/v3/files").bearer_auth(t).query(&[
   ("spaces","appDataFolder"),("q","(name contains 'skylanders-v1-' or name contains 'skylanders-resolution-v1-')"),
   ("fields","nextPageToken,incompleteSearch,files(id,name,createdTime,appProperties)"),
   ("orderBy","createdTime desc,name desc"),("pageSize","100")
  ]);
  if !pagina.is_empty(){req=req.query(&[("pageToken",pagina.as_str())]);}
  let l:Lista=comprobar(a,k,req.send().await.map_err(|_|FALLO)?)?.json().await.map_err(|_|FALLO)?;
  if l.incompleta{return Err(FALLO);}
  archivos.extend(l.files.into_iter().filter(|f|(nombre_valido(&f.name)||conflictos::es_resolucion(&f.name))&&id_valido(&f.id)));
  match l.siguiente{Some(p) if !p.is_empty()=>pagina=p,_=>return Ok(archivos)}
 }
 Err(FALLO)
}
struct Cadena{punta:Option<Archivo>,ancestros:HashSet<String>}
fn cadena(archivos:&[Archivo])->Result<Cadena,ApiError>{
 let mut por_nombre:HashMap<&str,&Archivo>=HashMap::new();
 let mut padres:HashMap<&str,&str>=HashMap::new();
 let mut hijos:HashMap<&str,&str>=HashMap::new();
 for f in archivos{
  por_nombre.entry(f.name.as_str()).or_insert(f);
  if let Some(p)=f.propiedades.get(PADRE){
   if p==&f.name||!(p==RAIZ||nombre_valido(p)){return Err(DIVERGENCIA);}
   if padres.insert(f.name.as_str(),p.as_str()).is_some_and(|ant|ant!=p.as_str()){return Err(DIVERGENCIA);}
   if hijos.insert(p.as_str(),f.name.as_str()).is_some_and(|ant|ant!=f.name.as_str()){return Err(DIVERGENCIA);}
  }
 }
 // Los SAV anteriores no tienen parentesco. Solo la coincidencia exacta permite vincularlos.
 if padres.is_empty(){return Ok(Cadena{punta:archivos.first().cloned(),ancestros:HashSet::new()});}
 let raices:Vec<&str>=hijos.keys().copied().filter(|p|!padres.contains_key(p)).collect();
 if raices.len()!=1{return Err(DIVERGENCIA);}
 let raiz=raices[0];
 let mut ancestros=HashSet::new();
 if raiz!=RAIZ{
  if !por_nombre.contains_key(raiz){return Err(DIVERGENCIA);}
  ancestros.insert(raiz.to_owned());
  // Una copia antigua sin linaje posterior al ancla puede proceder de otro equipo.
  // Drive devuelve orden de creación descendente; también incluimos empates de fecha.
  let pos=archivos.iter().rposition(|f|f.name==raiz).ok_or(DIVERGENCIA)?;
  let fecha=&archivos[pos].fecha;
  for (idx,f) in archivos.iter().enumerate(){
   if f.name!=raiz&&!padres.contains_key(f.name.as_str())&&(idx<pos||f.fecha==*fecha){return Err(DIVERGENCIA);}
  }
 }else if archivos.iter().any(|f|!padres.contains_key(f.name.as_str())){
  return Err(DIVERGENCIA);
 }
 let mut actual=raiz;let mut vistos=0;
 while let Some(h)=hijos.get(actual){
  if !ancestros.insert((*h).to_owned()){return Err(DIVERGENCIA);}
  actual=*h;vistos+=1;
 }
 if vistos!=padres.len(){return Err(DIVERGENCIA);}
 let punta=por_nombre.get(actual).ok_or(DIVERGENCIA)?;
 Ok(Cadena{punta:Some((**punta).clone()),ancestros})
}
#[derive(Debug,PartialEq,Eq)]
enum Decision{Igual,Subir,Recibir,Conflicto}
fn decidir(local:&str,conocida:Option<&str>,c:&Cadena)->Decision{
 let Some(p)=c.punta.as_ref()else{return if conocida.is_none(){Decision::Subir}else{Decision::Conflicto};};
 if local==p.name{return Decision::Igual;}
 if conocida==Some(p.name.as_str()){return Decision::Subir;}
 if c.ancestros.contains(local)&&conocida.is_none_or(|v|v==local){return Decision::Recibir;}
 Decision::Conflicto
}
async fn descargar(a:&Auth,k:&str,t:&str,f:&Archivo)->Result<Guardado,ApiError>{
 let res=cliente()?.get(format!("https://www.googleapis.com/drive/v3/files/{}",f.id)).bearer_auth(t).query(&[("alt","media")]).send().await.map_err(|_|FALLO)?;
 let mut res=comprobar(a,k,res)?;let mut bytes=Vec::new();
 if res.content_length().is_some_and(|n|n>save::LIMITE as u64){return Err(INVALIDO);}
 while let Some(chunk)=res.chunk().await.map_err(|_|FALLO)?{
  if bytes.len()+chunk.len()>save::LIMITE{return Err(INVALIDO);}
  bytes.extend_from_slice(&chunk);
 }
 let g:Guardado=serde_json::from_slice(&bytes).map_err(|_|INVALIDO)?;
 save::validar(&g)?;
 if nombre(&g)?!=f.name{return Err(INVALIDO);}
 Ok(g)
}
async fn crear_copia(a:&Auth,k:&str,t:&str,n:&str,bytes:Vec<u8>,padre:&str)->Result<Archivo,ApiError>{
 let folder=carpeta(a,k,t).await?;
 let boundary=aleatorio();
 let meta=serde_json::json!({"name":n,"parents":[folder],"mimeType":"application/json","appProperties":{"skyParent":padre}});
 let mut body=format!("--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{meta}\r\n--{boundary}\r\nContent-Type: application/json\r\n\r\n").into_bytes();
 body.extend(bytes);body.extend(format!("\r\n--{boundary}--\r\n").as_bytes());
 let res=cliente()?.post("https://www.googleapis.com/upload/drive/v3/files").bearer_auth(t)
 .query(&[("uploadType","multipart"),("fields","id,name,createdTime,appProperties")])
 .header(reqwest::header::CONTENT_TYPE,format!("multipart/related; boundary={boundary}")).body(body).send().await.map_err(|_|FALLO)?;
 let f:Archivo=comprobar(a,k,res)?.json().await.map_err(|_|FALLO)?;
 if f.name!=n||!id_valido(&f.id)||f.propiedades.get(PADRE).map(String::as_str)!=Some(padre){return Err(FALLO);}
 Ok(f)
}
#[derive(Serialize)]
pub(crate) struct Sincronizacion{accion:&'static str,fecha:String}
fn revision_nombre(n:&str)->Result<&str,ApiError>{n.strip_prefix(PREFIJO).and_then(|s|s.strip_suffix(".sav")).ok_or(INVALIDO)}
fn local_actual(c:&Connection,n:&str)->Result<(),ApiError>{
 if nombre(&save::capturar(c)?)?!=n{return Err(DIVERGENCIA);}Ok(())
}
// Tanto la acción manual como la automática respetan el mismo control de versiones.
async fn sincronizar(a:&Auth,h:&HeaderMap,recibir:bool)->Result<Sincronizacion,ApiError>{
 let _guardia=a.drive_operacion.lock().await;
 let (k,t)=tomar_token(a,h).await?;
 let (n,bytes,conocida)={let c=a.db.lock().map_err(|_|INTERNAL)?;let g=save::capturar(&c)?;save::validar(&g)?;(nombre(&g)?,serde_json::to_vec(&g).map_err(|_|INTERNAL)?,ultima_conocida(&c)?)};
 let originales=listar(a,&k,&t).await?;let archivos=conflictos::activas(a,&k,&t,&originales).await?;let c=cadena(&archivos)?;
 let punta=c.punta.as_ref();
 let decision=decidir(&n,conocida.as_deref(),&c);
 match decision{
  Decision::Conflicto=>Err(DIVERGENCIA),
  Decision::Igual=>{
   let f=punta.ok_or(DIVERGENCIA)?;
   // No se marca como conocido un nombre sin verificar contenido.
   descargar(a,&k,&t,f).await?;
   tomar_token(a,h).await?;
   let db=a.db.lock().map_err(|_|INTERNAL)?;local_actual(&db,&n)?;recordar(&db,&n)?;
   Ok(Sincronizacion{accion:"igual",fecha:f.fecha.clone()})
  }
  Decision::Subir=>{
   if originales.iter().any(|f|f.name==n){return Err(DIVERGENCIA);}
   let padre=punta.map(|f|f.name.as_str()).unwrap_or(RAIZ);
   // Revalida la punta antes de publicar. No hay CAS distribuido: una carrera puede
   // crear dos ramas, pero ninguna se sobrescribe y la próxima lectura las detecta.
   let nueva_lista=listar(a,&k,&t).await?;
   let nueva=cadena(&conflictos::activas(a,&k,&t,&nueva_lista).await?)?;
   if nueva.punta.as_ref().map(|f|f.name.as_str()).unwrap_or(RAIZ)!=padre{return Err(DIVERGENCIA);}
   tomar_token(a,h).await?;
   {let db=a.db.lock().map_err(|_|INTERNAL)?;local_actual(&db,&n)?;}
   let f=crear_copia(a,&k,&t,&n,bytes,padre).await?;
   let nueva_lista=listar(a,&k,&t).await?;
   let nueva=cadena(&conflictos::activas(a,&k,&t,&nueva_lista).await?)?;
   if nueva.punta.as_ref().map(|f|f.name.as_str())!=Some(n.as_str()){return Err(DIVERGENCIA);}
   tomar_token(a,h).await?;
   {let db=a.db.lock().map_err(|_|INTERNAL)?;recordar(&db,&n)?;}
   Ok(Sincronizacion{accion:"subida",fecha:f.fecha})
  }
  Decision::Recibir=>{
   if !recibir{return Err(DIVERGENCIA);}
   let f=punta.ok_or(DIVERGENCIA)?;let g=descargar(a,&k,&t,f).await?;
   let nueva_lista=listar(a,&k,&t).await?;
   let nueva=cadena(&conflictos::activas(a,&k,&t,&nueva_lista).await?)?;
   if nueva.punta.as_ref().map(|x|x.name.as_str())!=Some(f.name.as_str()){return Err(DIVERGENCIA);}
   tomar_token(a,h).await?;
   let mut db=a.db.lock().map_err(|_|INTERNAL)?;
   local_actual(&db,&n)?;
   save::recibir_drive(&mut db,g,revision_nombre(&n)?,revision_nombre(&f.name)?,MARCADOR,&f.name)
    .map_err(|e|if e.0==StatusCode::CONFLICT{DIVERGENCIA}else{e})?;
   Ok(Sincronizacion{accion:"descarga",fecha:f.fecha.clone()})
  }
 }
}
pub(crate) async fn subir(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Resultado>,ApiError>{
 let r=sincronizar(&a,&h,false).await?;Ok(Json(Resultado{creado:r.accion=="subida",fecha:r.fecha}))
}
pub(crate) async fn automatico(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Resultado>,ApiError>{
 subir(Extension(a),h).await
}
pub(crate) async fn sync(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Sincronizacion>,ApiError>{
 Ok(Json(sincronizar(&a,&h,true).await?))
}
pub(crate) async fn ultima(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Guardado>,ApiError>{
 let _operacion=a.drive_operacion.lock().await;
 let (k,t)=tomar_token(&a,&h).await?;
 // Descarga explícita del respaldo más reciente, incluso si hay ramas divergentes.
 let lista=listar(&a,&k,&t).await?;
 let f=match conflictos::activas(&a,&k,&t,&lista).await.and_then(|v|cadena(&v)){
  Ok(c)=>c.punta.ok_or(NO_COPIA)?,Err(e) if e==DIVERGENCIA=>lista.into_iter().find(|f|nombre_valido(&f.name)).ok_or(NO_COPIA)?,Err(e)=>return Err(e)
 };
 Ok(Json(descargar(&a,&k,&t,&f).await?))
}
#[cfg(test)]
mod pruebas{
 use super::*;
 #[test]fn permisos_minimos(){
  assert!(permiso(&format!("openid email {SCOPE}")));
  assert!(!permiso("openid email"));
  assert!(!permiso(&format!("{SCOPE} https://www.googleapis.com/auth/drive")));
 }
 fn archivo(c:char,p:Option<&str>)->Archivo{
  let name=format!("{PREFIJO}{}.sav",c.to_string().repeat(64));
  Archivo{id:c.to_string(),name,fecha:format!("2026-12-14T00:00:0{}Z",c as u32%10),propiedades:p.map(|s|HashMap::from([(PADRE.into(),s.into())])).unwrap_or_default()}
 }
 #[test]fn decisiones_sin_perder_cambios(){
  let a=archivo('a',None);let b=archivo('b',Some(&a.name));let c=archivo('c',Some(&b.name));
  let cadena=cadena(&[c.clone(),b.clone(),a.clone()]).unwrap();
  assert_eq!(decidir(&a.name,Some(&a.name),&cadena),Decision::Recibir);
  assert_eq!(decidir(&a.name,None,&cadena),Decision::Recibir);
  assert_eq!(decidir(&a.name,Some(&b.name),&cadena),Decision::Conflicto);
  assert_eq!(decidir(&c.name,None,&cadena),Decision::Igual);
  assert_eq!(decidir("local",Some(&c.name),&cadena),Decision::Subir);
  assert_eq!(decidir("local",Some(&a.name),&cadena),Decision::Conflicto);
  assert_eq!(decidir("local",None,&cadena),Decision::Conflicto);
 }
 #[test]fn detecta_ramas_y_legado(){
  let a=archivo('a',None);let b=archivo('b',Some(&a.name));let c=archivo('c',Some(&a.name));
  assert!(cadena(&[c,b.clone(),a.clone()]).is_err());
  let legado=archivo('d',None);
  assert!(cadena(&[legado.clone(),b,a.clone()]).is_err());
  let solo=cadena(&[legado.clone(),a.clone()]).unwrap();
  assert_eq!(decidir(&a.name,Some(&a.name),&solo),Decision::Conflicto);
  assert_eq!(decidir(&legado.name,None,&solo),Decision::Igual);
  let vacia=cadena(&[]).unwrap();
  assert_eq!(decidir(&a.name,None,&vacia),Decision::Subir);
  assert_eq!(decidir(&a.name,Some(&a.name),&vacia),Decision::Conflicto);
 }
 #[test]fn raices_duplicados_y_padre_ausente(){
  let a=archivo('a',Some(RAIZ));let b=archivo('b',Some(&a.name));
  assert!(cadena(&[b.clone(),b.clone(),a.clone()]).is_ok());
  assert!(cadena(&[b.clone()]).is_err());
  assert!(cadena(&[b,archivo('c',Some(RAIZ)),a]).is_err());
 }
 #[test]fn formatos(){assert!(nombre_valido(&format!("{PREFIJO}{}.sav","a".repeat(64))));assert!(!nombre_valido("otro.sav"));assert!(!id_valido("../x"));}
 #[test]fn desconexion_y_expiracion(){
  let mut d=Estado::default();let ahora=Instant::now();
  d.accesos.insert("a".into(),Acceso{token:"prueba".into(),vence:ahora});
  d.accesos.insert("b".into(),Acceso{token:"prueba".into(),vence:ahora+Duration::from_secs(60)});
  d.limpiar();assert!(!d.accesos.contains_key("a"));d.quitar("b");assert!(d.accesos.is_empty());
 }
}
