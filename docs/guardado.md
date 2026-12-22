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
