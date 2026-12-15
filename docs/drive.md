# Google Drive — autorización persistente v0.7.4 RC1

Se mantiene el espacio privado appDataFolder/Partidas, el formato SAV v1 y las reglas de [sincronización](sincronizacion.md) y [conflictos](conflictos.md). No se solicitan permisos nuevos.

## Actualización

Conecta Drive una vez desde Mi perfil después de actualizar. El flujo OAuth separado pide access_type=offline y prompt=consent, con PKCE, state, nonce e identidad verificada del propietario. Se requiere que Google entregue un refresh token o exista una credencial válida anterior. No se modifica el inicio de sesión normal ni las URI autorizadas. No se cambia .env.

El refresh token se guarda cifrado en auth_drive de SQLite mediante AES-256-GCM, con sal y nonce aleatorios, HKDF-SHA256 a partir del secreto OAuth ya configurado y datos autenticados asociados al cliente y sub propietario. El token de acceso queda solo en memoria. La credencial no se exporta en SAV, CSV ni JSON de inventario; nunca se devuelve al navegador. No se incluyen datos ni .env en Git o la imagen Docker.

Este cifrado protege una copia aislada de la base, no un equipo comprometido ni el acceso conjunto a la base y .env. Protege ambos con permisos del sistema y cifrado del disco. Cambiar el secreto OAuth puede exigir volver a conectar. No copiar la base de autenticación al futuro cliente Android; allí deberá usarse el almacenamiento seguro nativo.

## Comportamiento

- Se renueva el acceso cuando la sesión Google de la aplicación es válida y se necesita un token nuevo. No hay tareas en segundo plano con la aplicación cerrada.
- Recargar o reiniciar Docker conserva la autorización mientras permanezcan data, configuración y permiso Google.
- Cerrar sesión impide nuevas solicitudes privadas y elimina el token de acceso de esa sesión. El refresh token se conserva para el mismo propietario cuando vuelva a iniciar sesión. Una solicitud ya enviada a Drive puede finalizar.
- Desconectar Drive borra la autorización persistente y los accesos de esta instalación, sin borrar partidas. No revoca globalmente el permiso en Google; para ello gestionar el acceso de terceros en la cuenta de Google. Otros dispositivos no quedan desconectados por esta acción local.
- Un error invalid_grant confirmado por Google elimina la credencial inválida y solicita reconexión. Un error transitorio o de red no borra el refresh token. La interfaz ofrece reintento. No se reenvían automáticamente operaciones de escritura fallidas dentro de la misma solicitud.
- En un proyecto OAuth externo en Testing, Google normalmente emite refresh tokens válidos durante siete días si se solicita Drive. La autorización persistente no evita esta restricción. Google también puede revocar el acceso. Evaluar publicar el cliente más adelante; no cambiar el estado de publicación sin autorización.

## Validación

Ejecutar scripts/validar.ps1. Conectar Drive, comprobar guardado, recargar, reiniciar Docker, confirmar acceso y descargar una partida. Cerrar sesión y volver a entrar con el propietario. Desconectar, reiniciar y verificar que no vuelve a conectarse sin consentimiento. Reconectar para recuperar el flujo habitual. La prueba de renovación tras vencer el access token y la prueba real entre dos dispositivos se registran por separado. No exponer credenciales en capturas, logs ni comandos.

Referencias:
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/identity/protocols/oauth2
- https://developers.google.com/identity/protocols/oauth2/resources/best-practices
- https://developers.google.com/workspace/drive/api/guides/appdata
