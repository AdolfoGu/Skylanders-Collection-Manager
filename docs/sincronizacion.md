# Sincronización bidireccional — v0.7.2 RC1

La carpeta privada Partidas y el formato SAV/JSON v1 permanecen intactos. Las nuevas instantáneas se almacenan de forma inmutable, con la propiedad privada skyParent que señala el nombre hash de la partida de origen (root para la primera). Se inspecciona la cadena completa. Una copia previa sin parentesco sirve de ancla solo cuando coincide con la versión local o la última versión conocida. No se interpreta una fecha de creación como prueba de descendencia.

## Decisiones

- Sin copias y sin marcador: subir.
- Local igual a la punta: comprobar el contenido y actualizar marcador.
- Última conocida igual a punta y cambios locales: subir un descendiente.
- Local coincide exactamente con un ancestro verificable de una cadena única y no hay marcador distinto: recuperar la punta. Validar formato, hash, estado local y punta nuevamente; guardar copia previa y marcador en una transacción.
- Dos ramas, padre ausente, versión antigua desconocida, cambios locales y remotos distintos, revisión local cambiada o lista incompleta: detener; no reemplazar registros ni eliminar archivos remotos. Exportar las copias para revisión.
- La descarga manual más reciente sigue disponible para inspección incluso ante divergencias; no representa una resolución del conflicto. La restauración SAV explícita conserva su confirmación.

No hay transacción distribuida en Drive: una carrera puede producir dos ramas inmutables, detectadas en la siguiente lectura. No existe fusión automática por artículo ni eventos globales todavía. El historial completo se restaura sin sumar movimientos; SQLite conserva sus secuencias y se rechaza una recuperación si no reproduce el hash remoto. No hay sincronización de imágenes. El límite de listado es 4000 resultados; si no se puede comprobar todo, se detiene.

## Uso

Mi perfil > Google Drive > Sincronizar ahora. Activar Sincronización automática de forma explícita (la preferencia anterior de respaldo no implica autorización de recuperación). Se comprueba al abrir la página, tras modificar la colección, al volver a la página y cada minuto mientras la página está visible y Drive sigue autorizado. No se aplica durante edición o diálogos abiertos. La autorización sigue siendo temporal; reconectar tras caducidad o reinicio. El permiso appDataFolder y la URI de redirección no cambian. Si el equipo no tiene una partida común verificable, recuperar primero un SAV explícitamente y comprobar la coincidencia antes de activar automático.

## Validación

Ejecutar scripts/validar.ps1. Pruebas unitarias: cadena lineal, ramas, copias antiguas, raíz, duplicados, padre ausente, secuencias, restauración atómica y no duplicación. Probar también con dos instalaciones aisladas que compartan cuenta (directorios data y puertos separados, URI OAuth adicional si cambia el puerto); no usar el inventario real como único respaldo. El soporte Android y el acceso compartido desde su cliente OAuth siguen pendientes.

Referencias: https://developers.google.com/workspace/drive/api/guides/properties y https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list.

## Android RC4 (en validación)

Se implementa el mismo protocolo de skyParent, resoluciones de Windows, hash SAV y restauración atómica en el núcleo Rust. Ver [Android Google](android-google.md). La integración real y las pruebas entre dispositivos todavía están pendientes.

## RC1.1 — Preparación de migración (rama aislada)

Objetivo: Partida inicial.sav (respaldo fijo), Partida actualizada.sav (referencia única), Partidas anteriores.sav (respaldo rotativo). El contenido SAV v1 no cambia. La revisión SHA-256 se verifica sobre contenido, no fecha. El plan necesita base persistida: igualdad, solo cambio local, solo remoto o conflicto. No eliminar archivos legados ni elegir automáticamente por fecha. Esta entrega solamente audita nombres/metadatos y calcula la revisión local; no inicia la migración, crea los tres archivos, rota respaldos ni sincroniza. Desactivar primero automático en todas las instalaciones anteriores; actualizar Windows y Android juntos. Exportar local de ambos equipos y comparar/descargar candidatos desde Windows. Conservar fuera de la nube privada las copias relevantes verificadas. No usar sobre colección única sin respaldo.

La API v3 documenta PATCH, pero no encontramos garantía de CAS atómico para la ruta media de appDataFolder. Probar protección de escritura crea un único JSON sintético aleatorio en appDataFolder (fuera de Partidas), lee ETag fuerte, cambia 0 a 1 con If-Match, intenta escribir 2 con el ETag anterior y verifica 412 y contenido 1. Luego intenta borrar únicamente ese ID creado. No incluir tokens ni datos de colección. Si falla creación con respuesta perdida o limpieza, puede quedar un JSON sintético; informar y no repetir a ciegas. Un éxito observado no es garantía contractual ni desbloquea escrituras. Siguiente puerta: escoger transporte de actualización condicional/coordinar escritor único con garantías, validar dos clientes y recuperación de interrupciones; migrar con confirmación explícita, después retirar archivos legados solo con copias comprobadas.

Referencia: https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update

## RC1.2 — Migración manual

Actualizar ambos clientes. Detener todas las instalaciones antiguas y no editar durante el proceso. Solo un servidor Windows y una cuenta. Auditar Android y copiar revisión local. En Windows: Migrar a tres partidas > Descargar respaldo de todas las partidas (JSON contiene local y texto exacto de cada SAV/resolución validado); guardar fuera de Drive y volver a seleccionarlo. Pegar revisión Android y confirmar; inicializar. Se requiere una sola carpeta Partidas existente. Reserva tres IDs con generateIds space=appDataFolder y guarda diario SQLite (revisión, hash respaldo, carpeta, IDs) antes de escribir. No reemplaza archivos existentes, no acepta duplicados ni roles ajenos; si error reintentar con mismo respaldo, no regenerar tras retiro parcial. No borrar base SQLite. Auditar Android: 3/3 contenidos verificados, revisión oficial igual a local. Volver a seleccionar mismo archivo y confirmar explícitamente retiro permanente. Se revalida el diario y la totalidad de las copias restantes, roles, contenido y revisión antes de cada borrado. Drive appDataFolder no admite papelera; conservar respaldo externo indefinidamente. Si falla, auditar y reintentar el retiro con el mismo JSON; si cambian datos, detener. El respaldo es privado, no subirlo a GitHub. La migración no habilita sincronización ni rotación. La prueba If-Match previa no obtuvo ETag fuerte. IDs reservados protegen reintentos de creación del mismo diario, no coordinan múltiples Windows independientes; no ejecutar en paralelo. Siguiente RC1.3 requiere diseño y pruebas reales de exclusión de escritor, recuperación y sincronización en ambos sentidos.

## RC1.3 — Cadencia objetivo (16-dic-2026)

El usuario indica que terminó RC1.2 y propone reducir la comprobación periódica de 60 a 5 segundos. No se recibió el checklist completo ni los conteos finales; confirmar tres roles, cero antiguos y revisiones coincidentes antes de activar cualquier transporte. El nuevo programador compartido `web/sync-cadence.js` comprueba cada 5 s en primer plano cuando el cliente está disponible; agrupa solicitudes cercanas (250 ms), no solapa operaciones locales, difiere si hay diálogo/edición, pausa ante conflicto/autorización/revisión y retrocede ante errores transitorios. La integración todavía está deshabilitada: ningún cambio en el intervalo elimina una carrera entre dispositivos. En RC1.3 la comprobación periódica deberá consultar primero metadatos de la partida oficial, descargar únicamente si cambia la revisión y rotar el respaldo solo tras una escritura coordinada. No añadir SAV por movimiento. Hace falta probar un mecanismo seguro de exclusión distribuida o un único escritor coordinador, con recuperación ante caída; el intervalo no es un bloqueo. No confundir cadencia de comprobación con garantía de latencia de Drive. Esta pieza aislada no exige recompilación de los clientes todavía.

RC1.3: comprobación de lectura integrada en ambos clientes, activación explícita por sesión. Consulta versión de Drive y revisión oficial, exige exactamente tres roles con skySchema 2 y misma carpeta, verifica contenido en Rust ante versión/revisión nueva y registra un sello local (no forma parte del SAV). No restaura, publica ni rota. Se detiene por revisión/autorización; errores de red con retroceso. La comparación no demuestra que el cliente pueda escribir concurrentemente. No requiere modificar OAuth. El siguiente bloqueo es la publicación bidireccional con exclusión distribuida; no se habilita con temporización solamente.
