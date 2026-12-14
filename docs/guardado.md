# Guardado SAV/JSON v1

Primera etapa para compartir el progreso entre Windows y Android. SQLite sigue siendo la fuente local. El archivo .sav es JSON UTF-8, con formato skylanders-collection, versión 1, items, history, migraciones y secuencias de identificadores. No contiene imágenes binarias, credenciales, sesiones ni configuración de Google. Las referencias de imagen y origen se conservan; para restaurar en otro equipo hacen falta también las fotografías locales. No usar el respaldo JSON antiguo como SAV (no tiene este esquema).

## Uso

Mi perfil > Datos y respaldo > Guardar colección. El archivo representa una instantánea consistente, no un registro incremental. Para recuperar, seleccionar SAV, revisar los cambios, confirmar reemplazo explícito. La restauración es transaccional y conserva hasta cinco copias anteriores en SQLite; Descargar copia previa obtiene la más reciente. No altera la autenticación ni elimina archivos de imágenes. Conserva las secuencias de IDs para evitar reutilizarlos localmente. El servidor comprueba la revisión actual y la del archivo al confirmar para rechazar modificaciones desde la vista previa. No se admite un archivo vacío, versiones desconocidas, cantidades inválidas ni rutas de imagen. El límite es 16 MiB.

No importar un respaldo antiguo esperando combinar cambios. Esta operación sustituye registros e historial completos. El respaldo anterior se conserva. Descargar una copia externa antes de probar restauración. Los IDs actuales son locales; para sincronización real necesitaremos IDs globales, eventos idempotentes y resolución de conflictos, incluyendo eliminaciones. No se incluyen automáticamente las fotos ni se sincroniza Drive todavía.

## API

GET /api/save, POST /api/save/preview, POST /api/save/restore, GET /api/save/previous. La revisión es un hash local de la representación serializada y se usa como control optimista, no como firma del archivo. Los endpoints mantienen el middleware de sesión y origen existente. No se ha agregado ningún permiso de Google Drive.

## Siguiente fase

Definir identidad estable entre dispositivos, consentimiento de Drive independiente de login, cola de eventos persistente, importación incremental y recuperación de conflictos. No sobrescribir SQLite desde la nube.
