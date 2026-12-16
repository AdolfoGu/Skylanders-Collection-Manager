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

## v0.9.0 RC1 — Coordinación de intentos

Windows y Android usan politicaSync de web/sync-policy.js. Agrupa movimientos (1.5 s), revisa cada 60 s, conserva la solicitud pendiente durante diálogos/operaciones y vuelve a intentar cuando se liberan (2 s). Sin internet, oculto o automático desactivado no inicia nuevos intentos. Tras fallo transitorio usa esperas de 5, 15, 30, 60 y 120 s (tope); cada intento recalcula el plan desde las partidas actuales, nunca reenvía un POST anterior. Ante conflicto, autorización o revisión requerida, detiene automático en la sesión actual; revisar/autorizar y pulsar Sincronizar ahora. En Android, resolver divergencias desde Windows (RC2 incorporará revisión más completa). Cerrar la aplicación reinicia el coordinador en memoria, pero el linaje y marcadores persistentes conservan las protecciones. No hay tareas con aplicación cerrada ni fusión automática por artículo. La carrera de dos equipos puede crear dos ramas conservadas; requiere pruebas físicas aisladas. El núcleo Rust y transporte SAV no cambian. La recuperación y reintento no garantizan un SAV por cada movimiento individual (eventos próximos se agrupan).

Android identifica cada solicitud con un ID efímero y espera la aceptación explícita del puente nativo y el final de la operación. Si el nativo no la acepta, se conserva el intento pendiente; no se declara éxito a partir del resultado anterior ni de un plazo fijo.
