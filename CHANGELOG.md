# Historial de cambios

Registro de versiones de Skylanders Collection Manager. Los títulos de commit están en español y el historial completo se conserva en [GitHub](https://github.com/AdolfoGu/Skylanders-Collection-Manager/commits/main/).

## v0.9.0 RC1.4 — Sincronización bidireccional experimental por turnos

- Transporte Rust compartido Windows/JNI, nuevo consentimiento persistente, comprobación en primer plano cada 5 s. Preparación explícita del primer turno desde el Windows de migración. Ambos dispositivos deben estar anclados a la misma revisión antes de editar.
- Un marcador JSON sin contenido SAV por publicación, ID reservado de uso único; jamás se elimina ni reasigna por vencimiento. 409 no autoriza escritura. Rotación de anterior y publicación de oficial con metadatos de generación; inicial intocable. Verificación de contenido y linaje, base local persistida, restauración transaccional.
- Ante conflicto o escritura ambigua, conservar datos y pausar; un turno abandonado no se recupera automáticamente. Los tres SAV permanecen; marcadores JSON privados acumulativos son requisito temporal de seguridad. Pruebas físicas/compilación pendientes.

## Preparación RC1.4 — prueba aislada de turno de escritura

- 16-dic-2026: prueba física en Windows satisfactoria: `exclusion_observada`, solicitud A HTTP 200, B HTTP 409, limpieza sí, escrituras SAV deshabilitadas. Un único ganador y contenido comprobado en JSON temporal. No demuestra atomicidad de actualización, exclusión tras caída ni seguridad de rotación; se requiere protocolo de turno persistente y recuperación antes de habilitar publicación. Se mantiene PR en borrador.

- Windows puede probar dos creaciones simultáneas con un único ID reservado. Verifica ganador, rechazo 409 y contenido del JSON sintético antes de intentar su limpieza. No cambia los tres SAV ni habilita publicación.
- NFC: incidencia #31 (UID 46CB94CC); diagnóstico obligatorio antes de v1.0.0. No se añade una asociación por UID sin comprobar personaje y variante.

## v0.9.0 RC1.3 — Comprobación automática de solo lectura

- 16-dic-2026: aceptación física 12/12, sin observaciones. Windows y Android conservan colección, fotos, historial y vinculación; detectan tres SAV y cero legados; comprobación manual y periódica de 5 s, detección de divergencias, adquisiciones sin bloqueo, ausencia de SAV adicionales, ATLAS y NFC aprobados. Se confirma migración RC1.2 mediante conteos finales. No se certifica publicación/recuperación bidireccional ni rotación; siguen pendientes. PR permanece en borrador.

- Integra cadencia de 5 s en primer plano, control explícito por sesión, sin activar sincronización anterior.
- Verifica exactamente tres roles oficiales y misma carpeta. Consulta metadatos; descarga y valida contenido únicamente si cambia la versión/revisión comprobada. Sin recuperación ni publicación automática. Los cambios locales siguen protegidos.
- Pendiente mecanismo de publicación bidireccional y rotación segura; no se declara sincronización final.

## v0.9.0 RC1.2 — Inicialización y migración manual

- Reconciliación confirmada por el usuario en ambas plataformas. Se exige revisar la revisión local de Android y usar el respaldo externo completo, no una revisión codificada en el repositorio.
- Windows exporta todos los legados verificados y la partida local; inicializa tres roles fijos con IDs reservados y diario persistente en SQLite, sin reemplazar SAV. Android audita los roles y verifica sus contenidos mediante el núcleo Rust.
- Retiro permanente es una segunda operación confirmada, solo después de comprobar los tres roles, revalidar respaldo externo y confirmar comprobación Android. Fallo parcial requiere reusar el mismo respaldo; no se borran roles ni otros archivos.
- No se habilita sincronización automática ni rotación de respaldos; solo un operador Windows durante migración. No hay CAS distribuido. Pruebas de compilación y Drive pendientes.

## v0.9.0 RC1.1 — Preparación de migración de tres SAV (no apta para sincronización)

- 16-dic-2026: aceptación física de preparación 11/11. Windows y Android arrancan, conservan inventario, autorización, temas y NFC; auditoría, comparación/exportación Windows y suspensión de escritura aprobadas. Ambos observan 7 SAV legados, sin resoluciones, duplicados ni metadatos inválidos; roles nuevos 0/0/0. Windows: una coincidencia por nombre hash; Android: ninguna. Revisiones locales diferentes; no se ha comprobado igualdad del contenido ni se ha seleccionado referencia oficial. Prueba sintética Windows: sin_etag_fuerte, limpieza sí. Bloqueada la escritura condicional de SAV por este mecanismo; no implica que todo mecanismo de concurrencia de Drive sea imposible. No se fusiona ni se migran o eliminan partidas. Pendiente reconciliar respaldos locales, diseñar exclusión de escritores y validar recuperación tras interrupciones.

- RC1 rechazó 3 pruebas centrales (automático bidireccional y movimientos consecutivos); no se fusiona. Esta rama parte de main v0.8.3 RC4.
- Se retiran las rutas de escritura legada de Windows y Android. Se preservan colección local, NFC, SQLite, OAuth, comparación y exportación explícita de respaldos. Auditoría compartida de metadatos y revisión local (coincidencia por nombre hash no prueba contenido), detección de los tres roles y duplicados; sin elección automática.
- Prueba voluntaria Windows de If-Match sobre un JSON sintético temporal, fuera de Partidas; intenta eliminar solo su propio archivo. Incluso un resultado favorable es evidencia experimental, no garantía contractual. No se habilita transporte de tres SAV, rotación ni limpieza de archivos reales hasta completar las puertas de seguridad.
- Compilaciones y pruebas reales de Drive pendientes. No sustituir como versión productiva ni fusionar.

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
