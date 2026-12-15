# Android — Google y Drive v0.8.1 RC4

Primera puerta de integración. Autorización nativa de Google Play Services mediante AuthorizationClient, identidad comprobada por userinfo HTTPS y confirmación del correo antes de vincular. No es un bloqueo obligatorio de acceso local: la colección permanece utilizable sin cuenta o red. No se solicita código offline, refresh token ni secreto OAuth. Los tokens de acceso permanecen en memoria durante la operación y se solicitan a Google Play Services cuando se necesitan. Se conserva sub, email, nombre de presentación y preferencias de sincronización en almacenamiento privado; no se guardan tokens. Desvincular borra esas preferencias y la lista; no revoca globalmente permisos ni borra datos de Drive.

## Configuración de Google Cloud (una vez)

1. En la raíz de la instalación Windows, con el APK v0.8.0 todavía en dist/android, ejecutar scripts/huella-android.ps1 mediante PowerShell. Copiar únicamente la huella SHA-1 del certificado, nunca el almacén de claves.
2. En el **mismo proyecto de Google Cloud de la aplicación Windows**, Google Auth Platform > Clientes > Crear cliente > Android. Nombre: Skylanders Android. Nombre de paquete: mx.adolfogu.skylanders. Huella SHA-1: la obtenida del APK. Conservar el cliente Web existente. Drive API ya debe estar habilitada y la cuenta de prueba autorizada.
3. Se solicitan openid, userinfo.email, userinfo.profile y drive.appdata. No se solicitan otros permisos de Drive, Gmail ni acceso a Mi unidad. El cliente Android se identifica por paquete y firma; no copiar client_secret o .env a Android.
4. Actualizar la APK con el mismo certificado debug persistente, sin desinstalar la versión anterior. Se necesita un dispositivo con Servicios de Google Play disponibles.

## Si Google no completa la autorización

Comprueba que el cliente OAuth Android esté en el mismo proyecto que Windows, que el paquete y SHA-1 correspondan al APK instalado y que la cuenta esté autorizada como usuario de prueba si aplica. En RC2 un resultado no exitoso puede mostrarse como autorización cancelada aunque exista otro problema de configuración. No compartas tokens, secretos ni el almacén de firma.

## Pruebas de recuperación manual

En el login ATLAS inicial, vincular la misma cuenta de Windows y confirmar el correo. Si se eligió el modo local, Mi perfil > Mi cuenta > Vincular cuenta de Google abre el mismo login. Comprobar nombre y correo en Mi perfil; abrir Google Drive para consultar partidas. Cerrar sesión desde Mi cuenta vuelve al login y retira la vinculación sin borrar datos. La cuenta recordada no es una sesión online ni protege el acceso a los datos locales. Consultar partidas. Verificar que aparecen los archivos privados de Windows. El listado incluye snapshots históricos, no solo los activos: **no elegir automáticamente el más reciente**. Seleccionar una copia conocida, verificarla y revisar recuperación mediante el diálogo SAV existente. La revisión Rust comprueba estructura y hash canónico contra el nombre del archivo; no aplica cambios. La recuperación requiere la confirmación habitual y crea copia local previa cuando corresponde.

La comunicación nativa realiza GET a endpoints fijos HTTPS de Google y POST únicamente para crear la carpeta privada Partidas o un SAV inmutable, sin redirecciones ni tokens en JavaScript. WebView sigue limitada a recursos locales. RC4 incorpora subida de instantáneas inmutables y recuperación automática de descendientes compatibles. No modifica ni elimina archivos remotos ni fusiona cambios divergentes. Ambos clientes del mismo proyecto deben ver las partidas privadas y sus propiedades de linaje; validar antes de aprobar RC4. Si esperas partidas existentes y no aparecen, no actives sincronización hasta revisar la cuenta, el proyecto y la autorización. El acceso se solicita de nuevo en cada consulta o descarga, sin tarea en segundo plano.

Probar también cancelación, ausencia de red, cuenta diferente, desvinculación, reinicio, conservación de inventario, fotografías, temas y respaldo SAV local. NFC continúa pendiente. La compilación, acceso Google real y visibilidad cruzada requieren validación física.

Referencias: https://developer.android.com/identity/authorization ; https://developers.google.com/workspace/drive/api/guides/appdata ; https://support.google.com/cloud/answer/15549257 .

## Sincronización automática RC4

Activar una sola vez en Mi perfil > Google Drive. A partir de entonces se comprueba al abrir, al volver a la aplicación, después de cambios (1.5 s), al recuperar red y cada 60 s mientras esté visible. Sin confirmación para una partida descendiente compatible o un catálogo virgen con una punta única verificable. Se conserva copia previa local en la misma transacción. Si Google requiere consentimiento, la tarea automática no abre diálogos; usar Sincronizar ahora. Si existen ramas, hash inválido, lista incompleta o cambios independientes, no se aplica ni sobreescribe nada; exportar el SAV local de Android antes de revisar desde Windows. No hay sincronización con la aplicación cerrada ni resolución automática de divergencias. La preferencia se elimina al desvincular. Los cambios offline permanecen en SQLite; tras recuperar conexión se vuelve a evaluar el linaje. Los marcadores se aíslan por identidad de Google. La colección local sigue siendo única.

Validar con dos dispositivos: después de activar, igualdad inicial; Windows a Android sin confirmar; Android a Windows sin confirmar; cambios seguidos; offline y reconexión; ramas divergentes; cierre/reinicio; cuenta distinta; autorización caducada. Debe confirmarse físicamente que ambos clientes ven las propiedades privadas skyParent y las resoluciones de Windows. No elegir automáticamente por fecha. Las fotografías no se transfieren por SAV.
