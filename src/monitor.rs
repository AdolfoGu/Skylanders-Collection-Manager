//! Comprobación de los tres SAV sin mutar la colección ni Drive.
use super::*;
use crate::three_saves::{self,Entrada,INICIAL,ACTUAL,ANTERIOR};
use sha2::{Digest,Sha256};
const REVISION:ApiError=(StatusCode::PRECONDITION_FAILED,"Se requieren exactamente tres partidas oficiales verificables y sin legados.");
#[derive(Deserialize,Serialize,Clone)]
pub(super) struct Observacion{
 #[serde(flatten)]pub entrada:Entrada,
 pub version:String,
 pub parents:Vec<String>,
}
#[derive(Serialize,PartialEq,Eq,Debug)]
pub(crate) struct Plan{
 pub estado:&'static str,
 pub revision_local:String,
 pub revision_oficial:String,
 pub id:String,
 pub version:String,
}
// El marcador certifica únicamente contenido ya leído; no autoriza restaurar ni publicar.
fn referencia(archivos:&[Observacion])->Result<(&Observacion,String),ApiError>{
 if archivos.len()!=3{return Err(REVISION);}
 let entradas:Vec<_>=archivos.iter().map(|f|f.entrada.clone()).collect();
 let a=three_saves::auditar("0".repeat(64),&entradas)?;
 if a.estado!="tres_detectadas"||a.legadas!=0||a.resoluciones!=0||a.duplicadas!=0||a.metadatos_invalidos!=0{return Err(REVISION);}
 let mut roles=Vec::new();
 for n in [INICIAL,ACTUAL,ANTERIOR]{
  let f=archivos.iter().find(|f|f.entrada.name==n).ok_or(REVISION)?;
  if f.parents.len()!=1||f.parents[0].is_empty()||f.parents[0].len()>200||!f.parents[0].bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'-'))||f.version.is_empty()||f.version.len()>30||!f.version.bytes().all(|b|b.is_ascii_digit())||f.entrada.propiedades.get("skySchema").map(String::as_str)!=Some("2"){return Err(REVISION);}
  roles.push(f);
 }
 if roles.iter().any(|f|f.parents!=roles[0].parents){return Err(REVISION);}
 let key=format!("drive_monitor_v2_{:x}",Sha256::digest(serde_json::to_vec(&roles.iter().map(|f|&f.entrada.id).collect::<Vec<_>>()).map_err(|_|INTERNAL)?));
 Ok((roles[1],key))
}
fn sello(f:&Observacion)->Result<String,ApiError>{
 serde_json::to_string(&(f.version.as_str(),f.entrada.propiedades.get("skyRevision").ok_or(REVISION)?)).map_err(|_|INTERNAL)
}
pub(super) fn plan(c:&Connection,archivos:&[Observacion])->Result<Plan,ApiError>{
 let (f,key)=referencia(archivos)?;
 let revision_local=save::revision(&save::capturar(c)?)?;
 let revision_oficial=f.entrada.propiedades.get("skyRevision").ok_or(REVISION)?.clone();
 let conocida:Option<String>=c.query_row("SELECT value FROM metadata WHERE key=?1",[&key],|r|r.get(0)).optional().map_err(|_|INTERNAL)?;
 let estado=if conocida.as_deref()!=Some(sello(f)?.as_str()){"verificar"}else if revision_local==revision_oficial{"igual"}else{"distinta"};
 Ok(Plan{estado,revision_local,revision_oficial,id:f.entrada.id.clone(),version:f.version.clone()})
}
pub(super) fn verificar(c:&Connection,archivos:&[Observacion],guardado:&save::Guardado)->Result<Plan,ApiError>{
 let(f,key)=referencia(archivos)?;
 save::validar(guardado)?;
 if &save::revision(guardado)?!=f.entrada.propiedades.get("skyRevision").ok_or(REVISION)?{return Err(REVISION);}
 c.execute("INSERT INTO metadata(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",params![key,sello(f)?]).map_err(|_|INTERNAL)?;
 plan(c,archivos)
}
#[derive(Deserialize)]#[serde(deny_unknown_fields)]
pub(super) struct Verificacion{archivos:Vec<Observacion>,guardado:save::Guardado}
pub(super) async fn plan_nativo(axum::extract::State(db):axum::extract::State<Db>,Json(v):Json<Vec<Observacion>>)->Result<Json<Plan>,ApiError>{
 let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(plan(&c,&v)?))
}
pub(super) async fn verificar_nativo(axum::extract::State(db):axum::extract::State<Db>,Json(v):Json<Verificacion>)->Result<Json<Plan>,ApiError>{
 let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(verificar(&c,&v.archivos,&v.guardado)?))
}
#[cfg(test)]mod pruebas{
 use super::*;
 fn f(id:&str,n:&str)->Observacion{Observacion{entrada:Entrada{id:id.into(),name:n.into(),propiedades:[("skySchema".into(),"2".into()),("skyRevision".into(),"a".repeat(64))].into_iter().collect()},version:"1".into(),parents:vec!["folder".into()]}}
 #[test]fn exactamente_tres_y_misma_carpeta(){
 let mut v=vec![f("i",INICIAL),f("a",ACTUAL),f("p",ANTERIOR)];
 let (a,k)=referencia(&v).unwrap();assert_eq!(a.entrada.id,"a");let s=sello(a).unwrap();
 v[1].version="2".into();assert_eq!(referencia(&v).unwrap().1,k);assert_ne!(sello(&v[1]).unwrap(),s);
 v[2].parents=vec!["otro".into()];assert!(referencia(&v).is_err());
 v[2].parents=vec!["folder".into()];v.push(f("x",ACTUAL));assert!(referencia(&v).is_err());
 }
}
