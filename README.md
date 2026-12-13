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

## v0.1.2 RC2 — proveedor automático (opcional)

Se utiliza la API oficial de PriceCharting (suscripción con acceso al catálogo Skylanders) y el tipo de cambio de referencia USD/MXN de Frankfurter v2, sin token para FX. No se usa scraping. No se incluyen credenciales ni precios licenciados en Git. Configura un archivo .env local con PRICECHARTING_TOKEN=tu_token, según .env.example, y reconstruye con Docker Compose. No compartas el token. Si no hay token, la aplicación y la valoración manual siguen disponibles.

En Valorar > Precio automático, busca candidatos, confirma el producto exacto y selecciona Loose, CIB o New. El vínculo queda invalidado si cambian nombre, serie, categoría, condición o empaque. Una vez vinculados, Actualizar valoración permite consultar toda la colección o todo el catálogo vinculado secuencialmente. El proveedor se limita a una solicitud por segundo; ante un error el lote se detiene y mantiene lo anterior. No hay programación en segundo plano. Las coincidencias no se asignan automáticamente por nombre, para evitar confundir variantes. Los precios caducan a los siete días y no reemplazan ventas/guías manuales comparables. Son referencias internacionales, no una tasación de estado físico exacto. Cada consulta guarda precio USD, precio MXN, fecha, tipo de cambio y base de empaque.

La licencia limita el uso a los términos de la suscripción, exige purgar datos al finalizarla y no permite redistribuirlos sin permiso. Usa Eliminar datos del proveedor en el panel y elimina las copias de respaldo que los contengan si termina la licencia; desactiva el token. El respaldo JSON habitual no exporta datos del proveedor; el respaldo completo de SQLite sí los incluye. Ver https://www.pricecharting.com/api-documentation y https://www.pricecharting.com/page/terms-of-service. La integración no ha sido probada con una credencial de pago real.

## v0.1.2 RC1 — valoración asistida

Desde cada artículo, pulsa **Valorar**. El registro guarda la fuente, enlace HTTPS, fecha, estado, empaque, moneda, importe y tipo de cambio introducido (MXN o USD). Confirma la variante exacta y registra precios unitarios sin envío; los enlaces son ayudas de búsqueda, no una integración automática. No se consultan APIs de pago ni se inventan precios.

El servidor calcula la mediana de ventas comparables de los últimos 180 días; si no existen, usa guías de precios comparables. Los anuncios se muestran por separado y nunca se mezclan con ventas. Solo cuentan referencias activas, del mismo estado y empaque que el artículo. Los importes manuales anteriores se conservan como respaldo; 0 significa sin precio. El historial admite excluir referencias sin borrarlas. El respaldo JSON versión 2 incluye las observaciones. El dashboard financiero muestra cobertura y subtotales, no extrapola precios faltantes. El tipo de cambio se registra manualmente con la referencia; no hay conversión automática.

La migración crea una tabla adicional sin modificar las filas existentes de artículos. Antes de actualizar, conserva un respaldo de toda la carpeta data con Docker detenido. Actualiza en la misma carpeta de Git con Docker Compose. El catálogo y las imágenes siguen siendo locales.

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
