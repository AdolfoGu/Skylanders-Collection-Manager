# Skylanders Collection Manager

Aplicación web personal en Rust, Axum y SQLite. Ejecución oficial: Docker Desktop / Docker Compose. La interfaz utiliza **Atlas**.

## Diseño y contribuciones

Para agregar una pantalla o modificar un flujo, empieza por [Atlas Design System v1.0](docs/design/ATLAS.md). La versión corresponde a la guía de diseño y es independiente de la versión de la aplicación.

- [Historial de cambios y versiones](CHANGELOG.md)
- [Instrucciones para agentes](AGENTS.md)
- [Componentes y comportamiento](docs/design/COMPONENTS.md)
- [Colores, tipografía y medidas](docs/design/TOKENS.md)
- [Lista de verificación UX/UI](docs/design/UX-CHECKLIST.md)
- [Capturas de referencia de escritorio y móvil](docs/design/REFERENCES/README.md)

## v1.0.0 — versión definitiva (código aceptado; publicación privada pendiente)

Alcance funcional cerrado: catálogo, colección, historial, NFC, perfil personal, temas ATLAS, partidas locales y recuperación. Windows mediante Docker y Android sin nube. Consulta el [plan de aceptación y distribución privada](docs/release-v1.md) antes de publicar los artefactos. RC1 aceptada e integrada (PR #36). Se mantienen sus funcionalidades sin cambios. Consulta la [guía de instalación y empaquetado](docs/instalacion-v1.md).

## v0.9.1 RC1 — Personal Profile (aceptada)

En Mi perfil, Editar perfil permite guardar un nombre o apodo y una foto de este dispositivo. La identidad se conserva en el almacenamiento local del navegador o WebView, no se incluye en SAV y no se sincroniza. Si se borran datos del navegador o aplicación, se pierde el perfil local.

## v0.9.0 — Local Save e integridad (aceptada)

Consolida RC2 y RC3.1, integradas en main mediante PR #33. Revisa integridad y hasta cinco copias previas desde Mi perfil. SHA-256 local para nuevas copias, validación de JSON/UTF-8 y avisos de almacenamiento. Sin modificar el formato SAV v1. Consulta [guardado](docs/guardado.md).

## v0.9.0 RC2 — Local Save (aprobada 20/20)

Windows y Android abren directamente la colección, sin cuentas ni servicios de nube. En **Mi perfil → Datos y respaldo**: Exportar partida (.sav), Importar partida y Descargar copia previa. Ambas versiones utilizan SAV/JSON v1, compatible con los SAV anteriores de Skylanders. La importación sustituye toda la colección e historial con confirmación y copia previa automática; no mezcla dos colecciones. Las fotografías binarias no se incluyen. Consulta [guardado](docs/guardado.md) y [Android](docs/android.md).

Si vienes de una versión con Drive, desactiva la sincronización y exporta un SAV de cada cliente antes de actualizar. No desinstales ni borres data. Los archivos de nube históricos no se modifican ni se eliminan; si necesitas recuperar uno, expórtalo desde la versión anterior antes de cambiar. Las ramas antiguas preservan el desarrollo de OAuth/Drive, que ya no forma parte de la aplicación actual.

## Iniciar

El ZIP personal incluye `data/seed.json` limpio y las imágenes referenciadas disponibles en `data/images`. El informe `catalogo-empaquetado.json` registra la cobertura real. Para una instalación nueva, descomprimir en una carpeta nueva y ejecutar:

```powershell
docker compose up -d --build
```

Abrir http://localhost:8080. La primera ejecución crea `data/collection.db`. El montaje `./data:/app/data` conserva la colección entre reinicios. Mantener el puerto en localhost. La aplicación es personal, sin autenticación y solo admite localhost. No publicar el puerto hacia Internet ni otras máquinas.

## Actualizar desde v0.1.0

El ZIP incluye `scripts/update-windows.ps1`. Extraer en una carpeta distinta de la instalación existente y ejecutar desde la nueva carpeta:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\update-windows.ps1 -Target "$env:USERPROFILE\Downloads\Skylanders-Collection-Manager-v0.1.0-Windows"
```

El script detiene únicamente el proyecto objetivo, respalda su carpeta `data` y archivos que cambiarán, copia código e imágenes y no sobrescribe la base ni el seed existente. Luego ejecuta `docker compose up -d --build` dentro de la carpeta original. Si se produce un error, los datos y la copia quedan disponibles. No usar `docker compose down -v`.

## Recuperar un inventario vacío desde GitHub (Windows)

Si la API devuelve una lista vacía después de actualizar, no elimines SQLite ni sus archivos WAL/SHM. El script de recuperación compara la base activa con el respaldo anterior y utiliza el seed original únicamente cuando ambas están vacías y no existe historial. Si detecta un conflicto de historial, se detiene. Descarga el código en una carpeta separada de la instalación activa:

```powershell
git clone --branch release/v0.1.1 https://github.com/AdolfoGu/Skylanders-Collection-Manager.git Skylanders-repo
cd Skylanders-repo
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\recover-skylanders.ps1 -Target "RUTA_INSTALACION_ACTIVA" -Source "RUTA_PAQUETE_CON_SEED" -PreviousBackup "RUTA_RESPALDO_ANTERIOR"
```

El repositorio es privado: Git puede solicitar autenticación. Source debe apuntar al paquete v0.1.1 local que contiene data/seed.json. PreviousBackup debe ser el respaldo anterior a la actualización fallida. No se requiere reinstalar ni reconstruir Rust para esta recuperación. Se utiliza Docker para comprobar SQLite, se conserva una copia completa adicional y se verifica la API al finalizar. El script no se ha ejecutado aún en el equipo Windows de destino.

## Importar desde un clon limpio

Los archivos personales (Excel, seed, SQLite, imágenes) quedan fuera de Git. El importador valida la relación por celda y nombre entre el catálogo y la hoja All Skylanders, y conserva los identificadores y nombres de imagen de v0.1.0. Para preparar datos de un clon, coloca una copia del Excel en la raíz y ejecuta, con Docker Desktop en modo contenedores Linux:

```powershell
docker run --rm -v "${PWD}:/work" -w /work python:3.12-slim sh -c 'pip install --no-cache-dir Pillow && python scripts/import_excel.py Skylanders_Inventario_Corregido_Ligero.xlsx'
docker compose up -d --build
```

El importador no sobrescribe un seed o base existentes. También puede ejecutarse con Python 3 y Pillow instalados. La importación conserva 603 artículos, 43 poseídos y 560 faltantes del Excel original, sin agregar figuras no verificadas. Las fotos originales se exportan a JPEG calidad 95 sin aumentar su resolución y conservando las referencias previas.

## v0.1.2 RC3 — inventario sin valoración de mercado

Se retira el valor estimado, su filtro de orden y su edición de la interfaz y del CSV. Se conserva el precio de compra como dato opcional de gestión personal (0 si se desconoce). El código de valoración asistida y automática, los proveedores, las credenciales, las rutas y las dependencias externas experimentales no forman parte de esta rama.

La actualización parte de main v0.1.1. No elimina tablas ni reescribe datos antiguos: conserva SQLite, las imágenes y el campo histórico de valoración únicamente por compatibilidad con registros y seeds anteriores. Los respaldos completos de data conservan las tablas experimentales que existan; no hay consultas externas ni uso de esos datos. El respaldo JSON de inventario no incluye esas tablas experimentales. No borres data ni vuelvas a importar el Excel. Elimina cualquier token de PriceCharting de tu archivo .env local si lo configuraste y no lo necesitas.

## v0.2.0 RC1 — auditoría del catálogo

Consulta [la auditoría inicial](docs/catalog-audit.md). Se conservan los registros originales; seis entradas sin lanzamiento comercial se muestran en No lanzados y no afectan al avance de figuras. Se incorporan seis familias verificadas de portales Swap Force y Trap Team en una sección independiente. Incluyen ilustraciones locales y soporte de fotografías JPEG de referencia locales. Consulta [imágenes de portales](docs/portal-images.md) para importarlas. La migración es aditiva, transaccional y se aplica una sola vez a una base inicializada. No volver a importar el Excel.

## v0.2.1 RC1 — ampliación de portales

Se añaden 14 referencias verificadas por plataforma, incluidos Nintendo 3DS y una variante luminiscente de Giants. La migración v2 es independiente de v1, preserva IDs y cantidades y no repone artículos borrados de v1. Consulta `docs/portal-images.md` para las fotografías locales. No se modifica el avance de figuras.

## v0.2.2 RC1 — elementos

Filtro, etiqueta en tarjetas y tablas, y progreso por elemento. Las correspondencias se calculan localmente; no se modifica SQLite. Consulta [clasificación y fuentes](docs/elementos.md).

## v0.2.3 RC2 — compatibilidad

Selector agrupado por juego de origen y compatibilidad. Las tarjetas y tablas conservan únicamente el botón de compatibilidad. Se distingue uso limitado, incompatibilidad y revisión pendiente. Consulta [compatibilidad y fuentes](docs/compatibilidad.md). No se modifica SQLite.

## v0.3.0 RC2 — fichas breves

Pulsa la fotografía o el nombre de un artículo para abrir su ficha. El botón Compatibilidad abre la misma ficha en su sección de juegos. Consulta foto ampliada, colección, categoría, elemento, descripción breve del personaje o accesorio y compatibilidad. Los datos administrativos permanecen en Editar desde la tarjeta. Las descripciones individuales se incorporan progresivamente; si no existe una descripción fiable se señala como pendiente. No se añaden valores de mercado ni se modifica SQLite.

## v0.4.0 RC3 — gestión de cantidades, resumen e iconos

Pulsa Tengo para adquirir una pieza; en artículos adquiridos, Cantidad abre un modal sencillo para sumar o restar piezas. Guardar registra Entrada o Salida en una transacción SQLite. La cantidad cero conserva el artículo en el catálogo. Duplicados muestra piezas adicionales a la primera; el historial individual está dentro del modal de cantidad. No cambia la estructura de la base ni las fotografías. La ficha enciclopédica permanece separada de la administración. El menú Resumen concentra los cuatro indicadores y el progreso por colección y elemento. El catálogo abre directamente con filtros y figuras. Los iconos SVG locales acompañan la navegación, estadísticas y acciones sin depender de internet. CSV desde Resumen exporta el inventario completo; los demás filtros se mantienen en las vistas de inventario.

## v0.5.0 RC1 — identificación NFC

Primera prueba de lectura de identidad en Windows con auxiliar Rust independiente, sin cambios de controladores ni escritura de figuras. La interfaz acepta el resultado JSON y busca pares documentados. Consulta [guía y limitaciones NFC](docs/nfc.md). Docker conserva su configuración.


## v0.6.1 RC1 — temas y cantidad compacta

El botón de cantidad muestra el número y el icono sin texto adicional. El selector de tema está en catálogo, acceso y perfil. La preferencia se conserva en el navegador, con el tema del sistema como valor inicial; no se sincroniza entre dispositivos. Los fondos de las imágenes se conservan. No cambia SQLite ni el inicio de sesión.

## Funciones

Dashboard, progreso por generación, catálogo visual y tabla, colección, faltantes, deseos, duplicados, CRUD modal, cantidades, estado, empaque, prioridad, ubicación, precio de compra MXN, historial, CSV y respaldo JSON. En v0.1.1: 24/60/120/todos los artículos por página, 60 por defecto, controles arriba y abajo, conteo de resultados filtrados frente al total de la sección y reinicio de filtros al navegar.

Para respaldo completo, detener el servidor y copiar toda la carpeta `data`. Un respaldo JSON no incluye imágenes. En Linux, si el montaje no permite escritura, asignar permisos a `data/` para el UID 10001. No ejecutar dos instancias sobre la misma base.

## Validación

```powershell
docker run --rm -v "${PWD}:/app" -w /app rust:1-bookworm cargo test
```

Se verificó la importación exacta, las dimensiones de las imágenes y la sintaxis JS/Python. La compilación v0.1.1 en Docker y las pruebas visuales locales quedan pendientes. GitHub Actions ejecuta pruebas Rust y de sintaxis cuando se activa el flujo.

## Roadmap

Auditoría externa de variantes y artículos ausentes respecto a fuentes verificables, carga de imágenes propias, restauración asistida, compatibilidad entre juegos, NFC (previa validación técnica), historial de compra, intercambio y seguridad para despliegue remoto.

Proyecto independiente, no oficial ni afiliado a los titulares de Skylanders.

## v0.8.2 RC1 — Lector NFC nativo Android

Lectura de UID, tecnologías y metadatos públicos desde Escanear, sin modificar etiquetas ni inventario. [Alcance y pruebas](docs/nfc.md). Identificación automática y adquisición corresponden a v0.8.3. En validación.

## v0.8.3 RC1 — Identificación y adquisición mediante NFC

Lectura de encabezado de identidad comprobado en Android compatible y coincidencias con 43 pares de referencia. Ficha y adquisición mediante diálogo de cantidad existente, sin escritura de etiquetas. [Alcance y pruebas](docs/nfc.md). En validación.

## v0.8.3 RC2 — Diccionario NFC integrado

644 pares de identidad, disponibles offline en Windows y Android. Auditoría de correspondencia del catálogo en `dist/android/cobertura-nfc.json` al compilar. [Fuentes y límites](docs/nfc.md). No se promete cobertura física total ni se aprende por UID. En validación.
