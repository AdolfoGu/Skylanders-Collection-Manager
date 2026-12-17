mod save;
mod three_saves;
mod monitor;
mod turn_sync;
#[cfg(not(target_os = "android"))]
mod auth;
mod catalog;
#[cfg(any(target_os = "android",test))]
mod drive_sync;
use axum::{extract::{Path, State}, http::{StatusCode, header, HeaderValue}, routing::{get, put}, Json, Router};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::{sync::{Arc, Mutex}, path::PathBuf};
use tower_http::{services::ServeDir, set_header::SetResponseHeaderLayer};

type Db = Arc<Mutex<Connection>>;
type ApiError = (StatusCode, &'static str);
const INTERNAL: ApiError = (StatusCode::INTERNAL_SERVER_ERROR,"Error de almacenamiento");
const INVALID: ApiError = (StatusCode::BAD_REQUEST,"Datos inválidos");
const MISSING: ApiError = (StatusCode::NOT_FOUND,"Artículo no encontrado");

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
struct Item {
    id: i64, name: String, series: String, category: String, source_cell: String, image: String,
    quantity: i64, condition: String, packaging: String, notes: String, priority: String,
    purchase_cents: i64,
    // Campo heredado para conservar compatibilidad con SQLite.
    #[serde(default)] value_cents: i64,
    location: String, wishlist: bool,
}
impl Item {
    fn validate(&self) -> Result<(),ApiError> {
        if [&self.name,&self.series,&self.category].iter().any(|s|s.trim().is_empty() || s.len()>200)
            || self.quantity<0 || self.quantity>10000 || self.purchase_cents<0 || self.value_cents<0
            || self.purchase_cents>100_000_000_000 || self.value_cents>100_000_000_000
            || self.notes.len()>10000 || [&self.condition,&self.packaging,&self.priority,&self.location].iter().any(|s|s.len()>500) {
            return Err(INVALID);
        } Ok(())
    }
}
fn schema(c:&Connection)->rusqlite::Result<()> {
    c.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL, action TEXT NOT NULL, name TEXT NOT NULL, previous_quantity INTEGER NOT NULL, quantity INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);")
}
fn load(c:&Connection,id:i64)->Result<Item,ApiError>{
    let json:Option<String>=c.query_row("SELECT payload FROM items WHERE id=?1",[id],|r|r.get(0)).optional().map_err(|_|INTERNAL)?;
    serde_json::from_str(&json.ok_or(MISSING)?).map_err(|_|INTERNAL)
}
fn all(c:&Connection)->Result<Vec<Item>,ApiError>{
    let mut stmt=c.prepare("SELECT payload FROM items ORDER BY id").map_err(|_|INTERNAL)?;
    let rows=stmt.query_map([],|r|r.get::<_,String>(0)).map_err(|_|INTERNAL)?;
    rows.map(|r|serde_json::from_str(&r.map_err(|_|INTERNAL)?).map_err(|_|INTERNAL)).collect()
}
fn seed(c:&mut Connection, items:&[Item])->Result<(),ApiError>{
    let tx=c.transaction().map_err(|_|INTERNAL)?;
    let initialized:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM metadata WHERE key='initialized')",[],|r|r.get(0)).map_err(|_|INTERNAL)?;
    if initialized {return Ok(())}
    for i in items {
        i.validate()?;
        tx.execute("INSERT INTO items(id,payload) VALUES(?1,?2)",params![i.id,serde_json::to_string(i).map_err(|_|INTERNAL)?]).map_err(|_|INTERNAL)?;
    }
    tx.execute("INSERT INTO metadata VALUES('initialized','1')",[]).map_err(|_|INTERNAL)?;
    tx.commit().map_err(|_|INTERNAL)
}
async fn list(State(db):State<Db>)->Result<Json<Vec<Item>>,ApiError>{let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(all(&c)?))}
async fn add(State(db):State<Db>,Json(mut i):Json<Item>)->Result<(StatusCode,Json<Item>),ApiError>{
    i.value_cents=0; i.validate()?; i.image.clear(); i.source_cell.clear();
    let mut c=db.lock().map_err(|_|INTERNAL)?; let tx=c.transaction().map_err(|_|INTERNAL)?;
    tx.execute("INSERT INTO items(payload) VALUES('{}')",[]).map_err(|_|INTERNAL)?; i.id=tx.last_insert_rowid();
    tx.execute("UPDATE items SET payload=?1 WHERE id=?2",params![serde_json::to_string(&i).map_err(|_|INTERNAL)?,i.id]).map_err(|_|INTERNAL)?;
    log(&tx,&i,"Creación",0)?; tx.commit().map_err(|_|INTERNAL)?; Ok((StatusCode::CREATED,Json(i)))
}
fn log(c:&Connection,i:&Item,action:&str,before:i64)->Result<(),ApiError>{
    c.execute("INSERT INTO history(item_id,action,name,previous_quantity,quantity) VALUES(?1,?2,?3,?4,?5)",params![i.id,action,i.name,before,i.quantity]).map_err(|_|INTERNAL)?; Ok(())
}
async fn update(State(db):State<Db>,Path(id):Path<i64>,Json(mut i):Json<Item>)->Result<Json<Item>,ApiError>{
    let mut c=db.lock().map_err(|_|INTERNAL)?;let tx=c.transaction().map_err(|_|INTERNAL)?;
    let old=load(&tx,id)?; i.id=id;i.image=old.image;i.source_cell=old.source_cell;i.value_cents=old.value_cents;i.validate()?;
    tx.execute("UPDATE items SET payload=?1 WHERE id=?2",params![serde_json::to_string(&i).map_err(|_|INTERNAL)?,id]).map_err(|_|INTERNAL)?;
    log(&tx,&i,if i.quantity>old.quantity{"Entrada"}else if i.quantity<old.quantity{"Salida"}else{"Edición"},old.quantity)?;tx.commit().map_err(|_|INTERNAL)?;Ok(Json(i))
}
#[derive(Deserialize)]
struct Movimiento { cantidad_anterior: i64, cambio: i64 }
// Actualiza la cantidad y el historial en una sola transacción.
fn mover(c:&mut Connection,id:i64,m:Movimiento)->Result<Item,ApiError>{
    if m.cambio==0 || !(-10000..=10000).contains(&m.cambio) || !(0..=10000).contains(&m.cantidad_anterior){return Err(INVALID);}
    let tx=c.transaction().map_err(|_|INTERNAL)?;
    let mut i=load(&tx,id)?;
    let anterior=i.quantity;
    if anterior!=m.cantidad_anterior{return Err((StatusCode::CONFLICT,"La cantidad cambió. Actualiza el inventario e inténtalo de nuevo."));}
    i.quantity=anterior.checked_add(m.cambio).ok_or(INVALID)?;
    i.validate()?;
    tx.execute("UPDATE items SET payload=?1 WHERE id=?2",params![serde_json::to_string(&i).map_err(|_|INTERNAL)?,id]).map_err(|_|INTERNAL)?;
    log(&tx,&i,if m.cambio>0{"Entrada"}else{"Salida"},anterior)?;
    tx.commit().map_err(|_|INTERNAL)?;
    Ok(i)
}
async fn movimiento(State(db):State<Db>,Path(id):Path<i64>,Json(m):Json<Movimiento>)->Result<Json<Item>,ApiError>{
    let mut c=db.lock().map_err(|_|INTERNAL)?;
    Ok(Json(mover(&mut c,id,m)?))
}
async fn remove(State(db):State<Db>,Path(id):Path<i64>)->Result<StatusCode,ApiError>{
    let mut c=db.lock().map_err(|_|INTERNAL)?; let tx=c.transaction().map_err(|_|INTERNAL)?;let mut i=load(&tx,id)?;let before=i.quantity;i.quantity=0;
    log(&tx,&i,"Eliminación",before)?;tx.execute("DELETE FROM items WHERE id=?1",[id]).map_err(|_|INTERNAL)?;tx.commit().map_err(|_|INTERNAL)?;Ok(StatusCode::NO_CONTENT)
}
#[derive(Serialize,Deserialize)]
struct History {id:i64,item_id:i64,action:String,name:String,previous_quantity:i64,quantity:i64,created_at:String}
fn get_history(c:&Connection)->Result<Vec<History>,ApiError>{historial(c,None)}
fn historial(c:&Connection,id:Option<i64>)->Result<Vec<History>,ApiError>{
    let mut stmt=c.prepare("SELECT id,item_id,action,name,previous_quantity,quantity,created_at FROM history WHERE (?1 IS NULL OR item_id=?1) ORDER BY id DESC").map_err(|_|INTERNAL)?;
    let rows=stmt.query_map([id],|r|Ok(History{id:r.get(0)?,item_id:r.get(1)?,action:r.get(2)?,name:r.get(3)?,previous_quantity:r.get(4)?,quantity:r.get(5)?,created_at:r.get(6)?})).map_err(|_|INTERNAL)?;
    rows.collect::<Result<Vec<_>,_>>().map_err(|_|INTERNAL)
}
async fn history(State(db):State<Db>)->Result<Json<Vec<History>>,ApiError>{let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(get_history(&c)?))}
async fn historial_articulo(State(db):State<Db>,Path(id):Path<i64>)->Result<Json<Vec<History>>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;
    load(&c,id)?;
    Ok(Json(historial(&c,Some(id))?))
}
async fn backup(State(db):State<Db>)->Result<Json<serde_json::Value>,ApiError>{let c=db.lock().map_err(|_|INTERNAL)?; Ok(Json(serde_json::json!({"version":1,"items":all(&c)?,"history":get_history(&c)?})))}
#[cfg(not(target_os = "android"))]
#[tokio::main]
async fn main()->Result<(),Box<dyn std::error::Error>>{
    let data=PathBuf::from(std::env::var("DATA_DIR").unwrap_or_else(|_|"data".into()));std::fs::create_dir_all(data.join("images"))?;
    let mut c=Connection::open(data.join("collection.db"))?;schema(&c)?;save::esquema(&c)?;
    if data.join("seed.json").exists(){let items:Vec<Item>=serde_json::from_slice(&std::fs::read(data.join("seed.json"))?)?;seed(&mut c,&items).map_err(|e|std::io::Error::other(e.1))?;}
    catalog::expand(&mut c).map_err(|e|std::io::Error::other(e.1))?;
    let db=Arc::new(Mutex::new(c));let autenticacion=auth::Auth::iniciar(db.clone())?;
    let app=Router::new().route("/login",get(auth::login)).route("/login.css",get(||async{([(header::CONTENT_TYPE,"text/css; charset=utf-8")],include_str!("../web/login.css"))})).route("/profile",get(||async{axum::response::Html(include_str!("../web/index.html"))})).route("/auth/google",get(auth::iniciar_google)).route("/auth/google/callback",get(auth::callback)).route("/auth/logout",axum::routing::post(auth::cerrar)).route("/api/profile",get(auth::perfil)).route("/api/drive/status",get(auth::drive::estado)).route("/api/drive/connect",axum::routing::post(auth::drive::conectar)).route("/auth/drive/callback",get(auth::drive::callback)).route("/api/drive/disconnect",axum::routing::post(auth::drive::desconectar)).route("/api/drive/backup",axum::routing::post(auth::drive::subir)).route("/api/drive/automatic",axum::routing::post(auth::drive::automatico)).route("/api/drive/sync",axum::routing::post(auth::drive::sync)).route("/api/drive/monitor",axum::routing::post(auth::drive::monitor::comprobar_oficial)).route("/api/drive/turn-prepare",axum::routing::post(auth::drive::turnos::preparar)).route("/api/drive/turn-export",get(auth::drive::turnos::exportar)).route("/api/drive/turn-sync",axum::routing::post(auth::drive::turnos::sincronizar)).route("/api/drive/protocol-probe",axum::routing::post(auth::drive::preflight::probar)).route("/api/drive/lock-probe",axum::routing::post(auth::drive::preflight::probar_exclusion)).route("/api/drive/migration/export",get(auth::drive::migracion::exportar)).route("/api/drive/migration/init",axum::routing::post(auth::drive::migracion::inicializar).layer(axum::extract::DefaultBodyLimit::max(32*1024*1024))).route("/api/drive/migration/retire",axum::routing::post(auth::drive::migracion::retirar).layer(axum::extract::DefaultBodyLimit::max(32*1024*1024))).route("/api/drive/conflicts/export",axum::routing::post(auth::drive::conflictos::exportar)).route("/api/drive/conflicts",get(auth::drive::conflictos::opciones)).route("/api/drive/conflicts/compare",axum::routing::post(auth::drive::conflictos::comparar)).route("/api/drive/conflicts/resolve",axum::routing::post(auth::drive::conflictos::resolver)).route("/api/drive/latest",get(auth::drive::ultima)).route("/api/items",get(list).post(add)).route("/api/items/{id}",put(update).delete(remove)).route("/api/items/{id}/movements",axum::routing::post(movimiento).get(historial_articulo)).route("/api/history",get(history)).route("/api/backup",get(backup)).route("/api/save",get(save::exportar)).route("/api/save/preview",axum::routing::post(save::previsualizar).layer(axum::extract::DefaultBodyLimit::max(save::LIMITE))).route("/api/save/restore",axum::routing::post(save::importar).layer(axum::extract::DefaultBodyLimit::max(save::LIMITE))).route("/api/save/previous",get(save::anterior)).route("/api/health",get(||async{"ok"}))
      .nest_service("/images",ServeDir::new(data.join("images"))).fallback_service(ServeDir::new("web"))
      .layer(axum::middleware::from_fn_with_state(autenticacion.clone(),auth::guardia))
      .layer(axum::Extension(autenticacion))
      .layer(SetResponseHeaderLayer::if_not_present(header::X_CONTENT_TYPE_OPTIONS,HeaderValue::from_static("nosniff")))
      .layer(SetResponseHeaderLayer::if_not_present(header::CONTENT_SECURITY_POLICY,HeaderValue::from_static("default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")))
      .with_state(db);
    let bind=std::env::var("BIND_ADDR").unwrap_or_else(|_|"127.0.0.1:8080".into());let listener=tokio::net::TcpListener::bind(&bind).await?; println!("Skylanders Collection Manager: http://{bind}");axum::serve(listener,app).await?;Ok(())
}
#[cfg(test)] mod tests {use super::*;
    fn item()->Item{Item{id:1,name:"Bash".into(),series:"Spyro".into(),category:"Figura".into(),source_cell:"A7".into(),image:"".into(),quantity:1,condition:"".into(),packaging:"".into(),notes:"".into(),priority:"Normal".into(),purchase_cents:0,value_cents:0,location:"".into(),wishlist:false}}
    #[test] fn seed_idempotent(){let mut c=Connection::open_in_memory().unwrap();schema(&c).unwrap();seed(&mut c,&[item()]).unwrap();seed(&mut c,&[item()]).unwrap();assert_eq!(all(&c).unwrap().len(),1);assert_eq!(load(&c,1).unwrap().quantity,1);}
    #[test] fn invalid_quantity(){let mut i=item();i.quantity=-1;assert!(i.validate().is_err());}
    #[test] fn history_persists(){let c=Connection::open_in_memory().unwrap();schema(&c).unwrap();log(&c,&item(),"Creación",0).unwrap();assert_eq!(get_history(&c).unwrap().len(),1);}

    #[test] fn movimientos_atomicos(){
        let mut c=Connection::open_in_memory().unwrap();schema(&c).unwrap();
        let mut original=item();original.notes="Conservar".into();original.image="bash.jpg".into();
        seed(&mut c,&[original]).unwrap();
        let actualizado=mover(&mut c,1,Movimiento{cantidad_anterior:1,cambio:2}).unwrap();
        assert_eq!(actualizado.quantity,3);assert_eq!(actualizado.notes,"Conservar");assert_eq!(actualizado.image,"bash.jpg");
        assert_eq!(historial(&c,Some(1)).unwrap()[0].action,"Entrada");
        assert_eq!(mover(&mut c,1,Movimiento{cantidad_anterior:1,cambio:1}).unwrap_err().0,StatusCode::CONFLICT);
        assert!(mover(&mut c,1,Movimiento{cantidad_anterior:3,cambio:-4}).is_err());
        assert!(mover(&mut c,1,Movimiento{cantidad_anterior:3,cambio:10000}).is_err());
        assert!(mover(&mut c,1,Movimiento{cantidad_anterior:3,cambio:0}).is_err());
        assert_eq!(load(&c,1).unwrap().quantity,3);assert_eq!(get_history(&c).unwrap().len(),1);
        let salida=mover(&mut c,1,Movimiento{cantidad_anterior:3,cambio:-3}).unwrap();
        assert_eq!(salida.quantity,0);assert_eq!(all(&c).unwrap().len(),1);
        let h=historial(&c,Some(1)).unwrap();assert_eq!(h.len(),2);assert_eq!(h[0].action,"Salida");assert_eq!(h[0].previous_quantity,3);
        assert!(historial(&c,Some(2)).unwrap().is_empty());
    }
}
