//! Contrato de tres roles y auditoría de solo lectura (RC1.1).
use super::*;
use std::collections::{HashMap,HashSet};
pub(super) const INICIAL:&str="Partida inicial.sav";
pub(super) const ACTUAL:&str="Partida actualizada.sav";
pub(super) const ANTERIOR:&str="Partidas anteriores.sav";
pub(super) const PAUSA:ApiError=(StatusCode::PRECONDITION_FAILED,"Migración de tres partidas pendiente. Escrituras de Drive suspendidas.");
pub(super) const FILTRO:&str="(name contains 'skylanders-v1-' or name contains 'skylanders-resolution-v1-' or name = 'Partida inicial.sav' or name = 'Partida actualizada.sav' or name = 'Partidas anteriores.sav')";
#[derive(Deserialize,Serialize,Clone)]
pub(super) struct Entrada{pub id:String,pub name:String,#[serde(default,rename="appProperties")]pub propiedades:HashMap<String,String>}
fn hash_valido(s:&str)->bool{s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f'))}
fn legado(s:&str)->Option<&str>{s.strip_prefix("skylanders-v1-")?.strip_suffix(".sav").filter(|v|hash_valido(v))}
fn resolucion(s:&str)->bool{s.strip_prefix("skylanders-resolution-v1-").and_then(|s|s.strip_suffix(".json")).is_some_and(hash_valido)}
fn id_valido(s:&str)->bool{!s.is_empty()&&s.len()<=200&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-')}
#[derive(Serialize)]
pub(crate) struct Auditoria{pub estado:&'static str,pub revision_local:String,pub legadas:usize,pub resoluciones:usize,pub coincidencias:usize,pub inicial:usize,pub actual:usize,pub anterior:usize,pub duplicadas:usize,pub metadatos_invalidos:usize,pub escritura_habilitada:bool,pub revision_oficial:Option<String>,pub coincide_oficial:bool,pub roles_verificados:usize}
pub(super) fn auditar(local:String,entradas:&[Entrada])->Result<Auditoria,ApiError>{
 if !hash_valido(&local)||entradas.len()>4000{return Err(INVALID);}
 let mut ids=HashSet::new();let mut nombres=HashSet::new();
 let mut a=Auditoria{estado:"migracion",revision_local:local,legadas:0,resoluciones:0,coincidencias:0,inicial:0,actual:0,anterior:0,duplicadas:0,metadatos_invalidos:0,escritura_habilitada:false,revision_oficial:None,coincide_oficial:false,roles_verificados:0};
 for e in entradas{
  if !id_valido(&e.id)||!ids.insert(&e.id){return Err(PAUSA);}
  if !nombres.insert(e.name.as_str()){a.duplicadas+=1;}
  match e.name.as_str(){
   INICIAL|ACTUAL|ANTERIOR=>{match e.name.as_str(){INICIAL=>a.inicial+=1,ACTUAL=>a.actual+=1,_=>a.anterior+=1}
    if !e.propiedades.get("skyRevision").is_some_and(|v|hash_valido(v)){a.metadatos_invalidos+=1;}else if e.name==ACTUAL{a.revision_oficial=e.propiedades.get("skyRevision").cloned();}}
   n if resolucion(n)=>a.resoluciones+=1,
   n=>{let h=legado(n).ok_or(PAUSA)?;a.legadas+=1;if h==a.revision_local.as_str(){a.coincidencias+=1;}}
  }
 }
 a.estado=if entradas.is_empty(){"vacia"}else if a.inicial>1||a.actual>1||a.anterior>1||a.metadatos_invalidos>0{"revision"}else if a.inicial==1&&a.actual==1&&a.anterior==1{"tres_detectadas"}else{"migracion"};
 if a.estado!="tres_detectadas"{a.revision_oficial=None;}a.coincide_oficial=a.revision_oficial.as_deref()==Some(a.revision_local.as_str());
 Ok(a)
}
// Solo se planifica con contenido remoto verificado y revisión base persistida.
#[derive(Debug,PartialEq,Eq)]pub(super) enum Decision{Igual,Subir,Recibir,Conflicto}
pub(super) fn decidir(local:&str,base:Option<&str>,actual:&str)->Decision{
 if !hash_valido(local)||!hash_valido(actual)||base.is_some_and(|v|!hash_valido(v)){return Decision::Conflicto;}
 if local==actual{return Decision::Igual;}
 match base{Some(b) if b==actual=>Decision::Subir,Some(b) if b==local=>Decision::Recibir,_=>Decision::Conflicto}
}
#[cfg(test)]mod pruebas{
 use super::*;
 fn h(c:char)->String{c.to_string().repeat(64)}
 fn e(id:&str,n:&str,rev:Option<&str>)->Entrada{Entrada{id:id.into(),name:n.into(),propiedades:rev.map(|v|HashMap::from([("skyRevision".into(),v.into())])).unwrap_or_default()}}
 #[test]fn roles_y_legado(){
  let a=h('a');let mut v=vec![e("1",INICIAL,Some(&a)),e("2",ACTUAL,Some(&a)),e("3",ANTERIOR,Some(&a)),e("4",&format!("skylanders-v1-{a}.sav"),None)];
  let r=auditar(a.clone(),&v).unwrap();assert_eq!(r.estado,"tres_detectadas");assert_eq!(r.legadas,1);assert_eq!(r.coincidencias,1);assert!(!r.escritura_habilitada);
  v.push(e("5",ACTUAL,Some(&a)));assert_eq!(auditar(a.clone(),&v).unwrap().estado,"revision");
  assert_eq!(auditar(a.clone(),&[]).unwrap().estado,"vacia");
  assert_eq!(auditar(a.clone(),&[e("1",ACTUAL,None)]).unwrap().estado,"revision");
  assert!(auditar(a,&[e("1",INICIAL,None),e("1",ACTUAL,None)]).is_err());
 }
 #[test]fn decisiones(){
  let(a,b,c)=(h('a'),h('b'),h('c'));
  assert_eq!(decidir(&a,None,&a),Decision::Igual);assert_eq!(decidir(&b,Some(&a),&a),Decision::Subir);
  assert_eq!(decidir(&a,Some(&a),&b),Decision::Recibir);assert_eq!(decidir(&b,Some(&a),&c),Decision::Conflicto);
  assert_eq!(decidir(&b,None,&a),Decision::Conflicto);
 }
}
