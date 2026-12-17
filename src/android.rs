//! Puente privado JNI. No abre sockets ni utiliza las rutas OAuth de escritorio.
use super::*;
use axum::{body::{Body,to_bytes},http::{Request,Method},routing::post};
use jni::{JNIEnv,objects::{JClass,JString,JByteArray},sys::{jbyteArray,jboolean,JNI_TRUE,JNI_FALSE}};
use std::sync::OnceLock;
use tower::ServiceExt;
const MAX:usize=save::LIMITE;
struct Motor{rt:tokio::runtime::Runtime,router:Router}
static MOTOR:OnceLock<Motor>=OnceLock::new();

fn preparar(dir:&str,bytes:&[u8])->Result<Motor,Box<dyn std::error::Error>>{
 if bytes.len()>MAX{return Err(std::io::Error::other("Catálogo demasiado grande").into());}
 let data=PathBuf::from(dir);
 std::fs::create_dir_all(&data)?;
 let mut c=Connection::open(data.join("collection.db"))?;
 schema(&c)?;save::esquema(&c)?;
 let items:Vec<Item>=serde_json::from_slice(bytes)?;
 if items.is_empty(){return Err(std::io::Error::other("Catálogo vacío").into());}
 seed(&mut c,&items).map_err(|e|std::io::Error::other(e.1))?;
 catalog::expand(&mut c).map_err(|e|std::io::Error::other(e.1))?;
 drive_sync::semilla(&c,&items).map_err(|e|std::io::Error::other(e.1))?;
 let db=Arc::new(Mutex::new(c));
 let router=Router::new()
  .route("/api/items",get(list).post(add))
  .route("/api/items/{id}",put(update).delete(remove))
  .route("/api/items/{id}/movements",post(movimiento).get(historial_articulo))
  .route("/api/history",get(history)).route("/api/backup",get(backup))
  .route("/api/save",get(save::exportar))
  .route("/api/save/preview",post(save::previsualizar).layer(axum::extract::DefaultBodyLimit::max(MAX)))
  .route("/api/save/restore",post(save::importar).layer(axum::extract::DefaultBodyLimit::max(MAX)))
  .route("/api/save/previous",get(save::anterior))
  .route("/api/save/verify-drive",post(verificar_partida).layer(axum::extract::DefaultBodyLimit::max(MAX)))
  .route("/api/android-sync/audit",post(drive_sync::auditar).layer(axum::extract::DefaultBodyLimit::max(MAX)))
  .route("/api/android-sync/turn-sync",post(turn_sync::nativo).layer(axum::extract::DefaultBodyLimit::max(16384)))
  .route("/api/android-sync/monitor-plan",post(monitor::plan_nativo).layer(axum::extract::DefaultBodyLimit::max(MAX)))
  .route("/api/android-sync/monitor-verify",post(monitor::verificar_nativo).layer(axum::extract::DefaultBodyLimit::max(MAX)))
  .route("/api/profile",get(||async{Json(serde_json::json!({"modo":"local","nombre":"Colección en este dispositivo","email":null}))}))
  .route("/api/drive/status",get(||async{Json(serde_json::json!({"habilitado":false,"conectado":false,"persistente":false}))}))
  .with_state(db);
 Ok(Motor{rt:tokio::runtime::Builder::new_multi_thread().enable_all().build()?,router})
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct PartidaRemota{nombre:String,guardado:save::Guardado}
async fn verificar_partida(Json(p):Json<PartidaRemota>)->Result<StatusCode,ApiError>{
 save::validar(&p.guardado)?;
 if p.nombre!=format!("skylanders-v1-{}.sav",save::revision(&p.guardado)?){
  return Err((StatusCode::BAD_REQUEST,"La revisión de la partida no coincide."));
 }
 Ok(StatusCode::NO_CONTENT)
}
fn respuesta(status:u16,body:&str)->Vec<u8>{
 serde_json::to_vec(&serde_json::json!({"status":status,"body":body})).unwrap_or_else(|_|b"{\"status\":500,\"body\":\"Error interno\"}".to_vec())
}
fn solicitar(method:&str,path:&str,body:Vec<u8>)->Vec<u8>{
 if body.len()>MAX||path.len()>250||!path.starts_with("/api/")||!path.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'/'|b'-')){return respuesta(400,"Solicitud inválida.");}
 if !matches!(method,"GET"|"POST"|"PUT"|"DELETE"){return respuesta(405,"Método no permitido.");}
 let Some(m)=MOTOR.get()else{return respuesta(503,"Colección no disponible.");};
 let Ok(method)=Method::from_bytes(method.as_bytes())else{return respuesta(400,"Método inválido.");};
 let Ok(req)=Request::builder().method(method).uri(path).header("content-type","application/json").body(Body::from(body))else{return respuesta(400,"Solicitud inválida.");};
 m.rt.block_on(async{
  match m.router.clone().oneshot(req).await{
   Ok(r)=>{let status=r.status().as_u16();match to_bytes(r.into_body(),MAX*2).await{
    Ok(b)=>respuesta(status,&String::from_utf8_lossy(&b)),Err(_)=>respuesta(500,"Respuesta demasiado grande.")
   }},
   Err(_)=>respuesta(500,"Error interno.")
  }
 })
}
#[no_mangle]
pub extern "system" fn Java_mx_adolfogu_skylanders_NativeCore_iniciar(mut env:JNIEnv,_:JClass,dir:JString,seed:JByteArray)->jboolean{
 let ok=std::panic::catch_unwind(std::panic::AssertUnwindSafe(||{
  if MOTOR.get().is_some(){return true;}
  let Ok(dir)=env.get_string(&dir).map(String::from)else{return false;};
  let Ok(bytes)=env.convert_byte_array(&seed)else{return false;};
  match preparar(&dir,&bytes){Ok(m)=>MOTOR.set(m).is_ok()||MOTOR.get().is_some(),Err(_)=>false}
 })).unwrap_or(false);
 if ok{JNI_TRUE}else{JNI_FALSE}
}
#[no_mangle]
pub extern "system" fn Java_mx_adolfogu_skylanders_NativeCore_solicitar(mut env:JNIEnv,_:JClass,method:JString,path:JString,body:JByteArray)->jbyteArray{
 let result=std::panic::catch_unwind(std::panic::AssertUnwindSafe(||{
  let Ok(method)=env.get_string(&method).map(String::from)else{return respuesta(400,"Solicitud inválida.");};
  let Ok(path)=env.get_string(&path).map(String::from)else{return respuesta(400,"Solicitud inválida.");};
  let Ok(body)=env.convert_byte_array(&body)else{return respuesta(400,"Solicitud inválida.");};
  solicitar(&method,&path,body)
 })).unwrap_or_else(|_|respuesta(500,"Error interno."));
 env.byte_array_from_slice(&result).map(|v|v.into_raw()).unwrap_or(std::ptr::null_mut())
}
