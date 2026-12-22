# v1.0.0 — plan de aceptación y distribución privada

Estado: RC1 aceptada por el usuario e integrada en main (PR #36). Versión final 1.0.0: empaquetado Windows aceptado globalmente por el usuario. No se recibieron hashes ni informe de cobertura; verificar ambos artefactos y la APK final antes de publicar. Base funcional: PR #35, perfil local validado por el usuario; issue #31 resuelto físicamente. No se introducen funciones nuevas durante el cierre. Registrar el commit exacto y la evidencia real, sin datos personales.

## Preparación

- Exportar un SAV de cada dispositivo y conservar ambos externamente. Las importaciones reemplazan la colección, no la combinan. El SAV no contiene las fotografías binarias ni el perfil personal.
- Mantener la carpeta data de Windows, la instalación Android y su firma. No desinstalar, borrar datos ni ejecutar docker compose down -v.
- Para pruebas destructivas o de archivos alterados utilizar una instalación aislada; nunca corromper el inventario real.
- Ejecutar scripts/validar.ps1, docker compose up -d --build, scripts/empaquetar-windows.ps1, scripts/compilar-android.ps1 y scripts/validar-android.ps1. Conservar salidas y SHA-256 de la APK. CI #211 falló sin pasos disponibles; no sustituir validación local por una afirmación de CI verde.

## Checklist de regresión

| ID | Escenario | Resultado esperado |
|---|---|---|
| R01 | Actualizar Windows y Android | Arranque directo, misma colección, historial, imágenes y preferencias locales; sin reinstalación ni nube. |
| R02 | Catálogo y filtros | Búsqueda, juegos, elementos, paginación, cuadrícula y ficha coherentes. |
| R03 | Inventario | Movimiento de prueba, faltantes, deseos, duplicados e historial correctos; cancelar no escribe. |
| R04 | Resumen | Totales y avance acordes a cantidades y coleccionables únicos. |
| R05 | NFC Android | Figura conocida, nueva lectura, cancelar, resultado desconocido; no escribe por escanear. SWAP Force con advertencia. |
| R06 | Perfil | Nombre, foto, edición, quitar, cancelar y persistencia; selector nativo sin permiso general de archivos. |
| R07 | Temas y navegación | Claro/oscuro, barras nativas, regreso a catálogo y tamaños de pantalla sin desbordar. |
| R08 | Guardado cruzado | Exportar SAV de Windows e importar en Android, y viceversa; usar datos aislados o respaldo previo y verificar revisión e historial. |
| R09 | Importaciones inválidas | Cancelar/rechazar archivo inválido sin cambiar datos ni duplicar registros. |
| R10 | Integridad y recuperación | Revisar integridad, descargar copia seleccionada; máximo cinco; rechazo de copia dañada en entorno aislado. |
| R11 | Privacidad y offline | Android sin INTERNET ni permisos generales de archivos, Windows solo localhost; perfil independiente de SAV. |
| R12 | Artefactos | Compilación Windows y APK estructuralmente válida, firma existente, ambas ABI y hash SHA-256 registrado. |

## Puertas de publicación

1. Registrar resultados, incidencias y límites de la matriz; no declarar cobertura NFC universal.
2. Aceptación del usuario de RC1 y resolución de fallos bloqueantes. Elevar versión estable a 1.0.0 con VersionCode superior a 100001, repetir validación.
3. Integrar con main preservando historial, verificar versión y preparar etiqueta/release solo cuando se apruebe.
4. Distribución privada: APK y hash, ZIP Windows con código, catálogo inicial limpio, fotos referenciadas disponibles, informe de cobertura y guía de instalación/actualización. Validar el ZIP extraído en una carpeta nueva sin reutilizar SQLite. No incluir inventario, SAV, perfil, imágenes personales, claves, firma privada ni credenciales. El catálogo base e imágenes requieren revisión de derechos antes de distribución pública. No se presupone autorización de publicar en tiendas.
