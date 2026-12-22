# Historial de cambios

## Documentación posterior a v1.0.0

- README bilingüe orientado a nuevos coleccionistas, enlaces a los dos paquetes publicados, instalación, seguridad, contribuciones, plantillas de issues, licencia MIT del código original y avisos de derechos. Referencias visuales y checklist de publicación pública. Sin cambios de funcionamiento, versión o tag. Auditoría de historial y derechos de recursos pendiente.

## v1.0.0 — versión definitiva (aceptación del empaquetado Windows)

- RC1 aceptada por el usuario e integrada mediante PR #36 (`b2f1c9c`). Se eleva la versión Rust y Android a 1.0.0, VersionCode 100002, conservando firma, applicationId, ABI, permisos, lógica, catálogo, SQLite, perfil local y SAV v1. Se incorpora guía de instalación y empaquetado privado de Windows con catálogo base local y fotos referenciadas disponibles, sin incluir progreso personal. El script normaliza seed, monta solo los recursos base en lectura, registra cobertura y verifica integridad ZIP. Seis pruebas Python con datos ficticios aprobadas; el usuario confirma globalmente la finalización del empaquetado Windows con catálogo local. No se recibieron recuentos, hashes ni evidencia desglosada. Se autoriza integrar el código definitivo; la publicación de artefactos queda sujeta a verificar APK 1.0.0 y ZIP finales. No se han ejecutado compilaciones en el entorno del asistente ni se certifica CI verde.

## v1.0.0 RC1 — candidata de lanzamiento (aceptada)

- Congelación funcional sobre v0.9.1 RC1 aceptada e integrada mediante PR #35 (`353e261`). Actualiza versión Rust/Android a 1.0.0-rc.1, VersionCode 100001, pruebas de metadatos y plan de aceptación. Sin cambios funcionales, dependencias, permisos, firma, applicationId, SQLite, formato SAV o recursos del catálogo.
- Cierre NFC #31 confirmado físicamente por el usuario. No se afirma cobertura universal NFC. La última CI de main (#211) reportó fallo con pasos vacíos; no se certifica ejecución satisfactoria. El usuario confirma aceptación global de RC1; no se recibió evidencia desglosada ni hashes de artefactos. Pendiente recompilar la versión final 1.0.0 y revisar artefactos. No publicar datos privados ni declarar estable antes de aceptación.

## v0.9.1 RC1 — Personal Profile (aceptada)

- Perfil editable local en Windows y Android: nombre/apodo, foto circular, vista previa, guardar/cancelar/quitar foto. JPG/PNG/WebP hasta 8 MB, recorte cuadrado 256 px y JPEG; selector Android nativo restringido, sin exponer URI al WebView. Preferencias separadas en almacenamiento local del navegador/WebView, no en SAV ni SQLite. Sin red, cuentas ni Google. Versión 0.9.1-rc.1 / 90101. Pruebas automatizadas añadidas; el usuario confirma funcionamiento general y acepta el selector nativo sin permisos amplios de almacenamiento. No se aporta desglose independiente de pruebas. El issue NFC #31 se cerró por resolución física, no por cambio de código.

## v0.9.0 — Local Save e integridad (aceptada)

- Consolida RC2 y RC3.1, integrada en main mediante PR #33 (`309c529`). Se normalizan versión Rust y Android a 0.9.0, VersionCode 90009, y las pruebas de metadatos correspondientes. Sin cambios de lógica, API, SQLite, SAV, catálogo, NFC, interfaz, firma o applicationId. No se reintroduce Google ni Drive.
- Validación de cierre solicitada: compilación Windows y APK, actualización sobre RC3.1, conservación de inventario e historial y exportación/importación SAV. Aceptación global del usuario; sin desglose independiente. GitHub Actions #194 no ofrece pasos ni logs recuperables; no se da por aprobada CI. El 21-dic-2026 el usuario confirma que todo funcionó en la validación de cierre. NFC #31 cerrado: figura reconocida tras limpieza física, sin cambios al lector. Próxima etapa: perfil local editable.

## v0.9.0 RC3.1 — Visual polish (aceptación del usuario)

- El usuario confirma validación técnica y funcionamiento de RC3; solicita pulir el bloque de integridad y copias. Se separa aviso, cuadrícula adaptable, revisión plegable con copia explícita y selector compacto con metadatos secundarios. No cambia API, SQLite, SAV ni recuperación. VersionCode 90008. El 21-dic-2026 el usuario confirmó continuar tras la entrega del checklist físico de RC3.1; no se recibió el desglose por prueba. GitHub Actions #194 reportó fallo sin pasos ni registros disponibles; no se certifica CI verde ni se atribuye una causa sin evidencia. La aceptación se basa en las pruebas locales y la confirmación del usuario. El cierre formal de versión estable y el diagnóstico NFC #31 quedan pendientes.

## v0.9.0 RC3 — Data Integrity (en validación)

- Build fix de validación Docker: la etapa Rust terminó según salida del usuario; la prueba compartida SAV no encontraba android/bridge.js. Se añade un dockerignore específico de validación que permite solo ese archivo Android y se copia después de la etapa Rust para preservar su caché. Se mantienen las 11 suites web y las exclusiones de datos, partidas y secretos. Se informa el nombre de cada suite antes de ejecutarla. Reejecución completa pendiente.

- Build fix: validación física del usuario 14/15 pruebas Rust; `restaura_historial_y_no_repite` falló por exigir una copia previa de una base virgen. Se permite la primera importación solo si no existen registros, historial, migraciones, secuencias, metadatos ni rastros de copias. Se preserva el rechazo de bases no vírgenes inválidas. Se añaden pruebas de rechazo y rollback inicial. Reejecución Rust pendiente.

- Diagnóstico manual SQLite quick_check, validación de snapshot y advertencias de historial no destructivas. Comprueba ID SQL frente a payload, orden canónico y secuencias. No cambia SAV v1 ni rechaza advertencias de historial heredado.
- Copia previa transaccional validada y sellada SHA-256 antes de reemplazar datos. Hasta cinco copias seleccionables; las antiguas sin huella se identifican como legadas. Rechaza copias alteradas o ilegibles. SQLite WAL con synchronous FULL y espera de bloqueo 5 s.
- Lectura UTF-8 estricta y revisión del JSON original; Android confirma exportación después de escribir y cerrar el archivo, diferencia cancelación/error. Windows informa descarga solicitada, no confirma persistencia en disco.
- No modifica fotos, NFC, catálogo ni firma. La recuperación se realiza exportando una copia y pasando por la importación confirmada. Una base SQLite físicamente ilegible requiere respaldo externo; no se repara automáticamente ni se garantiza recuperación ante pérdida del dispositivo. Pruebas Rust/compilaciones y validación física pendientes.

## v0.9.0 RC2 — Local Save (aceptación aprobada)

- Cambio de alcance decidido el 21-dic-2026: se abandona la sincronización en nube (PR #29 y #30 quedan históricos, sin fusionar) y se parte del main estable v0.8.3 RC4. Conserva NFC, ATLAS, catálogo, SQLite, firma debug y applicationId.
- Inicio directo en ambos clientes; retirada de OAuth, Drive, red Android, temporizadores, UI de cuenta y dependencias de nube. Las partidas remotas existentes no se tocan; tampoco se borran bases locales ni archivos de imágenes.
- SAV/JSON v1 compartido; importación confirmada con copia previa y comprobación exacta de revisión antes de confirmar transacción. Se restauran secuencias del snapshot explícito; no se fusionan inventarios. CSV queda como informe independiente, no como partida.
- Windows restringido a localhost (Host/Origin y JSON para mutaciones). Android versionCode 90006 para actualizar RC1.4 sin desinstalar.
- 21-dic-2026: el usuario confirmó todo el checklist físico (20/20), incluyendo arranque directo, ausencia de Google/Drive, conservación de datos, intercambio SAV en ambos sentidos y archivos previos, vista previa, cancelación, rechazo de inválidos, copia previa, importación idéntica sin duplicados, temas, NFC, adquisiciones y estadísticas. Aceptación del commit 89f53b5. NFC #31 sigue pendiente antes de v1.0.0. Las pruebas de compilación y dispositivos fueron ejecutadas por el usuario, no por el asistente.


Registro de versiones de Skylanders Collection Manager. Los títulos de commit están en español y el historial completo se conserva en [GitHub](https://github.com/AdolfoGu/Skylanders-Collection-Manager/commits/main/).

## v0.8.3 RC4 — ATLAS y barras nativas de Android (aceptación aprobada)

- 15-dic-2026: el usuario reportó 7/7 pruebas satisfactorias: barra superior adaptada al tema claro, iconos oscuros en tema claro, cambio de color de barra inferior, tema oscuro correcto, persistencia al cerrar y reabrir, teclado y navegación sin problemas, colección y funcionalidades previas conservadas. Aceptación funcional de la compilación RC4 53df667. No se aportaron salida independiente del validador APK ni SHA-256; la validación corresponde al dispositivo del usuario.

- Corrige el fondo oscuro fijo de la actividad: la barra de estado y la de navegación siguen el tema ATLAS (claro #F4F3FA, oscuro #10111B), con iconos de contraste apropiado. Mantiene insets, área del teclado y navegación por gestos/botones; usa WindowInsetsController en API 30+ y flags en API 26–29.
- El paquete Android conecta el selector web ya existente con la actividad mediante un puente restringido a light/dark. Guarda solo el último tema resuelto para la pantalla de inicio; reaplica al recuperar foco y en reanudación. No cambia la página web de Windows, NFC, SQLite, inventario, Drive ni Google Login.
- Seis escenarios de tema ejecutados en entorno JavaScript simulado; comprobaciones de empaquetado y compilación anticipada del helper Android añadidas. Verificación física aprobada por el usuario; sin salida independiente del validador APK aportada.

## v0.8.3 RC3 — Adquisición SWAP Force y persistencia del resultado (aceptación aprobada)

- El usuario autorizó el cierre de v0.8.3 RC3 y la integración en main: adquisición SWAP Force, persistencia del resultado escaneado, auditoría de cobertura del catálogo y homologación visual ATLAS aceptadas. Se conserva el diccionario de 644 pares y la advertencia de verificar ambas mitades. No se recibió el archivo cobertura-nfc.json, por lo que no se certifica un porcentaje de cobertura ni se afirma identificación universal. No se aportaron el checklist RC3 desglosado, la salida independiente del validador APK o su SHA-256. Se acepta el alcance funcional conforme a la confirmación del usuario.

- Permite adquirir figuras SWAP Force con coincidencia de catálogo a partir de una mitad, con advertencia visible también en el diálogo de cantidad. El usuario verifica ambas mitades y edición antes de guardar. Variantes no SWAP dudosas y registros no coleccionables siguen sin adquisición NFC.
- Abrir/cerrar ficha o cantidad conserva el resultado de la lectura finalizada; tras guardar, se actualiza cantidad al recargar el catálogo. No hay adquisición automática ni repetición del movimiento por cerrar un diálogo.
- Abrir un diálogo durante una búsqueda activa sigue cancelando el lector. Cambiar de sección, dejar la aplicación o iniciar otro escaneo limpia el resultado.
- Amplía pruebas de identidad y flujo de diálogos; conserva diccionario de 644 pares, núcleo Java NFC, API de movimientos, SQLite y Drive. Aceptación del usuario registrada; sin resultados independientes de compilación y validación estructural RC3 aportados.

## v0.8.3 RC2 — Diccionario NFC y Escanear ATLAS (en validación)

- 644 pares únicos, 501 en ambas fuentes, 60 mitades y 9 dudas. Diccionario offline compartido, sin aprendizaje manual.
- Pruebas del algoritmo ejecutadas en entorno JS: seis identidades de muestra, separación por juego, par único, desconocido, mitad y auditoría. Pruebas Node y cobertura del seed real pendientes.

- Vista de lectura centrada, detalles técnicos desplegables y aviso de mitades SWAP o variantes dudosas sin habilitar adquisición NFC. Informe `dist/android/cobertura-nfc.json` generado durante la compilación, sin cantidades ni progreso. Sin cambios en Java NFC, Drive, SQLite o inventario. Compilación completa y pruebas visuales/físicas pendientes.

## v0.8.3 RC1 — Identificación y adquisición NFC (en validación)

- Segundo ajuste de compilación: el registro del usuario confirma 37/37 comprobaciones (6 login, 7 sync, 7 NFC, 8 identidad, 9 Java) antes de fallar la nueva comprobación javac con US-ASCII. Se fija UTF-8 en las dos invocaciones javac y en las tareas JavaCompile de Gradle. Reproducción local aislada con fuente sintética en español: ASCII rechazado, UTF-8 con --release 17 correcto y contenido Unicode preservado. No se modifican fuentes NFC, Dockerfile, datos ni versión. Compilación Android completa y pruebas físicas pendientes.

- Corrección de compilación reportada por el usuario: se renombra la variable local NFC-A para evitar colisión con el bloque de identidad dentro de la lambda. Se añade compilación anticipada del lector con el SDK Android 35, antes de Rust y Gradle. No cambia el protocolo ni la interfaz; recompilación completa y pruebas físicas pendientes.

- Lectura Android limitada a encabezado de identidad MIFARE Classic 1K, con doble lectura, UID/BCC y CRC. Sin escritura ni lectura de progreso. Manejo de incompatibilidad y cancelación.
- Reutiliza 43 pares documentados; muestra ficha, foto, elemento, cantidad, coincidencias ambiguas y estados desconocidos. No asigna por UID.
- Registrar adquisición abre el diálogo de cantidad existente con +1 y confirmación explícita; usa el historial y sincronización existentes. No altera SQLite ni Drive por escanear.
- Validación local: 9/9 comprobaciones del decodificador Java puro (incluidos CRC independientes), 8/8 escenarios simulados de identificación/adquisición y 7/7 de regresión NFC en Node. Sintaxis JavaScript y 7 sustituciones del empaquetado comprobadas; hashes Git de los seis archivos probados coinciden. Pruebas añadidas al proceso de compilación. Hardware físico, alcance del diccionario, compilación completa Java/Android y pruebas de accesibilidad pendientes.

## v0.8.2 RC1 — Lectura NFC nativa Android (aceptación funcional aprobada)

- 14-dic-2026: el usuario reportó 19/19 pruebas físicas satisfactorias en APK 0.8.2-rc.1: versión, cuenta y colección conservadas, sincronización automática, vista Escanear, detección de NFC desactivado/activado y ajustes, lectura de dos figuras, UID y tecnologías, prevención de duplicados, cancelación, límite de 25 s, detención al salir de vista/app, uso offline, cantidades e historial intactos y temas claro/oscuro. No se aportó salida independiente del validador ni SHA-256 de RC1, captura de metadatos de etiquetas ni pruebas específicas de TalkBack o regresión del portal USB de Windows.

- Integra lector de metadatos NFC en Escanear de Atlas; hardware opcional, estado desactivado, ajustes, lectura única, cancelación, tiempo límite y cierre por ciclo de vida.
- UID, tecnologías y propiedades públicas NFC-A/MIFARE cuando estén disponibles. Sin lectura de sectores protegidos, escritura, identificación automática ni movimientos de inventario.
- Mantiene portal USB, JSON manual, Google Login, Drive y SQLite. Sin cambios en lógica de sincronización.
- Node --check correcto y 7/7 escenarios de interfaz simulados localmente, con fuente NFC comprobada por hash Git. Pruebas estructurales añadidas al proceso de compilación; instalación y lectura física confirmadas por el usuario. Accesibilidad exhaustiva y reporte independiente del validador pendientes.

## v0.8.1 RC4 — Sincronización automática Android (aceptación funcional aprobada)

- 14-dic-2026: el usuario reportó 16/16 pruebas físicas satisfactorias en APK 0.8.1-rc.4: cuenta y colección conservadas, activación y persistencia de preferencia, sincronización bidireccional, recuperación sin confirmación, inicio, retorno, comprobación periódica, trabajo offline y reconexión, ausencia de copias innecesarias, protección de ambas partidas ante divergencias y ambos temas. Binario RC4 instalado confirmado por el usuario; no se aportó salida independiente del validador ni SHA-256 del APK RC4. Regresión web exhaustiva y accesibilidad no verificadas por separado.
- Activación explícita una vez; consulta al abrir, tras cambios, al volver, recuperar red y cada minuto en primer plano.
- Publica partidas inmutables con skyParent en Partidas. Recupera descendientes compatibles sin diálogo; valida hash y conserva copia local previa de forma atómica. Divergencias se conservan.
- Usa marcadores por cuenta, autorización nativa sin tokens en WebView y no abre consentimiento durante tareas automáticas.
- JavaScript Android comprobado con node --check y 7/7 escenarios simulados en el código publicado (sin Google real). Pruebas Rust añadidas, sin salida de ejecución aportada en esta conversación. NFC y consolidación v0.9.0 conservan su lugar en el roadmap.

## v0.8.1 RC2 — Acceso Android ATLAS (aceptación funcional y estructural aprobada)

- 14-dic-2026: 11/11 pruebas físicas reportadas por el usuario, incluyendo identidad, listado de partidas Windows, verificación y comparación SAV, recuperación, cantidades/fotos/historial, cuenta persistente, modo offline, cierre y nuevo login y ambos temas.
- Validación estructural APK confirmada por el usuario: versión 0.8.1-rc.2 (80102), firma v2 válida, ARM64 y x86_64, SDK mínimo 26, 603 registros y 623 fotografías. SHA-256 del APK: 6CD5EB964E06B7A5988C64F2144A16C1D0C09C804D1A879D94C258FD8B9CF479.
- Se conserva el código de ejecución de RC2 (commit f1c095a) y se incorpora únicamente el validador corregido para evitar SIGPIPE, más su comprobación estructural y documentación. Los cambios de diagnóstico OAuth de RC3 (6ec7ce0) se conservan en el historial, pero no forman parte de esta integración porque no se probaron físicamente.
- Regresión web independiente, pruebas exhaustivas de accesibilidad y publicación de producción no confirmadas.

- Reutiliza el login de escritorio como pantalla Android independiente, con autorización nativa, confirmación explícita de cuenta y alternativa local.
- El perfil Android refleja la identidad nativa; cerrar sesión retira la vinculación local sin borrar SQLite, fotografías ni partidas remotas. El catálogo local no es multiusuario.
- Conserva lectura de Drive y recuperación SAV verificada; sin subida ni sincronización automática.
- Empaquetado y pruebas estructurales actualizados; compilación y pruebas físicas de RC2 reportadas como correctas.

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
