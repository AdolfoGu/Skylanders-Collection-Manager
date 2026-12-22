# Guardado local SAV/JSON v1 — Windows y Android

La colección permanece en SQLite en cada dispositivo. No hay cuentas, nube ni sincronización. El archivo .sav es JSON UTF-8: formato skylanders-collection, versión 1, items, history, migraciones y secuencias. Conserva cantidades, notas, deseos, precios, referencias de imagen e historial. No incluye fotografías binarias ni credenciales. Compatible con .sav y .sav.json anteriores si respetan el mismo esquema; un JSON legado de respaldo no es un SAV.

## Uso

1. Mi perfil > Datos y respaldo > Exportar partida (.sav). En Windows se descarga desde el navegador; en Android se elige el destino con el selector de documentos.
2. Transfiere el archivo por USB, Bluetooth, mensajería o cualquier método de archivos que elijas.
3. En el otro cliente: Importar partida > seleccionar archivo > Revisar archivo > confirmar reemplazo > Importar.
4. Comprueba registros, piezas e historial. Si exportas desde el destino tras importar, la revisión canónica debe coincidir con el original.
   
Importar reemplaza el snapshot completo, no suma piezas ni combina historiales. Exporta ambos clientes antes de reemplazar cuando difieren. La copia anterior más reciente se puede descargar; se retienen cinco en SQLite. No se modifican imágenes ni metadatos ajenos al SAV. La revisión y el archivo se revalidan al confirmar, la restauración reproduce secuencias del snapshot y se comprueba la revisión final en la misma transacción. Los SAV generados por la aplicación tienen orden canónico; se rechazan archivos inválidos o no reproducibles, sin cambios parciales. Límite 16 MiB; se exporta JSON compacto. Las fotos deben estar presentes localmente.

## API

GET /api/save, POST /api/save/preview, POST /api/save/restore, GET /api/save/previous. Ambos clientes comparten src/save.rs. Windows solo admite origen local; Android usa JNI privado y no dispone de permiso INTERNET. No publicar el servidor sin autenticación.

## Validación cruzada

Exportar desde Windows, importar en Android y comprobar revisión idéntica (segunda vista previa sin cambios); registrar un movimiento en Android, exportar e importar en Windows; comprobar historial, cantidad y copia previa. Repetir importación idéntica sin duplicar; cancelar y rechazar SAV corrupto sin cambios. Mantener las dos exportaciones originales.

## RC3 — integridad y recuperación local

Mi perfil > Datos y respaldo > Revisar integridad y copias comprueba SQLite (quick_check), estructura de la partida e inconsistencias de historial, sin escribir datos. Los avisos de historial son informativos: no se corrigen ni se bloquean los SAV heredados por ellos. Los nuevos puntos previos guardan SHA-256 y fecha UTC en una tabla local adicional; las copias antiguas válidas no tienen huella original y se muestran como legadas. Selecciona una de hasta cinco copias y usa Descargar copia previa. Importar esa copia sigue requiriendo revisar y confirmar; no existe restauración silenciosa. Si no se puede guardar una copia previa válida, no se reemplaza la colección. Una copia dañada no se exporta. Los hashes locales detectan alteraciones respecto al contenido guardado; no son firmas ni protegen frente a manipulación deliberada de la base y su hash. Las exportaciones continúan en SAV v1. Mantén respaldos externos: si SQLite es inaccesible, las copias internas también pueden perderse. Android distingue cancelación y escritura terminada; en navegador verifica las descargas. No borres la base para probar recuperación.

Excepción de primera importación: una base nueva sin ningún estado previo (incluyendo metadatos, historial, secuencias y copias) no genera una copia vacía inválida. Una base existente inválida continúa bloqueando la sustitución; no se debe borrar SQLite para eludir este control.
