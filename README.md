<p align="center"><img src="docs/screenshots/logo.svg" width="96" alt="ATLAS"></p>

<h1 align="center">Skylanders Collection Manager</h1>

<p align="center">Organiza tu colección. Descubre tu próxima figura.</p>

<p align="center"><a href="https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/tag/v1.0.0"><img alt="v1.0.0" src="https://img.shields.io/badge/release-v1.0.0-6551b9"></a> <img alt="Rust" src="https://img.shields.io/badge/Rust-000000?logo=rust"> <img alt="Windows" src="https://img.shields.io/badge/Windows-Docker-2496ED"> <img alt="Android" src="https://img.shields.io/badge/Android-26%2B-3DDC84"> <img alt="Local first" src="https://img.shields.io/badge/local--first-offline-6551b9"> <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/code-MIT-blue"></a></p>

<p align="center"><a href="README.md">Español</a> · <a href="README.en.md">English</a> · <a href="https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases">Releases</a></p>

Aplicación independiente para coleccionistas de Skylanders. Consulta figuras, registra adquisiciones y organiza tu inventario en Windows y Android, sin cuentas ni sincronización en la nube. Tu progreso permanece en tu dispositivo.

## Descargar

| Plataforma | Paquete | Requisitos |
|---|---|---|
| Windows | [Descargar ZIP v1.0.0](https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/download/v1.0.0/Skylanders-Collection-Manager-v1.0.0-Windows.zip) | Docker Desktop, contenedores Linux |
| Android | [Descargar APK v1.0.0](https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/download/v1.0.0/Skylanders.apk) | Android 8.0 (API 26) o superior, ARM64 o x86-64 |

[Notas de la versión y todas las descargas](https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/tag/v1.0.0). El ZIP publicado incluye código, catálogo inicial y fotografías referenciadas disponibles; no es un instalador .exe. La APK incluye su propio motor Rust y catálogo. Los ZIP automáticos «Source code» de GitHub no incluyen el catálogo local. Antes de instalar o redistribuir recursos de terceros, consulta [avisos de derechos](NOTICE.md).

## Características

- **Catálogo e inventario:** figuras, variantes, accesorios, portales, búsqueda, filtros por juego y elemento, fichas y compatibilidad; cantidades, faltantes, deseos, duplicados y movimientos.
- **Estadísticas:** progreso por colección y elemento, piezas únicas y extras.
- **NFC:** identificación de figuras compatibles en Android y registro de adquisiciones con confirmación. Nunca escribe etiquetas. Windows ofrece identificación mediante un lector USB auxiliar y JSON compatible.
- **ATLAS:** interfaz adaptable, temas claro/oscuro, perfil editable con nombre y foto.
- **Datos locales:** SQLite, exportación CSV, partidas SAV intercambiables manualmente entre plataformas, integridad y hasta cinco copias previas.
- **Sin nube:** no requiere cuenta, Google Drive ni conexión a Internet durante el uso normal. La primera compilación Windows requiere descargar dependencias.

## Capturas de pantalla

<p align="center"><img src="docs/screenshots/windows.jpg" alt="ATLAS desktop catalog" width="900"></p>
<p align="center"><img src="docs/screenshots/android.jpg" alt="ATLAS mobile interface" width="290"></p>

Consulta la [procedencia de las capturas](docs/screenshots/README.md). Las cantidades visibles son ilustrativas del uso de la interfaz y no representan el estado inicial del catálogo.

## Instalación rápida

### Windows

1. Descarga el ZIP de la tabla anterior y descomprímelo en una carpeta nueva.
2. Inicia Docker Desktop en modo contenedores Linux.
3. Abre PowerShell en la carpeta que contiene `compose.yaml` y ejecuta:

```powershell
docker compose up -d --build
```

4. Abre [http://localhost:8080](http://localhost:8080).

El primer inicio crea la base SQLite en `data/collection.db`. Conserva esa carpeta en futuras actualizaciones. El servidor no tiene autenticación y debe mantenerse accesible únicamente desde localhost. No expongas el puerto a la red.

### Android

1. Descarga `Skylanders.apk` desde el release.
2. Abre el archivo y permite la instalación desde esa fuente únicamente si confías en el paquete.
3. Instala y abre la aplicación. No necesita Docker ni una computadora conectada.

NFC requiere hardware compatible; no todas las figuras o teléfonos pueden identificarse. En equipos sin NFC se puede gestionar la colección manualmente. La APK de v1.0.0 utiliza la firma de pruebas del proyecto; no desinstales para actualizar ni compartas la clave privada.

## Guardado y actualización

En **Mi perfil → Datos y respaldo** exporta una partida SAV antes de actualizar. Para pasar tu colección a otro dispositivo, exporta, transfiere e importa manualmente el archivo. La importación **reemplaza** la colección y el historial: no mezcla inventarios. Revisa la vista previa y conserva una copia externa.

Las partidas no contienen fotografías binarias ni nombre o foto de perfil. El perfil y el tema permanecen en el almacenamiento local de cada navegador o aplicación. No borres datos de Android ni del navegador si quieres conservarlos. Para un respaldo integral de Windows, detén la aplicación y copia `data/`.

- [Instalación y actualización](docs/instalacion-v1.md)
- [Guardado, integridad y recuperación](docs/guardado.md)
- [Compatibilidad y límites NFC](docs/nfc.md)

## Desarrollo

| Componente | Tecnología |
|---|---|
| Núcleo y servidor local | Rust, Axum |
| Persistencia | SQLite |
| Interfaz ATLAS | HTML, CSS, JavaScript |
| Android | Java, WebView, JNI y Rust |
| Compilación | Docker, Android SDK/NDK y Gradle |

El código fuente no contiene el catálogo local completo. Para construir desde un clon, proporciona un catálogo base autorizado en `data/seed.json` y sus imágenes en `data/images/`. No uses una base personal como catálogo.

```powershell
git clone https://github.com/AdolfoGu/Skylanders-Collection-Manager.git
cd Skylanders-Collection-Manager
powershell -ExecutionPolicy Bypass -File .\scripts\validar.ps1
docker compose up -d --build
```

[Guía Android](docs/android.md) · [Sistema de diseño ATLAS](docs/design/ATLAS.md) · [Arquitectura de componentes](docs/design/COMPONENTS.md) · [Historial de cambios](CHANGELOG.md).

## Comunidad

La versión 1.0.0 está publicada. La prioridad es mantenerla estable, corregir incidencias y mejorar el catálogo con fuentes verificables. Las nuevas funciones se evaluarán según el uso real.

[Reportar un error](https://github.com/AdolfoGu/Skylanders-Collection-Manager/issues/new/choose) · [Proponer una mejora](https://github.com/AdolfoGu/Skylanders-Collection-Manager/issues/new/choose) · [Contribuir](CONTRIBUTING.md) · [Seguridad](SECURITY.md).

## Licencia y créditos

Código original bajo [MIT](LICENSE). La licencia no concede derechos sobre marcas, fotografías, ilustraciones, datos de terceros o contenido de Skylanders. Consulta [NOTICE.md](NOTICE.md) antes de redistribuir los paquetes.

Proyecto independiente de **Adolfo Gutiérrez**. No oficial ni afiliado a Activision, Toys for Bob u otros titulares de Skylanders.
