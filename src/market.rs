//! Market observations are evidence supplied by the collector, not scraped prices.
use super::{all, load, ApiError, Db, INTERNAL, INVALID, MISSING};
use axum::{extract::{Path, State}, http::StatusCode, Json};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

const MAX_CENTS: i64 = 100_000_000_000;
pub(super) fn schema(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS market_observations (
        id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK(kind IN ('sale','guide','listing')), source TEXT NOT NULL, url TEXT NOT NULL,
        observed_date TEXT NOT NULL, currency TEXT NOT NULL, original_cents INTEGER NOT NULL,
        fx_micros INTEGER NOT NULL, mxn_cents INTEGER NOT NULL,
        condition TEXT NOT NULL, packaging TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE INDEX IF NOT EXISTS market_item_date ON market_observations(item_id, observed_date);
        CREATE UNIQUE INDEX IF NOT EXISTS market_unique_sale ON market_observations(item_id,url) WHERE active=1 AND kind='sale';
        CREATE UNIQUE INDEX IF NOT EXISTS market_unique_reference ON market_observations(item_id,kind,url,observed_date) WHERE active=1 AND kind!='sale';")
}

#[derive(Debug, Deserialize)]
pub(super) struct Input {
    kind: String, source: String, url: String, observed_date: String,
    currency: String, original_cents: i64, fx_micros: i64,
    condition: String, packaging: String,
}
#[derive(Debug, Serialize)]
pub(super) struct Observation {
    id: i64, item_id: i64, kind: String, source: String, url: String, observed_date: String,
    currency: String, original_cents: i64, fx_micros: i64, mxn_cents: i64,
    condition: String, packaging: String, active: bool, created_at: String,
}
#[derive(Debug, Serialize, PartialEq)]
pub(super) struct Estimate {
    item_id: i64, market_cents: Option<i64>, kind: Option<String>, sample_count: usize,
    listing_cents: Option<i64>, listing_count: usize,
}
fn normalized(s: &str) -> String { s.trim().to_lowercase() }
fn convert(amount: i64, rate: i64, currency: &str) -> Result<i64, ApiError> {
    if amount <= 0 || amount > MAX_CENTS || rate <= 0 || rate > 1_000_000_000 ||
        !matches!(currency, "MXN" | "USD") || (currency=="MXN" && rate != 1_000_000) { return Err(INVALID); }
    let cents = (i128::from(amount)*i128::from(rate)+500_000)/1_000_000;
    if cents < 1 || cents > i128::from(MAX_CENTS) { return Err(INVALID); }
    Ok(cents as i64)
}
fn median(values: &mut [i64]) -> Option<i64> {
    if values.is_empty() { return None; }
    values.sort_unstable();
    let mid=values.len()/2;
    Some(if values.len()%2==0 {(values[mid-1]+values[mid]+1)/2} else {values[mid]})
}
fn save(c: &Connection, item_id: i64, i: Input) -> Result<(),ApiError> {
    load(c,item_id)?;
    let url=i.url.trim();
    if !matches!(i.kind.as_str(),"sale"|"guide"|"listing") || i.source.trim().is_empty() || i.source.len()>100 ||
        url.len()>2048 || !url.starts_with("https://") || url.len()<=8 || url.chars().any(char::is_whitespace) ||
        i.condition.trim().is_empty() || i.packaging.trim().is_empty() || i.condition.len()>500 || i.packaging.len()>500 ||
        i.observed_date.len()!=10 {return Err(INVALID);}
    let valid:bool=c.query_row("SELECT COALESCE(date(?1,'+0 days')=?1 AND date(?1)<=date('now'),0)",[&i.observed_date],|r|r.get(0)).map_err(|_|INTERNAL)?;
    if !valid {return Err(INVALID);}
    let mxn=convert(i.original_cents,i.fx_micros,&i.currency)?;
    let duplicate:bool=c.query_row("SELECT EXISTS(SELECT 1 FROM market_observations WHERE item_id=?1 AND kind=?2 AND url=?3 AND active=1 AND (?2='sale' OR observed_date=?4))",
        params![item_id,i.kind,url,i.observed_date],|r|r.get(0)).map_err(|_|INTERNAL)?;
    if duplicate {return Err((StatusCode::CONFLICT,"Referencia duplicada"));}
    c.execute("INSERT INTO market_observations(item_id,kind,source,url,observed_date,currency,original_cents,fx_micros,mxn_cents,condition,packaging) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
        params![item_id,i.kind,i.source.trim(),url,i.observed_date,i.currency,i.original_cents,i.fx_micros,mxn,i.condition.trim(),i.packaging.trim()]).map_err(|_|INTERNAL)?;
    Ok(())
}
pub(super) fn observations(c: &Connection, item: Option<i64>) -> Result<Vec<Observation>,ApiError> {
    let mut s=c.prepare("SELECT id,item_id,kind,source,url,observed_date,currency,original_cents,fx_micros,mxn_cents,condition,packaging,active,created_at FROM market_observations WHERE (?1 IS NULL OR item_id=?1) ORDER BY observed_date DESC,id DESC").map_err(|_|INTERNAL)?;
    let rows=s.query_map([item],|r|Ok(Observation{id:r.get(0)?,item_id:r.get(1)?,kind:r.get(2)?,source:r.get(3)?,url:r.get(4)?,observed_date:r.get(5)?,currency:r.get(6)?,original_cents:r.get(7)?,fx_micros:r.get(8)?,mxn_cents:r.get(9)?,condition:r.get(10)?,packaging:r.get(11)?,active:r.get(12)?,created_at:r.get(13)?})).map_err(|_|INTERNAL)?;
    rows.collect::<Result<Vec<_>,_>>().map_err(|_|INTERNAL)
}
fn estimates(c: &Connection) -> Result<Vec<Estimate>,ApiError> {
    let items=all(c)?;
    let mut index=BTreeMap::new();
    let mut provider_prices=BTreeMap::new();
    for i in items {
        if let Some(price)=super::provider::current(c,&i)?{provider_prices.insert(i.id,price);}
        let condition=if i.condition.trim().is_empty() {"Sin especificar".into()} else {normalized(&i.condition)};
        let packaging=if i.packaging.trim().is_empty() {"Sin especificar".into()} else {normalized(&i.packaging)};
        index.insert(i.id,(normalized(&condition),normalized(&packaging),Vec::<i64>::new(),Vec::<i64>::new(),Vec::<i64>::new()));
    }
    // Recent comparable sales only. For recurring guides/listings, retain the latest observation per URL.
    let mut s=c.prepare("SELECT item_id,kind,mxn_cents,condition,packaging FROM market_observations o
        WHERE active=1 AND observed_date>=date('now','-180 days') AND observed_date<=date('now')
        AND (kind='sale' OR NOT EXISTS(SELECT 1 FROM market_observations n WHERE n.item_id=o.item_id AND n.kind=o.kind AND n.url=o.url AND n.active=1 AND (n.observed_date>o.observed_date OR (n.observed_date=o.observed_date AND n.id>o.id))))").map_err(|_|INTERNAL)?;
    let rows=s.query_map([],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,String>(1)?,r.get::<_,i64>(2)?,r.get::<_,String>(3)?,r.get::<_,String>(4)?))).map_err(|_|INTERNAL)?;
    for row in rows {
        let (id,kind,price,condition,packaging)=row.map_err(|_|INTERNAL)?;
        if let Some((expected_condition,expected_packaging,sales,guides,listings))=index.get_mut(&id) {
            if normalized(&condition)!=*expected_condition || normalized(&packaging)!=*expected_packaging {continue;}
            match kind.as_str() {"sale"=>sales.push(price),"guide"=>guides.push(price),"listing"=>listings.push(price),_=>{}}
        }
    }
    Ok(index.into_iter().map(|(id,(_,_,mut sales,mut guides,mut listings))|{
        let (market_cents,kind,sample_count)=if !sales.is_empty() {(median(&mut sales),Some("sale".into()),sales.len())}
        else if !guides.is_empty() {(median(&mut guides),Some("guide".into()),guides.len())} else if let Some(p)=provider_prices.get(&id) {(Some(*p),Some("provider".into()),1)} else {(None,None,0)};
        Estimate{item_id:id,market_cents,kind,sample_count,listing_cents:median(&mut listings),listing_count:listings.len()}
    }).collect())
}
pub(super) async fn summary(State(db):State<Db>)->Result<Json<Vec<Estimate>>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;Ok(Json(estimates(&c)?))
}
pub(super) async fn list(State(db):State<Db>,Path(id):Path<i64>)->Result<Json<Vec<Observation>>,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;load(&c,id)?;Ok(Json(observations(&c,Some(id))?))
}
pub(super) async fn add(State(db):State<Db>,Path(id):Path<i64>,Json(i):Json<Input>)->Result<StatusCode,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;save(&c,id,i)?;Ok(StatusCode::NO_CONTENT)
}
pub(super) async fn exclude(State(db):State<Db>,Path((item,id)):Path<(i64,i64)>)->Result<StatusCode,ApiError>{
    let c=db.lock().map_err(|_|INTERNAL)?;
    if c.execute("UPDATE market_observations SET active=0 WHERE item_id=?1 AND id=?2 AND active=1",params![item,id]).map_err(|_|INTERNAL)?==0 {return Err(MISSING);}
    Ok(StatusCode::NO_CONTENT)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn db()->Connection {
        let c=Connection::open_in_memory().unwrap();super::super::schema(&c).unwrap();schema(&c).unwrap();super::super::provider::schema(&c).unwrap();
        let i=super::super::Item{id:1,name:"Bash".into(),series:"Spyro".into(),category:"Figura".into(),source_cell:"A7".into(),image:"".into(),quantity:1,condition:"".into(),packaging:"".into(),notes:"".into(),priority:"Normal".into(),purchase_cents:0,value_cents:0,location:"".into(),wishlist:false};
        c.execute("INSERT INTO items(id,payload) VALUES(1,?1)",[serde_json::to_string(&i).unwrap()]).unwrap();c
    }
    fn input(c:&Connection,kind:&str,url:&str,amount:i64)->Input {
        Input{kind:kind.into(),source:"Test".into(),url:format!("https://example.com/{url}"),observed_date:c.query_row("SELECT date('now')",[],|r|r.get(0)).unwrap(),
        currency:"MXN".into(),original_cents:amount,fx_micros:1_000_000,condition:"Sin especificar".into(),packaging:"Sin especificar".into()}
    }
    #[test] fn currency_conversion(){assert_eq!(convert(1250,18_500_000,"USD").unwrap(),23125);assert!(convert(100,2_000_000,"MXN").is_err());assert!(convert(-1,1_000_000,"MXN").is_err());}
    #[test] fn sales_preferred_and_listing_separate(){
        let c=db();save(&c,1,input(&c,"listing","a",90000)).unwrap();
        assert_eq!(estimates(&c).unwrap()[0].market_cents,None);
        save(&c,1,input(&c,"guide","b",50000)).unwrap();assert_eq!(estimates(&c).unwrap()[0].market_cents,Some(50000));
        save(&c,1,input(&c,"sale","c",10000)).unwrap();save(&c,1,input(&c,"sale","d",30000)).unwrap();
        let e=estimates(&c).unwrap().remove(0);assert_eq!(e.market_cents,Some(20000));assert_eq!(e.listing_cents,Some(90000));assert_eq!(e.sample_count,2);
        assert!(save(&c,1,input(&c,"sale","c",10000)).is_err());
    }
    #[test] fn stale_excluded_and_mismatched_ignored(){
        let c=db();let mut i=input(&c,"sale","old",100);i.observed_date="2000-01-01".into();save(&c,1,i).unwrap();
        let mut i=input(&c,"sale","new",200);i.packaging="Sellado".into();save(&c,1,i).unwrap();assert_eq!(estimates(&c).unwrap()[0].market_cents,None);
        save(&c,1,input(&c,"sale","good",300)).unwrap();assert_eq!(estimates(&c).unwrap()[0].market_cents,Some(300));
        c.execute("UPDATE market_observations SET active=0 WHERE url LIKE '%/good'",[]).unwrap();assert_eq!(estimates(&c).unwrap()[0].market_cents,None);
        assert_eq!(observations(&c,Some(1)).unwrap().len(),3);
    }
}
