use super::{all,get_history,Item,History,Db,ApiError,INTERNAL};
use axum::{extract::State,http::StatusCode,Json};
use rusqlite::{params,Connection,OptionalExtension};
use serde::{Serialize,Deserialize};
use sha2::{Digest,Sha256};
use std::collections::{BTreeMap,BTreeSet};

const FORMATO:&str="skylanders-collection";
const VERSION:u32=1;
const INVALIDO:ApiError=(StatusCode::BAD_REQUEST,"Archivo SAV inválido o no compatible.");
const CONFLICTO:ApiError=(StatusCode::CONFLICT,"La colección cambió desde la vista previa. Vuelve a revisar el archivo.");
const MIGRACIONES:[&str;3]=["initialized","catalog_portals_v1","catalog_portals_v2"];
pub(super) const LIMITE:usize=16*1024*1024;

#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Guardado{
    formato:String,version:u32,items:Vec<Item>,history:Vec<History>,
    migraciones:Vec<String>,secuencia_items:i64,secuencia_history:i64,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Restauracion{guardado:Guardado,revision:String,revision_archivo:String,confirmado:bool}
#[derive(Serialize)]
pub(super) struct VistaPrevia{
    revision:String,revision_archivo:String,actual:usize,entrante:usize,
    adquiridos:usize,piezas:i64,movimientos:usize,
    nuevos:usize,eliminados:usize,modificados:usize,sin_cambios:bool,
}
pub(super) fn esquema(c:&Connection)->rusqlite::Result<()>{
    c.execute_batch("CREATE TABLE IF NOT EXISTS save_recovery(id INTEGER PRIMARY KEY AUTOINCREMENT, payload TEXT NOT NULL);")
}
fn secuencia(c:&Connection,tabla:&str)->Result<i64,ApiError>{
    Ok(c.query_row("SELECT seq FROM sqlite_sequence WHERE name=?1",[tabla],|r|r.get(0)).optional().map_err(|_|INTERNAL)?.unwrap_or(0))
}
pub(super) fn capturar(c:&Connection)->Result<Guardado,ApiError>{
    let mut migraciones=Vec::new();
    for k in MIGRACIONES{
        let existe:bool=c.query_row("SELECT EXISTS(SELECT 1 FROM metadata WHERE key=?1)",[k],|r|r.get(0)).map_err(|_|INTERNAL)?;
        if existe{migraciones.push(k.into());}
    }
    Ok(Guardado{formato:FORMATO.into(),version:VERSION,items:all(c)?,history:get_history(c)?,migraciones,
        secuencia_items:secuencia(c,"items")?,secuencia_history:secuencia(c,"history")?})
}
pub(super) fn revision(g:&Guardado)->Result<String,ApiError>{
    let bytes=serde_json::to_vec(g).map_err(|_|INTERNAL)?;
    Ok(format!("{:x}",Sha256::digest(bytes)))
}
// No aceptar rutas, identificadores repetidos ni contenido arbitrario de autenticación.
pub(super) fn validar(g:&Guardado)->Result<(),ApiError>{
    if g.formato!=FORMATO||g.version!=VERSION||g.items.is_empty()||g.items.len()>20000||g.history.len()>100000
      ||g.secuencia_items<0||g.secuencia_history<0||g.secuencia_items>9_007_199_254_740_991||g.secuencia_history>9_007_199_254_740_991{return Err(INVALIDO);}
    let mut ids=BTreeSet::new();let mut hids=BTreeSet::new();let mut migraciones=BTreeSet::new();
    for m in &g.migraciones{if !MIGRACIONES.contains(&m.as_str())||!migraciones.insert(m){return Err(INVALIDO);}}
    if !g.migraciones.iter().any(|m|m=="initialized"){return Err(INVALIDO);}
    for i in &g.items{
        i.validate().map_err(|_|INVALIDO)?;
        if i.id<=0||i.id>g.secuencia_items||!ids.insert(i.id)||i.source_cell.len()>200||i.image.len()>200||
           (!i.image.is_empty()&&(!i.image.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'.'|b'_'|b'-'))||i.image.starts_with('.'))){return Err(INVALIDO);}
    }
    for h in &g.history{
        if h.id<=0||h.id>g.secuencia_history||!hids.insert(h.id)||h.item_id<=0||h.item_id>g.secuencia_items||
        !matches!(h.action.as_str(),"Creación"|"Edición"|"Entrada"|"Salida"|"Eliminación")||
        h.name.trim().is_empty()||h.name.len()>200||h.created_at.len()>40||
        !(0..=10000).contains(&h.previous_quantity)||!(0..=10000).contains(&h.quantity){return Err(INVALIDO);}
    }
    if serde_json::to_vec(g).map_err(|_|INVALIDO)?.len()>LIMITE-1024{return Err(INVALIDO);}
    Ok(())
}
fn vista(c:&Connection,g:&Guardado)->Result<VistaPrevia,ApiError>{
    validar(g)?;
    let anterior=capturar(c)?;
    let a:BTreeMap<_,_>=anterior.items.iter().map(|i|(i.id,i)).collect();
    let b:BTreeMap<_,_>=g.items.iter().map(|i|(i.id,i)).collect();
    let rev=revision(&anterior)?;let rev_archivo=revision(g)?;
    Ok(VistaPrevia{sin_cambios:rev==rev_archivo,revision:rev,revision_archivo:rev_archivo,
      actual:a.len(),entrante:b.len(),adquiridos:g.items.iter().filter(|i|i.quantity>0).count(),
      piezas:g.items.iter().map(|i|i.quantity).sum(),movimientos:g.history.len(),
      nuevos:b.keys().filter(|id|!a.contains_key(*id)).count(),
      eliminados:a.keys().filter(|id|!b.contains_key(*id)).count(),
      modificados:b.iter().filter(|(id,i)|a.get(*id).is_some_and(|j|j!=*i)).count()})
}
fn restaurar(c:&mut Connection,r:Restauracion)->Result<(),ApiError>{
    if !r.confirmado{return Err(INVALIDO);}
    let tx=c.transaction().map_err(|_|INTERNAL)?;
    aplicar(&tx,&r)?;
    tx.commit().map_err(|_|INTERNAL)
}
fn aplicar(tx:&rusqlite::Transaction<'_>,r:&Restauracion)->Result<(),ApiError>{
    let previo=vista(tx,&r.guardado)?;
    if previo.revision!=r.revision||previo.revision_archivo!=r.revision_archivo{return Err(CONFLICTO);}
    if previo.sin_cambios{return Ok(());}
    let anterior=capturar(&tx)?;
    let copia=serde_json::to_string(&anterior).map_err(|_|INTERNAL)?;
    tx.execute("INSERT INTO save_recovery(payload) VALUES(?1)",[copia]).map_err(|_|INTERNAL)?;
    // Mantener cinco puntos de recuperación; no copiar ni eliminar credenciales ni imágenes.
    tx.execute("DELETE FROM save_recovery WHERE id NOT IN (SELECT id FROM save_recovery ORDER BY id DESC LIMIT 5)",[]).map_err(|_|INTERNAL)?;
    tx.execute("DELETE FROM history",[]).map_err(|_|INTERNAL)?;
    tx.execute("DELETE FROM items",[]).map_err(|_|INTERNAL)?;
    for i in &r.guardado.items{
        tx.execute("INSERT INTO items(id,payload) VALUES(?1,?2)",params![i.id,serde_json::to_string(i).map_err(|_|INTERNAL)?]).map_err(|_|INTERNAL)?;
    }
    for h in &r.guardado.history{
        tx.execute("INSERT INTO history(id,item_id,action,name,previous_quantity,quantity,created_at) VALUES(?1,?2,?3,?4,?5,?6,?7)",
          params![h.id,h.item_id,h.action,h.name,h.previous_quantity,h.quantity,h.created_at]).map_err(|_|INTERNAL)?;
    }
    for (tabla,seq) in [("items",anterior.secuencia_items.max(r.guardado.secuencia_items)),("history",anterior.secuencia_history.max(r.guardado.secuencia_history))]{
        tx.execute("DELETE FROM sqlite_sequence WHERE name=?1",[tabla]).map_err(|_|INTERNAL)?;
        tx.execute("INSERT INTO sqlite_sequence(name,seq) VALUES(?1,?2)",params![tabla,seq]).map_err(|_|INTERNAL)?;
    }
    for k in MIGRACIONES{
        tx.execute("DELETE FROM metadata WHERE key=?1",[k]).map_err(|_|INTERNAL)?;
    }
    for k in &r.guardado.migraciones{
        tx.execute("INSERT INTO metadata(key,value) VALUES(?1,'1')",[k]).map_err(|_|INTERNAL)?;
    }
    Ok(())
}
// La revisión, recuperación, copia previa y marcador se confirman en una sola transacción.
pub(super) fn recibir_drive(c:&mut Connection,g:Guardado,local:&str,remota:&str,marcador:&str,nombre:&str)->Result<(),ApiError>{
    let tx=c.transaction().map_err(|_|INTERNAL)?;
    aplicar(&tx,&Restauracion{guardado:g,revision:local.into(),revision_archivo:remota.into(),confirmado:true})?;
    // Las secuencias nunca retroceden. Si eso impide reproducir exactamente la versión remota,
    // revertimos todo y pedimos una revisión manual en vez de publicar una falsa coincidencia.
    if revision(&capturar(&tx)?)?!=remota{return Err(CONFLICTO);}
    tx.execute("INSERT INTO metadata(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",params![marcador,nombre]).map_err(|_|INTERNAL)?;
    tx.commit().map_err(|_|INTERNAL)
}
#[derive(Serialize)]
pub(super) struct ResumenPartida{registros:usize,adquiridos:usize,piezas:i64,movimientos:usize}
pub(super) fn resumen(g:&Guardado)->ResumenPartida{
 ResumenPartida{registros:g.items.len(),adquiridos:g.items.iter().filter(|i|i.quantity>0).count(),piezas:g.items.iter().map(|i|i.quantity).sum(),movimientos:g.history.len()}
}
pub(super) fn conservar_secuencias(g:&mut Guardado,local:&Guardado){
 g.secuencia_items=g.secuencia_items.max(local.secuencia_items);
 g.secuencia_history=g.secuencia_history.max(local.secuencia_history);
}
#[derive(Serialize)]
pub(super) struct Diferencia{nombre:String,local:Option<i64>,remota:Option<i64>}
pub(super) fn diferencias(a:&Guardado,b:&Guardado)->(usize,Vec<Diferencia>){
 let a:BTreeMap<_,_>=a.items.iter().map(|i|(i.id,i)).collect();
 let b:BTreeMap<_,_>=b.items.iter().map(|i|(i.id,i)).collect();
 let ids:BTreeSet<_>=a.keys().chain(b.keys()).copied().collect();
 let mut total=0;let mut detalle=Vec::new();
 for id in ids{
  let x=a.get(&id).copied();let y=b.get(&id).copied();
  if x==y{continue;} total+=1;
  if detalle.len()<100{
   let nombre=match (x,y){(Some(i),Some(j)) if i.name!=j.name=>format!("{} / {}",i.name,j.name),(Some(i),_)=>i.name.clone(),(_,Some(j))=>j.name.clone(),_=>continue};
   detalle.push(Diferencia{nombre,local:x.map(|i|i.quantity),remota:y.map(|i|i.quantity)});
  }
 }
 (total,detalle)
}
pub(super) async fn exportar(State(db):State<Db>)->Result<Json<Guardado>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;let g=capturar(&c)?;validar(&g)?;Ok(Json(g))
}
pub(super) async fn previsualizar(State(db):State<Db>,Json(g):Json<Guardado>)->Result<Json<VistaPrevia>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(vista(&c,&g)?))
}
pub(super) async fn importar(State(db):State<Db>,Json(r):Json<Restauracion>)->Result<StatusCode,ApiError>{
    let mut c=db.lock().map_err(|_|INTERNAL)?;restaurar(&mut c,r)?;Ok(StatusCode::NO_CONTENT)
}
pub(super) async fn anterior(State(db):State<Db>)->Result<Json<Guardado>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;
    let s:Option<String>=c.query_row("SELECT payload FROM save_recovery ORDER BY id DESC LIMIT 1",[],|r|r.get(0)).optional().map_err(|_|INTERNAL)?;
    Ok(Json(serde_json::from_str(&s.ok_or((StatusCode::NOT_FOUND,"Todavía no hay una copia previa a restauración."))?).map_err(|_|INTERNAL)?))
}
#[cfg(test)]
mod pruebas{
    use super::*;
    fn base()->Connection{
        let mut c=Connection::open_in_memory().unwrap();super::super::schema(&c).unwrap();esquema(&c).unwrap();
        let i=Item{id:1,name:"Bash".into(),series:"Spyro's Adventure".into(),category:"Skylanders".into(),source_cell:"A7".into(),image:"0001.jpeg".into(),quantity:2,condition:"Bueno".into(),packaging:String::new(),notes:"Original".into(),priority:"Normal".into(),purchase_cents:0,value_cents:0,location:String::new(),wishlist:true};
        super::super::seed(&mut c,&[i]).unwrap();
        c.execute("INSERT INTO metadata VALUES('google_required','1')",[]).unwrap();c
    }
    fn solicitud(g:Guardado,p:VistaPrevia)->Restauracion{Restauracion{guardado:g,revision:p.revision,revision_archivo:p.revision_archivo,confirmado:true}}
    #[test]fn ida_vuelta_y_copia(){
        let mut c=base();let g=capturar(&c).unwrap();
        let json=serde_json::to_string(&g).unwrap();assert!(!json.contains("google_required"));
        let mut g:Guardado=serde_json::from_str(&json).unwrap();g.items[0].quantity=3;g.items[0].notes="Cambio".into();
        let p=vista(&c,&g).unwrap();assert_eq!(p.modificados,1);
        restaurar(&mut c,solicitud(g,p)).unwrap();
        assert_eq!(all(&c).unwrap()[0].quantity,3);assert_eq!(all(&c).unwrap()[0].image,"0001.jpeg");
        let s:String=c.query_row("SELECT payload FROM save_recovery",[],|r|r.get(0)).unwrap();
        let viejo:Guardado=serde_json::from_str(&s).unwrap();assert_eq!(viejo.items[0].quantity,2);
        let p=vista(&c,&viejo).unwrap();restaurar(&mut c,solicitud(viejo,p)).unwrap();
        assert_eq!(all(&c).unwrap()[0].notes,"Original");
        assert_eq!(c.query_row("SELECT value FROM metadata WHERE key='google_required'",[],|r|r.get::<_,String>(0)).unwrap(),"1");
    }
    #[test]fn conflictos_y_validacion(){
        let mut c=base();let mut g=capturar(&c).unwrap();
        g.items[0].image="../secreto".into();assert!(vista(&c,&g).is_err());
        g.items[0].image="0001.jpeg".into();g.items[0].quantity=-1;assert!(vista(&c,&g).is_err());
        g.items[0].quantity=5;let p=vista(&c,&g).unwrap();
        super::super::mover(&mut c,1,super::super::Movimiento{cantidad_anterior:2,cambio:1}).unwrap();
        assert_eq!(restaurar(&mut c,solicitud(g,p)).unwrap_err().0,StatusCode::CONFLICT);
        assert_eq!(all(&c).unwrap()[0].quantity,3);
        assert_eq!(c.query_row("SELECT COUNT(*) FROM save_recovery",[],|r|r.get::<_,i64>(0)).unwrap(),0);
        let mut g=capturar(&c).unwrap();g.items.push(g.items[0].clone());assert!(vista(&c,&g).is_err());
    }
    #[test]fn restaura_historial_y_no_repite(){
        let mut c=base();super::super::mover(&mut c,1,super::super::Movimiento{cantidad_anterior:2,cambio:1}).unwrap();
        let g=capturar(&c).unwrap();let p=vista(&c,&g).unwrap();assert!(p.sin_cambios);
        restaurar(&mut c,solicitud(g,p)).unwrap();assert_eq!(get_history(&c).unwrap().len(),1);
        let g=capturar(&c).unwrap();let mut otra=Connection::open_in_memory().unwrap();super::super::schema(&otra).unwrap();esquema(&otra).unwrap();
        let p=vista(&otra,&g).unwrap();restaurar(&mut otra,solicitud(g,p)).unwrap();assert_eq!(all(&otra).unwrap()[0].quantity,3);assert_eq!(get_history(&otra).unwrap().len(),1);
    }

    #[test]fn archivo_cambiado_y_cancelacion(){
        let mut c=base();let mut g=capturar(&c).unwrap();g.items[0].quantity=5;
        let p=vista(&c,&g).unwrap();g.items[0].quantity=6;
        assert_eq!(restaurar(&mut c,solicitud(g,p)).unwrap_err().0,StatusCode::CONFLICT);
        let mut g=capturar(&c).unwrap();g.items[0].quantity=7;let p=vista(&c,&g).unwrap();let mut r=solicitud(g,p);r.confirmado=false;
        assert!(restaurar(&mut c,r).is_err());assert_eq!(all(&c).unwrap()[0].quantity,2);
    }
    #[test]fn conserva_eliminaciones_y_secuencias(){
        let mut c=base();let mut g=capturar(&c).unwrap();
        let mut extra=g.items[0].clone();extra.id=2;extra.name="Camo".into();g.items.push(extra);
        g.secuencia_items=2;let p=vista(&c,&g).unwrap();assert_eq!(p.nuevos,1);restaurar(&mut c,solicitud(g,p)).unwrap();
        let mut g=capturar(&c).unwrap();g.items.retain(|i|i.id==1);let p=vista(&c,&g).unwrap();assert_eq!(p.eliminados,1);restaurar(&mut c,solicitud(g,p)).unwrap();
        assert_eq!(all(&c).unwrap().len(),1);assert_eq!(secuencia(&c,"items").unwrap(),2);
    }

    #[test]fn recibir_drive_atomico_y_sin_duplicar(){
        let mut origen=base();let mut destino=base();
        let local=revision(&capturar(&destino).unwrap()).unwrap();
        super::super::mover(&mut origen,1,super::super::Movimiento{cantidad_anterior:2,cambio:1}).unwrap();
        let g=capturar(&origen).unwrap();let remota=revision(&g).unwrap();
        recibir_drive(&mut destino,g,&local,&remota,"drive_test","remota").unwrap();
        assert_eq!(revision(&capturar(&destino).unwrap()).unwrap(),remota);
        assert_eq!(all(&destino).unwrap()[0].quantity,3);
        assert_eq!(get_history(&destino).unwrap().len(),1);
        let g=capturar(&origen).unwrap();
        recibir_drive(&mut destino,g,&remota,&remota,"drive_test","remota").unwrap();
        assert_eq!(get_history(&destino).unwrap().len(),1);
        assert_eq!(destino.query_row("SELECT COUNT(*) FROM save_recovery",[],|r|r.get::<_,i64>(0)).unwrap(),1);
        let g=capturar(&origen).unwrap();
        super::super::mover(&mut destino,1,super::super::Movimiento{cantidad_anterior:3,cambio:1}).unwrap();
        assert_eq!(recibir_drive(&mut destino,g,&remota,&remota,"drive_test","otra").unwrap_err().0,StatusCode::CONFLICT);
        assert_eq!(all(&destino).unwrap()[0].quantity,4);
        assert_eq!(destino.query_row("SELECT value FROM metadata WHERE key='drive_test'",[],|r|r.get::<_,String>(0)).unwrap(),"remota");
    }
    #[test]fn recibir_drive_rechaza_secuencias_retrocedidas(){
        let mut c=base();let g=capturar(&c).unwrap();let remota=revision(&g).unwrap();
        c.execute("UPDATE sqlite_sequence SET seq=20 WHERE name='items'",[]).unwrap();
        let local=revision(&capturar(&c).unwrap()).unwrap();
        assert!(recibir_drive(&mut c,g,&local,&remota,"drive_test","remota").is_err());
        assert_eq!(revision(&capturar(&c).unwrap()).unwrap(),local);
        assert_eq!(c.query_row("SELECT COUNT(*) FROM save_recovery",[],|r|r.get::<_,i64>(0)).unwrap(),0);
    }
}
