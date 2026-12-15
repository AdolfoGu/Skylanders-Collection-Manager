//! El refresh token se cifra en SQLite y nunca forma parte de las partidas SAV.
use super::*;
use aes_gcm::{Aes256Gcm,Nonce,aead::{Aead,KeyInit,Payload}};
use hkdf::Hkdf;
const ETIQUETA:&[u8]=b"skylanders/drive-refresh/v1";
const MAX_TOKEN:usize=8192;
const CREDENCIAL:ApiError=(StatusCode::CONFLICT,"Vuelve a autorizar Google Drive.");
fn aad(conf:&Config,sub:&str)->Vec<u8>{
 let mut v=ETIQUETA.to_vec();v.push(0);v.extend(conf.id.as_bytes());v.push(0);v.extend(sub.as_bytes());v
}
fn cifrador(conf:&Config,salt:&[u8])->Result<Aes256Gcm,ApiError>{
 let hk=Hkdf::<Sha256>::new(Some(salt),conf.secreto.as_bytes());let mut clave=[0u8;32];
 hk.expand(ETIQUETA,&mut clave).map_err(|_|INTERNAL)?;
 Aes256Gcm::new_from_slice(&clave).map_err(|_|INTERNAL)
}
fn token_correcto(t:&str)->bool{!t.is_empty()&&t.len()<=MAX_TOKEN&&!t.chars().any(char::is_whitespace)&&!t.chars().any(char::is_control)}
fn cifrar(conf:&Config,sub:&str,t:&str)->Result<String,ApiError>{
 if !token_correcto(t){return Err(INVALIDO);}
 let mut salt=[0u8;32];let mut nonce=[0u8;12];OsRng.fill_bytes(&mut salt);OsRng.fill_bytes(&mut nonce);
 let cipher=cifrador(conf,&salt)?;
 let secreto=cipher.encrypt(Nonce::from_slice(&nonce),Payload{msg:t.as_bytes(),aad:&aad(conf,sub)}).map_err(|_|INTERNAL)?;
 let mut b=vec![1u8];b.extend(salt);b.extend(nonce);b.extend(secreto);Ok(URL_SAFE_NO_PAD.encode(b))
}
fn descifrar(conf:&Config,sub:&str,v:&str)->Result<String,ApiError>{
 if v.len()>12000{return Err(CREDENCIAL);}
 let b=URL_SAFE_NO_PAD.decode(v).map_err(|_|CREDENCIAL)?;
 if b.len()<62||b[0]!=1{return Err(CREDENCIAL);}
 let claro=cifrador(conf,&b[1..33])?.decrypt(Nonce::from_slice(&b[33..45]),Payload{msg:&b[45..],aad:&aad(conf,sub)}).map_err(|_|CREDENCIAL)?;
 let t=String::from_utf8(claro).map_err(|_|CREDENCIAL)?;
 if !token_correcto(&t){return Err(CREDENCIAL);}Ok(t)
}
pub(super) fn existe(c:&Connection,conf:&Config)->Result<bool,ApiError>{
 c.query_row("SELECT EXISTS(SELECT 1 FROM auth_drive d JOIN auth_owner o ON d.sub=o.sub WHERE d.singleton=1 AND o.singleton=1 AND d.cliente=?1 AND o.email=?2)",params![conf.id,conf.email],|r|r.get(0)).map_err(|_|INTERNAL)
}
pub(super) fn leer(c:&Connection,conf:&Config)->Result<Option<(String,String)>,ApiError>{
 let r:Option<(String,String)>=c.query_row("SELECT d.sub,d.cifrado FROM auth_drive d JOIN auth_owner o ON d.sub=o.sub WHERE d.singleton=1 AND o.singleton=1 AND d.cliente=?1 AND o.email=?2",params![conf.id,conf.email],|r|Ok((r.get(0)?,r.get(1)?))).optional().map_err(|_|INTERNAL)?;
 r.map(|(sub,v)|descifrar(conf,&sub,&v).map(|t|(sub,t))).transpose()
}
pub(super) fn guardar(c:&Connection,conf:&Config,sub:&str,t:&str)->Result<(),ApiError>{
 let owner:bool=c.query_row("SELECT EXISTS(SELECT 1 FROM auth_owner WHERE singleton=1 AND sub=?1 AND email=?2)",params![sub,conf.email],|r|r.get(0)).map_err(|_|INTERNAL)?;
 if !owner{return Err(PROHIBIDO);}
 let v=cifrar(conf,sub,t)?;
 c.execute("INSERT INTO auth_drive(singleton,sub,cliente,cifrado) VALUES(1,?1,?2,?3) ON CONFLICT(singleton) DO UPDATE SET sub=excluded.sub,cliente=excluded.cliente,cifrado=excluded.cifrado",params![sub,conf.id,v]).map_err(|_|INTERNAL)?;Ok(())
}
pub(super) fn borrar(c:&Connection)->Result<(),ApiError>{
 c.execute("DELETE FROM auth_drive",[]).map_err(|_|INTERNAL)?;Ok(())
}
#[derive(Deserialize)]
pub(super) struct Renovado{pub access_token:String,pub expires_in:u64,pub refresh_token:Option<String>,scope:Option<String>,token_type:String}
#[derive(Deserialize)]
struct ErrorGoogle{error:String}
pub(super) async fn renovar(conf:&Config,t:&str)->Result<Renovado,ApiError>{
 let r=cliente()?.post("https://oauth2.googleapis.com/token").form(&[("client_id",conf.id.as_str()),("client_secret",conf.secreto.as_str()),("refresh_token",t),("grant_type","refresh_token")]).send().await.map_err(|_|FALLO)?;
 if !r.status().is_success(){
  if r.status()==reqwest::StatusCode::BAD_REQUEST{
   if let Ok(e)=r.json::<ErrorGoogle>().await{if e.error=="invalid_grant"{return Err(SIN_DRIVE);}}
  }
  return Err(FALLO);
 }
 let t:Renovado=r.json().await.map_err(|_|FALLO)?;
 if !token_correcto(&t.access_token)||t.expires_in<=60||!t.token_type.eq_ignore_ascii_case("Bearer")||t.scope.as_deref().is_some_and(|s|!permiso(s))||t.refresh_token.as_deref().is_some_and(|s|!token_correcto(s)){return Err(FALLO);}
 Ok(t)
}
#[cfg(test)]
mod pruebas{
 use super::*;
 fn conf()->Config{Config{id:"cliente".into(),secreto:"secreto-solo-pruebas".into(),origen:"http://localhost:8080".into(),email:"test@example.invalid".into(),seguro:false}}
 #[test]fn cifrado_autenticado_y_aleatorio(){
  let c=conf();let a=cifrar(&c,"propietario","refresh-prueba").unwrap();let b=cifrar(&c,"propietario","refresh-prueba").unwrap();
  assert_ne!(a,b);assert!(!a.contains("refresh-prueba"));assert_eq!(descifrar(&c,"propietario",&a).unwrap(),"refresh-prueba");
  assert!(descifrar(&c,"otro",&a).is_err());
  let mut otro=c.clone();otro.secreto="diferente".into();assert!(descifrar(&otro,"propietario",&a).is_err());
  let mut bytes=URL_SAFE_NO_PAD.decode(&a).unwrap();let last=bytes.len()-1;bytes[last]^=1;assert!(descifrar(&c,"propietario",&URL_SAFE_NO_PAD.encode(bytes)).is_err());
 }
 #[test]fn almacenamiento_ligado_al_propietario(){
  let c=Connection::open_in_memory().unwrap();super::super::super::esquema(&c).unwrap();let conf=conf();
  assert!(guardar(&c,&conf,"sub","refresh-prueba").is_err());
  c.execute("INSERT INTO auth_owner VALUES(1,'sub','test@example.invalid','Prueba')",[]).unwrap();
  guardar(&c,&conf,"sub","refresh-prueba").unwrap();assert!(existe(&c,&conf).unwrap());
  assert_eq!(leer(&c,&conf).unwrap().unwrap().1,"refresh-prueba");
  let mut otro=conf.clone();otro.id="otro".into();assert!(leer(&c,&otro).unwrap().is_none());
  borrar(&c).unwrap();assert!(leer(&c,&conf).unwrap().is_none());
 }
}
