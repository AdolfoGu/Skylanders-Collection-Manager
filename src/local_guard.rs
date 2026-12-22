//! Modo personal sin cuentas. Evita DNS rebinding y escrituras desde otro origen.
use axum::{extract::Request,http::{header,HeaderValue,Method,StatusCode},middleware::Next,response::{IntoResponse,Response}};
fn permitido(h:&axum::http::HeaderMap,m:&Method)->bool{
 let Some(host)=h.get(header::HOST).and_then(|v|v.to_str().ok())else{return false};
 let Ok(a)=host.parse::<axum::http::uri::Authority>()else{return false};
 if !matches!(a.host(),"localhost"|"127.0.0.1"|"[::1]")||host.contains('@'){return false;}
 if let Some(site)=h.get("sec-fetch-site"){if site.as_bytes()==b"cross-site"{return false;}}
 if let Some(origin)=h.get(header::ORIGIN){if origin.to_str().ok()!=Some(format!("http://{host}").as_str()){return false;}}
 if !matches!(*m,Method::GET|Method::HEAD){
  // Browser mutations always use JSON and same origin; CLI may omit Origin.
  if h.get(header::CONTENT_TYPE).and_then(|v|v.to_str().ok()).and_then(|v|v.split(';').next()).map(str::trim)!=Some("application/json"){return false;}
 }
 true
}
pub(super) async fn guardia(req:Request,next:Next)->Response{
 let mut r=if permitido(req.headers(),req.method()){next.run(req).await}else{(StatusCode::FORBIDDEN,"Acceso local requerido.").into_response()};
 r.headers_mut().insert(header::CACHE_CONTROL,HeaderValue::from_static("no-store"));
 r.headers_mut().insert(header::REFERRER_POLICY,HeaderValue::from_static("no-referrer"));r
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn localhost_y_origen(){
  let mut h=axum::http::HeaderMap::new();h.insert(header::HOST,HeaderValue::from_static("localhost:8080"));
  assert!(permitido(&h,&Method::GET));assert!(!permitido(&h,&Method::POST));
  h.insert(header::CONTENT_TYPE,HeaderValue::from_static("application/json"));h.insert(header::ORIGIN,HeaderValue::from_static("http://localhost:8080"));
  assert!(permitido(&h,&Method::POST));h.insert(header::ORIGIN,HeaderValue::from_static("https://externo.test"));assert!(!permitido(&h,&Method::POST));
  h.remove(header::ORIGIN);h.insert(header::HOST,HeaderValue::from_static("externo.test"));assert!(!permitido(&h,&Method::GET));
 }
}
