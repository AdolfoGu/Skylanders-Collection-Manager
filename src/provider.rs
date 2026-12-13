//! Optional, licensed PriceCharting guide integration. No scraping or sale fabrication.
use super::{load, all, ApiError, Db, Item, INTERNAL, INVALID, MISSING};
use axum::{extract::{Path,State},http::StatusCode,Json};
use rusqlite::{params,Connection,OptionalExtension};
use serde::{Deserialize,Serialize};
use serde_json::Value;
use std::{sync::OnceLock,time::{Duration,Instant}};
use tokio::sync::Mutex;

const NO_TOKEN:ApiError=(StatusCode::SERVICE_UNAVAILABLE,"Configura PRICECHARTING_TOKEN en .env (requiere suscripción).");
const UPSTREAM:ApiError=(StatusCode::BAD_GATEWAY,"Proveedor no disponible o respuesta no válida. No se modificaron precios.");
const STALE:ApiError=(StatusCode::CONFLICT,"El artículo cambió; confirma nuevamente la variante y el empaque.");
fn token()->Option<String>{std::env::var("PRICECHARTING_TOKEN").ok().filter(|v|!v.trim().is_empty())}
fn fingerprint(i:&Item)->String{serde_json::json!([i.name,i.series,i.category,i.condition,i.packaging]).to_string()}
fn valid_id(s:&str)->bool{!s.is_empty()&&s.len()<=20&&s.bytes().all(|x|x.is_ascii_digit())}
fn valid_basis(s:&str)->bool{matches!(s,"loose"|"cib"|"new")}
fn price(v:&Value,basis:&str)->Option<i64>{let k=match basis{"loose"=>"loose-price","cib"=>"cib-price","new"=>"new-price",_=>return None};v.get(k)?.as_i64().filter(|p|*p>0&&*p<=100_000_000_000)}
fn client()->Result<reqwest::Client,ApiError>{reqwest::Client::builder().timeout(Duration::from_secs(20)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|UPSTREAM)}
static LAST:OnceLock<Mutex<Option<Instant>>>=OnceLock::new();
async fn pc(path:&str,key:&str,value:&str)->Result<Value,ApiError>{
    let t=token().ok_or(NO_TOKEN)?;
    let mut last=LAST.get_or_init(||Mutex::new(None)).lock().await;
    if let Some(when)=*last{let elapsed=when.elapsed();let interval=Duration::from_millis(1150);if elapsed<interval{tokio::time::sleep(interval-elapsed).await;}}
    *last=Some(Instant::now());
    let response=client()?.get(format!("https://www.pricecharting.com/api/{path}")).query(&[("t",t.as_str()),(key,value)]).send().await.map_err(|_|UPSTREAM)?;
    if !response.status().is_success(){return Err((StatusCode::BAD_GATEWAY,"PriceCharting rechazó la consulta. Revisa el token, suscripción y límites."));}
    let json:Value=response.json().await.map_err(|_|UPSTREAM)?;
    if json["status"]!="success"{return Err(UPSTREAM);}
    Ok(json)
}
#[derive(Clone,Deserialize)]
struct Fx {date:String,base:String,quote:String,rate:f64}
static FX:OnceLock<Mutex<Option<(Instant,Fx)>>>=OnceLock::new();
async fn fx()->Result<Fx,ApiError>{
    let mut cache=FX.get_or_init(||Mutex::new(None)).lock().await;
    if let Some((when,v))=&*cache{if when.elapsed()<Duration::from_secs(3600){return Ok(v.clone());}}
    let f:Fx=client()?.get("https://api.frankfurter.dev/v2/rate/USD/MXN").send().await.map_err(|_|UPSTREAM)?.error_for_status().map_err(|_|UPSTREAM)?.json().await.map_err(|_|UPSTREAM)?;
    if f.base!="USD"||f.quote!="MXN"||!f.rate.is_finite()||f.rate<=0.0||f.rate>1000.0||f.date.len()!=10{return Err(UPSTREAM);}
    *cache=Some((Instant::now(),f.clone()));Ok(f)
}
pub(super) fn schema(c:&Connection)->rusqlite::Result<()>{
    c.execute_batch("CREATE TABLE IF NOT EXISTS provider_mappings(
        item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL, product_name TEXT NOT NULL, basis TEXT NOT NULL, fingerprint TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS provider_quotes(
        id INTEGER PRIMARY KEY AUTOINCREMENT,item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,basis TEXT NOT NULL,fingerprint TEXT NOT NULL,usd_cents INTEGER NOT NULL,
        mxn_cents INTEGER NOT NULL,fx_micros INTEGER NOT NULL,fx_date TEXT NOT NULL,
        observed_date TEXT NOT NULL DEFAULT (date('now')),
        UNIQUE(item_id,product_id,basis,fingerprint,observed_date));
        CREATE INDEX IF NOT EXISTS provider_quote_item ON provider_quotes(item_id,observed_date);")
}
#[derive(Clone,Serialize)]
pub(super) struct Candidate {product_id:String,product_name:String,console:String,loose:Option<i64>,cib:Option<i64>,new:Option<i64>}
fn candidate(v:&Value)->Option<Candidate>{
    let id=v.get("id")?.as_str()?;let name=v.get("product-name")?.as_str()?;let console=v.get("console-name")?.as_str()?;
    if !valid_id(id)||!console.eq_ignore_ascii_case("Skylanders")||name.is_empty(){return None;}
    Some(Candidate{product_id:id.into(),product_name:name.into(),console:console.into(),loose:price(v,"loose"),cib:price(v,"cib"),new:price(v,"new")})
}
#[derive(Deserialize)]
pub(super) struct Selection{product_id:String,basis:String}
#[derive(Clone,Serialize)]
struct Mapping{item_id:i64,product_id:String,product_name:String,basis:String,valid:bool}
#[derive(Serialize)]
pub(super) struct Status{enabled:bool,mappings:Vec<Mapping>}
#[derive(Serialize)]
pub(super) struct Quote{item_id:i64,product_id:String,basis:String,usd_cents:i64,mxn_cents:i64,fx_micros:i64,fx_date:String,observed_date:String}
fn mapping(c:&Connection,i:&Item)->Result<Option<Mapping>,ApiError>{
    let m=c.query_row("SELECT product_id,product_name,basis,fingerprint FROM provider_mappings WHERE item_id=?1",[i.id],|r|Ok(Mapping{item_id:i.id,product_id:r.get(0)?,product_name:r.get(1)?,basis:r.get(2)?,valid:r.get::<_,String>(3)?==fingerprint(i)})).optional().map_err(|_|INTERNAL)?;
    Ok(m)
}
pub(super) async fn status(State(db):State<Db>)->Result<Json<Status>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;let mut mappings=Vec::new();
    for i in all(&c)?{if let Some(m)=mapping(&c,&i)?{mappings.push(m)}}
    Ok(Json(Status{enabled:token().is_some(),mappings}))
}
pub(super) async fn search(State(db):State<Db>,Path(id):Path<i64>)->Result<Json<Vec<Candidate>>,ApiError>{
    let i={let c=db.lock().map_err(|_|INTERNAL)?;load(&c,id)?};
    let data=pc("products","q",&format!("Skylanders {} {}",i.name,i.series)).await?;
    let results=data["products"].as_array().ok_or(UPSTREAM)?;
    Ok(Json(results.iter().filter_map(candidate).collect()))
}
fn save_quote(c:&Connection,i:&Item,m:&Mapping,amount:i64,f:&Fx)->Result<Quote,ApiError>{
    let date_ok:bool=c.query_row("SELECT COALESCE(date(?1,'+0 days')=?1 AND date(?1) BETWEEN date('now','-7 days') AND date('now'),0)",[&f.date],|r|r.get(0)).map_err(|_|INTERNAL)?;
    if !date_ok{return Err((StatusCode::BAD_GATEWAY,"Tipo de cambio no vigente; precio anterior conservado."));}
    let rate=(f.rate*1_000_000.0).round() as i64;
    let mxn=(i128::from(amount)*i128::from(rate)+500_000)/1_000_000;
    if mxn<=0||mxn>100_000_000_000{return Err(UPSTREAM);}
    let today:String=c.query_row("SELECT date('now')",[],|r|r.get(0)).map_err(|_|INTERNAL)?;
    c.execute("INSERT INTO provider_quotes(item_id,product_id,basis,fingerprint,usd_cents,mxn_cents,fx_micros,fx_date,observed_date) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9)
        ON CONFLICT(item_id,product_id,basis,fingerprint,observed_date) DO UPDATE SET usd_cents=excluded.usd_cents,mxn_cents=excluded.mxn_cents,fx_micros=excluded.fx_micros,fx_date=excluded.fx_date",
        params![i.id,m.product_id,m.basis,fingerprint(i),amount,mxn as i64,rate,f.date,today]).map_err(|_|INTERNAL)?;
    Ok(Quote{item_id:i.id,product_id:m.product_id.clone(),basis:m.basis.clone(),usd_cents:amount,mxn_cents:mxn as i64,fx_micros:rate,fx_date:f.date.clone(),observed_date:today})
}
async fn fetch_product(id:&str,basis:&str)->Result<(Candidate,i64,Fx),ApiError>{
    if !valid_id(id)||!valid_basis(basis){return Err(INVALID);}
    let v=pc("product","id",id).await?;
    let product=candidate(&v).filter(|p|p.product_id==id).ok_or(UPSTREAM)?;
    let amount=price(&v,basis).ok_or((StatusCode::UNPROCESSABLE_ENTITY,"No hay precio para el empaque elegido."))?;
    let f=fx().await?;Ok((product,amount,f))
}
pub(super) async fn bind(State(db):State<Db>,Path(id):Path<i64>,Json(s):Json<Selection>)->Result<Json<Quote>,ApiError>{
    let before={let c=db.lock().map_err(|_|INTERNAL)?;load(&c,id)?};
    let (p,amount,f)=fetch_product(&s.product_id,&s.basis).await?;
    let mut c=db.lock().map_err(|_|INTERNAL)?;let tx=c.transaction().map_err(|_|INTERNAL)?;
    let i=load(&tx,id)?;if fingerprint(&before)!=fingerprint(&i){return Err(STALE);}
    let m=Mapping{item_id:id,product_id:p.product_id,product_name:p.product_name,basis:s.basis,valid:true};
    tx.execute("INSERT INTO provider_mappings(item_id,product_id,product_name,basis,fingerprint) VALUES(?1,?2,?3,?4,?5)
        ON CONFLICT(item_id) DO UPDATE SET product_id=excluded.product_id,product_name=excluded.product_name,basis=excluded.basis,fingerprint=excluded.fingerprint",
        params![id,m.product_id,m.product_name,m.basis,fingerprint(&i)]).map_err(|_|INTERNAL)?;
    let q=save_quote(&tx,&i,&m,amount,&f)?;tx.commit().map_err(|_|INTERNAL)?;Ok(Json(q))
}
pub(super) async fn refresh(State(db):State<Db>,Path(id):Path<i64>)->Result<Json<Quote>,ApiError>{
    let (before,m)={let c=db.lock().map_err(|_|INTERNAL)?;let i=load(&c,id)?;let m=mapping(&c,&i)?.ok_or(MISSING)?;if !m.valid{return Err(STALE);} (i,m)};
    let (p,amount,f)=fetch_product(&m.product_id,&m.basis).await?;
    let c=db.lock().map_err(|_|INTERNAL)?;let i=load(&c,id)?;
    let current=mapping(&c,&i)?.ok_or(MISSING)?;
    if !current.valid||fingerprint(&i)!=fingerprint(&before)||current.product_id!=m.product_id||current.basis!=m.basis||p.product_name!=m.product_name{return Err(STALE);}
    Ok(Json(save_quote(&c,&i,&m,amount,&f)?))
}
pub(super) fn current(c:&Connection,i:&Item)->Result<Option<i64>,ApiError>{
    if token().is_none(){return Ok(None);}
    c.query_row("SELECT q.mxn_cents FROM provider_quotes q JOIN provider_mappings m ON m.item_id=q.item_id AND m.product_id=q.product_id AND m.basis=q.basis AND m.fingerprint=q.fingerprint
        WHERE q.item_id=?1 AND q.fingerprint=?2 AND q.observed_date>=date('now','-7 days') ORDER BY q.observed_date DESC,q.id DESC LIMIT 1",
        params![i.id,fingerprint(i)],|r|r.get(0)).optional().map_err(|_|INTERNAL)
}
pub(super) async fn history(State(db):State<Db>,Path(id):Path<i64>)->Result<Json<Vec<Quote>>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;load(&c,id)?;
    if token().is_none(){return Ok(Json(Vec::new()));}
    let mut s=c.prepare("SELECT item_id,product_id,basis,usd_cents,mxn_cents,fx_micros,fx_date,observed_date FROM provider_quotes WHERE item_id=?1 ORDER BY observed_date DESC,id DESC").map_err(|_|INTERNAL)?;
    let rows=s.query_map([id],|r|Ok(Quote{item_id:r.get(0)?,product_id:r.get(1)?,basis:r.get(2)?,usd_cents:r.get(3)?,mxn_cents:r.get(4)?,fx_micros:r.get(5)?,fx_date:r.get(6)?,observed_date:r.get(7)?})).map_err(|_|INTERNAL)?;
    Ok(Json(rows.collect::<Result<Vec<_>,_>>().map_err(|_|INTERNAL)?))
}
pub(super) async fn purge(State(db):State<Db>)->Result<StatusCode,ApiError>{
    let mut c=db.lock().map_err(|_|INTERNAL)?;let tx=c.transaction().map_err(|_|INTERNAL)?;
    tx.execute("DELETE FROM provider_quotes",[]).map_err(|_|INTERNAL)?;tx.execute("DELETE FROM provider_mappings",[]).map_err(|_|INTERNAL)?;tx.commit().map_err(|_|INTERNAL)?;
    Ok(StatusCode::NO_CONTENT)
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn strict_candidate(){let v=serde_json::json!({"id":"123","product-name":"Bash","console-name":"Skylanders","loose-price":1200,"new-price":0});let c=candidate(&v).unwrap();assert_eq!(c.loose,Some(1200));assert_eq!(c.new,None);assert!(candidate(&serde_json::json!({"id":"123","product-name":"Bash","console-name":"Other"})).is_none());assert!(!valid_id("../api"));}
    #[test]fn additive_schema(){let c=Connection::open_in_memory().unwrap();super::super::schema(&c).unwrap();schema(&c).unwrap();schema(&c).unwrap();assert_eq!(c.query_row("SELECT count(*) FROM provider_quotes",[],|r|r.get::<_,i64>(0)).unwrap(),0);}
}
