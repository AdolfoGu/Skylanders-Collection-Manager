use super::{all,get_history,Item,History,Db,ApiError,INTERNAL};
use axum::{extract::{State,Path},http::StatusCode,Json};
use rusqlite::{params,Connection,OptionalExtension};
use serde::{Serialize,Deserialize};
use sha2::{Digest,Sha256};
use std::collections::{BTreeMap,BTreeSet};

const FORMATO:&str="skylanders-collection";
const VERSION:u32=1;
const INVALIDO:ApiError=(StatusCode::BAD_REQUEST,"Archivo SAV inválido o no compatible.");
const CONFLICTO:ApiError=(StatusCode::CONFLICT,"La colección cambió desde la vista previa. Vuelve a revisar el archivo.");
const DANADO:ApiError=(StatusCode::UNPROCESSABLE_ENTITY,"La copia local está dañada o no es reproducible.");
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
    advertencias_historial:usize,
}
pub(super) fn esquema(c:&Connection)->rusqlite::Result<()>{
    c.execute_batch("CREATE TABLE IF NOT EXISTS save_recovery(id INTEGER PRIMARY KEY AUTOINCREMENT, payload TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS save_recovery_integrity(id INTEGER PRIMARY KEY REFERENCES save_recovery(id) ON DELETE CASCADE, sha256 TEXT NOT NULL, creado TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);")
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
    // El orden forma parte de la revisión y debe reproducirse en SQLite.
    if g.items.windows(2).any(|w|w[0].id>=w[1].id)||g.history.windows(2).any(|w|w[0].id<=w[1].id){return Err(INVALIDO);}
    let orden:Vec<_>=MIGRACIONES.iter().copied().filter(|k|g.migraciones.iter().any(|m|m.as_str()==*k)).collect();
    if g.migraciones.iter().map(String::as_str).ne(orden.into_iter()){return Err(INVALIDO);}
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
      modificados:b.iter().filter(|(id,i)|a.get(*id).is_some_and(|j|j!=*i)).count(),advertencias_historial:advertencias(g)})
}
fn restaurar(c:&mut Connection,r:Restauracion)->Result<(),ApiError>{
    if !r.confirmado{return Err(INVALIDO);}
    let tx=c.transaction().map_err(|_|INTERNAL)?;
    aplicar(&tx,&r)?;
    // El archivo generado por cualquiera de los clientes debe reproducirse exactamente.
    if revision(&capturar(&tx)?)?!=r.revision_archivo{return Err(CONFLICTO);}
    tx.commit().map_err(|_|INTERNAL)
}
// Una base verdaderamente nueva no contiene ningún estado que respaldar.
// No confundir una colección vaciada, un historial huérfano o una base
// sin su marcador initialized con una instalación sin datos.
fn base_nueva(c:&Connection,g:&Guardado)->Result<bool,ApiError>{
    if !g.items.is_empty()||!g.history.is_empty()||!g.migraciones.is_empty()
      ||g.secuencia_items!=0||g.secuencia_history!=0{return Ok(false);}
    let sin_datos:bool=c.query_row(
      "SELECT NOT EXISTS(SELECT 1 FROM metadata)
        AND NOT EXISTS(SELECT 1 FROM save_recovery)
        AND NOT EXISTS(SELECT 1 FROM save_recovery_integrity)",[],|r|r.get(0)).map_err(|_|INTERNAL)?;
    Ok(sin_datos&&secuencia(c,"save_recovery")?==0)
}
fn aplicar(tx:&rusqlite::Transaction<'_>,r:&Restauracion)->Result<(),ApiError>{
    let previo=vista(tx,&r.guardado)?;
    if previo.revision!=r.revision||previo.revision_archivo!=r.revision_archivo{return Err(CONFLICTO);}
    if previo.sin_cambios{return Ok(());}
    let anterior=capturar(&tx)?;
    // Solo omitir la copia si no existe absolutamente ningún estado anterior.
    if !base_nueva(tx,&anterior)?{
        validar(&anterior).map_err(|_|DANADO)?;
        let copia=serde_json::to_string(&anterior).map_err(|_|INTERNAL)?;
        let sello=revision(&anterior)?;
        tx.execute("INSERT INTO save_recovery(payload) VALUES(?1)",[copia]).map_err(|_|INTERNAL)?;
        let id=tx.last_insert_rowid();
        tx.execute("INSERT INTO save_recovery_integrity(id,sha256) VALUES(?1,?2)",params![id,sello]).map_err(|_|INTERNAL)?;
        // Mantener cinco puntos de recuperación; no modificar archivos de imágenes.
        tx.execute("DELETE FROM save_recovery WHERE id NOT IN (SELECT id FROM save_recovery ORDER BY id DESC LIMIT 5)",[]).map_err(|_|INTERNAL)?;
    }
    tx.execute("DELETE FROM history",[]).map_err(|_|INTERNAL)?;
    tx.execute("DELETE FROM items",[]).map_err(|_|INTERNAL)?;
    for i in &r.guardado.items{
        tx.execute("INSERT INTO items(id,payload) VALUES(?1,?2)",params![i.id,serde_json::to_string(i).map_err(|_|INTERNAL)?]).map_err(|_|INTERNAL)?;
    }
    for h in &r.guardado.history{
        tx.execute("INSERT INTO history(id,item_id,action,name,previous_quantity,quantity,created_at) VALUES(?1,?2,?3,?4,?5,?6,?7)",
          params![h.id,h.item_id,h.action,h.name,h.previous_quantity,h.quantity,h.created_at]).map_err(|_|INTERNAL)?;
    }
    for (tabla,seq) in [("items",r.guardado.secuencia_items),("history",r.guardado.secuencia_history)]{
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
pub(super) async fn exportar(State(db):State<Db>)->Result<Json<Guardado>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;let g=capturar(&c)?;validar(&g)?;Ok(Json(g))
}
pub(super) async fn previsualizar(State(db):State<Db>,Json(g):Json<Guardado>)->Result<Json<VistaPrevia>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(vista(&c,&g)?))
}
pub(super) async fn importar(State(db):State<Db>,Json(r):Json<Restauracion>)->Result<StatusCode,ApiError>{
    let mut c=db.lock().map_err(|_|INTERNAL)?;restaurar(&mut c,r)?;Ok(StatusCode::NO_CONTENT)
}
// Una advertencia de historial nunca borra ni corrige automáticamente datos antiguos.
fn advertencias(g:&Guardado)->usize{
    let mut ultimos=BTreeMap::new();let mut avisos=0;
    for h in g.history.iter().rev(){
        if let Some(previo)=ultimos.insert(h.item_id,h.quantity){if previo!=h.previous_quantity{avisos+=1;}}
        let coherente=match h.action.as_str(){"Entrada"=>h.quantity>h.previous_quantity,"Salida"=>h.quantity<h.previous_quantity,"Edición"=>h.quantity==h.previous_quantity,"Creación"=>h.previous_quantity==0,"Eliminación"=>h.quantity==0,_=>false};
        if !coherente{avisos+=1;}
    }
    let actuales:BTreeMap<_,_>=g.items.iter().map(|i|(i.id,i.quantity)).collect();
    for(id,q)in ultimos{if actuales.get(&id).copied().unwrap_or(0)!=q{avisos+=1;}}
    avisos
}
#[derive(Serialize)]
struct Copia{ id:i64,fecha:Option<String>,estado:&'static str,registros:Option<usize>,piezas:Option<i64>,movimientos:Option<usize> }
fn leer_copia(c:&Connection,id:i64)->Result<(Guardado,bool),ApiError>{
    let fila:Option<(Option<String>,Option<String>)>=c.query_row(
      "SELECT CASE WHEN length(CAST(r.payload AS BLOB))<=?2 THEN r.payload END,i.sha256 FROM save_recovery r LEFT JOIN save_recovery_integrity i ON r.id=i.id WHERE r.id=?1",
      params![id,LIMITE as i64],|r|Ok((r.get(0)?,r.get(1)?))).optional().map_err(|_|INTERNAL)?;
    let (raw,hash)=fila.ok_or((StatusCode::NOT_FOUND,"No existe la copia solicitada."))?;
    let g:Guardado=serde_json::from_str(&raw.ok_or(DANADO)?).map_err(|_|DANADO)?;
    validar(&g).map_err(|_|DANADO)?;
    if let Some(h)=&hash{if revision(&g)?!=*h{return Err(DANADO);}}
    Ok((g,hash.is_some()))
}
fn copias(c:&Connection)->Result<Vec<Copia>,ApiError>{
    let mut stmt=c.prepare("SELECT r.id,i.creado FROM save_recovery r LEFT JOIN save_recovery_integrity i ON r.id=i.id ORDER BY r.id DESC LIMIT 5").map_err(|_|INTERNAL)?;
    let rows=stmt.query_map([],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,Option<String>>(1)?))).map_err(|_|INTERNAL)?;
    let mut resultado=Vec::new();
    for fila in rows{
        let (id,fecha)=fila.map_err(|_|INTERNAL)?;
        match leer_copia(c,id){
            Ok((g,sellada))=>resultado.push(Copia{id,fecha,estado:if sellada{"verificada"}else{"legada"},registros:Some(g.items.len()),piezas:Some(g.items.iter().map(|i|i.quantity).sum()),movimientos:Some(g.history.len())}),
            Err(e) if e==DANADO=>resultado.push(Copia{id,fecha,estado:"danada",registros:None,piezas:None,movimientos:None}),
            Err(e)=>return Err(e)
        }
    }Ok(resultado)
}
#[derive(Serialize)]
pub(super) struct Integridad{sqlite_ok:bool,coleccion_valida:bool,advertencias_historial:Option<usize>,registros:Option<usize>,piezas:Option<i64>,movimientos:Option<usize>,revision:Option<String>,copias:Vec<Copia>}
fn diagnostico(c:&Connection)->Result<Integridad,ApiError>{
    let sqlite_ok=c.query_row("PRAGMA quick_check(1)",[],|r|r.get::<_,String>(0)).map_err(|_|INTERNAL)?=="ok";
    let g=capturar(c).ok().filter(|g|validar(g).is_ok());
    let revision=g.as_ref().map(revision).transpose()?;
    Ok(Integridad{sqlite_ok,coleccion_valida:g.is_some(),advertencias_historial:g.as_ref().map(advertencias),registros:g.as_ref().map(|g|g.items.len()),piezas:g.as_ref().map(|g|g.items.iter().map(|i|i.quantity).sum()),movimientos:g.as_ref().map(|g|g.history.len()),revision,copias:copias(c)?})
}
pub(super) async fn integridad(State(db):State<Db>)->Result<Json<Integridad>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(diagnostico(&c)?))
}
pub(super) async fn copia(State(db):State<Db>,Path(id):Path<i64>)->Result<Json<Guardado>,ApiError>{
    if id<=0{return Err(INVALIDO);}
    let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(leer_copia(&c,id)?.0))
}
pub(super) async fn anterior(State(db):State<Db>)->Result<Json<Guardado>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;
    let id:Option<i64>=c.query_row("SELECT id FROM save_recovery ORDER BY id DESC LIMIT 1",[],|r|r.get(0)).optional().map_err(|_|INTERNAL)?;
    Ok(Json(leer_copia(&c,id.ok_or((StatusCode::NOT_FOUND,"Todavía no hay una copia previa a restauración."))?)?.0))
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
        let esperado=revision(&g).unwrap();
        let p=vista(&otra,&g).unwrap();restaurar(&mut otra,solicitud(g,p)).unwrap();assert_eq!(all(&otra).unwrap()[0].quantity,3);assert_eq!(get_history(&otra).unwrap().len(),1);
        assert_eq!(revision(&capturar(&otra).unwrap()).unwrap(),esperado);
        assert!(copias(&otra).unwrap().is_empty()); // No generar una copia inválida de una base virgen.
        let g=capturar(&otra).unwrap();let p=vista(&otra,&g).unwrap();assert!(p.sin_cambios);
        restaurar(&mut otra,solicitud(g,p)).unwrap();assert!(copias(&otra).unwrap().is_empty());
    }

    #[test]fn base_no_virgen_invalida_no_se_sobrescribe(){
        let origen=base();
        for sql in [
            "INSERT INTO metadata VALUES('initialized','1')",
            "INSERT INTO metadata VALUES('otra_marca','1')",
            "INSERT INTO sqlite_sequence(name,seq) VALUES('items',5)",
            "INSERT INTO sqlite_sequence(name,seq) VALUES('history',5)",
            "INSERT INTO history(item_id,action,name,previous_quantity,quantity) VALUES(1,'Entrada','Bash',0,1)",
            "INSERT INTO save_recovery(payload) VALUES('{}')",
            "INSERT INTO save_recovery(payload) VALUES('{}'); DELETE FROM save_recovery",
        ]{
            let mut destino=Connection::open_in_memory().unwrap();super::super::schema(&destino).unwrap();esquema(&destino).unwrap();
            destino.execute_batch(sql).unwrap();
            let antes=revision(&capturar(&destino).unwrap()).unwrap();
            let previas:i64=destino.query_row("SELECT COUNT(*) FROM save_recovery",[],|r|r.get(0)).unwrap();
            let g=capturar(&origen).unwrap();let p=vista(&destino,&g).unwrap();
            assert_eq!(restaurar(&mut destino,solicitud(g,p)).unwrap_err(),DANADO,"{sql}");
            assert_eq!(revision(&capturar(&destino).unwrap()).unwrap(),antes);
            assert_eq!(destino.query_row("SELECT COUNT(*) FROM save_recovery",[],|r|r.get::<_,i64>(0)).unwrap(),previas);
        }
        let mut destino=base();destino.execute("DELETE FROM metadata WHERE key='initialized'",[]).unwrap();
        let antes=revision(&capturar(&destino).unwrap()).unwrap();
        let g=capturar(&origen).unwrap();let p=vista(&destino,&g).unwrap();
        assert_eq!(restaurar(&mut destino,solicitud(g,p)).unwrap_err(),DANADO);
        assert_eq!(revision(&capturar(&destino).unwrap()).unwrap(),antes);
    }
    #[test]fn primera_importacion_fallida_es_atomica(){
        let origen=base();let g=capturar(&origen).unwrap();
        let mut destino=Connection::open_in_memory().unwrap();super::super::schema(&destino).unwrap();esquema(&destino).unwrap();
        let antes=revision(&capturar(&destino).unwrap()).unwrap();
        destino.execute_batch("CREATE TRIGGER fallo_insert BEFORE INSERT ON items BEGIN SELECT RAISE(ABORT,'prueba'); END;").unwrap();
        let p=vista(&destino,&g).unwrap();assert!(restaurar(&mut destino,solicitud(g,p)).is_err());
        assert_eq!(revision(&capturar(&destino).unwrap()).unwrap(),antes);
        assert!(base_nueva(&destino,&capturar(&destino).unwrap()).unwrap());
        assert!(copias(&destino).unwrap().is_empty());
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

    #[test]fn copia_sellada_y_alteracion_detectada(){
        let mut c=base();let mut g=capturar(&c).unwrap();g.items[0].quantity=4;
        let p=vista(&c,&g).unwrap();restaurar(&mut c,solicitud(g,p)).unwrap();
        let d=diagnostico(&c).unwrap();assert!(d.sqlite_ok&&d.coleccion_valida);
        assert_eq!(d.copias[0].estado,"verificada");
        let id=d.copias[0].id;let(mut g,_)=leer_copia(&c,id).unwrap();g.items[0].quantity=9;
        c.execute("UPDATE save_recovery SET payload=?1 WHERE id=?2",params![serde_json::to_string(&g).unwrap(),id]).unwrap();
        assert!(leer_copia(&c,id).is_err());assert_eq!(copias(&c).unwrap()[0].estado,"danada");
        assert_eq!(all(&c).unwrap()[0].quantity,4);
    }
    #[test]fn copia_legada_y_rollback_por_fallo_de_almacenamiento(){
        let mut c=base();let g=capturar(&c).unwrap();
        c.execute("INSERT INTO save_recovery(payload) VALUES(?1)",[serde_json::to_string(&g).unwrap()]).unwrap();
        assert_eq!(copias(&c).unwrap()[0].estado,"legada");
        c.execute_batch("CREATE TRIGGER fallo_copia BEFORE INSERT ON save_recovery_integrity BEGIN SELECT RAISE(ABORT,'prueba'); END;").unwrap();
        let anterior=revision(&g).unwrap();let mut g=g;g.items[0].quantity=8;let p=vista(&c,&g).unwrap();
        assert!(restaurar(&mut c,solicitud(g,p)).is_err());
        assert_eq!(revision(&capturar(&c).unwrap()).unwrap(),anterior);
        assert_eq!(copias(&c).unwrap().len(),1);
    }
    #[test]fn orden_invalido_y_advertencia_no_destructiva(){
        let mut c=base();let mut g=capturar(&c).unwrap();let mut extra=g.items[0].clone();extra.id=2;g.items.insert(0,extra);g.secuencia_items=2;
        assert!(vista(&c,&g).is_err());
        super::super::mover(&mut c,1,super::super::Movimiento{cantidad_anterior:2,cambio:1}).unwrap();
        let mut g=capturar(&c).unwrap();g.items[0].quantity=5;assert_eq!(advertencias(&g),1);
        assert!(validar(&g).is_ok());
    }
    #[test]fn intercambio_local_exacto_y_copia_previa(){
        let mut origen=base();let mut destino=base();
        super::super::mover(&mut origen,1,super::super::Movimiento{cantidad_anterior:2,cambio:1}).unwrap();
        super::super::mover(&mut destino,1,super::super::Movimiento{cantidad_anterior:2,cambio:1}).unwrap();
        super::super::mover(&mut destino,1,super::super::Movimiento{cantidad_anterior:3,cambio:1}).unwrap();
        let antes=revision(&capturar(&destino).unwrap()).unwrap();
        let g=capturar(&origen).unwrap();let esperado=revision(&g).unwrap();
        let json=serde_json::to_string(&g).unwrap();
        let g:Guardado=serde_json::from_str(&json).unwrap();
        let p=vista(&destino,&g).unwrap();restaurar(&mut destino,solicitud(g,p)).unwrap();
        assert_eq!(revision(&capturar(&destino).unwrap()).unwrap(),esperado);
        assert_eq!(get_history(&destino).unwrap().len(),1);
        let copia:String=destino.query_row("SELECT payload FROM save_recovery ORDER BY id DESC LIMIT 1",[],|r|r.get(0)).unwrap();
        assert_eq!(revision(&serde_json::from_str(&copia).unwrap()).unwrap(),antes);
        let g=capturar(&destino).unwrap();let p=vista(&destino,&g).unwrap();assert!(p.sin_cambios);
        restaurar(&mut destino,solicitud(g,p)).unwrap();
        assert_eq!(destino.query_row("SELECT COUNT(*) FROM save_recovery",[],|r|r.get::<_,i64>(0)).unwrap(),1);
    }
}
