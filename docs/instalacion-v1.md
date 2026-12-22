# Skylanders Collection Manager 1.0.0 — instalación privada

Versión final preparada; publicación pendiente de validación de artefactos. No es un instalador nativo Windows ni una publicación en una tienda.

## Antes de actualizar

Exporta un SAV en cada dispositivo y conserva ambos externamente. No borres data, SQLite, WAL/SHM, almacenamiento del navegador ni datos de Android. Conserva la firma Android de pruebas usada anteriormente; no la distribuyas. El SAV no contiene fotografías binarias ni perfil personal.

## Windows

Requiere Docker Desktop en modo Linux y Git para compilar/empaquetar desde el repositorio. En una instalación existente, actualiza el código en la misma carpeta, sin reemplazar data, y ejecuta desde la raíz:

```powershell
docker compose up -d --build
```

Abre http://localhost:8080 y verifica colección, fotos e historial. Para una instalación nueva, extrae el ZIP de código en una carpeta nueva y agrega el catálogo base original autorizado (data/seed.json y data/images). No copies una base personal como catálogo. Ejecuta el mismo comando. Mantén acceso solo en localhost.

## Android

Compila en el repositorio con el entorno y firma existentes:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\compilar-android.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\validar-android.ps1
```

Instala dist/android/Skylanders.apk como actualización, sin desinstalar. Comprueba versionName 1.0.0 y versionCode 100002, firma y persistencia. Si Android rechaza la actualización por firma, no borres la app; revisa la clave anterior. El selector de fotos y SAV no requiere permisos amplios. Conserva Skylanders.apk.sha256 y validacion.txt.

## Paquete de código Windows

Desde el commit final limpio, ejecuta:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\empaquetar-windows.ps1
```

El resultado se escribe en dist/windows junto a SHA-256 y version.txt. Es un ZIP de código y documentación, no incluye catálogo local, datos personales, APK ni firma privada. Revisar contenido antes de compartir. No se otorgan derechos sobre imágenes de catálogo ni se autoriza distribución pública.

## Recuperación y mantenimiento

Consulta guardado.md para importar, verificar y recuperar SAV; no importes sin confirmar qué colección será sustituida. Las copias internas no sustituyen un respaldo externo. Si una actualización falla, conserva los archivos y diagnostica antes de reinstalar. Verifica SHA-256 del APK/ZIP con Get-FileHash. El plan release-v1.md define las pruebas de aceptación.
