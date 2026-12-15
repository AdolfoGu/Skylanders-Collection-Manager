pub(super) mod drive;
use super::{Db,ApiError,INTERNAL};
use axum::{extract::{Query,Request,State},Extension,Json,http::{header,HeaderMap,HeaderValue,Method,StatusCode},middleware::Next,response::{Html,IntoResponse,Redirect,Response}};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD,Engine};
use rand::{rngs::OsRng,RngCore};
use sha2::{Digest,Sha256};
use rusqlite::{params,Connection,OptionalExtension};
use serde::{Deserialize,Serialize};
use std::{sync::Arc,time::Duration};

const SESION:&str="sky_session";
const ESTADO:&str="sky_oauth";
const NO_AUTORIZADO:ApiError=(StatusCode::UNAUTHORIZED,"Inicia sesión.");
const PROHIBIDO:ApiError=(StatusCode::FORBIDDEN,"Acceso no autorizado.");
const GOOGLE_ERROR:ApiError=(StatusCode::BAD_GATEWAY,"No se pudo validar la identidad con Google.");
const CALLBACK_ERROR:ApiError=(StatusCode::BAD_REQUEST,"Inicio de sesión inválido o caducado. Regresa a /login e inténtalo de nuevo.");
const SEGUNDOS_SESION:i64=7*24*60*60;

#[derive(Clone)]
struct Config {id:String,secreto:String,origen:String,email:String,seguro:bool}
pub(super) struct Auth {db:Db,config:Option<Config>,drive:std::sync::Mutex<drive::Estado>,drive_operacion:tokio::sync::Mutex<()>,drive_credencial:tokio::sync::Mutex<()>}
#[derive(Clone,Debug,Serialize)]
pub(super) struct Perfil {modo:&'static str,nombre:String,email:String}
#[derive(Deserialize)]
struct Claims {sub:String,email:String,email_verified:bool,nonce:String,name:Option<String>,azp:Option<String>}
#[derive(Deserialize)]
struct Token {id_token:String}
#[derive(Deserialize)]
struct Jwks {keys:Vec<Jwk>}
#[derive(Deserialize)]
struct Jwk {kid:String,kty:String,n:String,e:String}
#[derive(Deserialize)]
pub(super) struct Callback {code:Option<String>,state:Option<String>}

fn esquema(c:&Connection)->rusqlite::Result<()>{
    c.execute_batch("CREATE TABLE IF NOT EXISTS auth_owner (
       singleton INTEGER PRIMARY KEY CHECK(singleton=1),sub TEXT NOT NULL,email TEXT NOT NULL,nombre TEXT NOT NULL);
       CREATE TABLE IF NOT EXISTS auth_pending (
       token_hash TEXT PRIMARY KEY,verifier TEXT NOT NULL,nonce TEXT NOT NULL,expires INTEGER NOT NULL);
       CREATE TABLE IF NOT EXISTS auth_sessions (
       token_hash TEXT PRIMARY KEY,sub TEXT NOT NULL,expires INTEGER NOT NULL);
       CREATE TABLE IF NOT EXISTS auth_drive (singleton INTEGER PRIMARY KEY CHECK(singleton=1),sub TEXT NOT NULL,cliente TEXT NOT NULL,cifrado TEXT NOT NULL);")
}
fn aleatorio()->String{let mut b=[0u8;32];OsRng.fill_bytes(&mut b);URL_SAFE_NO_PAD.encode(b)}
fn hash(s:&str)->String{URL_SAFE_NO_PAD.encode(Sha256::digest(s.as_bytes()))}
fn token_valido(s:&str)->bool{s.len()==43&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-')}
fn origen(s:&str)->Result<(String,bool),String>{
    let u=reqwest::Url::parse(s).map_err(|_|"PUBLIC_ORIGIN inválido")?;
    let seguro=u.scheme()=="https";
    if (!seguro&&!(u.scheme()=="http"&&u.host_str()==Some("localhost")))||u.host_str().is_none()||
        !u.username().is_empty()||u.password().is_some()||u.path()!="/"||u.query().is_some()||u.fragment().is_some(){
        return Err("Usa HTTPS o http://localhost:8080 para desarrollo.".into());
    }
    Ok((u.origin().ascii_serialization(),seguro))
}
impl Auth {
    pub(super) fn iniciar(db:Db)->Result<Arc<Self>,Box<dyn std::error::Error>>{
        let modo=std::env::var("AUTH_MODE").unwrap_or_else(|_|"local".into());
        let config=match modo.as_str(){
            "local"=>None,
            "google"=>{
                let campo=|k:&str|->Result<String,std::io::Error>{
                    std::env::var(k).ok().map(|s|s.trim().to_owned()).filter(|s|!s.is_empty())
                    .ok_or_else(||std::io::Error::other(format!("Falta configurar {k}")))
                };
                let (origen,seguro)=origen(&campo("PUBLIC_ORIGIN")?).map_err(std::io::Error::other)?;
                let email=campo("GOOGLE_OWNER_EMAIL")?.to_ascii_lowercase();
                if !email.contains('@')||email.contains(char::is_whitespace){return Err(std::io::Error::other("GOOGLE_OWNER_EMAIL inválido").into());}
                Some(Config{id:campo("GOOGLE_CLIENT_ID")?,secreto:campo("GOOGLE_CLIENT_SECRET")?,origen,email,seguro})
            },
            _=>return Err(std::io::Error::other("AUTH_MODE debe ser local o google").into())
        };
        {
            let c=db.lock().map_err(|_|std::io::Error::other("SQLite no disponible"))?;
            esquema(&c)?;
            let requerido:bool=c.query_row("SELECT EXISTS(SELECT 1 FROM metadata WHERE key='google_required') OR EXISTS(SELECT 1 FROM auth_owner)",[],|r|r.get(0))?;
            if requerido&&config.is_none(){return Err(std::io::Error::other("Esta colección requiere Google. Restaura la configuración de autenticación.").into());}
            if let Some(conf)=&config {
                let email:Option<String>=c.query_row("SELECT email FROM auth_owner WHERE singleton=1",[],|r|r.get(0)).optional()?;
                if email.as_ref().is_some_and(|e|e!=&conf.email){return Err(std::io::Error::other("La colección ya está vinculada a otra identidad.").into());}
                c.execute("INSERT OR IGNORE INTO metadata(key,value) VALUES('google_required','1')",[])?;
            }
        }
        Ok(Arc::new(Self{db,config,drive:Default::default(),drive_operacion:Default::default(),drive_credencial:Default::default()}))
    }
    fn sesion(&self,h:&HeaderMap)->Result<Option<Perfil>,ApiError>{
        let Some(conf)=&self.config else{return Ok(Some(Perfil{modo:"local",nombre:"Colección local".into(),email:String::new()}));};
        let Some(t)=cookie(h,SESION)else{return Ok(None)};
        let c=self.db.lock().map_err(|_|INTERNAL)?;
        perfil_sesion(&c,&t,&conf.email)
    }
}
fn cookie(h:&HeaderMap,nombre:&str)->Option<String>{
    let mut encontrado=None;
    for val in h.get_all(header::COOKIE).iter(){
        for p in val.to_str().ok()?.split(';'){
            if let Some((k,v))=p.trim().split_once('='){
                if k==nombre{
                    if encontrado.is_some()||!token_valido(v){return None;}
                    encontrado=Some(v.to_owned());
                }
            }
        }
    }
    encontrado
}
fn poner_cookie(r:&mut Response,nombre:&str,v:&str,seguro:bool,edad:i64){
    let s=format!("{nombre}={v}; Path=/; HttpOnly; SameSite=Lax; Max-Age={edad}{}",if seguro{"; Secure"}else{""});
    if let Ok(h)=HeaderValue::from_str(&s){r.headers_mut().append(header::SET_COOKIE,h);}
}
fn perfil_sesion(c:&Connection,t:&str,email:&str)->Result<Option<Perfil>,ApiError>{
    c.query_row("SELECT o.nombre,o.email FROM auth_sessions s JOIN auth_owner o ON s.sub=o.sub
        WHERE s.token_hash=?1 AND s.expires>unixepoch() AND o.email=?2",params![hash(t),email],
        |r|Ok(Perfil{modo:"google",nombre:r.get(0)?,email:r.get(1)?})).optional().map_err(|_|INTERNAL)
}
fn identidad_permitida(c:&Claims,conf:&Config,nonce:&str)->bool{
    c.email_verified&&c.email.eq_ignore_ascii_case(&conf.email)&&!c.sub.is_empty()&&c.sub.len()<=255&&
    c.nonce==nonce&&c.azp.as_ref().is_none_or(|v|v==&conf.id)
}
fn vincular(c:&Connection,p:&Claims,conf:&Config)->Result<(),ApiError>{
    let anterior:Option<String>=c.query_row("SELECT sub FROM auth_owner WHERE singleton=1",[],|r|r.get(0)).optional().map_err(|_|INTERNAL)?;
    if anterior.as_ref().is_some_and(|s|s!=&p.sub){return Err(PROHIBIDO);}
    let nombre:String=p.name.as_deref().unwrap_or(&conf.email).chars().take(200).collect();
    c.execute("INSERT INTO auth_owner(singleton,sub,email,nombre) VALUES(1,?1,?2,?3)
        ON CONFLICT(singleton) DO UPDATE SET nombre=excluded.nombre,email=excluded.email",
        params![p.sub,conf.email,nombre]).map_err(|_|INTERNAL)?;
    Ok(())
}
fn consumir(c:&mut Connection,state:&str)->Result<(String,String),ApiError>{
    let tx=c.transaction().map_err(|_|INTERNAL)?;
    let datos=tx.query_row("SELECT verifier,nonce FROM auth_pending WHERE token_hash=?1 AND expires>unixepoch()",[hash(state)],|r|Ok((r.get(0)?,r.get(1)?))).optional().map_err(|_|INTERNAL)?;
    tx.execute("DELETE FROM auth_pending WHERE token_hash=?1 OR expires<=unixepoch()",[hash(state)]).map_err(|_|INTERNAL)?;
    tx.commit().map_err(|_|INTERNAL)?;
    datos.ok_or(CALLBACK_ERROR)
}
// La protección cubre API, imágenes, respaldos y archivos estáticos.
pub(super) async fn guardia(State(a):State<Arc<Auth>>,req:Request,next:Next)->Response{
    let mut r=if let Some(conf)=&a.config{
        let path=req.uri().path();
        let publico=req.method()==Method::GET&&matches!(path,"/login"|"/login.css"|"/theme.js"|"/auth/google"|"/auth/google/callback"|"/api/health");
        if publico{next.run(req).await}
        else{
            match a.sesion(req.headers()){
                Ok(Some(_))=>{
                    let lectura=matches!(*req.method(),Method::GET|Method::HEAD);
                    if !lectura&&req.headers().get(header::ORIGIN).and_then(|v|v.to_str().ok())!=Some(conf.origen.as_str()){
                        PROHIBIDO.into_response()
                    }else{next.run(req).await}
                }
                Ok(None)=>{
                    if req.method()==Method::GET&&matches!(path,"/"|"/index.html"|"/profile"){Redirect::to("/login").into_response()}
                    else{NO_AUTORIZADO.into_response()}
                }
                Err(e)=>e.into_response()
            }
        }
    }else{next.run(req).await};
    r.headers_mut().insert(header::CACHE_CONTROL,HeaderValue::from_static("no-store"));
    r.headers_mut().insert(header::REFERRER_POLICY,HeaderValue::from_static("no-referrer"));
    r
}
pub(super) async fn login(Extension(a):Extension<Arc<Auth>>)->Response{
    if a.config.is_none(){return Redirect::to("/").into_response();}
    Html(include_str!("../web/login.html")).into_response()
}
pub(super) async fn perfil(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Perfil>,ApiError>{
    Ok(Json(a.sesion(&h)?.ok_or(NO_AUTORIZADO)?))
}
pub(super) async fn iniciar_google(Extension(a):Extension<Arc<Auth>>)->Result<Response,ApiError>{
    let Some(conf)=&a.config else{return Ok(Redirect::to("/").into_response());};
    let state=aleatorio();let verifier=aleatorio();let nonce=aleatorio();
    {
        let c=a.db.lock().map_err(|_|INTERNAL)?;
        c.execute("DELETE FROM auth_pending WHERE expires<=unixepoch()",[]).map_err(|_|INTERNAL)?;
        let count:i64=c.query_row("SELECT COUNT(*) FROM auth_pending",[],|r|r.get(0)).map_err(|_|INTERNAL)?;
        if count>=100{return Err((StatusCode::TOO_MANY_REQUESTS,"Demasiados intentos pendientes. Intenta de nuevo más tarde."));}
        c.execute("INSERT INTO auth_pending VALUES(?1,?2,?3,unixepoch()+600)",params![hash(&state),verifier,nonce]).map_err(|_|INTERNAL)?;
    }
    let mut url=reqwest::Url::parse("https://accounts.google.com/o/oauth2/v2/auth").map_err(|_|INTERNAL)?;
    url.query_pairs_mut().append_pair("client_id",&conf.id).append_pair("redirect_uri",&format!("{}/auth/google/callback",conf.origen))
        .append_pair("response_type","code").append_pair("scope","openid email profile").append_pair("state",&state)
        .append_pair("nonce",&nonce).append_pair("code_challenge",&hash(&verifier)).append_pair("code_challenge_method","S256")
        .append_pair("prompt","select_account");
    let mut r=Redirect::to(url.as_str()).into_response();poner_cookie(&mut r,ESTADO,&state,conf.seguro,600);Ok(r)
}
async fn validar_google(conf:&Config,code:&str,verifier:&str)->Result<Claims,ApiError>{
    let client=reqwest::Client::builder().timeout(Duration::from_secs(15)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|GOOGLE_ERROR)?;
    let token:Token=client.post("https://oauth2.googleapis.com/token").form(&[
        ("client_id",conf.id.as_str()),("client_secret",conf.secreto.as_str()),("code",code),
        ("grant_type","authorization_code"),("redirect_uri",&format!("{}/auth/google/callback",conf.origen)),("code_verifier",verifier)
    ]).send().await.map_err(|_|GOOGLE_ERROR)?.error_for_status().map_err(|_|GOOGLE_ERROR)?.json().await.map_err(|_|GOOGLE_ERROR)?;
    verificar_id_token(conf,&client,&token.id_token).await
}
async fn verificar_id_token(conf:&Config,client:&reqwest::Client,id_token:&str)->Result<Claims,ApiError>{
    use jsonwebtoken::{Algorithm,DecodingKey,Validation,decode,decode_header};
    let h=decode_header(id_token).map_err(|_|GOOGLE_ERROR)?;
    if h.alg!=Algorithm::RS256{return Err(GOOGLE_ERROR);}
    let kid=h.kid.ok_or(GOOGLE_ERROR)?;
    let jwks:Jwks=client.get("https://www.googleapis.com/oauth2/v3/certs").send().await.map_err(|_|GOOGLE_ERROR)?.error_for_status().map_err(|_|GOOGLE_ERROR)?.json().await.map_err(|_|GOOGLE_ERROR)?;
    let k=jwks.keys.iter().find(|k|k.kid==kid&&k.kty=="RSA").ok_or(GOOGLE_ERROR)?;
    let key=DecodingKey::from_rsa_components(&k.n,&k.e).map_err(|_|GOOGLE_ERROR)?;
    let mut v=Validation::new(Algorithm::RS256);
    v.set_audience(&[&conf.id]);v.set_issuer(&["https://accounts.google.com","accounts.google.com"]);
    v.set_required_spec_claims(&["exp","iss","aud","sub"]);
    Ok(decode::<Claims>(id_token,&key,&v).map_err(|_|GOOGLE_ERROR)?.claims)
}
pub(super) async fn callback(Extension(a):Extension<Arc<Auth>>,h:HeaderMap,Query(q):Query<Callback>)->Result<Response,ApiError>{
    let conf=a.config.as_ref().ok_or(PROHIBIDO)?;
    let state=q.state.filter(|s|token_valido(s)).ok_or(CALLBACK_ERROR)?;
    let code=q.code.filter(|s|!s.is_empty()&&s.len()<4096).ok_or(CALLBACK_ERROR)?;
    if cookie(&h,ESTADO).as_deref()!=Some(state.as_str()){return Err(CALLBACK_ERROR);}
    let (verifier,nonce)={let mut c=a.db.lock().map_err(|_|INTERNAL)?;consumir(&mut c,&state)?};
    let p=validar_google(conf,&code,&verifier).await?;
    if !identidad_permitida(&p,conf,&nonce){return Err(PROHIBIDO);}
    let t=aleatorio();
    {
        let mut c=a.db.lock().map_err(|_|INTERNAL)?;let tx=c.transaction().map_err(|_|INTERNAL)?;
        vincular(&tx,&p,conf)?;
        tx.execute("DELETE FROM auth_sessions WHERE expires<=unixepoch()",[]).map_err(|_|INTERNAL)?;
        if let Some(prev)=cookie(&h,SESION){tx.execute("DELETE FROM auth_sessions WHERE token_hash=?1",[hash(&prev)]).map_err(|_|INTERNAL)?;}
        tx.execute("INSERT INTO auth_sessions VALUES(?1,?2,unixepoch()+?3)",params![hash(&t),p.sub,SEGUNDOS_SESION]).map_err(|_|INTERNAL)?;
        tx.commit().map_err(|_|INTERNAL)?;
    }
    let mut r=Redirect::to("/").into_response();
    poner_cookie(&mut r,ESTADO,"",conf.seguro,0);poner_cookie(&mut r,SESION,&t,conf.seguro,SEGUNDOS_SESION);Ok(r)
}
pub(super) async fn cerrar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Response,ApiError>{
    let Some(conf)=&a.config else{return Ok(StatusCode::NO_CONTENT.into_response());};
    if let Some(t)=cookie(&h,SESION){let _credencial=a.drive_credencial.lock().await;let clave=hash(&t);{let c=a.db.lock().map_err(|_|INTERNAL)?;c.execute("DELETE FROM auth_sessions WHERE token_hash=?1",[&clave]).map_err(|_|INTERNAL)?;}a.drive.lock().map_err(|_|INTERNAL)?.quitar(&clave);}
    let mut r=StatusCode::NO_CONTENT.into_response();poner_cookie(&mut r,SESION,"",conf.seguro,0);Ok(r)
}
#[cfg(test)]
mod pruebas{
 use super::*;
 fn conf()->Config{Config{id:"client".into(),secreto:"test".into(),origen:"http://localhost:8080".into(),email:"owner@gmail.com".into(),seguro:false}}
 fn claims()->Claims{Claims{sub:"google-sub".into(),email:"owner@gmail.com".into(),email_verified:true,nonce:"nonce".into(),name:Some("Coleccionista".into()),azp:Some("client".into())}}
 #[test]fn origen_seguro(){assert!(origen("https://coleccion.example").unwrap().1);assert!(!origen("http://localhost:8080").unwrap().1);for s in ["http://evil.example","https://example.com/path","https://user@example.com","https://example.com?x=1"]{assert!(origen(s).is_err());}}
 #[test]fn identidad_y_vinculo(){
    let c=Connection::open_in_memory().unwrap();esquema(&c).unwrap();let mut p=claims();let conf=conf();
    assert!(identidad_permitida(&p,&conf,"nonce"));assert!(!identidad_permitida(&p,&conf,"otro"));
    p.email_verified=false;assert!(!identidad_permitida(&p,&conf,"nonce"));p.email_verified=true;
    vincular(&c,&p,&conf).unwrap();p.sub="otra-cuenta".into();assert_eq!(vincular(&c,&p,&conf).unwrap_err().0,StatusCode::FORBIDDEN);
 }
 #[test]fn estado_un_solo_uso_y_sesion(){
    let mut c=Connection::open_in_memory().unwrap();esquema(&c).unwrap();
    let t=aleatorio();assert!(token_valido(&t));
    c.execute("INSERT INTO auth_pending VALUES(?1,'verifier','nonce',unixepoch()+60)",[hash(&t)]).unwrap();
    assert_eq!(consumir(&mut c,&t).unwrap(),("verifier".into(),"nonce".into()));assert!(consumir(&mut c,&t).is_err());
    let conf=conf();vincular(&c,&claims(),&conf).unwrap();
    c.execute("INSERT INTO auth_sessions VALUES(?1,'google-sub',unixepoch()+60)",[hash(&t)]).unwrap();
    assert!(perfil_sesion(&c,&t,&conf.email).unwrap().is_some());assert!(perfil_sesion(&c,&t,"other@gmail.com").unwrap().is_none());
    c.execute("UPDATE auth_sessions SET expires=0",[]).unwrap();assert!(perfil_sesion(&c,&t,&conf.email).unwrap().is_none());
 }
 #[tokio::test]async fn protege_rutas_y_csrf(){
    use axum::{Router,routing::get,body::Body,middleware};use tower::ServiceExt;
    let c=Connection::open_in_memory().unwrap();esquema(&c).unwrap();let conf=conf();vincular(&c,&claims(),&conf).unwrap();
    let t=aleatorio();c.execute("INSERT INTO auth_sessions VALUES(?1,'google-sub',unixepoch()+60)",[hash(&t)]).unwrap();
    let a=Arc::new(Auth{db:Arc::new(std::sync::Mutex::new(c)),config:Some(conf),drive:Default::default(),drive_operacion:Default::default(),drive_credencial:Default::default()});
    let app=Router::new().route("/api/items",get(||async{"privado"}).post(||async{"guardado"}))
      .route("/api/backup",get(||async{"privado"})).route("/api/save",get(||async{"privado"})).route("/api/save/preview",axum::routing::post(||async{"privado"})).route("/api/save/restore",axum::routing::post(||async{"privado"})).route("/api/drive/sync",axum::routing::post(||async{"privado"})).route("/api/drive/conflicts",get(||async{"privado"})).route("/api/drive/conflicts/compare",axum::routing::post(||async{"privado"})).route("/api/drive/conflicts/resolve",axum::routing::post(||async{"privado"})).route("/api/save/previous",get(||async{"privado"})).route("/images/{id}",get(||async{"privado"}))
      .route("/",get(||async{"privado"})).layer(middleware::from_fn_with_state(a,guardia));
    for path in ["/api/items","/api/backup","/api/save","/api/save/previous","/api/drive/conflicts","/images/1"]{
      let r=app.clone().oneshot(Request::builder().uri(path).body(Body::empty()).unwrap()).await.unwrap();assert_eq!(r.status(),StatusCode::UNAUTHORIZED);
    }
    let r=app.clone().oneshot(Request::builder().uri("/").body(Body::empty()).unwrap()).await.unwrap();assert_eq!(r.status(),StatusCode::SEE_OTHER);
    let cookie=format!("{SESION}={t}");
    let r=app.clone().oneshot(Request::builder().uri("/api/items").header(header::COOKIE,&cookie).body(Body::empty()).unwrap()).await.unwrap();assert_eq!(r.status(),StatusCode::OK);
    for path in ["/api/save/preview","/api/save/restore","/api/drive/sync","/api/drive/conflicts/compare","/api/drive/conflicts/resolve"]{
      let r=app.clone().oneshot(Request::builder().method(Method::POST).uri(path).body(Body::empty()).unwrap()).await.unwrap();assert_eq!(r.status(),StatusCode::UNAUTHORIZED);
      let r=app.clone().oneshot(Request::builder().method(Method::POST).uri(path).header(header::COOKIE,&cookie).header(header::ORIGIN,"https://evil.example").body(Body::empty()).unwrap()).await.unwrap();assert_eq!(r.status(),StatusCode::FORBIDDEN);
    }
    for origin in ["https://evil.example","http://localhost:8080"]{
      let r=app.clone().oneshot(Request::builder().method(Method::POST).uri("/api/items").header(header::COOKIE,&cookie).header(header::ORIGIN,origin).body(Body::empty()).unwrap()).await.unwrap();
      assert_eq!(r.status(),if origin.starts_with("http:"){StatusCode::OK}else{StatusCode::FORBIDDEN});
    }
 }
}
