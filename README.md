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

## v0.7.0 RC2 — Guardado SAV/JSON y avisos Atlas

En Mi perfil se puede exportar una instantánea versionada y recuperarla con vista previa, confirmación y copia previa automática. Consulta [formato y límites](docs/guardado.md). Google Drive y sincronización automática aún no están activos.

## v0.7.1 RC2 — Partidas privadas y respaldo automático

Conecta Drive desde Mi perfil, guarda una copia SAV y descarga la última. [Configuración y limitaciones](docs/drive.md). Respaldo automático opcional con pausa por divergencia, sin importación automática ni tokens persistentes. Para validar sin minutos de GitHub Actions, ejecuta `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\validar.ps1`.

## v0.7.2 RC1 — Sincronización bidireccional

Sincronización de partidas de origen comprobado, con control de divergencia y recuperación transaccional. Activa la opción en Mi perfil o usa Sincronizar ahora. Consulta [reglas y límites](docs/sincronizacion.md). No hay fusión por artículo ni autorización persistente.

## v0.7.3 RC2 — Resolución de conflictos

Compara partidas en Mi perfil, elige la versión principal y conserva respaldos anteriores. [Uso y límites](docs/conflictos.md). No fusiona cantidades ni movimientos automáticamente.

## v0.7.4 RC2 — Autorización persistente y perfil compacto

Conecta Drive una vez tras actualizar. La autorización se cifra localmente y se renueva bajo sesión válida, incluso tras reiniciar Docker. Desconectar elimina el permiso local sin borrar partidas. [Configuración, seguridad y límites](docs/drive.md). En modo OAuth Testing la autorización puede caducar a los siete días. Google Drive y Datos y respaldo se pueden expandir desde sus encabezados; los avisos permanecen visibles.

## v0.8.0 RC1 — Android autónomo

Proyecto Android con ATLAS y núcleo Rust/SQLite empaquetado. Compila la APK en Windows con el script automatizado y Docker Desktop como entorno aislado; no requiere Docker en el teléfono. Consulta [instalación, preparación y límites](docs/android.md). Google Login, Drive y NFC nativo quedan pendientes.

## v0.8.1 RC4 — Acceso ATLAS, Google y Drive en Android

Login ATLAS inicial, acceso local explícito, identidad nativa en Mi perfil y consulta/recuperación manual de partidas privadas. [Configurar cliente OAuth Android y huella SHA-1](docs/android-google.md). Sincronización automática móvil RC4 en validación, sin sobrescribir ramas divergentes.

## Iniciar

El ZIP personal contiene `data/seed.json` y 603 imágenes de mayor resolución. Descomprimir en una carpeta y ejecutar:

```powershell
docker compose up -d --build
```

Abrir http://localhost:8080. La primera ejecución crea `data/collection.db`. El montaje `./data:/app/data` conserva la colección entre reinicios. Mantener el puerto en localhost. El modo local permite acceso sin autenticación. Para configurar Google, consulta el apartado de acceso con Google de esta guía.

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

## v0.6.0 RC1 — acceso con Google

Login y perfil opcionales para una cuenta propietaria autorizada. Conserva SQLite y las imágenes. Configura las credenciales en .env según [guía de Google](docs/google.md). El acceso remoto requiere una instancia HTTPS persistente; no hay alojamiento automático ni registro multiusuario.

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
