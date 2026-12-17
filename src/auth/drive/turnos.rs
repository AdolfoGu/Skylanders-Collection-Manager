//! Adaptador de sesión Windows; mismo transporte que Android.
use super::*;
pub(crate) async fn preparar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<crate::turn_sync::Resultado>,ApiError>{
 let _g=a.drive_operacion.lock().await;let(_,t)=tomar_token(&a,&h).await?;
 Ok(Json(crate::turn_sync::preparar(&a.db,t).await?))
}
pub(crate) async fn sincronizar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<crate::turn_sync::Resultado>,ApiError>{
 let _g=a.drive_operacion.lock().await;let(_,t)=tomar_token(&a,&h).await?;
 Ok(Json(crate::turn_sync::sincronizar(&a.db,t).await?))
}

pub(crate) async fn exportar(Extension(a):Extension<Arc<Auth>>,h:HeaderMap)->Result<Json<Guardado>,ApiError>{
 let _g=a.drive_operacion.lock().await;let(_,t)=tomar_token(&a,&h).await?;
 Ok(Json(crate::turn_sync::exportar(t).await?))
}
