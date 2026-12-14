use super::{all, Item, ApiError, INTERNAL};
use rusqlite::{params, Connection};

// Familias por plataforma, no todos los SKU.
const PORTALS_V1: &[(&str,&str,&str)] = &[
    ("swap-usb","Swap Force","Portal of Power — PS3 / PS4 / Wii / Wii U"),
    ("swap-x360","Swap Force","Portal of Power — Xbox 360"),
    ("swap-xone","Swap Force","Portal of Power — Xbox One"),
    ("trap-usb","Trap Team","Traptanium Portal — PS3 / PS4 / Wii / Wii U"),
    ("trap-x360","Trap Team","Traptanium Portal — Xbox 360"),
    ("trap-xone","Trap Team","Traptanium Portal — Xbox One"),
];
const PORTALS_V2: &[(&str,&str,&str)] = &[
    ("spyro-x360","Spyro's Adventure","Portal of Power — Xbox 360"),
    ("spyro-3ds","Spyro's Adventure","Portal of Power — Nintendo 3DS"),
    ("spyro-wireless","Spyro's Adventure","Portal inalámbrico — PS3 / Wii"),
    ("giants-x360","Giants","Portal of Power — Xbox 360"),
    ("giants-usb","Giants","Portal of Power — PS3 / Wii / Wii U"),
    ("giants-3ds","Giants","Portal of Power — Nintendo 3DS"),
    ("giants-glow","Giants","Portal Glow-in-the-Dark — PS3 / Wii / Wii U"),
    ("swap-3ds","Swap Force","Portal of Power — Nintendo 3DS"),
    ("super-usb","SuperChargers","Portal of Power — PS3 / PS4 / Wii / Wii U"),
    ("super-x360","SuperChargers","Portal of Power — Xbox 360"),
    ("super-xone","SuperChargers","Portal of Power — Xbox One"),
    ("imag-usb","Imaginators","Portal of Power — PS3 / PS4 / Wii / Wii U"),
    ("imag-x360","Imaginators","Portal of Power — Xbox 360"),
    ("imag-xone","Imaginators","Portal of Power — Xbox One"),
];
pub(super) fn expand(c:&mut Connection)->Result<(),ApiError>{
    expand_batch(c,"catalog_portals_v1",PORTALS_V1)?;
    expand_batch(c,"catalog_portals_v2",PORTALS_V2)
}
fn expand_batch(c:&mut Connection,key:&str,portals:&[(&str,&str,&str)])->Result<(),ApiError>{
    let tx=c.transaction().map_err(|_|INTERNAL)?;
    let done:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM metadata WHERE key=?1)",[key],|r|r.get(0)).map_err(|_|INTERNAL)?;
    if done{return Ok(());}
    // No importar sobre una base sin inicializar.
    let initialized:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM metadata WHERE key='initialized') AND EXISTS(SELECT 1 FROM items)",[],|r|r.get(0)).map_err(|_|INTERNAL)?;
    if !initialized{return Ok(());}
    let existing=all(&tx)?;
    for &(key,series,name) in portals{
        let marker=format!("catalog:portal:{key}");
        if existing.iter().any(|i|i.source_cell==marker || (i.series.eq_ignore_ascii_case(series)&&i.name.trim().eq_ignore_ascii_case(name))){continue;}
        let mut i=Item{id:0,name:name.into(),series:series.into(),category:"Portales de poder".into(),source_cell:marker,image:String::new(),quantity:0,condition:String::new(),packaging:String::new(),notes:String::new(),priority:"Normal".into(),purchase_cents:0,value_cents:0,location:String::new(),wishlist:false};
        i.validate()?;
        tx.execute("INSERT INTO items(payload) VALUES('{}')",[]).map_err(|_|INTERNAL)?;
        i.id=tx.last_insert_rowid();
        tx.execute("UPDATE items SET payload=?1 WHERE id=?2",params![serde_json::to_string(&i).map_err(|_|INTERNAL)?,i.id]).map_err(|_|INTERNAL)?;
    }
    tx.execute("INSERT INTO metadata(key,value) VALUES(?1,'1')",[key]).map_err(|_|INTERNAL)?;
    tx.commit().map_err(|_|INTERNAL)
}

#[cfg(test)]
mod tests{
    use super::*;
    #[test] fn migration_preserves_items_and_is_idempotent(){
        let mut c=Connection::open_in_memory().unwrap();super::super::schema(&c).unwrap();
        expand(&mut c).unwrap();assert_eq!(all(&c).unwrap().len(),0);
        let original=Item{id:1,name:"Bash".into(),series:"Spyro's Adventure".into(),category:"Skylanders".into(),source_cell:"A7".into(),image:"0001.jpeg".into(),quantity:2,condition:"Bueno".into(),packaging:"Sin empaque".into(),notes:"Conservar".into(),priority:"Alta".into(),purchase_cents:15000,value_cents:0,location:"Vitrina".into(),wishlist:true};
        super::super::seed(&mut c,&[original]).unwrap();
        let before:String=c.query_row("SELECT payload FROM items WHERE id=1",[],|r|r.get(0)).unwrap();
        expand_batch(&mut c,"catalog_portals_v1",PORTALS_V1).unwrap();
        c.execute("DELETE FROM items WHERE id=2",[]).unwrap();
        expand(&mut c).unwrap();expand(&mut c).unwrap();
        let items=all(&c).unwrap();assert_eq!(items.len(),20);assert_eq!(items.iter().filter(|i|i.category=="Portales de poder").count(),19);
        assert!(items.iter().filter(|i|i.category=="Portales de poder").all(|i|i.quantity==0));
        let after:String=c.query_row("SELECT payload FROM items WHERE id=1",[],|r|r.get(0)).unwrap();assert_eq!(before,after);
        c.execute("DELETE FROM items WHERE id=3",[]).unwrap();expand(&mut c).unwrap();assert_eq!(all(&c).unwrap().len(),19);
    }
}
