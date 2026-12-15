# Historial de cambios

Registro de versiones de Skylanders Collection Manager. Los títulos de commit están en español y el historial completo se conserva en [GitHub](https://github.com/AdolfoGu/Skylanders-Collection-Manager/commits/main/).

## v0.8.1 RC3 — Diagnóstico de autorización Android (en validación)

- 14-dic-2026: el usuario confirmó 11/11 pruebas físicas de v0.8.1: identidad, listado Drive de Windows, verificación y comparación SAV, recuperación, cantidades/fotos/historial, persistencia de cuenta, uso offline, cierre y nuevo login, ambos temas. Versión RC instalada y salida final del validador corregido aún no confirmadas; no atribuir estas pruebas a un binario RC específico ni dar por aprobada la regresión de escritorio.

- RC2 instalada con login ATLAS visible; Google no completó la autorización. No se confirma aún la causa del fallo OAuth.
- Distingue resultados de autorización y códigos ApiException; nunca acepta una autorización cuyo resultado no sea RESULT_OK. No registra tokens, Intent ni mensajes internos.
- Evita SIGPIPE en la validación APK capturando la salida completa de aapt antes de filtrarla. El validador corregido también sirve para la RC2.
- No cambia permisos, almacenamiento, sincronización, diseño ni lógica SAV. Compilación y autenticación física pendientes.

## v0.8.1 RC2 — Acceso Android ATLAS (en validación)

- Reutiliza el login de escritorio como pantalla Android independiente, con autorización nativa, confirmación explícita de cuenta y alternativa local.
- El perfil Android refleja la identidad nativa; cerrar sesión retira la vinculación local sin borrar SQLite, fotografías ni partidas remotas. El catálogo local no es multiusuario.
- Conserva lectura de Drive y recuperación SAV verificada; sin subida ni sincronización automática.
- Empaquetado y pruebas estructurales actualizados; seis escenarios simulados del login aprobados localmente (sin Google real). Compilación, accesibilidad y pruebas físicas pendientes.

## v0.8.1 RC1 — Vinculación Google y lectura de Drive (en validación)

- Autoriza Google de forma nativa y confirma la cuenta antes de vincularla. Tokens de acceso solo durante la operación; sin secreto OAuth de Windows.
- Consulta snapshots privados históricos y verifica hash SAV antes de permitir revisión y recuperación explícita. No sube ni modifica archivos de Drive.
- Vincula la recuperación al identificador de la partida verificada y consume el archivo una sola vez; cambiar la selección exige verificar de nuevo.
- Conserva uso local sin red, añade huella pública SHA-1 y documentación de cliente OAuth Android. Compilación y acceso real pendientes.

## v0.8.0 RC1 — Base Android autónoma (integrada en main)

- Añade aplicación Android con recursos ATLAS y núcleo Rust/SQLite interno mediante JNI, sin servidor ni acceso de red.
- Empaqueta catálogo base y fotografías locales; importa y exporta SAV mediante selector del sistema. No incorpora progreso ni credenciales al APK.
- Limita el acceso a documentos al selector de Android; el puente no recibe URI de proveedores ni permite navegar a sitios externos.
- Separa las dependencias de autenticación de escritorio del núcleo Android y conserva las validaciones de Docker independientes.
- Automatiza el entorno de compilación con Docker Desktop en Windows, verifica distribuciones, conserva firma debug local y valida la APK antes de exportarla a dist/android.
- Unifica el icono de lanzamiento Android con el rombo original de Atlas, en lila sobre fondo oscuro, con recurso adaptativo.
- Corrige el argumento de cargo-ndk 4.1.2 a --platform 26; -p selecciona un paquete Cargo. Conserva la imagen Docker ya instalada. Primera ejecución: SDK, Gradle, NDK y catálogo (603 registros, 623 fotos sin faltantes) preparados correctamente; argumento corregido; compilación, instalación física y funcionamiento general aprobados por el usuario. PR #23 fusionado (`09971c2`), árbol idéntico. Regresión web y comprobaciones detalladas no confirmadas por separado.
- Añade compilación local, pruebas estructurales y documentación. Compilación Android e instalación física confirmadas por el usuario.

## v0.7.4 RC2 — Menús desplegables (integrada en main)

- Convierte Google Drive y Datos y respaldo en desplegables independientes, cerrados inicialmente; mantiene los avisos fuera de los menús para que los errores no se oculten.
- Conserva las acciones y sus identificadores, sin modificar la lógica de sincronización ni de recuperación. Añade pruebas estructurales y documenta el patrón Atlas. Ocho comprobaciones funcionales aprobadas; PR #22 fusionado (`93920c7`) con árbol idéntico. Validación automatizada específica de RC2 no confirmada.

## v0.7.4 RC1 — Autorización persistente (integrada en main)

- Solicita acceso offline de Drive y renueva tokens cuando es necesario.
- Cifra el refresh token con AES-256-GCM y vincula la credencial al propietario y cliente OAuth.
- Distingue errores de red y permisos caducados en ATLAS, documenta cierre de sesión y desconexión. Validación automatizada local aprobada por el usuario; conexión observada. PR #21 fusionado (`412354e`), árbol idéntico. Renovación prolongada y persistencia real tras reinicio pendientes de confirmación específica.

## v0.7.3 RC2 — Pulido visual (integrada en main)

- Integra la selección de partida directamente en las tarjetas de comparación, con iconos locales, foco visible y confirmación obligatoria.
- Unifica los estados seleccionados del perfil y del diálogo. Conserva la lógica de Drive y SQLite.
- RC1: 10/10 pruebas funcionales confirmadas por el usuario. RC2: 7/7 pruebas visuales y validación técnica local aprobadas por el usuario. PR #20 fusionado (`1938ccc`); árbol idéntico. Prueba multidispositivo pendiente.

## v0.7.3 RC1 — Resolución de conflictos

- Añade comparación y selección explícita de partidas, con resolución inmutable que conserva todos los respaldos.
- Revalida revisiones y preserva la copia local antes de publicar la elección.
- Integra diálogo ATLAS de comparación, selección y confirmación; añade pruebas de rutas y controles. Pendiente de compilación y validación real.

## Documentación de commits

- Convención y registro integrados en main mediante PR #19 (`76019f6`).

## v0.7.2 RC1 — Sincronización bidireccional

Integrada en main mediante [PR #18](https://github.com/AdolfoGu/Skylanders-Collection-Manager/pull/18), commit de fusión `320c9d3`.

- Añade cadena de revisiones de partidas, recuperación transaccional y detección de divergencias.
- Integra estados de sincronización en ATLAS y autorización explícita de recuperación automática.
- Añade pruebas de revisión, restauración y protección de rutas.
- Validación local aprobada por el usuario; contenido de main comprobado frente a la rama validada. Prueba multidispositivo y resolución de conflictos pendientes.

## v0.7.1 RC2 — Partidas privadas en Drive

Integrada mediante [PR #17](https://github.com/AdolfoGu/Skylanders-Collection-Manager/pull/17), commit `913292e`.

- Conecta Google Drive con permiso limitado a appDataFolder.
- Organiza partidas privadas y añade respaldo automático con pausa preventiva.
- Incorpora el script de validación local mediante Docker.
- Nueve pruebas funcionales y validación técnica local confirmadas por el usuario.

## v0.7.0 RC2 — Guardado SAV y avisos ATLAS

Integrada mediante [PR #16](https://github.com/AdolfoGu/Skylanders-Collection-Manager/pull/16), commit `dd8ead8`.

- Añade SAV/JSON versionado, vista previa, confirmación y copia previa a la restauración.
- Sustituye confirmaciones nativas del navegador por diálogos y avisos ATLAS.
- Validación local aprobada por el usuario.

## v0.6.2 — ATLAS

- [PR #13](https://github.com/AdolfoGu/Skylanders-Collection-Manager/pull/13): integra el rediseño.
- [PR #14](https://github.com/AdolfoGu/Skylanders-Collection-Manager/pull/14): integra el perfil y corrige la navegación.
- [PR #15](https://github.com/AdolfoGu/Skylanders-Collection-Manager/pull/15): documenta el sistema de diseño.

## v0.6.1 — Temas y cantidad compacta

- [PR #12](https://github.com/AdolfoGu/Skylanders-Collection-Manager/pull/12): añade temas claro y oscuro y simplifica el botón de cantidad.

Para versiones anteriores, consultar el historial de commits y los PR del repositorio. No se ha reescrito el historial.
