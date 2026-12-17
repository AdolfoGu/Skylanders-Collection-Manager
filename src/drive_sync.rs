//! Protocolo Android compatible con las revisiones SAV y resoluciones de Windows.
use super::*;
use std::collections::{HashMap,HashSet,BTreeSet};
use sha2::{Digest,Sha256};
use crate::save::Guardado;
const PREFIJO:&str="skylanders-v1-";
const RAIZ:&str="root";
const PADRE:&str="skyParent";
const PREF:&str="skylanders-resolution-v1-";
const MAX:usize=4000;
const DIVERGENCIA:ApiError=(StatusCode::PRECONDITION_FAILED,"Las partidas requieren revisión. Se conservan ambas.");
const INVALIDO:ApiError=(StatusCode::BAD_REQUEST,"Partida o metadatos inválidos.");
const SEMILLA:&str="android_sync_seed_v1";
#[derive(Clone,Deserialize,Serialize)]
struct Archivo{id:String,name:String,#[serde(default,rename="createdTime")] fecha:String,#[serde(default,rename="appProperties")] propiedades:HashMap<String,String>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Resolucion{version:u32,elegida:String,cubiertas:BTreeSet<String>}
fn nombre_valido(n:&str)->bool{
 n.strip_prefix(PREFIJO).and_then(|s|s.strip_suffix(".sav")).is_some_and(|s|s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f')))
}
fn id_valido(id:&str)->bool{!id.is_empty()&&id.len()<=200&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-')}
fn nombre(g:&Guardado)->Result<String,ApiError>{Ok(format!("{PREFIJO}{}.sav",save::revision(g)?))}

fn digest(b:&[u8])->String{format!("{:x}",Sha256::digest(b))}
pub(super) fn es_resolucion(n:&str)->bool{
 n.strip_prefix(PREF).and_then(|s|s.strip_suffix(".json")).is_some_and(|s|s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f')))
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

fn clave(cuenta:&str)->Result<String,ApiError>{
 if cuenta.is_empty()||cuenta.len()>250{return Err(INVALIDO);}
 Ok(format!("android_sync_last_v1_{}",digest(cuenta.as_bytes())))
}
fn metadata(c:&Connection,k:&str)->Result<Option<String>,ApiError>{
 c.query_row("SELECT value FROM metadata WHERE key=?1",[k],|r|r.get(0)).optional().map_err(|_|INTERNAL)
}
// Calcula el catálogo virgen con las mismas migraciones, sin usar la colección personal.
pub(super) fn semilla(c:&Connection,items:&[Item])->Result<(),ApiError>{
 let mut base=Connection::open_in_memory().map_err(|_|INTERNAL)?;
 schema(&base).map_err(|_|INTERNAL)?;save::esquema(&base).map_err(|_|INTERNAL)?;
 seed(&mut base,items)?;catalog::expand(&mut base)?;
 let n=nombre(&save::capturar(&base)?)?;
 c.execute("INSERT INTO metadata(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",params![SEMILLA,n]).map_err(|_|INTERNAL)?;
 Ok(())
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Solicitud{cuenta:String,archivos:Vec<Archivo>,resolucion:Option<String>}
#[derive(Serialize)]
pub(super) struct Plan{accion:&'static str,local:String,punta:Option<Archivo>}
fn activos(s:&Solicitud)->Result<Vec<Archivo>,ApiError>{
 if s.archivos.len()>MAX{return Err(INVALIDO);}
 let mut ids=HashSet::new();
 for f in &s.archivos{
  if !id_valido(&f.id)||!ids.insert(&f.id)||!(nombre_valido(&f.name)||es_resolucion(&f.name)){return Err(INVALIDO);}
 }
 match s.archivos.iter().find(|f|es_resolucion(&f.name)){
  Some(m)=>{
   let raw=s.resolucion.as_ref().ok_or(DIVERGENCIA)?;
   if raw.len()>1024*1024||m.name!=format!("{PREF}{}.json",digest(raw.as_bytes())){return Err(INVALIDO);}
   let r:Resolucion=serde_json::from_str(raw).map_err(|_|INVALIDO)?;
   aplicar_resolucion(&s.archivos,m,&r)
  },
  None=>{if s.resolucion.is_some(){return Err(INVALIDO);}Ok(s.archivos.clone())}
 }
}
fn plan(c:&Connection,s:&Solicitud)->Result<Plan,ApiError>{
 let k=clave(&s.cuenta)?;
 let g=save::capturar(c)?;save::validar(&g)?;
 let local=nombre(&g)?;
 let conocida=metadata(c,&k)?;
 let archivos=activos(s)?;let cadena=cadena(&archivos)?;
 let mut d=decidir(&local,conocida.as_deref(),&cadena);
 // Una instalación realmente virgen puede recuperar una punta única verificable.
 if d==Decision::Conflicto&&conocida.is_none()&&metadata(c,SEMILLA)?.as_deref()==Some(local.as_str())
  &&cadena.punta.is_some()&&(!cadena.ancestros.is_empty()||archivos.iter().map(|f|&f.name).collect::<HashSet<_>>().len()==1){
  d=Decision::Recibir;
 }
 if d==Decision::Subir&&s.archivos.iter().any(|f|f.name==local){d=Decision::Conflicto;}
 let accion=match d{Decision::Igual=>"igual",Decision::Subir=>"subida",Decision::Recibir=>"descarga",Decision::Conflicto=>return Err(DIVERGENCIA)};
 Ok(Plan{accion,local,punta:cadena.punta})
}
pub(super) async fn planificar(State(db):State<Db>,Json(s):Json<Solicitud>)->Result<Json<Plan>,ApiError>{
 let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(plan(&c,&s)?))
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Confirmacion{cuenta:String,local:String,remota:String,guardado:Guardado}
pub(super) async fn aplicar(State(db):State<Db>,Json(s):Json<Confirmacion>)->Result<StatusCode,ApiError>{
 let k=clave(&s.cuenta)?;
 save::validar(&s.guardado)?;
 if !nombre_valido(&s.local)||nombre(&s.guardado)?!=s.remota{return Err(INVALIDO);}
 let rev=|n:&str|n.strip_prefix(PREFIJO).unwrap().strip_suffix(".sav").unwrap().to_owned();
 let mut c=db.lock().map_err(|_|INTERNAL)?;
 save::recibir_drive(&mut c,s.guardado,&rev(&s.local),&rev(&s.remota),&k,&s.remota)
 .map_err(|e|if e.0==StatusCode::CONFLICT{DIVERGENCIA}else{e})?;
 Ok(StatusCode::NO_CONTENT)
}
pub(super) async fn auditar(State(db):State<Db>,Json(entradas):Json<Vec<crate::three_saves::Entrada>>)->Result<Json<crate::three_saves::Auditoria>,ApiError>{
 let c=db.lock().map_err(|_|INTERNAL)?;let g=save::capturar(&c)?;save::validar(&g)?;
 Ok(Json(crate::three_saves::auditar(save::revision(&g)?,&entradas)?))
}
#[cfg(test)]
mod pruebas{
 use super::*;
 fn archivo(c:char,p:Option<&str>)->Archivo{
  Archivo{id:c.to_string(),name:format!("{PREFIJO}{}.sav",c.to_string().repeat(64)),fecha:format!("2026-12-14T00:00:0{}Z",c as u32%10),propiedades:p.map(|s|HashMap::from([(PADRE.into(),s.into())])).unwrap_or_default()}
 }
 #[test]fn cadena_lineal_y_conflictos(){
  let a=archivo('a',Some(RAIZ));let b=archivo('b',Some(&a.name));let c=archivo('c',Some(&b.name));
  let l=cadena(&[c.clone(),b.clone(),a.clone()]).unwrap();
  assert_eq!(decidir(&a.name,Some(&a.name),&l),Decision::Recibir);
  assert_eq!(decidir(&c.name,None,&l),Decision::Igual);
  assert_eq!(decidir("local",Some(&c.name),&l),Decision::Subir);
  assert_eq!(decidir("local",Some(&a.name),&l),Decision::Conflicto);
  assert!(cadena(&[b.clone(),archivo('d',Some(&a.name)),a.clone()]).is_err());
  assert!(cadena(&[c]).is_err());
 }
 fn base()->Connection{
  let mut c=Connection::open_in_memory().unwrap();
  schema(&c).unwrap();save::esquema(&c).unwrap();
  let i=Item{id:1,name:"Bash".into(),series:"Spyro's Adventure".into(),category:"Skylanders".into(),source_cell:"A7".into(),image:"0001.jpeg".into(),quantity:0,condition:String::new(),packaging:String::new(),notes:String::new(),priority:"Normal".into(),purchase_cents:0,value_cents:0,location:String::new(),wishlist:false};
  seed(&mut c,&[i.clone()]).unwrap();catalog::expand(&mut c).unwrap();semilla(&c,&[i]).unwrap();c
 }
 fn snapshot(c:&Connection,id:&str,padre:&str)->Archivo{
  Archivo{id:id.into(),name:nombre(&save::capturar(c).unwrap()).unwrap(),fecha:id.into(),propiedades:HashMap::from([(PADRE.into(),padre.into())])}
 }
 fn solicitud(archivos:Vec<Archivo>)->Solicitud{Solicitud{cuenta:"cuenta-prueba".into(),archivos,resolucion:None}}
 #[test]fn partida_virgen_y_cambios_locales(){
  let mut c=base();let mut otro=base();
  let a=snapshot(&otro,"a",RAIZ);
  assert_eq!(plan(&c,&solicitud(vec![])).unwrap().accion,"subida");
  assert_eq!(plan(&c,&solicitud(vec![a.clone()])).unwrap().accion,"igual");
  mover(&mut otro,1,Movimiento{cantidad_anterior:0,cambio:1}).unwrap();
  let b=snapshot(&otro,"b",&a.name);
  let p=plan(&c,&solicitud(vec![b.clone(),a.clone()])).unwrap();
  assert_eq!(p.accion,"descarga");
  let k=clave("cuenta-prueba").unwrap();
  let r=|n:&str|n.strip_prefix(PREFIJO).unwrap().strip_suffix(".sav").unwrap().to_owned();
  save::recibir_drive(&mut c,save::capturar(&otro).unwrap(),&r(&p.local),&r(&b.name),&k,&b.name).unwrap();
  assert_eq!(all(&c).unwrap().iter().find(|i|i.id==1).unwrap().quantity,1);
  assert_eq!(metadata(&c,&k).unwrap().as_deref(),Some(b.name.as_str()));
  assert_eq!(c.query_row("SELECT COUNT(*) FROM save_recovery",[],|r|r.get::<_,i64>(0)).unwrap(),1);
  mover(&mut c,1,Movimiento{cantidad_anterior:1,cambio:1}).unwrap();
  assert_eq!(plan(&c,&solicitud(vec![b.clone(),a.clone()])).unwrap().accion,"subida");
  mover(&mut otro,1,Movimiento{cantidad_anterior:1,cambio:2}).unwrap();
  let d=snapshot(&otro,"d",&b.name);
  assert_eq!(plan(&c,&solicitud(vec![d,b,a])).err().unwrap().0,StatusCode::PRECONDITION_FAILED);
  assert_eq!(all(&c).unwrap().iter().find(|i|i.id==1).unwrap().quantity,2);
 }
 #[test]fn resolucion_con_hash(){
  let a=archivo('a',Some(RAIZ));let b=archivo('b',Some(&a.name));let c=archivo('c',Some(&a.name));
  let raw=serde_json::json!({"version":1,"elegida":"b","cubiertas":["a","b","c"]}).to_string();
  let m=Archivo{id:"r".into(),name:format!("{PREF}{}.json",digest(raw.as_bytes())),fecha:"z".into(),propiedades:HashMap::new()};
  let mut s=solicitud(vec![m,c,b.clone(),a]);s.resolucion=Some(raw);
  let v=activos(&s).unwrap();assert_eq!(v.len(),1);assert_eq!(v[0].name,b.name);
  s.resolucion=Some("{}".into());assert!(activos(&s).is_err());
 }
 #[test]fn cuentas_y_legado(){
  assert_ne!(clave("cuenta1").unwrap(),clave("cuenta2").unwrap());
  let a=archivo('a',None);let b=archivo('b',None);
  let l=cadena(&[b,a.clone()]).unwrap();
  assert_eq!(decidir(&a.name,None,&l),Decision::Conflicto);
 }
}
