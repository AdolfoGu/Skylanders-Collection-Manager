# Google Drive — v0.7.1 RC2

Esta versión permite autorizar Drive por separado, guardar instantáneas SAV inmutables, manualmente o en automático durante el uso y descargar la copia más reciente para revisarla manualmente. No sincroniza movimientos, no combina archivos, no reemplaza automáticamente SQLite y no sube fotografías. La autorización se conserva solo en memoria, vinculada a la sesión local. Caduca con el token, al cerrar sesión o reiniciar el servidor. No se solicita refresh token, ni se guardan tokens en SQLite. Desconectar borra el acceso local; no revoca el permiso de Google ni elimina copias.

## Configuración

En el mismo proyecto Google Cloud que usa el login actual, habilita Google Drive API y registra una segunda URI de redirección en el cliente OAuth web: http://localhost:8080/auth/drive/callback (conservar la URI /auth/google/callback). Añade el permiso https://www.googleapis.com/auth/drive.appdata a la pantalla de consentimiento si es necesario. Usa el mismo correo propietario y las credenciales .env existentes; no es necesario compartir secretos. La app verifica ID token, nonce, estado de un solo uso vinculado a sesión, PKCE y sub del propietario. Solo solicita acceso a datos privados de aplicación; no solicita Gmail ni acceso general a Drive. No uses una cuenta diferente.

## Flujo

Mi perfil > Google Drive > Conectar. Autorizar la cuenta propietaria. Guardar copia en Drive crea un archivo skylanders-v1-<hash>.sav en la subcarpeta Partidas de appDataFolder, creada al guardar por primera vez. Las copias previas de la raíz siguen consultables. Si existe una copia del mismo contenido, se reutiliza; solicitudes concurrentes pueden crear duplicados idénticos sin reemplazar datos. Descargar última copia obtiene la instantánea más reciente por fecha de creación, verifica su formato y hash, y ofrece una descarga SAV. Recuperar colección sigue exigiendo vista previa y confirmación. El archivo no aparece en Mi unidad; el almacenamiento es privado para la aplicación. Las fotos siguen siendo locales.

## Límites

El respaldo automático se activa por navegador, revisa al cambiar la colección y cada minuto mientras la página está visible y conectada. Si la última copia remota no coincide con la colección local ni con la última versión conocida, detiene la subida. No hay reconciliación concurrente ni descarga automática; las instantáneas son inmutables y una carrera entre equipos puede crear dos copias distintas. Desactivar la opción o desconectar suspende los nuevos intentos. El acceso temporal requiere reconexión tras reinicio o caducidad. Se crearán copias nuevas cuando cambie el contenido; no se borran copias antiguas en esta etapa. La persistencia segura de autorización, reintentos, IDs globales y protocolo de movimientos quedarán para una siguiente fase. Confirmar con cliente Android del mismo proyecto el acceso al mismo appDataFolder antes de prometer sincronización. La prueba OAuth y Drive requiere una cuenta real y consentimiento explícito.

Referencias:
- https://developers.google.com/workspace/drive/api/guides/appdata
- https://developers.google.com/workspace/drive/api/guides/manage-uploads
- https://developers.google.com/identity/protocols/oauth2/web-server
