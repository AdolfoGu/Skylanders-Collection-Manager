//! Sondeo económico de metadatos, y lectura del SAV oficial solo ante cambio.
use super::*;
use crate::monitor::{self,Observacion,Plan};
#[derive(Deserialize)]struct Pagina{files:Vec<Observacion>,#[serde(rename="nextPageToken")]siguiente:Option<String>,#[serde(default,rename="incompleteSearch")]incompleta:bool}
async fn listar_monitor(a:&Auth,k:&str,t:&str)->Result<Vec<Observacion>,ApiError>{
 let c=cliente()?;let mut pagina=String::new();let mut vistas=HashSet::new();let mut v=Vec::new();
 for _ in 0..40{
  let mut req=c.get("https://www.googleapis.com/drive/v3/files").bearer_auth(t).query(&[("spaces","appDataFolder"),("q",crate::three_saves::FILTRO),("fields","nextPageToken,incompleteSearch,files(id,name,appProperties,version,parents)"),("pageSize","100")]);
  if !pagina.is_empty(){req=req.query(&[("pageToken",pagina.as_str())]);}
  let p:Pagina=comprobar(a,k,req.send().await.map_err(|_|FALLO)?)?.json().await.map_err(|_|FALLO)?;
  if p.incompleta{return Err(FALLO);}v.extend(p.files);
  match p.siguiente{Some(s) if !s.is_empty()=>{if !vistas.insert(s.clone()){return Err(FALLO);}pagina=s;},_=>return Ok(v)}
 }
 Err(FALLO)
}
pub(crate) async fn comprobar_oficial(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Plan>,ApiError>{
 let _g=a.drive_operacion.lock().await;let(k,t)=tomar_token(&a,&h).await?;
 let v=listar_monitor(&a,&k,&t).await?;
 let plan={let c=a.db.lock().map_err(|_|INTERNAL)?;monitor::plan(&c,&v)?};
 if plan.estado!="verificar"{return Ok(Json(plan));}
 let raw=migracion::contenido(&a,&k,&t,&plan.id,save::LIMITE).await?;
 let guardado:Guardado=serde_json::from_str(&raw).map_err(|_|INVALIDO)?;
 let otra=listar_monitor(&a,&k,&t).await?;
 let c=a.db.lock().map_err(|_|INTERNAL)?;let nuevo=monitor::plan(&c,&otra)?;
 if nuevo.id!=plan.id||nuevo.version!=plan.version||nuevo.revision_oficial!=plan.revision_oficial{return Err(DIVERGENCIA);}
 Ok(Json(monitor::verificar(&c,&otra,&guardado)?))
}
