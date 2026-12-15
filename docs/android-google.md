# Android — Google y Drive v0.8.1 RC2

Primera puerta de integración. Autorización nativa de Google Play Services mediante AuthorizationClient, identidad comprobada por userinfo HTTPS y confirmación del correo antes de vincular. No es un bloqueo obligatorio de acceso local: la colección permanece utilizable sin cuenta o red. No se solicita código offline, refresh token ni secreto OAuth. Los tokens de acceso permanecen en memoria durante la operación y se solicitan a Google Play Services cuando se necesitan. Se conserva exclusivamente sub, email y nombre de presentación en preferencias privadas de la instalación. Desvincular borra esas preferencias y la lista; no revoca globalmente permisos ni borra datos de Drive.

## Configuración de Google Cloud (una vez)

1. En la raíz de la instalación Windows, con el APK v0.8.0 todavía en dist/android, ejecutar scripts/huella-android.ps1 mediante PowerShell. Copiar únicamente la huella SHA-1 del certificado, nunca el almacén de claves.
2. En el **mismo proyecto de Google Cloud de la aplicación Windows**, Google Auth Platform > Clientes > Crear cliente > Android. Nombre: Skylanders Android. Nombre de paquete: mx.adolfogu.skylanders. Huella SHA-1: la obtenida del APK. Conservar el cliente Web existente. Drive API ya debe estar habilitada y la cuenta de prueba autorizada.
3. Se solicitan openid, userinfo.email, userinfo.profile y drive.appdata. No se solicitan otros permisos de Drive, Gmail ni acceso a Mi unidad. El cliente Android se identifica por paquete y firma; no copiar client_secret o .env a Android.
4. Actualizar la APK con el mismo certificado debug persistente, sin desinstalar la versión anterior. Se necesita un dispositivo con Servicios de Google Play disponibles.

## Si Google no completa la autorización

Comprueba que el cliente OAuth Android esté en el mismo proyecto que Windows, que el paquete y SHA-1 correspondan al APK instalado y que la cuenta esté autorizada como usuario de prueba si aplica. En RC2 un resultado no exitoso puede mostrarse como autorización cancelada aunque exista otro problema de configuración. No compartas tokens, secretos ni el almacén de firma.

## Pruebas

En el login ATLAS inicial, vincular la misma cuenta de Windows y confirmar el correo. Si se eligió el modo local, Mi perfil > Mi cuenta > Vincular cuenta de Google abre el mismo login. Comprobar nombre y correo en Mi perfil; abrir Google Drive para consultar partidas. Cerrar sesión desde Mi cuenta vuelve al login y retira la vinculación sin borrar datos. La cuenta recordada no es una sesión online ni protege el acceso a los datos locales. Consultar partidas. Verificar que aparecen los archivos privados de Windows. El listado incluye snapshots históricos, no solo los activos: **no elegir automáticamente el más reciente**. Seleccionar una copia conocida, verificarla y revisar recuperación mediante el diálogo SAV existente. La revisión Rust comprueba estructura y hash canónico contra el nombre del archivo; no aplica cambios. La recuperación requiere la confirmación habitual y crea copia local previa cuando corresponde.

La comunicación nativa solo realiza GET a endpoints fijos HTTPS de Google, sin redirecciones ni tokens en JavaScript. WebView sigue limitada a recursos locales. No hay subida, sincronización automática, fusión, cambio de linaje, ni escritura de archivos Drive. Esto permite comprobar si los clientes Web y Android del mismo proyecto acceden al mismo appDataFolder antes de habilitar escrituras. Si no aparecen las partidas, no crear copias nuevas; revisar cuenta, proyecto y autorización. El acceso se solicita de nuevo en cada consulta o descarga, sin tarea en segundo plano.

Probar también cancelación, ausencia de red, cuenta diferente, desvinculación, reinicio, conservación de inventario, fotografías, temas y respaldo SAV local. NFC continúa pendiente. La compilación, acceso Google real y visibilidad cruzada requieren validación física.

Referencias: https://developer.android.com/identity/authorization ; https://developers.google.com/workspace/drive/api/guides/appdata ; https://support.google.com/cloud/answer/15549257 .
