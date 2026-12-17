//! Prueba sintética aislada; no habilita escrituras de SAV.
use super::*;
use crate::three_saves::{self,Auditoria,Entrada};
const API:&str="https://www.googleapis.com/drive/v3/files";
const UPLOAD:&str="https://www.googleapis.com/upload/drive/v3/files";
#[derive(Deserialize)]struct Pagina{files:Vec<Entrada>,#[serde(rename="nextPageToken")]siguiente:Option<String>,#[serde(default,rename="incompleteSearch")]incompleta:bool}
pub(super) async fn auditar(a:Arc<Auth>,h:HeaderMap)->Result<Json<Auditoria>,ApiError>{
 let _guardia=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let c=cliente()?;let mut pagina=String::new();let mut vistas=HashSet::new();let mut v=Vec::new();
 for _ in 0..40{
  let mut req=c.get(API).bearer_auth(&t).query(&[("spaces","appDataFolder"),("q",three_saves::FILTRO),("fields","nextPageToken,incompleteSearch,files(id,name,appProperties)"),("pageSize","100")]);
  if !pagina.is_empty(){req=req.query(&[("pageToken",pagina.as_str())]);}
  let p:Pagina=comprobar(&a,&k,req.send().await.map_err(|_|FALLO)?)?.json().await.map_err(|_|FALLO)?;
  if p.incompleta{return Err(FALLO);}v.extend(p.files);
  match p.siguiente{
   Some(s) if !s.is_empty()=>{if !vistas.insert(s.clone()){return Err(FALLO);}pagina=s;},
   _=>{
    let revision={let db=a.db.lock().map_err(|_|INTERNAL)?;let g=save::capturar(&db)?;save::validar(&g)?;save::revision(&g)?};
    let mut auditoria=three_saves::auditar(revision,&v)?;
    if auditoria.estado=="tres_detectadas"{auditoria.roles_verificados=migracion::verificar_auditoria(&a,&k,&t,&v).await?;}
    return Ok(Json(auditoria));
   }
  }
 }
 Err(FALLO)
}
#[derive(Serialize)]pub(crate) struct Prueba{resultado:&'static str,limpieza:bool,escritura_sav_habilitada:bool}
async fn leer(c:&reqwest::Client,t:&str,id:&str)->Result<(Option<String>,Vec<u8>),ApiError>{
 let r=c.get(format!("{API}/{id}")).query(&[("alt","media")]).bearer_auth(t).send().await.map_err(|_|FALLO)?.error_for_status().map_err(|_|FALLO)?;
 let etag=r.headers().get(reqwest::header::ETAG).and_then(|v|v.to_str().ok()).filter(|v|v.len()>2&&v.len()<512&&v.starts_with('"')&&v.ends_with('"')).map(str::to_owned);
 let b=r.bytes().await.map_err(|_|FALLO)?;if b.len()>1024{return Err(FALLO);}Ok((etag,b.to_vec()))
}
async fn patch(c:&reqwest::Client,t:&str,id:&str,etag:&str,body:&'static str)->Result<u16,ApiError>{
 let r=c.patch(format!("{UPLOAD}/{id}")).query(&[("uploadType","media")]).bearer_auth(t).header(reqwest::header::IF_MATCH,etag).header(reqwest::header::CONTENT_TYPE,"application/json").body(body).send().await.map_err(|_|FALLO)?;
 Ok(r.status().as_u16())
}
async fn condicion(c:&reqwest::Client,t:&str,id:&str)->Result<&'static str,ApiError>{
 let (etag,a)=leer(c,t,id).await?;if a.as_slice()!=br#"{"probe":0}"#{return Ok("contenido_inesperado");}
 let Some(etag)=etag else{return Ok("sin_etag_fuerte");};
 if patch(c,t,id,&etag,r#"{"probe":1}"#).await?!=200{return Ok("actualizacion_rechazada");}
 let (nuevo,b)=leer(c,t,id).await?;
 if b.as_slice()!=br#"{"probe":1}"#||nuevo.as_deref().is_none_or(|n|n==etag.as_str()){return Ok("version_no_verificable");}
 let status=patch(c,t,id,&etag,r#"{"probe":2}"#).await?;
 let (_,final_b)=leer(c,t,id).await?;
 if status==412&&final_b.as_slice()==br#"{"probe":1}"#{Ok("rechazo_obsoleto_observado")}else{Ok("sin_proteccion_demostrada")}
}
pub(crate) async fn probar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Prueba>,ApiError>{
 let _guardia=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let c=cliente()?;let n=format!("skylanders-sync-probe-{}.json",aleatorio());let boundary=aleatorio();
 let meta=serde_json::json!({"name":n,"parents":["appDataFolder"],"mimeType":"application/json"});
 let body=format!("--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{meta}\r\n--{boundary}\r\nContent-Type: application/json\r\n\r\n{{\"probe\":0}}\r\n--{boundary}--\r\n");
 let res=c.post(UPLOAD).bearer_auth(&t).query(&[("uploadType","multipart"),("fields","id,name")]).header(reqwest::header::CONTENT_TYPE,format!("multipart/related; boundary={boundary}")).body(body).send().await.map_err(|_|FALLO)?;
 let f:Archivo=comprobar(&a,&k,res)?.json().await.map_err(|_|FALLO)?;
 if f.name!=n||!id_valido(&f.id){return Err(FALLO);}
 let resultado=condicion(&c,&t,&f.id).await.unwrap_or("prueba_inconclusa");
 let limpieza=c.delete(format!("{API}/{}",f.id)).bearer_auth(&t).send().await.is_ok_and(|r|matches!(r.status().as_u16(),204|404));
 Ok(Json(Prueba{resultado,limpieza,escritura_sav_habilitada:false}))
}
