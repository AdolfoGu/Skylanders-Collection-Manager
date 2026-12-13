# Skylanders Collection Manager

Aplicación web personal en Rust, Axum y SQLite. Ejecución oficial: Docker Desktop / Docker Compose. Versión 0.1.1 — calidad visual y navegación del catálogo.

## Iniciar

El ZIP personal contiene `data/seed.json` y 603 imágenes de mayor resolución. Descomprimir en una carpeta y ejecutar:

```powershell
docker compose up -d --build
```

Abrir http://localhost:8080. La primera ejecución crea `data/collection.db`. El montaje `./data:/app/data` conserva la colección entre reinicios. No publicar el puerto en Internet: esta edición es local, de un usuario, sin autenticación.

## Actualizar desde v0.1.0

El ZIP incluye `scripts/update-windows.ps1`. Extraer en una carpeta distinta de la instalación existente y ejecutar desde la nueva carpeta:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\update-windows.ps1 -Target "$env:USERPROFILE\Downloads\Skylanders-Collection-Manager-v0.1.0-Windows"
```

El script detiene únicamente el proyecto objetivo, respalda su carpeta `data` y archivos que cambiarán, copia código e imágenes y no sobrescribe la base ni el seed existente. Luego ejecuta `docker compose up -d --build` dentro de la carpeta original. Si se produce un error, los datos y la copia quedan disponibles. No usar `docker compose down -v`.

## Importar desde un clon limpio

Los archivos personales (Excel, seed, SQLite, imágenes) quedan fuera de Git. El importador valida la relación por celda y nombre entre el catálogo y la hoja All Skylanders, y conserva los identificadores y nombres de imagen de v0.1.0. Para preparar datos de un clon, coloca una copia del Excel en la raíz y ejecuta, con Docker Desktop en modo contenedores Linux:

```powershell
docker run --rm -v "${PWD}:/work" -w /work python:3.12-slim sh -c 'pip install --no-cache-dir Pillow && python scripts/import_excel.py Skylanders_Inventario_Corregido_Ligero.xlsx'
docker compose up -d --build
```

El importador no sobrescribe un seed o base existentes. También puede ejecutarse con Python 3 y Pillow instalados. La importación conserva 603 artículos, 43 poseídos y 560 faltantes del Excel original, sin agregar figuras no verificadas. Las fotos originales se exportan a JPEG calidad 95 sin aumentar su resolución y conservando las referencias previas.

## Funciones

Dashboard, progreso por generación, catálogo visual y tabla, colección, faltantes, deseos, duplicados, CRUD modal, cantidades, estado, empaque, prioridad, ubicación, precios MXN, historial, CSV y respaldo JSON. En v0.1.1: 24/60/120/todos los artículos por página, 60 por defecto, controles arriba y abajo, conteo de resultados filtrados frente al total de la sección y reinicio de filtros al navegar.

Para respaldo completo, detener el servidor y copiar toda la carpeta `data`. Un respaldo JSON no incluye imágenes. En Linux, si el montaje no permite escritura, asignar permisos a `data/` para el UID 10001. No ejecutar dos instancias sobre la misma base.

## Validación

```powershell
docker run --rm -v "${PWD}:/app" -w /app rust:1-bookworm cargo test
```

Se verificó la importación exacta, las dimensiones de las imágenes y la sintaxis JS/Python. La compilación v0.1.1 en Docker y las pruebas visuales locales quedan pendientes. GitHub Actions ejecuta pruebas Rust y de sintaxis cuando se activa el flujo.

## Roadmap

Auditoría externa de variantes y artículos ausentes respecto a fuentes verificables, carga de imágenes propias, restauración asistida, compatibilidad entre juegos, NFC (previa validación técnica), historial de compra, intercambio y seguridad para despliegue remoto.

Proyecto independiente, no oficial ni afiliado a los titulares de Skylanders.
