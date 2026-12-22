# Skylanders Collection Manager 1.0.0 — instalación y empaquetado

Versión 1.0.0 publicada en [Releases](https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/tag/v1.0.0). Verifica los hashes antes de instalar; la revisión de derechos para distribución pública sigue pendiente. No es un instalador nativo Windows ni una publicación en una tienda.

## Antes de actualizar

Exporta un SAV en cada dispositivo y conserva ambos externamente. No borres data, SQLite, WAL/SHM, almacenamiento del navegador ni datos de Android. Conserva la firma Android de pruebas usada anteriormente; no la distribuyas. El SAV no contiene fotografías binarias ni perfil personal.

## Windows

Requiere Docker Desktop en modo Linux y Git para compilar/empaquetar desde el repositorio. En una instalación existente, actualiza el código en la misma carpeta, sin reemplazar data, y ejecuta desde la raíz:

```powershell
docker compose up -d --build
```

Abre http://localhost:8080 y verifica colección, fotos e historial. Para una instalación nueva, extrae el ZIP completo en una carpeta nueva: incluye data/seed.json limpio y data/images con las imágenes referenciadas disponibles. La primera ejecución crea una colección vacía con el catálogo base. No extraigas sobre una instalación existente sin respaldo. Ejecuta el mismo comando. Mantén acceso solo en localhost.

## Android

Compila en el repositorio con el entorno y firma existentes:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\compilar-android.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\validar-android.ps1
```

Instala dist/android/Skylanders.apk como actualización, sin desinstalar. Comprueba versionName 1.0.0 y versionCode 100002, firma y persistencia. Si Android rechaza la actualización por firma, no borres la app; revisa la clave anterior. El selector de fotos y SAV no requiere permisos amplios. Conserva Skylanders.apk.sha256 y validacion.txt.

## Paquete Windows con catálogo base

Desde el commit final limpio, con Docker Desktop activo y la imagen creada por scripts/validar.ps1, ejecuta:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\empaquetar-windows.ps1
```

El resultado se escribe en dist/windows junto a SHA-256 y version.txt. Incluye código, documentación, catálogo base y fotografías referenciadas de figuras y portales disponibles en la carpeta local. El seed se reconstruye con cantidades cero, notas y precios vacíos o cero; no contiene SQLite, partidas, historial, perfil, imágenes no referenciadas, APK ni firma privada. El informe catalogo-empaquetado.json dentro del ZIP indica registros, fotos incluidas y nombres faltantes; las fotos ausentes usan el marcador de Atlas. El catálogo original se monta en solo lectura. Puedes indicar otro origen mediante -Datos RUTA. Revisar contenido antes de compartir. No se otorgan derechos sobre imágenes de catálogo ni se autoriza distribución pública.

## Recuperación y mantenimiento

Consulta guardado.md para importar, verificar y recuperar SAV; no importes sin confirmar qué colección será sustituida. Las copias internas no sustituyen un respaldo externo. Si una actualización falla, conserva los archivos y diagnostica antes de reinstalar. Verifica SHA-256 del APK/ZIP con Get-FileHash. El plan release-v1.md define las pruebas de aceptación.
