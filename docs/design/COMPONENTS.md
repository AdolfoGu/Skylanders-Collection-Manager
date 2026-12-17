# Atlas v1.0 · Componentes y flujos

[Volver a Atlas](ATLAS.md) · [Valores visuales](TOKENS.md) · [Ejemplos](REFERENCES/README.md)

## Navegación y estructura

El documento [index.html](../../web/index.html) contiene las vistas autenticadas. [app.js](../../web/app.js) controla las secciones y el catálogo. La ruta `/profile` también sirve ese documento. [profile.js](../../web/profile.js) gestiona el historial del navegador, la identidad y el regreso. [login.html](../../web/login.html) es el acceso independiente.

- **Escritorio.** Mantén las opciones de `#nav` alineadas, con igual separación entre elementos consecutivos. No asignes márgenes individuales a Portales. El perfil permanece en el pie de la barra.
- **Móvil.** Conserva en `#dock` Resumen, Catálogo, Escanear, Mi colección y Perfil. Las opciones secundarias se copian de la navegación a `#sections`. Usa identificadores únicos y evita duplicar eventos al reabrir el menú.
- **Nueva vista.** Registra título y navegación, define visibilidad de las demás secciones, herramientas disponibles y comportamiento de búsqueda. Actualiza `aria-current` y el foco del título. Prueba también una URL directa cuando corresponda.
- **Regreso.** El perfil oculta `#collection-views` y mantiene montado el catálogo. Conserva búsqueda, filtros, página, tabla o cuadrícula y desplazamiento. Al cambiar a una sección distinta aplica los criterios de esa sección. Prueba Atrás y Adelante. Evita declarar una función global llamada `history`.

## Catálogo y búsqueda

| Componente | Reutilizar | Comportamiento esperado |
|---|---|---|
| Tarjeta | `card(i)`, `picture(i)`, `enlaceFicha(i)` | Foto y nombre abren la ficha. Estado visible, corazón arriba y acciones alineadas al pie |
| Cantidad | `botonCantidad(i)`, `abrirCantidad(i)` | Icono y número incluso con cero. Abrir el diálogo antes de escribir |
| Deseos | Botón `.star` con corazón | Nombre accesible por artículo y selección con `aria-pressed` |
| Tabla | `table(rows)` | Mismos resultados, ficha, edición, cantidad y compatibilidad. Desplazamiento horizontal limitado al contenedor |
| Búsqueda | `#search`, `filtered()` | Filtrar antes de paginar y volver a la primera página al cambiar criterios |
| Filtros | `#filters`, `#series`, `#compatible` | Origen y compatibilidad independientes se combinan mediante Y. La compatibilidad admite uso limitado |
| Paginación | `render()`, `#page-size` | 24, 60, 120 o todos. Mantener sincronizados controles superiores e inferiores |
| Resumen | `metrics()`, `#arc` | Mostrar progreso, faltantes, piezas extra y desgloses por juego y elemento |

En tarjetas conserva categoría, elemento, colección, nombre y estado. Reserva información de contexto para las secciones que la requieren, como piezas extra en Duplicados. Si falta una fotografía usa el marcador previsto. Evita inventar imágenes o datos del artículo.

## Ficha, edición y cantidades

| Flujo | Contenido | Protección |
|---|---|---|
| Ficha | Foto, datos de catálogo, descripción disponible y compatibilidad con seis juegos | Mantén fuera identificadores, precio, ubicación, notas y empaque |
| Compatibilidad | Compatible, limitado, no compatible o pendiente, con restricciones | Usa las reglas reales y conserva el estado desconocido |
| Edición | Nombre, clasificación, cantidad y datos privados | Valida los campos y confirma eliminaciones |
| Movimiento | Total previo, nuevo total, diferencia y movimientos recientes | Cancelar no escribe. Cero retira las piezas y conserva el registro |

Usa [details.js](../../web/details.js), [elements.js](../../web/elements.js) y [compatibility.js](../../web/compatibility.js). Para un cambio de cantidad conserva el contrato de `POST /api/items/{id}/movements` con `cantidad_anterior` y `cambio`. Si el servidor rechaza el cambio, muestra el error y evita anunciar éxito. Impide envíos dobles.

## Diálogos y acciones

Usa el elemento nativo `dialog` con `showModal()`, título enlazado mediante `aria-labelledby`, cierre visible y una acción principal. Permite Escape cuando sea seguro. Mantén desplazamiento interno, bloqueo del fondo y retorno del foco. Evita apilar diálogos. Usa botones nativos y etiquetas para los campos.

Para acciones de icono reutiliza [icons.js](../../web/icons.js). El SVG decorativo se oculta del lector de pantalla. El botón recibe un nombre contextual. Ejemplo para una acción de edición en la tarjeta actual:

```js
const editar = button('', () => edit(i), 'secondary', 'editar');
editar.title = 'Editar';
editar.setAttribute('aria-label', 'Editar · ' + i.name);
```

## Perfil, tema y sesión

- Identidad cerrada al entrar. Oculta y limpia los datos al salir. Cancela una consulta pendiente y ofrece reintento si falla.
- Conserva el modo local sin botón de cierre de Google. En sesión autenticada confirma el cierre en el diálogo integrado antes del POST. No usar confirm() del navegador.
- Usa [theme.js](../../web/theme.js) y la clave `skylanders-theme`. La preferencia inicial sigue al sistema si no hay elección guardada. Los selectores del perfil y la cabecera reflejan el mismo estado.
- Reutiliza la descarga JSON de herramientas. En Datos y respaldo del perfil, Guardar colección genera el SAV versionado. Recuperar abre un diálogo con validación, vista previa, confirmación explícita y copia anterior. Ninguna descarga debe implicar sincronización con Drive. El panel Drive permite sincronizar versiones de origen comprobado, con activación automática explícita. Informa estado y última partida comprobada; ante divergencia ofrece revisar partidas mediante un diálogo ATLAS, comparación de totales y diferencias, elección explícita, confirmación y conservación de respaldos. Las tarjetas de comparación son las opciones de selección: radios nativos con foco visible, icono y texto seleccionado. No duplicar controles de elección ni preseleccionar una partida. Los selectores de tema muestran icono y marca de selección. No simular una fusión por artículo. No aplicar recuperación automática con un editor abierto.

Google Drive y Datos y respaldo usan `details` y `summary` nativos, independientes y cerrados inicialmente. Toda la cabecera abre o cierra el apartado. Los avisos de conexión y operaciones quedan fuera del contenido desplegable: los éxitos se compactan al cerrar; las advertencias y errores mantienen su explicación. No cambiar el estado de sincronización por abrir o cerrar, ni forzar la apertura ante cada sincronización. Mantener foco visible, iconos locales, movimiento reducido y acciones existentes.

La autorización de Drive es persistente e independiente de la sesión. Explica en el cierre de sesión que se conserva localmente; Desconectar Drive la retira sin borrar partidas. Distingue una conexión no comprobada por red de una autorización que requiere consentimiento nuevo. Nunca mostrar tokens.

Los avisos de guardado utilizan `.atlas-feedback`, con icono, título, explicación y `data-tone` (info, success, warning, error); no exponen respuestas técnicas. La eliminación utiliza confirmación dentro del editor sin apilar diálogos.

## Estados de interacción

| Estado | Respuesta |
|---|---|
| Carga | Reservar espacio y anunciar la operación |
| Sin coincidencias | Explicar el resultado y facilitar limpiar filtros |
| Guardando | Deshabilitar temporalmente la acción que escribe |
| Éxito | Confirmación breve en `role="status"` |
| Error | Explicación persistente, entrada conservada y recuperación posible |
| Acción irreversible | Nombrar el artículo, explicar consecuencias y permitir cancelar |
| Lector experimental | Validar el JSON con [nfc.js](../../web/nfc.js), presentar coincidencias y pedir revisión física. Una consulta no modifica la colección |

## Lector NFC nativo Android (v0.8.2 RC1)

Reutilizar Escanear, `.progress-panel`, `.atlas-feedback`, botones principales/secundarios y tokens existentes. Estado listo, hardware ausente, desactivado, lectura, detectado, cancelación, tiempo agotado y error. Mostrar UID y tecnologías como texto, no como identificación de personaje. Controles de 48 px CSS como objetivo táctil, no pedir escritura ni modificar inventario. Detener al abandonar la vista o la actividad. Mantener alternativa JSON del portal y ambas paletas; pruebas reales de TalkBack y hardware pendientes.

### Identificación y adquisición NFC (v0.8.3 RC1)

Muestra identidad comprobada, referencia desconocida, coincidencia exacta o varias alternativas. Reutiliza foto y ficha, cantidad actual y botón Registrar adquisición; abre el diálogo existente con +1 preparado. Nunca escribe por leer. No asocia por UID, no presupone autenticidad, no asigna desconocidos ni adquiere referencias no coleccionables. Mantiene metadatos y alternativa de portal.

### Escanear Android RC2

Estado inicial centrado, icono NFC local, título y ayuda, acción principal real (no simulación). Metadatos técnicos en details/summary; identificación y cantidades como prioridad, ambas paletas. Mitades y variantes dudosas: aviso, sin adquisición NFC. No registrar asociaciones manuales ni almacenar UID.

### Escanear RC3

La lectura finalizada se conserva al abrir/cerrar ficha y cantidad. Actualizar la tarjeta con el catálogo recargado tras confirmar. Para SWAP Force, aviso Atlas de verificación de ambas mitades en resultado y diálogo; permite adquisición explícita. Restablecer aviso al abrir cantidades desde otras secciones. No apilar modales ni confirmar automáticamente.

### RC1.1 preparación de migración

Durante esta fase de pruebas, la sincronización se muestra suspendida, con auditoría explícita, comparación y descarga de respaldos. No mostrar éxito de sincronización ni habilitar la confirmación de sustitución. La prueba de protocolo utiliza únicamente un JSON temporal y muestra el resultado y su limpieza. Mantener navegación y tema.

RC1.2: el diálogo de migración Windows exige archivo externo, revisión local de Android y confirmación explícita. El retiro permanente requiere una segunda confirmación independiente después de comprobar contenido 3/3 en Android. Mantener controles deshabilitados durante operaciones y mostrar resultado sin indicar éxito de sincronización.
