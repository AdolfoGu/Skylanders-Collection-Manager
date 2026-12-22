# Atlas v1.0 · Verificación UX/UI

[Volver a Atlas](ATLAS.md) · [Referencias](REFERENCES/README.md)

Copia las comprobaciones relevantes a la PR. Marca cada una como aprobada, fallida, pendiente o no aplicable. Anota versión, entorno, datos de prueba y evidencia. Esta plantilla no representa una ejecución de pruebas.

## Alcance y entorno

- [ ] Confirmar rama base, archivos afectados y estado previo del repositorio.
- [ ] Usar una copia aislada y respaldada del inventario. Evitar datos personales en evidencias.
- [ ] Comparar el cambio con el patrón de Atlas más cercano en temas claro y oscuro.
- [ ] Si solo cambió documentación, verificar enlaces relativos, capturas, nombres de componentes, versión y diff. Identificar explícitamente qué pruebas de ejecución no aplican.

## Pantallas de referencia

| Tamaño en px CSS | Revisar |
|---|---|
| 320 × 740 | Cantidades de varios dígitos, nombres largos y ancho de acciones |
| 360 × 800 y 390 × 844 | Dos columnas, primera foto, acceso a cantidad y área segura |
| 412 × 915 | Diálogos con teclado y pie visible |
| 768 × 1024 | Menú secundario y aprovechamiento de rejilla |
| 880 × 900 y 881 × 900 | Transición entre barra inferior y lateral sin ocultar destinos |
| 1366 × 768 | Menú, filtros, paginación y ficha |
| 1920 × 1080 | Alineación, ancho del perfil y distribución de tarjetas |

- [ ] Cambiar orientación y tamaño sin perder acciones ni cubrir el contenido. Revisar que no haya desplazamiento horizontal general.
- [ ] Comprobar el espaciado uniforme entre Duplicados, Portales y No lanzados.
- [ ] Recargar tras cambiar tema y abrir perfil, acceso, tabla, diálogos y fotografías. Revisar legibilidad y colores originales.

## Recorridos y resultados esperados

- [ ] Buscar una figura y combinar origen Giants con compatibilidad Imaginators. Cada resultado satisface ambos filtros. Con origen Giants y compatibilidad Spyro’s Adventure, revisar el caso sin coincidencias con una muestra de figuras originales de Giants.
- [ ] Cambiar de página y activar Tabla. Abrir Mi perfil, cambiar tema y volver. Verificar filtros, vista, página y desplazamiento. Probar URL directa, recarga, Atrás y Adelante.
- [ ] Abrir una ficha desde la fotografía y desde el nombre. Revisar los seis juegos, restricciones y ausencia de datos privados.
- [ ] Probar cantidad 0 → 1 → 3 → 0 con datos de prueba. Verificar dos extras al llegar a tres, registro conservado al retirar todas las piezas y movimientos sin duplicarse. Cancelar un cambio y comprobar que nada se escribió.
- [ ] Revisar deseos, faltantes, prioridades, duplicados y avance. Portales e históricos no alteran el porcentaje.
- [ ] Verificar permisos de sesión, privacidad del perfil, cierre cancelado, respaldo JSON y CSV si se modificaron esos flujos.
<!-- Histórico: flujo de cuenta/nube retirado en RC2. -->
- [ ] Simular error, respuesta vacía, demora, imagen ausente e identidad NFC desconocida. Confirmar que la consulta al lector no escribe.

## Accesibilidad

- [ ] Comparar texto normal con su fondo (4.5:1), texto grande (3:1) e indicadores visuales necesarios de controles (3:1).
- [ ] Recorrer con Tab, Mayús+Tab, Enter, espacio y Escape. Confirmar foco visible, orden lógico, retorno de foco y ausencia de trampas.
- [ ] Revisar al 200 % de zoom y con movimiento reducido. Objetivo táctil del proyecto de 44 px en web y 48 dp en Android.
- [ ] Verificar nombres, encabezados, selección y avisos con lector de pantalla. Distinguir emulación de pruebas físicas con TalkBack.

## Pruebas técnicas según el cambio

Desde la raíz del repositorio, con Node instalado, ejecutar en PowerShell:

```powershell
foreach ($file in Get-ChildItem -Path ./web -Filter '*.js' -File) {
    node --check $file.FullName
    if ($LASTEXITCODE -ne 0) { throw "Error de sintaxis en $($file.Name)" }
}
foreach ($test in Get-ChildItem -Path ./tests -Filter '*.test.cjs' -File) {
    node $test.FullName
    if ($LASTEXITCODE -ne 0) { throw "Falló $($test.Name)" }
}
```

<!-- Histórico: flujo de cuenta/nube retirado en RC2. -->

## Informe breve para la PR

| Campo | Resultado |
|---|---|
| Cambio y flujo afectado | |
| Commit y datos de prueba | |
| Tamaños, navegadores y temas | |
| Pruebas ejecutadas y resultado | |
| Capturas antes y después | |
| Límites, pendientes y reversión | |

RC2 Local Save: inicio directo, perfil local con apariencia y partidas SAV. Exportar/importar y copia previa; sin cuenta ni sincronización. Las pruebas de referencia de cuenta/nube son históricas.

### Integridad y copias (RC3.1)

- [ ] Comprobar 320/360/390 px y escritorio, ambos temas: resumen en 2/4 columnas, sin texto vertical ni desbordamiento; revisión plegable, valor completo en campo de ancho limitado, copia real en navegador y Android; selector compacto con fecha/huella aparte, copias dañadas no disponibles. Confirmar descarga de copia elegida. No cambiar la base.

### Perfil personal (v0.9.1)

- [ ] Nombre largo, foto cuadrada y rectangular, cambio y eliminación de foto, cancelar, recargar y reabrir Android, error de archivo/almacenamiento, ambos temas y 320/360/390 px. No modificar colección ni SAV. Verificar selector Android y regreso a diálogo.
